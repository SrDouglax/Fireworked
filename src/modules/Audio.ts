import { SOUND_SPEED, clamp, rand } from "../physics";

interface Filter {
  type: BiquadFilterType;
  from: number;
  to?: number;
  tau?: number;
  q?: number;
}

// Tudo e sintetizado na hora. Estouros reais sao ruido, nao tom: uma frente de choque seca,
// um corpo grave que decai e um ronco que volta em ecos do relevo. Oscilador senoidal soa a bumbo.
export class Sfx {
  private ctx: BaseAudioContext | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private white!: AudioBuffer;
  private brown!: AudioBuffer;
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
    const rate = ctx.sampleRate;

    this.white = ctx.createBuffer(1, rate * 3, rate);
    this.brown = ctx.createBuffer(1, rate * 4, rate);
    const w = this.white.getChannelData(0);
    const b = this.brown.getChannelData(0);
    let acc = 0;
    for (let i = 0; i < w.length; i++) w[i] = Math.random() * 2 - 1;
    for (let i = 0; i < b.length; i++) {
      acc = (acc + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      b[i] = acc * 3.5;
    }

    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? 1.1 : 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 5;
    comp.attack.value = 0.002;
    comp.release.value = 0.25;
    this.master.connect(comp).connect(ctx.destination);

    this.bus = ctx.createGain();
    this.bus.connect(this.master);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 1.1 : 0, this.ctx.currentTime, 0.05);
  }

  private get ready() {
    return this.ctx !== null && this.enabled && this.voices < 90;
  }

  // Posicao no campo de som. Ar absorve agudo com a distancia e o nivel cai com ela.
  private out(pan: number, dist: number, extra = 1) {
    const ctx = this.ctx!;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = 9000 / (1 + dist / 110);
    air.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.value = extra / (1 + dist / 260);
    air.connect(g).connect(p).connect(this.bus);
    return air;
  }

  private noise(
    t: number, buf: AudioBuffer, filters: Filter[],
    peak: number, attack: number, tau: number, dest: AudioNode, curve?: Float32Array
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    let node: AudioNode = src;
    for (const f of filters) {
      const bq = ctx.createBiquadFilter();
      bq.type = f.type;
      bq.Q.value = f.q ?? 0.7;
      bq.frequency.setValueAtTime(f.from, t);
      if (f.to !== undefined) bq.frequency.setTargetAtTime(f.to, t, f.tau ?? tau);
      node.connect(bq);
      node = bq;
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(0, t + attack, tau);
    node.connect(g);
    let tail: AudioNode = g;
    const life = Math.min(attack + tau * 7, buf.duration - 0.3);
    if (curve) {
      // Modulacao irregular de amplitude. E o que faz o ronco "rolar" em vez de decair liso.
      const m = ctx.createGain();
      m.gain.setValueAtTime(curve[0], t);
      m.gain.setValueCurveAtTime(curve, t, life);
      g.connect(m);
      tail = m;
    }
    tail.connect(dest);
    src.start(t, Math.random() * (buf.duration - life - 0.05), life);
    this.voices++;
    src.onended = () => this.voices--;
  }

  private roll(n = 48) {
    const c = new Float32Array(n);
    let v = 0.8;
    for (let i = 0; i < n; i++) {
      v += (Math.random() - 0.5) * 0.45;
      v = clamp(v, 0.45, 1);
      c[i] = v;
    }
    return c;
  }

  // Disparo da carga de elevacao. Um "fump" abafado e grave, ouvido depois da luz.
  mortar(pan: number, dist: number, inch: number) {
    if (!this.ready) return;
    const t = this.ctx!.currentTime + dist / SOUND_SPEED;
    const s = clamp(inch / 6, 0.45, 1.5);
    const o = this.out(pan, dist, 0.55);
    this.noise(t, this.brown, [{ type: "lowpass", from: 260, to: 90, tau: 0.08, q: 0.5 }], 1.1 * s, 0.006, 0.1 * s + 0.05, o);
    this.noise(t, this.white, [{ type: "bandpass", from: 500, to: 180, tau: 0.04, q: 0.6 }], 0.22 * s, 0.003, 0.04, o);
  }

  // Estouro da bomba. Frente de choque, corpo grave e ronco, seguidos de ecos do relevo.
  burst(pan: number, dist: number, inch: number) {
    if (!this.ready) return;
    const ctx = this.ctx!;
    const s = clamp(inch / 6, 0.45, 1.6);
    const t = ctx.currentTime + dist / SOUND_SPEED + rand(0, 0.02);
    const o = this.out(pan, dist);

    // Estalo da frente de choque. Banda larga, ataque imediato, morre em ~150 ms.
    this.noise(t, this.white, [{ type: "highpass", from: 260, q: 0.5 }, { type: "lowpass", from: 7000, to: 1800, tau: 0.05 }],
      1.0 * Math.min(s, 1.15), 0.0006, 0.034, o);
    // Corpo. Ruido que perde agudo rapido, a "pancada" no peito.
    this.noise(t, this.white, [{ type: "lowpass", from: 2400, to: 150, tau: 0.13 * s }], 0.85 * s, 0.001, 0.12 * s, o);
    // Ronco grave que rola e vai sumindo.
    this.noise(t, this.brown, [{ type: "lowpass", from: 220, to: 70, tau: 0.5, q: 0.6 }], 1.6 * s, 0.012, 0.5 * s + 0.1, o, this.roll());

    // Reflexoes no relevo, cada vez mais baixas, mais abafadas e mais espaçadas.
    const taps = inch >= 5 ? 4 : inch >= 4 ? 3 : 2;
    let at = 0;
    for (let k = 1; k <= taps; k++) {
      at += rand(0.28, 0.6) * (1 + k * 0.25);
      const cut = 900 * Math.pow(0.62, k);
      this.noise(t + at, this.brown, [{ type: "lowpass", from: cut * 1.4, to: cut * 0.4, tau: 0.4 }],
        0.9 * s * Math.pow(0.55, k), 0.05, 0.28 + k * 0.08, o, this.roll(24));
    }
  }

  // Divisao de uma crossette. Estalo menor e mais seco.
  pop(pan: number, dist: number) {
    if (!this.ready) return;
    const t = this.ctx!.currentTime + dist / SOUND_SPEED + rand(0, 0.04);
    const o = this.out(pan, dist, 0.5);
    this.noise(t, this.white, [{ type: "bandpass", from: rand(1200, 2400), to: 600, tau: 0.03, q: 0.8 }], 0.6, 0.0008, 0.022, o);
    this.noise(t, this.white, [{ type: "lowpass", from: 900, to: 180, tau: 0.05 }], 0.35, 0.002, 0.07, o);
  }

  // Estalo de uma estrela de crackle. Seco, curto e com altura diferente a cada um.
  click(pan: number, dist: number) {
    if (!this.ready) return;
    const t = this.ctx!.currentTime + dist / SOUND_SPEED + rand(0, 0.06);
    const o = this.out(pan, dist, 0.45);
    this.noise(t, this.white, [{ type: "bandpass", from: rand(1400, 4200), q: rand(0.9, 2.2) }], rand(0.35, 0.9), 0.0004, rand(0.004, 0.011), o);
  }
}
