import { SOUND_SPEED, clamp, rand } from "../physics";

// Bandas do estouro, medidas em 66 estouros reais distantes (gravacoes abertas do Wikimedia Commons).
// Colunas: de, ate (Hz), ganho, decaimento rapido (s), nivel da cauda, decaimento lento (s).
// A energia dos primeiros 150 ms fica em 200 a 500 Hz (53%) e 500 a 1500 Hz (23%). Quase nada abaixo
// de 80 Hz nem acima de 4 kHz. A frente de choque sobe em ~2 ms e cai uns 16 dB em 30 ms.
const BANDS: [number, number, number, number, number, number][] = [
  [30, 80, 0.498, 0.018, 0.1, 0.3],
  [80, 200, 0.45, 0.012, 0.09, 0.4],
  [200, 500, 3.169, 0.01, 0.07, 0.55],
  [500, 1500, 0.365, 0.012, 0.12, 0.45],
  [1500, 4000, 0.013, 0.015, 0.05, 0.35],
  [4000, 9000, 0.162, 0.01, 0.02, 0.2],
];

// Chiado da queima das estrelas, o cintilante. Medido numa gravacao de sparkler: quase tudo acima de
// 2 kHz (centroide perto de 7 kHz, 40% entre 8 e 16 kHz), em rajadas, com variacao de ~7 dB a cada 100 ms.
// Intensidade e duracao em segundos por tipo de bomba.
const BURST_GAIN: Record<string, number> = {
  peony: 1, mum: 1.05, ring: 0.9, heart: 0.9, willow: 0.6, palm: 0.7, crossette: 0.85, crackle: 0.7, strobe: 0.75,
  change: 1, pistil: 1.05, brocade: 0.65, dahlia: 0.85, horsetail: 0.7, whistle: 0.6,
};

const SIZZLE: Record<string, [number, number]> = {
  strobe: [0.9, 3.8], willow: [0.7, 4.8], palm: [0.6, 3.2], mum: [0.45, 2.8], crackle: [0.5, 2.3],
  crossette: [0.35, 2.2], peony: [0.15, 2.6], ring: [0.12, 2.4], heart: [0.1, 2.6],
  change: [0.3, 3.2], pistil: [0.2, 2.8], brocade: [0.65, 6.2], dahlia: [0.4, 2.8], horsetail: [0.55, 4.8], whistle: [0.2, 2.2],
};

export type BurnKind = "fountain" | "gerb";

// Som de um efeito de solo aceso. Cada efeito toca uma unica voz em laco e a para ao fim.
export interface BurnVoice {
  rate(ts: number): void;
  stop(fade: number): void;
}

// Filtro de segunda ordem (RBJ), aplicado no proprio vetor.
function gauss() {
  return Math.sqrt(-2 * Math.log(Math.random() + 1e-12)) * Math.cos(2 * Math.PI * Math.random());
}

function biquad(d: Float32Array, type: "lp" | "hp", f: number, rate: number) {
  const w = (2 * Math.PI * f) / rate;
  const al = Math.sin(w) / (2 * 0.7071);
  const c = Math.cos(w);
  const a0 = 1 + al;
  const b0 = (type === "lp" ? 1 - c : 1 + c) / 2 / a0;
  const b1 = (type === "lp" ? 1 - c : -(1 + c)) / a0;
  const a1 = (-2 * c) / a0;
  const a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < d.length; i++) {
    const x = d[i];
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    d[i] = y;
  }
}

