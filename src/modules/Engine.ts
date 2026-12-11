import {
  ASCENT_SPEEDUP, CAM_HEIGHT, G, INCH_ALT, INCH_RADIUS, MAX_INCH, MIN_INCH, REF_Z, SHELL_DRAG, SOUND_SPEED,
  apexTime, clamp, launchSpeed, rand,
} from "../physics";
import { Sfx } from "./Audio";
import { GroundFx } from "./Ground";
import { Particles, type Camera } from "./Particles";
import { pickPalette, type ShellDef } from "./Shells";
import { EMBER, TAIL, flashId, spriteAt, GOLD } from "./Sprites";
import { Sky } from "./Sky";
import { reflect } from "./Water";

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

export interface LaunchOpts {
  // Inclinacao do tubo em radianos, positivo para a direita. A altura de estouro continua a pedida.
  lean?: number;
  // Altura da boca do tubo, para tiros que saem do alto do cenario e nao do chao.
  y0?: number;
  // Calibre minimo aceito, para tubos pequenos.
  minInch?: number;
}

export class Engine {
  readonly cam: Camera = { cx: 0, hy: 0, f: 1, camY: CAM_HEIGHT, k: 1 };
  W = 0;
  H = 0;
  timeScale = 1;
  // Quanto mais longe o observador, maior a distancia real de tudo, mas a altitude das bombas continua a mesma.
  dist = 1;
  onTick?: (dt: number) => void;
  onInfo?: (text: string) => void;

