import { SOUND_SPEED, clamp, rand } from "../physics";

// Todo som e sintetizado na hora, sem arquivos. O atraso e a perda de agudos vem da distancia.
export class Sfx {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private noise!: AudioBuffer;
  private voices = 0;
  enabled = true;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;

      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? 0.85 : 0;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      this.master.connect(comp).connect(ctx.destination);

      this.bus = ctx.createGain();
      this.bus.connect(this.master);

      // Reverb curto do campo aberto e um eco distante do relevo, como nos shows reais.
      const len = Math.floor(ctx.sampleRate * 1.6);
      const ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      }
      const conv = ctx.createConvolver();
      conv.buffer = ir;
      const wet = ctx.createGain();
      wet.gain.value = 0.2;
      this.bus.connect(conv).connect(wet).connect(this.master);

      const echo = ctx.createDelay(1.5);
      echo.delayTime.value = 0.62;
      const tone = ctx.createBiquadFilter();
      tone.type = "lowpass";
      tone.frequency.value = 1400;
      const fb = ctx.createGain();
      fb.gain.value = 0.3;
      const echoOut = ctx.createGain();
      echoOut.gain.value = 0.22;
      this.bus.connect(echo);
      echo.connect(tone).connect(fb).connect(echo);
      tone.connect(echoOut).connect(this.master);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.05);
  }

  private get ready() {
    return this.ctx !== null && this.enabled && this.voices < 40;
  }

  private out(pan: number, dist: number) {
    const ctx = this.ctx!;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    const air = ctx.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = 11000 / (1 + dist / 140);
    const g = ctx.createGain();
    g.gain.value = 1 / (1 + dist / 320);
    air.connect(g).connect(p).connect(this.bus);
    return air;
  }

  private burstNoise(t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, peak: number, dest: AudioNode) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(f0, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(dest);
    src.start(t, Math.random() * 1.5, dur + 0.05);
    this.voices++;
    src.onended = () => this.voices--;
  }

  private thump(t: number, f0: number, f1: number, dur: number, peak: number, dest: AudioNode) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.05);
    this.voices++;
    osc.onended = () => this.voices--;
  }

  // Disparo da carga de elevacao. Um baque grave e surdo, ouvido depois da luz.
  mortar(pan: number, dist: number, inch: number) {
    if (!this.ready) return;
    const t = this.ctx!.currentTime + dist / SOUND_SPEED;
    const s = clamp(inch / 6, 0.4, 1.5);
    const o = this.out(pan, dist);
    this.thump(t, 95, 38, 0.28, 0.55 * s, o);
    this.burstNoise(t, 0.22, "lowpass", 600, 120, 0.32 * s, o);
  }

  // Estouro da bomba. Um estalo seco, o grave do impacto e o ronco que fica no ar.
  burst(pan: number, dist: number, inch: number) {
    if (!this.ready) return;
    const t = this.ctx!.currentTime + dist / SOUND_SPEED + rand(0, 0.03);
    const s = clamp(inch / 6, 0.4, 1.6);
    const o = this.out(pan, dist);
    this.burstNoise(t, 0.16, "highpass", 900, 500, 0.9 * Math.min(s, 1.2), o);
    this.thump(t, 125 / Math.sqrt(s), 30, 0.7 + 0.5 * s, 0.9 * s, o);
    this.burstNoise(t, 1.1 + 0.6 * s, "lowpass", 900, 90, 0.5 * s, o);
  }

  // Divisao de uma crossette.
  pop(pan: number, dist: number) {
    if (!this.ready) return;
    const t = this.ctx!.currentTime + dist / SOUND_SPEED + rand(0, 0.04);
    const o = this.out(pan, dist);
    this.burstNoise(t, 0.08, "highpass", 1800, 900, 0.22, o);
    this.thump(t, 190, 70, 0.14, 0.16, o);
  }

  // Estalo de uma estrela de crackle.
  click(pan: number, dist: number) {
    if (!this.ready) return;
    const t = this.ctx!.currentTime + dist / SOUND_SPEED + rand(0, 0.05);
    const o = this.out(pan, dist);
    this.burstNoise(t, rand(0.012, 0.03), "highpass", rand(2200, 4200), 1500, rand(0.08, 0.2), o);
  }
}