// Um estouro real, ouvido de longe, e um pulso curto de pressao que atravessa o ambiente.
// Primeiro vem uma frente de choque seca e uma pancada grave, depois o proprio terreno devolve
// ecos e uma cauda que persiste mais nos graves. Por isso o som aqui e um pulso passado por uma
// resposta ao impulso de campo aberto, e nao um ruido com envelope, que soa como chiado.
export class Sfx {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private reverb!: GainNode;
  private pool: AudioBuffer[] = [];
  private fizz: AudioBuffer | null = null;
  private burns: Partial<Record<BurnKind, AudioBuffer>> = {};
  private voices = 0;
  enabled = true;
  timeScale = 1;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.attach(new AC());
    }
    if (this.ctx instanceof AudioContext && this.ctx.state === "suspended") void this.ctx.resume();
  }

  // Separado do unlock para dar para renderizar offline e conferir a forma de onda.
  attach(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 1 : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.3;
    this.master.connect(comp).connect(ctx.destination);

    this.bus = ctx.createGain();
    this.bus.connect(this.master);

    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = this.buildEnvironment(ctx);
    this.reverb = ctx.createGain();
    this.reverb.gain.value = 0.0055;
    this.reverb.connect(conv).connect(this.master);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
  }

  // Resposta ao impulso de um campo aberto com relevo. Ecos esparsos e abafados, mais uma cauda
  // difusa que dura mais nos graves e some rapido nos agudos.
  private buildEnvironment(ctx: BaseAudioContext) {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * 4);
    const ir = ctx.createBuffer(2, len, rate);
    const a1 = 1 - Math.exp((-2 * Math.PI * 170) / rate);
    const a2 = 1 - Math.exp((-2 * Math.PI * 1300) / rate);
    const echoes: [number, number][] = [[0.5, 0.4], [0.85, 0.28], [1.2, 0.2], [1.7, 0.12], [2.4, 0.07]];

    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let l1 = 0, l2 = 0;
      for (let i = 0; i < len; i++) {
        const n = Math.random() * 2 - 1;
        l1 += a1 * (n - l1);
        l2 += a2 * (n - l2);
        const t = i / rate;
        const onset = Math.min(1, t / 0.05);
        d[i] = (l1 * 5.5 * Math.exp(-t / 1.45) + (l2 - l1) * 2.2 * Math.exp(-t / 0.7) + (n - l2) * 0.22 * Math.exp(-t / 0.2)) * onset * 0.5;
      }
      for (const [at, amp] of echoes) {
        const start = Math.floor((at + rand(-0.03, 0.03) + ch * 0.011) * rate);
        const width = Math.floor(rate * rand(0.02, 0.045));
        let lp = 0;
        for (let i = 0; i < width && start + i < len; i++) {
          lp += 0.22 * ((Math.random() * 2 - 1) - lp);
          d[start + i] += lp * 7 * amp * Math.exp((-3 * i) / width);
        }
      }
    }
    return ir;
  }

  // Estouro sintetizado a partir das medidas das gravacoes reais. Cada banda e um ruido filtrado
  // com decaimento rapido seguido de uma cauda lenta, mais a frente de choque de ~2 ms.
  // Os demais sons (tubo, estalos) reaproveitam o mesmo pulso em outra velocidade.
  private pulse(): AudioBuffer {
    const ctx = this.ctx!;
    if (this.pool.length >= 5) return this.pool[Math.floor(Math.random() * this.pool.length)];
    const rate = ctx.sampleRate;
    const n = Math.floor(rate * 2.2);
    const buf = ctx.createBuffer(1, n, rate);
    const out = buf.getChannelData(0);
    const tmp = new Float32Array(n);

    for (const [lo, hi, g, t1, L, t2] of BANDS) {
      let sum = 0;
      for (let i = 0; i < n; i++) {
        tmp[i] = Math.random() * 2 - 1;
      }
      biquad(tmp, "hp", lo, rate);
      biquad(tmp, "lp", Math.min(hi, rate / 2 - 200), rate);
      for (let i = 0; i < n; i++) sum += tmp[i] * tmp[i];
      const norm = 1 / (Math.sqrt(sum / n) + 1e-9);
      const gain = g * rand(0.85, 1.15) * norm;
      const k1 = t1 * rand(0.85, 1.2);
      const k2 = t2 * rand(0.85, 1.2);
      for (let i = 0; i < n; i++) {
        const t = i / rate;
        const env = (1 - L) * Math.exp(-t / k1) + L * Math.exp(-t / k2);
        out[i] += tmp[i] * gain * env * Math.min(1, t / 0.0008);
      }
    }
    const nw = Math.floor((rate * rand(1.7, 2.4)) / 1000);
    for (let i = 0; i < nw * 1.7; i++) {
      const x = i / nw;
      out[i] += 0.5 * (x < 1 ? 1 - 2 * x : -1 + (x - 1) / 0.7);
    }
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
    const fade = Math.floor(rate * 0.3);
    for (let i = 0; i < n; i++) out[i] = (out[i] / (peak || 1)) * (i > n - fade ? (n - i) / fade : 1);
    this.pool.push(buf);
    return buf;
  }

  // Cintilar de estrelas que queimam. Estalos soltos e curtos (tic tic tic), cada um um tom amortecido
  // misturado com um pouco de ruido, sem leito continuo e sem ondulacao lenta. Leito suave com swell
  // lembra mar, e clique seco de 1 ms em banda larga lembra papel amassado.
  private sizzleBuffer(): AudioBuffer {
    if (this.fizz) return this.fizz;
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const n = Math.floor(rate * 6);
    const buf = ctx.createBuffer(1, n, rate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      if (Math.random() < 45 / rate) {
        const amp = Math.exp(0.8 * gauss());
        const len = Math.floor(rate * rand(0.004, 0.011));
        const w = (2 * Math.PI * rand(1800, 4600)) / rate;
        const ph = rand(0, 6.28);
        for (let k = 0; k < len && i + k < n; k++) {
          const env = Math.min(1, k / (rate * 0.0004)) * Math.exp((-6 * k) / len);
          d[i + k] += amp * env * (0.7 * Math.sin(w * k + ph) + 0.5 * (Math.random() * 2 - 1));
        }
      }
    }
    biquad(d, "hp", 1500, rate);
    biquad(d, "lp", 6000, rate);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += d[i] * d[i];
    const norm = 0.05 / (Math.sqrt(sum / n) + 1e-9);
    for (let i = 0; i < n; i++) d[i] = Math.max(-1, Math.min(1, d[i] * norm));
    this.fizz = buf;
    return buf;
  }

  // Chiado agudo enquanto as estrelas queimam. Some com a distancia bem mais rapido que o estouro,
  // porque o ar come o agudo, entao so aparece de perto e nas bombas que mais chiam.
  sizzle(pan: number, dist: number, inch: number, shell: string) {
    if (!this.ready || this.voices > 40) return;
    const spec = SIZZLE[shell];
    if (!spec) return;
    const ctx = this.ctx!;
    const [strength, secs] = spec;
    const ts = this.timeScale;
    const t = ctx.currentTime + (dist / SOUND_SPEED + 0.05) / ts;
    const src = ctx.createBufferSource();
    src.buffer = this.sizzleBuffer();
    src.playbackRate.value = ts;
    const g = ctx.createGain();
    const level = (0.12 * strength * clamp(inch / 6, 0.5, 1.4)) / (1 + dist / 90);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.1 / ts);
    g.gain.setValueAtTime(level, t + (secs * 0.6) / ts);
    g.gain.setTargetAtTime(0, t + (secs * 0.6) / ts, (secs * 0.13) / ts);
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    src.connect(g).connect(p).connect(this.bus);
    src.start(t, Math.random() * 0.5, secs + 0.6);
    this.voices++;
    src.onended = () => this.voices--;
  }

  // Chiado de queima continuo de uma fonte ou gerb, em laco de 4 s. E ruido filtrado com uma oscilacao
  // lenta de amplitude, como o fluxo irregular das faiscas. O gerb e um jato pressurizado, entao ganha um
  // rumor grave. A fonte ganha estalinhos esparsos. Nao ha gravacao de referencia aqui, e aproximacao.
  private burnBuffer(kind: BurnKind): AudioBuffer {
    const known = this.burns[kind];
    if (known) return known;
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const n = Math.floor(rate * 4);
    const fade = Math.floor(rate * 0.25);
    const total = n + fade;
    const rms = (a: Float32Array) => Math.sqrt(a.reduce((t, v) => t + v * v, 0) / a.length) + 1e-9;
    const noise = (lo: number, hi: number) => {
      const a = new Float32Array(total);
      for (let i = 0; i < total; i++) a[i] = Math.random() * 2 - 1;
      biquad(a, "hp", lo, rate);
      biquad(a, "lp", hi, rate);
      const g = 1 / rms(a);
      for (let i = 0; i < total; i++) a[i] *= g;
      return a;
    };

    const gerb = kind === "gerb";
    const hiss = noise(gerb ? 900 : 1800, gerb ? 7000 : 9000);
    const rumble = gerb ? noise(120, 700) : null;
    const flutter = noise(4, 30);
    const d = new Float32Array(total);
    for (let i = 0; i < total; i++) d[i] = (hiss[i] + (rumble ? 0.6 * rumble[i] : 0)) * Math.max(0.2, 1 + 0.22 * flutter[i]);

    if (!gerb) {
      for (let i = 0; i < total; i++) {
        if (Math.random() < 11 / rate) {
          const amp = 2.5 * Math.exp(0.6 * gauss());
          const len = Math.floor(rate * rand(0.0008, 0.0025));
          for (let k = 0; k < len && i + k < total; k++) d[i + k] += amp * (Math.random() * 2 - 1) * Math.exp((-5 * k) / len);
        }
      }
    }

    // Laco sem emenda. O fim se mistura com um trecho extra e a ultima amostra continua na primeira.
    const buf = ctx.createBuffer(1, n, rate);
    const out = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const w = i < fade ? (i / fade) * (Math.PI / 2) : Math.PI / 2;
      out[i] = i < fade ? d[i] * Math.sin(w) + d[n + i] * Math.cos(w) : d[i];
    }
    const g = 0.1 / rms(out);
    for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, out[i] * g));
    this.burns[kind] = buf;
    return buf;
  }

  // Fonte ou gerb queimando. Como o chiado das estrelas, perde os agudos com a distancia mais rapido
  // que o estouro. Segue a camera lenta, entao mudar timeScale no meio da queima ajusta a voz.
  burn(kind: BurnKind, pan: number, dist: number, strength: number): BurnVoice | null {
    if (!this.ready) return null;
    const ctx = this.ctx!;
    const ts = this.timeScale;
    const delay = dist / SOUND_SPEED;
    const t = ctx.currentTime + delay / ts;
    const src = ctx.createBufferSource();
    src.buffer = this.burnBuffer(kind);
    src.loop = true;
    src.playbackRate.value = ts;

    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = Math.min(9000, 16000 / (1 + dist / 120));
    air.Q.value = 0.5;

    const level = (0.22 * strength) / (1 + dist / 90);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.5 / ts);
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    src.connect(air).connect(g).connect(p).connect(this.bus);
    src.start(t, Math.random() * 3);
    this.voices++;
    src.onended = () => this.voices--;

    return {
      rate: (v) => src.playbackRate.setTargetAtTime(v, ctx.currentTime, 0.05),
      stop: (fade) => {
        // O fim chega depois do atraso da distancia, como o comeco.
        const at = Math.max(t + 0.5 / ts, ctx.currentTime + delay / this.timeScale);
        g.gain.setTargetAtTime(0, at, (fade * 0.3) / this.timeScale);
        src.stop(at + (fade * 2) / this.timeScale);
      },
    };
  }

  private get ready() {
    return this.ctx !== null && this.enabled && this.voices < 70;
  }

  private play(o: { rate: number; pan: number; dist: number; dry: number; wet: number; delay?: number; length?: number; cut?: number }) {
    const ctx = this.ctx!;
    const ts = this.timeScale;
    const t = ctx.currentTime + (o.dist / SOUND_SPEED + (o.delay ?? 0)) / ts;
    const src = ctx.createBufferSource();
    src.buffer = this.pulse();
    src.playbackRate.value = o.rate * ts;

    // As gravacoes ja tem a perda de agudos de quem ouve de longe. O ar so completa isso.
    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = Math.min(o.cut ?? 12000, 14000 / (1 + o.dist / 400));
    air.Q.value = 0.5;
    src.connect(air);

    const level = 1 / (1 + o.dist / 260);
    const env = ctx.createGain();
    if (o.length) {
      env.gain.setValueAtTime(1, t);
      env.gain.setTargetAtTime(0, t + (o.length * 0.6) / ts, (o.length * 0.12) / ts);
    }
    air.connect(env);

    const dryGain = ctx.createGain();
    dryGain.gain.value = o.dry * level;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(o.pan, -1, 1);
    env.connect(dryGain).connect(p).connect(this.bus);

    const wetGain = ctx.createGain();
    wetGain.gain.value = o.wet * level;
    env.connect(wetGain).connect(this.reverb);

    src.start(t, 0, o.length ? o.length * 1.2 : undefined);
    this.voices++;
    src.onended = () => this.voices--;
  }

  // Disparo da carga de elevacao. O mesmo pulso, bem mais grave e abafado.
  mortar(pan: number, dist: number, inch: number) {
    if (!this.ready) return;
    this.play({ rate: 0.55, pan, dist, dry: 0.5 * clamp(Math.pow(inch / 6, 0.8), 0.25, 1.6), wet: 0.4, length: 0.55, cut: 420 });
  }

  // Salute. Nao ha estrelas para acender, entao nao vem a sequencia de pulsos do estouro comum. E uma so
  // pancada seca e forte, de graves e medios, com o eco do relevo logo depois. Carga maior, entao mais grave.
  private report(pan: number, dist: number, inch: number) {
    const rate = clamp(Math.pow(6 / inch, 0.35) * 0.88, 0.62, 1.2);
    const dry = 1.5 * clamp(Math.pow(inch / 6, 1.3), 0.15, 2.2) * rand(0.9, 1.15);
    this.play({ rate, pan, dist, dry, wet: 0.7, delay: rand(0, 0.01), length: 0.4, cut: 3000 });
    this.play({ rate: rate * rand(0.8, 0.95), pan, dist, dry: 0.3 * dry, wet: 0.3, delay: rand(0.2, 0.34), length: 0.2, cut: 2200 });
  }

  // Estouro da bomba. Calibre maior fica um pouco mais grave e mais longo.
  // A forca do estouro segue a carga de explosivo, que cresce com o cubo do calibre. A sobrepressao a
  // distancia cresce mais devagar que isso, com expoente em torno de 1,3 no calibre. De 3 a 10 polegadas
  // sao uns 15 dB. Alem do calibre, cada tipo leva uma carga diferente e cada bomba varia um pouco.
  burst(pan: number, dist: number, inch: number, shell = "") {
    if (!this.ready) return;
    if (shell === "salute") return this.report(pan, dist, inch);
    const rate = clamp(Math.pow(6 / inch, 0.35), 0.72, 1.35);
    const dry = 0.8 * clamp(Math.pow(inch / 6, 1.3), 0.1, 2.2) * (BURST_GAIN[shell] ?? 1) * rand(0.75, 1.3);
    // Carga pequena tem cauda curta. Um pulso e um eco bastam e poupam vozes quando uma bateria atira rapido.
    if (inch < 2.5) {
      this.play({ rate, pan, dist, dry: rand(0.85, 1) * dry, wet: 0.5, delay: rand(0, 0.02), length: 1.1, cut: 4200 });
      this.play({ rate: rate * rand(0.75, 1), pan, dist, dry: 0.4 * dry, wet: 0.2, delay: rand(0.045, 0.13), length: 0.18, cut: 2800 });
      return;
    }
    this.play({ rate, pan, dist, dry: rand(0.85, 1) * dry, wet: 0.6, delay: rand(0, 0.02), cut: 4200 });
    // Nas gravacoes o estouro nao e um golpe so. Vem em pulsos (a carga, a ignicao das estrelas)
    // e o primeiro eco volta entre 0,23 e 0,37 s. Sao copias menores, em outra velocidade.
    this.play({ rate: rate * rand(0.75, 1), pan, dist, dry: 0.4 * dry, wet: 0.2, delay: rand(0.045, 0.13), length: 0.18, cut: 2800 });
    this.play({ rate: rate * rand(0.75, 0.95), pan, dist, dry: 0.35 * dry, wet: 0.2, delay: rand(0.22, 0.38), length: 0.25, cut: 2400 });
    if (Math.random() < 0.5) this.play({ rate: rate * rand(0.7, 0.9), pan, dist, dry: 0.2 * dry, wet: 0.1, delay: rand(0.45, 0.9), length: 0.3, cut: 1800 });
  }

  // Estrelas que assobiam. Cada assobio e um tom puro que desce ou sobe, com vibrato leve, e varios
  // tocam juntos em frequencias diferentes. O ar absorve o agudo com a distancia, e tons mais altos
  // perdem mais (cerca de 5 dB/km a 1 kHz, crescendo com a frequencia a 1,3 de expoente).
  whistle(pan: number, dist: number, inch: number, shell: string) {
    if (shell !== "whistle" || !this.ready) return;
    const ctx = this.ctx!;
    const ts = this.timeScale;
    const n = clamp(Math.round(inch * 1.1), 3, 9);
    const base = 0.05 * clamp(Math.pow(inch / 6, 0.8), 0.4, 1.6) / (1 + dist / 260);
    for (let i = 0; i < n; i++) {
      const down = Math.random() < 0.6;
      const f0 = down ? rand(1500, 3000) : rand(800, 1800);
      const f1 = clamp(down ? f0 * rand(0.5, 0.7) : f0 * rand(1.35, 1.8), 800, 3000);
      const dur = rand(1.0, 1.9);
      const t = ctx.currentTime + (dist / SOUND_SPEED + rand(0, 0.35)) / ts;
      const end = t + dur / ts;
      const loss = Math.pow(10, -(5 * Math.pow((f0 + f1) / 2000, 1.3) * (dist / 1000)) / 20);
      const level = base * loss;

      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(f0 * ts, t);
      osc.frequency.exponentialRampToValueAtTime(f1 * ts, end);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = rand(5, 8) * ts;
      const depth = ctx.createGain();
      depth.gain.value = ((f0 + f1) / 2) * 0.012 * ts;
      lfo.connect(depth).connect(osc.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.05 / ts);
      g.gain.setValueAtTime(level, end - 0.2 / ts);
      g.gain.linearRampToValueAtTime(0, end);
      const air = ctx.createBiquadFilter();
      air.type = "lowpass";
      air.frequency.value = Math.min(12000, 14000 / (1 + dist / 400));
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan + rand(-0.12, 0.12), -1, 1);
      osc.connect(g).connect(air).connect(p).connect(this.bus);
      osc.start(t);
      lfo.start(t);
      osc.stop(end + 0.05);
      lfo.stop(end + 0.05);
      this.voices++;
      osc.onended = () => this.voices--;
    }
  }

  // Divisao de uma crossette. Carga menor, entao mais aguda e curta.
  pop(pan: number, dist: number) {
    if (!this.ready) return;
    this.play({ rate: rand(1.9, 2.4), pan, dist, dry: 0.45, wet: 0.3, delay: rand(0, 0.04), length: 0.2 });
  }

  // Estalo de uma estrela de crackle. Ainda menor.
  click(pan: number, dist: number) {
    if (!this.ready) return;
    this.play({ rate: rand(2.8, 4), pan, dist, dry: rand(0.2, 0.5), wet: 0.2, delay: rand(0, 0.07), length: 0.07 });
  }
}