  private ctx: CanvasRenderingContext2D;
  private back = document.createElement("canvas");
  private front = document.createElement("canvas");
  private avg = 1 / 60;
  private particles: Particles;
  private shells: Shell[] = [];
  private flashes: Flash[] = [];
  private timers: Timer[] = [];
  private ridge = new Float32Array(0);
  readonly ground: GroundFx;
  private time = 0;
  private simTime = 0;
  private dtScaled = 0;
  private sky = new Sky();
  private last = 0;
  private dpr = 1;
  private calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private canvas: HTMLCanvasElement, private sfx: Sfx) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.particles = new Particles(14000, {
      crackle: (x, y, z) => this.sfx.click(this.pan(x, z), Math.hypot(x, y, z)),
      split: (x, y, z) => this.sfx.pop(this.pan(x, z), Math.hypot(x, y, z)),
    });
    this.ground = new GroundFx(this, this.particles, this.sfx);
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
    return clamp(Math.min(byHeight, byWidth) * this.dist, MIN_INCH, MAX_INCH);
  }

  pan(x: number, z: number) {
    return (x / Math.max(1, z)) * 1.6;
  }

  private resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    for (const c of [this.canvas, this.back, this.front]) {
      c.width = Math.round(this.W * this.dpr);
      c.height = Math.round(this.H * this.dpr);
    }
    this.canvas.style.width = `${this.W}px`;
    this.canvas.style.height = `${this.H}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // O horizonte sobe para sobrar lago na tela, mas a escala continua a de quando ele ficava em 88%.
    const hy = this.H * 0.72;
    const s0 = Math.min((this.H * 0.88 * 0.97) / 300, this.W / 250);
    this.cam.hy = hy;
    this.cam.cx = this.W / 2;
    this.cam.f = s0 * REF_Z;
    this.cam.k = clamp(this.H / 800, 0.7, 1.5);
    this.paintScenery();
  }

  // Ceu, estrelas e relevo nao mudam. Sao pintados uma vez e so copiados a cada quadro.
  private paintScenery() {
    const { W, H, dpr } = this;
    const hy = this.cam.hy;
    const k = this.cam.k;

    const b = this.back.getContext("2d")!;
    b.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = b.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, "#02040a");
    sky.addColorStop(0.65, "#060a16");
    sky.addColorStop(1, "#0e1626");
    b.fillStyle = sky;
    b.fillRect(0, 0, W, hy);
    const water = b.createLinearGradient(0, hy, 0, H);
    water.addColorStop(0, "#080e1a");
    water.addColorStop(1, "#02040a");
    b.fillStyle = water;
    b.fillRect(0, hy, W, H - hy);
    this.sky.resize(W, hy);

    const f = this.front.getContext("2d")!;
    f.setTransform(dpr, 0, 0, dpr, 0, 0);
    f.clearRect(0, 0, W, H);
    f.fillStyle = "#020308";
    f.beginPath();
    f.moveTo(0, hy);
    this.ridge = new Float32Array(Math.floor((W + 6) / 6) + 1);
    for (let x = 0, i = 0; x <= W + 6; x += 6, i++) {
      const h = 7 + 5 * Math.sin(x * 0.006 + 1.3) + 3 * Math.sin(x * 0.017 + 0.4) + 2 * Math.sin(x * 0.041) + Math.random() * 2.5;
      this.ridge[i] = h * k;
      f.lineTo(x, hy - h * k);
    }
    f.lineTo(W, hy);
    f.closePath();
    f.fill();
    f.fillStyle = "rgba(255, 214, 150, 0.55)";
    for (let i = 0; i < 16; i++) f.fillRect(Math.random() * W, hy - rand(0.5, 3.5) * k, 1.3, 1.3);
  }

  // Coloca o ponto da tela no plano de referencia, em metros.
  private world(sx: number, sy: number) {
    const p = this.cam.f / REF_Z;
    return { x: (sx - this.cam.cx) / p, y: this.cam.camY + (this.cam.hy - sy) / p };
  }

  // Altura em metros do topo do relevo na lateral X e profundidade Z, ja um pouco abaixo da crista.
  // Efeitos de solo nascem ali, para a base ficar atras do relevo em vez de sumir por inteiro.
  groundY(X: number, Z: number) {
    const p = this.cam.f / Z;
    const at = clamp((this.cam.cx + X * p) / 6, 0, this.ridge.length - 1.001);
    const i = Math.floor(at);
    const px = this.ridge[i] + (this.ridge[i + 1] - this.ridge[i]) * (at - i);
    return this.cam.camY + (px - 1.5) / p;
  }

  flash(x: number, y: number, z: number, hue: number, rad: number, power: number, life = 0.1) {
    this.flashes.push({ x, y, z, hue, life, max: life, rad, power });
  }

  fireAt(sx: number, sy: number, def: ShellDef, o?: { inch: number; pal: [number, number] | null }) {
    const w = this.world(sx, sy);
    this.launch(w.x, REF_Z, o?.inch ? o.inch * INCH_ALT : w.y * this.dist, def, o?.pal ?? undefined);
  }

  launch(nominalX: number, nominalZ: number, burstAlt: number, def: ShellDef, pal = pickPalette(def), o: LaunchOpts = {}) {
    const minInch = o.minInch ?? MIN_INCH;
    const X = nominalX * this.dist;
    const Z = nominalZ * this.dist;
    const y0 = (o.y0 ?? 0) * this.dist;
    const inch = clamp(burstAlt / INCH_ALT, minInch, this.maxInch);
    const alt = Math.max(burstAlt, INCH_ALT * minInch);
    const v0 = launchSpeed(alt, SHELL_DRAG);
    const tilt = 0.03;
    // A componente vertical e a que leva ao apogeu pedido, entao inclinar so soma velocidade lateral.
    const lean = Math.tan(clamp(o.lean ?? 0, -0.6, 0.6));
    this.shells.push({
      x: X, y: y0, z: Z,
      vx: v0 * (lean + rand(-tilt, tilt)), vy: v0, vz: v0 * rand(-tilt, tilt),
      t: 0, fuse: apexTime(v0, SHELL_DRAG) * rand(0.97, 1.02), tail: 0,
      inch, def, pal,
    });
    this.flashes.push({ x: X, y: y0 + 3, z: Z, hue: 30, life: 0.1, max: 0.1, rad: 3 + inch * 1.2, power: 0.45 });
    this.sfx.mortar(this.pan(X, Z), Math.hypot(X, y0, Z), inch);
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
    for (const fl of s.def.flash ?? [{ life: 0.55, power: 0.3 + s.inch / 30, rad: 1.5 }]) {
      this.flashes.push({ x: s.x, y: s.y, z: s.z, hue, life: fl.life, max: fl.life, rad: R * fl.rad, power: fl.power });
    }

    const dist = Math.hypot(s.x, s.y, s.z);
    this.sfx.burst(this.pan(s.x, s.z), dist, s.inch, s.def.id);
    this.sfx.sizzle(this.pan(s.x, s.z), dist, s.inch, s.def.id);
    this.sfx.whistle(this.pan(s.x, s.z), dist, s.inch, s.def.id);
    this.onInfo?.(`${Math.round(s.inch)} in ${s.def.name} · ${Math.round(s.y)} m · sound in ${(dist / SOUND_SPEED).toFixed(1)} s`);
  }

  frame = (now: number) => {
    const real = Math.min(0.033, (now - this.last) / 1000 || 0);
    this.last = now;
    this.time += real;
    this.avg = this.avg * 0.95 + real * 0.05;
    const q = this.particles.quality;
    this.particles.quality = this.avg > 0.021 ? Math.max(0.35, q - 0.01) : this.avg < 0.0175 ? Math.min(1, q + 0.004) : q;
    this.dtScaled = real * this.timeScale;
    this.simTime += this.dtScaled;
    this.step(real * this.timeScale);
    this.draw();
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

    const dtA = dt * ASCENT_SPEEDUP;
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.t += dtA;
      const drag = SHELL_DRAG * Math.sqrt(s.vx * s.vx + s.vy * s.vy + s.vz * s.vz);
      s.vx -= s.vx * drag * dtA;
      s.vy -= s.vy * drag * dtA + G * dtA;
      s.vz -= s.vz * drag * dtA;
      s.x += s.vx * dtA;
      s.y += s.vy * dtA;
      s.z += s.vz * dtA;

      // A faixa de faiscas que o casco deixa pela carga de elevacao e pelo pavio.
      s.tail += dtA;
      while (s.tail >= 0.04 && !this.particles.crowded) {
        s.tail -= 0.04;
        this.particles.ember(s.x, s.y, s.z, s.vx * 0.04 + rand(-2.2, 2.2), s.vy * 0.04 + rand(-2.2, 2.2), s.vz * 0.04 + rand(-2.2, 2.2), rand(0.3, 0.7), 0.42, 0.2, TAIL, EMBER);
      }
      if (s.t >= s.fuse) {
        this.shells.splice(i, 1);
        this.explode(s);
      }
    }

    this.ground.update(dt);
    this.particles.update(dt);
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= dt;
      if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
    }
  }

  private draw() {
    const { ctx, cam, W, H } = this;

    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(this.back, 0, 0, W, H);
    this.sky.draw(ctx, this.simTime, this.dtScaled, this.calm);

    ctx.globalCompositeOperation = "lighter";
    const gain = this.calm ? 0.35 : 1;
    for (const f of this.flashes) {
      const p = cam.f / f.z;
      const r = f.rad * p;
      const u = f.life / f.max;
      ctx.globalAlpha = Math.min(1, f.power * u * u * 0.3 * gain);
      ctx.drawImage(spriteAt(flashId(f.hue)), cam.cx + f.x * p - r, cam.hy - (f.y - cam.camY) * p - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;

    this.particles.draw(ctx, cam, this.time, this.calm);
    for (const s of this.shells) {
      const p = cam.f / s.z;
      const d = 3.2 * cam.k * (REF_Z / s.z);
      ctx.globalAlpha = 0.7;
      ctx.drawImage(spriteAt(GOLD), cam.cx + s.x * p - d / 2, cam.hy - (s.y - cam.camY) * p - d / 2, d, d);
    }
    ctx.globalAlpha = 1;

    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(this.front, 0, 0, W, H);
    reflect(ctx, this.canvas, W, H, cam.hy, this.dpr, this.time, this.calm, this.particles.quality > 0.7 ? 3 : 6);
  }
}
