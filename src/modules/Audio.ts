import { SOUND_SPEED, clamp, rand } from "../physics";

type Kind = "burst" | "mortar" | "pop" | "click";

// Um estouro real, ouvido de longe, e um pulso curto de pressao que atravessa o ambiente.
// Primeiro vem uma frente de choque seca e uma pancada grave, depois o proprio terreno devolve
// ecos e uma cauda que persiste mais nos graves. Por isso o som aqui e um pulso passado por uma
// resposta ao impulso de campo aberto, e nao um ruido com envelope, que soa como chiado.
export class Sfx {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private reverb!: GainNode;
  private pulses = new Map<string, AudioBuffer[]>();
  private voices = 0;
  enabled = true;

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
    const echoes: [number, number][] = [[0.16, 0.5], [0.41, 0.42], [0.74, 0.34], [1.15, 0.26], [1.7, 0.18], [2.4, 0.11]];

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
        const width = Math.floor(rate * rand(0.03, 0.07));
        let lp = 0;
        for (let i = 0; i < width && start + i < len; i++) {
          lp += 0.09 * ((Math.random() * 2 - 1) - lp);
          d[start + i] += lp * 7 * amp * Math.exp((-3 * i) / width);
        }
      }
    }
    return ir;
  }

  // Pulso base de cada tipo de som, gerado em JS e reaproveitado em algumas variacoes.
  private pulse(kind: Kind, inch: number): AudioBuffer {
    const ctx = this.ctx!;
    const bucket = inch >= 9 ? 10 : inch >= 7 ? 8 : inch >= 5.5 ? 6 : inch >= 4.5 ? 5 : inch >= 3.5 ? 4 : 3;
    const key = `${kind}${bucket}`;
    const pool = this.pulses.get(key) ?? [];
    this.pulses.set(key, pool);
    if (pool.length >= 4) return pool[Math.floor(Math.random() * pool.length)];

    const rate = ctx.sampleRate;
    const size = clamp(bucket / 6, 0.5, 1.7);
    const dur = { burst: 0.7, mortar: 0.5, pop: 0.18, click: 0.05 }[kind];
    const buf = ctx.createBuffer(1, Math.floor(rate * dur), rate);
    const d = buf.getChannelData(0);
    const damped = (f: number, tau: number, amp: number) => {
      for (let i = 0; i < d.length; i++) d[i] += amp * Math.cos((2 * Math.PI * f * i) / rate) * Math.exp(-i / rate / tau);
    };
    const nwave = (ms: number, amp: number) => {
      const n = Math.floor((rate * ms) / 1000);
      for (let i = 0; i < n * 1.7 && i < d.length; i++) {
        const x = i / n;
        d[i] += amp * (x < 1 ? 1 - 2 * x : -1 + (x - 1) / 0.7);
      }
    };
    const grit = (cut: number, tau: number, amp: number) => {
      let lp = 0;
      const a = 1 - Math.exp((-2 * Math.PI * cut) / rate);
      for (let i = 0; i < d.length; i++) {
        lp += a * ((Math.random() * 2 - 1) - lp);
        d[i] += amp * lp * Math.exp(-i / rate / tau);
      }
    };

    if (kind === "burst") {
      nwave(rand(3.5, 6.5), 0.8);
      damped(rand(48, 64) / Math.pow(size, 0.3), rand(0.1, 0.16) * Math.pow(size, 0.6), 0.9);
      damped(rand(80, 105) / Math.pow(size, 0.3), rand(0.06, 0.1), 0.5);
      damped(rand(170, 240), 0.035, 0.35);
      grit(900, 0.07 * size, 2.2);
    } else if (kind === "mortar") {
      damped(rand(55, 72), rand(0.07, 0.1), 0.6);
      grit(320, 0.1, 5);
    } else if (kind === "pop") {
      nwave(rand(2.2, 3.5), 0.7);
      damped(rand(140, 190), 0.03, 0.3);
      grit(1400, 0.02, 1.4);
    } else {
      nwave(rand(1.2, 2.6), 0.9);
      grit(rand(2200, 4500), 0.006, 1.2);
    }
    // Entrada suave nos primeiros amostras evita estalo digital no inicio do buffer.
    let peak = 0;
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    for (let i = 0; i < d.length; i++) d[i] /= peak || 1;
    pool.push(buf);
    return buf;
  }

  private get ready() {
    return this.ctx !== null && this.enabled && this.voices < 70;
  }

  private play(kind: Kind, inch: number, pan: number, dist: number, dry: number, wet: number, extraDelay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + dist / SOUND_SPEED + extraDelay;
    const src = ctx.createBufferSource();
    src.buffer = this.pulse(kind, inch);

    // O ar absorve os agudos com a distancia, e o nivel cai com ela.
    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = 7500 / (1 + dist / 150);
    air.Q.value = 0.5;
    const air2 = ctx.createBiquadFilter();
    air2.type = "lowpass";
    air2.frequency.value = 12000 / (1 + dist / 150);
    src.connect(air).connect(air2);

    const level = 1 / (1 + dist / 260);
    const dryGain = ctx.createGain();
    dryGain.gain.value = dry * level;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    air2.connect(dryGain).connect(p).connect(this.bus);

    const wetGain = ctx.createGain();
    wetGain.gain.value = wet * level;
    air2.connect(wetGain).connect(this.reverb);

    src.start(t);
    this.voices++;
    src.onended = () => this.voices--;
  }

  // Disparo da carga de elevacao. Um "fump" abafado, ouvido depois da luz.
  mortar(pan: number, dist: number, inch: number) {
    if (!this.ready) return;
    this.play("mortar", inch, pan, dist, 0.55 * clamp(inch / 6, 0.5, 1.4), 0.45);
  }

  // Estouro da bomba.
  burst(pan: number, dist: number, inch: number) {
    if (!this.ready) return;
    this.play("burst", inch, pan, dist, rand(0.85, 1) * clamp(inch / 6, 0.55, 1.3), 0.8, rand(0, 0.02));
  }

  // Divisao de uma crossette.
  pop(pan: number, dist: number) {
    if (!this.ready) return;
    this.play("pop", 4, pan, dist, 0.5, 0.35, rand(0, 0.04));
  }

  // Estalo de uma estrela de crackle.
  click(pan: number, dist: number) {
    if (!this.ready) return;
    this.play("click", 4, pan, dist, rand(0.25, 0.6), 0.22, rand(0, 0.07));
  }
}
