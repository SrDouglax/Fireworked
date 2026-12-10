import {
  ASCENT_SPEEDUP, CAM_HEIGHT, G, INCH_ALT, INCH_RADIUS, MAX_INCH, MIN_INCH, REF_Z, SHELL_DRAG, SOUND_SPEED,
  apexTime, clamp, launchSpeed, rand,
} from "../physics";
import { Sfx } from "./Audio";
import { Particles, type Camera } from "./Particles";
import { Smoke } from "./Smoke";
import { pickPalette, type ShellDef } from "./Shells";
import { EMBER, GOLD, spriteAt } from "./Sprites";

interface Shell {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  t: number; fuse: number; tail: number;
  inch: number; def: ShellDef; pal: [number, number];
}

interface Flash {
  x: number; y: number; z: number;
  hue: number; life: number; max: number; rad: number; power: number;
}

interface Timer { t: number; run: () => void }

export class Engine {
  readonly cam: Camera = { cx: 0, hy: 0, f: 1, camY: CAM_HEIGHT, k: 1 };
  W = 0;
  H = 0;
  timeScale = 1;
  onTick?: (dt: number) => void;
  onInfo?: (text: string) => void;

  private ctx: CanvasRenderingContext2D;
  private trail = document.createElement("canvas");
  private tctx = this.trail.getContext("2d")!;
  private particles: Particles;
  private smoke = new Smoke();
  private shells: Shell[] = [];
  private flashes: Flash[] = [];
  private timers: Timer[] = [];
  private time = 0;
  private last = 0;
  private windBase = rand(-3, 3);
  private wind = { x: 0, z: 0 };
  private sky!: CanvasGradient;
  private hills!: Path2D;
  private stars: { x: number; y: number; r: number; ph: number; sp: number }[] = [];
  private lights: { x: number; y: number }[] = [];
  private dpr = 1;
  private calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private canvas: HTMLCanvasElement, private sfx: Sfx) {
    this.ctx = canvas.getContext("2d")!;
    this.particles = new Particles(14000, {
      crackle: (x, y, z) => this.sfx.click(this.pan(x, z), Math.hypot(x, y, z)),
      split: (x, y, z) => this.sfx.pop(this.pan(x, z), Math.hypot(x, y, z)),
    });
    this.stars = Array.from({ length: 180 }, () => ({
      x: Math.random(), y: Math.random() * 0.86, r: rand(0.3, 1.1), ph: rand(0, 6.28), sp: rand(0.5, 2),
    }));
    this.resize();
    window.addEventListener("resize", () => this.resize());
  }

  // Metros visiveis na largura e na altura no plano de referencia.
  get halfWidth() {
    return this.W / 2 / (this.cam.f / REF_Z);
  }
  get visibleHeight() {
    return (this.cam.hy - this.H * 0.04) / (this.cam.f / REF_Z);
  }
  get maxInch() {
    const byHeight = this.visibleHeight / (INCH_ALT + INCH_RADIUS);
    const byWidth = (this.halfWidth * 0.92) / INCH_RADIUS;
    return clamp(Math.min(byHeight, byWidth), MIN_INCH, MAX_INCH);
  }

  private pan(x: number, z: number) {
    return (x / Math.max(1, z)) * 1.6;
  }

  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    for (const c of [this.canvas, this.trail]) {
      c.width = Math.round(this.W * this.dpr);
      c.height = Math.round(this.H * this.dpr);
    }
    this.canvas.style.width = `${this.W}px`;
    this.canvas.style.height = `${this.H}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.tctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const hy = this.H * 0.88;
    const s0 = Math.min((hy * 0.97) / 300, this.W / 250);
    this.cam.hy = hy;
    this.cam.cx = this.W / 2;
    this.cam.f = s0 * REF_Z;
    this.cam.k = clamp(this.H / 800, 0.7, 1.5);

    this.sky = this.ctx.createLinearGradient(0, 0, 0, hy);
    this.sky.addColorStop(0, "#02040a");
    this.sky.addColorStop(0.65, "#060a16");
    this.sky.addColorStop(1, "#0e1626");

    const k = this.cam.k;
    this.hills = new Path2D();
    this.hills.moveTo(0, this.H);
    for (let x = 0; x <= this.W + 6; x += 6) {
      const h = 7 + 5 * Math.sin(x * 0.006 + 1.3) + 3 * Math.sin(x * 0.017 + 0.4) + 2 * Math.sin(x * 0.041) + Math.random() * 2.5;
      this.hills.lineTo(x, hy - h * k);
    }
    this.hills.lineTo(this.W, this.H);
    this.hills.closePath();
    this.lights = Array.from({ length: 16 }, () => ({ x: Math.random() * this.W, y: hy + rand(2, 7) * k }));
  }

  // Coloca o ponto da tela no plano de referencia, em metros.
  private world(sx: number, sy: number) {
    const p = this.cam.f / REF_Z;
    return { x: (sx - this.cam.cx) / p, y: this.cam.camY + (this.cam.hy - sy) / p };
  }

  fireAt(sx: number, sy: number, def: ShellDef) {
    const w = this.world(sx, sy);
    this.launch(w.x, REF_Z, w.y, def);
  }

  launch(X: number, Z: number, burstAlt: number, def: ShellDef, pal = pickPalette(def)) {
    const inch = clamp(burstAlt / INCH_ALT, MIN_INCH, this.maxInch);
    const alt = Math.max(burstAlt, INCH_ALT * MIN_INCH);
    const v0 = launchSpeed(alt, SHELL_DRAG);
    const tilt = 0.03;
    this.shells.push({
      x: X, y: 0, z: Z,
      vx: v0 * rand(-tilt, tilt), vy: v0, vz: v0 * rand(-tilt, tilt),
      t: 0, fuse: apexTime(v0, SHELL_DRAG) * rand(0.97, 1.02), tail: 0,
      inch, def, pal,
    });
    this.flashes.push({ x: X, y: 3, z: Z, hue: 38, life: 0.14, max: 0.14, rad: 5 + inch * 2.2, power: 0.5 });
    this.smoke.muzzle(X, Z, inch);
    this.sfx.mortar(this.pan(X, Z), Math.hypot(X, Z), inch);
  }

  schedule(delay: number, run: () => void) {
    this.timers.push({ t: delay, run });
  }

  private explode(s: Shell) {
    const R = INCH_RADIUS * s.inch;
    s.def.burst({
      p: this.particles, x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz,
      inch: s.inch, R, hue: s.pal[0], hue2: s.pal[1],
    });
    const hue = s.pal[0] < 0 ? 45 : s.pal[0];
    this.flashes.push({ x: s.x, y: s.y, z: s.z, hue, life: 0.55, max: 0.55, rad: R * 2.4, power: 0.55 + s.inch / 14 });
    this.smoke.light(s.x, s.y, s.z, hue, 1.4, R * 1.6);
    this.smoke.burst(s.x, s.y, s.z, s.inch);

    const dist = Math.hypot(s.x, s.y, s.z);
    this.sfx.burst(this.pan(s.x, s.z), dist, s.inch);
    this.onInfo?.(`${Math.round(s.inch)} in ${s.def.name} · ${Math.round(s.y)} m · sound in ${(dist / SOUND_SPEED).toFixed(1)} s`);
  }

  frame = (now: number) => {
    const real = Math.min(0.033, (now - this.last) / 1000 || 0);
    this.last = now;
    this.time += real;
    this.step(real * this.timeScale);
    this.draw(real);
    requestAnimationFrame(this.frame);
  };

  start() {
    requestAnimationFrame((t) => {
      this.last = t;
      this.frame(t);
    });
  }

  private step(dt: number) {
    this.onTick?.(dt);

    for (let i = this.timers.length - 1; i >= 0; i--) {
      this.timers[i].t -= dt;
      if (this.timers[i].t <= 0) this.timers.splice(i, 1)[0].run();
    }

    this.wind.x = this.windBase + 1.4 * Math.sin(this.time * 0.07) + 0.6 * Math.sin(this.time * 0.31);
    this.wind.z = 0.5 * Math.sin(this.time * 0.05 + 1);

    const dtA = dt * ASCENT_SPEEDUP;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t += dtA;
      const rx = s.vx - this.wind.x, rz = s.vz - this.wind.z;
      const drag = SHELL_DRAG * Math.hypot(rx, s.vy, rz);
      s.vx -= rx * drag * dtA;
      s.vy -= s.vy * drag * dtA + G * dtA;
      s.vz -= rz * drag * dtA;
      s.x += s.vx * dtA;
      s.y += s.vy * dtA;
      s.z += s.vz * dtA;

      // A faixa de faiscas que o casco deixa pela carga de elevacao e pelo pavio.
      s.tail += dtA;
      while (s.tail >= 0.025 && !this.particles.crowded) {
        s.tail -= 0.025;
        this.particles.ember(s.x, s.y, s.z, s.vx * 0.05 + rand(-1.6, 1.6), s.vy * 0.05 + rand(-1.6, 1.6), s.vz * 0.05 + rand(-1.6, 1.6), rand(0.5, 1.1), 0.5, 0.14, GOLD, EMBER);
      }
      if (s.t >= s.fuse) {
        this.shells.splice(i, 1);
        this.explode(s);
      }
    }

    this.particles.update(dt, this.wind.x, this.wind.z);
    this.smoke.update(dt, this.wind.x, this.wind.z);
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= dt;
      if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
    }
  }

  private draw(realDt: number) {
    const { ctx, tctx, cam, W, H } = this;

    tctx.globalCompositeOperation = "destination-out";
    tctx.globalAlpha = 1 - Math.pow(1 - 0.15, realDt * 60);
    tctx.fillStyle = "#000";
    tctx.fillRect(0, 0, W, H);
    tctx.globalAlpha = 1;
    this.particles.draw(tctx, cam, this.time, this.calm);
    for (const s of this.shells) {
      const p = cam.f / s.z;
      const d = 5 * cam.k * (REF_Z / s.z) * 1.6;
      tctx.globalAlpha = 0.9;
      tctx.drawImage(spriteAt(GOLD), cam.cx + s.x * p - d / 2, cam.hy - (s.y - cam.camY) * p - d / 2, d, d);
    }
    tctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = this.sky;
    ctx.fillRect(0, 0, W, cam.hy);
    ctx.fillStyle = "#03050a";
    ctx.fillRect(0, cam.hy, W, H - cam.hy);

    ctx.fillStyle = "#dfe8ff";
    for (const s of this.stars) {
      ctx.globalAlpha = 0.2 + 0.28 * (0.5 + 0.5 * Math.sin(this.time * s.sp + s.ph));
      ctx.fillRect(s.x * W, s.y * H, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    this.smoke.draw(ctx, cam, this.calm);

    ctx.globalCompositeOperation = "lighter";
    const gain = this.calm ? 0.35 : 1;
    for (const f of this.flashes) {
      const p = cam.f / f.z;
      const sx = cam.cx + f.x * p;
      const sy = cam.hy - (f.y - cam.camY) * p;
      const r = f.rad * p;
      const u = f.life / f.max;
      const a = f.power * u * u * 0.5 * gain;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      g.addColorStop(0, `hsla(${f.hue},70%,88%,${a})`);
      g.addColorStop(0.3, `hsla(${f.hue},100%,60%,${a * 0.45})`);
      g.addColorStop(1, `hsla(${f.hue},100%,50%,0)`);
      ctx.fillStyle = g;
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    }

    ctx.drawImage(this.trail, 0, 0, W, H);

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#020308";
    ctx.fill(this.hills);
    ctx.fillStyle = "rgba(255, 214, 150, 0.55)";
    for (const l of this.lights) ctx.fillRect(l.x, l.y, 1.3, 1.3);
  }
}
