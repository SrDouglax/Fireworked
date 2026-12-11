import { Particles, type Camera } from "./Particles";
import { SHELLS, pickPalette, type ShellDef } from "./Shells";
import { flashId, spriteAt } from "./Sprites";

const W = 192;
const H = 128;
const INCH = 4;
const R = 7.5 * INCH;
const PX_PER_M = 2;

// Mini simulacao que usa o mesmo codigo das bombas reais, so para mostrar como cada uma abre.
// Roda apenas enquanto o cartao esta visivel.
export class Preview {
  private ctx: CanvasRenderingContext2D;
  private p = new Particles(3200, { crackle() {}, split() {} });
  private cam: Camera;
  private def: ShellDef | null = null;
  private current: ShellDef = SHELLS[0];
  private raf = 0;
  private last = 0;
  private time = 0;
  private since = 0;
  private flashHue = 45;
  private sky: CanvasGradient;

  constructor(canvas: HTMLCanvasElement) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cy = H * 0.44;
    this.cam = { cx: W / 2, hy: cy + (130 - 1.7) * PX_PER_M, f: PX_PER_M * 350, camY: 1.7, k: 0.85 };
    this.sky = this.ctx.createLinearGradient(0, 0, 0, H);
    this.sky.addColorStop(0, "#02040a");
    this.sky.addColorStop(1, "#0b1220");
  }

  show(def: ShellDef | null) {
    this.def = def;
    this.p.n = 0;
    this.since = 0;
    this.fire();
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private fire() {
    this.current = this.def ?? SHELLS[Math.floor(Math.random() * SHELLS.length)];
    const pal = pickPalette(this.current);
    this.flashHue = pal[0] < 0 ? 45 : pal[0];
    this.current.burst({
      p: this.p, x: 0, y: 130, z: 350, vx: 0, vy: 0, vz: 0, inch: INCH, R, hue: pal[0], hue2: pal[1],
    });
  }

  private frame = (now: number) => {
    const dt = Math.min(0.033, (now - this.last) / 1000);
    this.last = now;
    this.time += dt;
    this.since += dt;
    if (this.since > (this.current.hold ?? 4.2)) {
      this.since = 0;
      this.fire();
    }
    this.p.update(dt);
    const { ctx } = this;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = this.sky;
    ctx.fillRect(0, 0, W, H);
    // So as bombas com clarao proprio (salute) o mostram. As demais seguem so com as estrelas.
    for (const fl of this.current.flash ?? []) {
      if (this.since >= fl.life) continue;
      const u = 1 - this.since / fl.life;
      const r = 7.5 * INCH * fl.rad * PX_PER_M;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.min(1, fl.power * u * u * 0.3);
      ctx.drawImage(spriteAt(flashId(this.flashHue)), this.cam.cx - r, this.cam.hy - (130 - 1.7) * PX_PER_M - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }
    this.p.draw(ctx, this.cam, this.time, false);
    this.raf = requestAnimationFrame(this.frame);
  };
}
