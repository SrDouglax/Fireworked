import { G, REF_Z, rand } from "../physics";
import { EMBER, GOLD, WHITE, spriteAt, strokeStyle } from "./Sprites";

export const FLAG_SPLIT = 1;
export const FLAG_CRACKLE = 2;
export const FLAG_EMBER = 4;
// Mantem o brilho cheio ate o fim da vida. Para estrelas cuja morte e acompanhada por outro evento.
export const FLAG_HOLD = 8;

export interface Camera {
  cx: number;
  hy: number;
  f: number;
  camY: number;
  k: number;
}

export interface StarSpawn {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  size: number;
  k: number;
  c0: number;
  c1: number;
  flags?: number;
  emit?: number;
  tail?: number;
  splitAt?: number;
  strobe?: number;
  // Troca de cor. Segunda cor e quanto de vida resta no instante da troca.
  shift?: number;
  shiftAt?: number;
}

export interface ParticleHooks {
  crackle(x: number, y: number, z: number): void;
  split(x: number, y: number, z: number): void;
}

// Perfis de cauda. Uma estrela solta faiscas que perdem velocidade rapido e ficam para tras.
const TAILS = [
  { life: 0.45, vary: 0.4, k: 0.2, jitter: 1.8 },
  { life: 1.2, vary: 0.9, k: 0.06, jitter: 1.1 },
  { life: 0.8, vary: 0.5, k: 0.12, jitter: 1.4 },
  // Brocado. Faiscas duradouras com muito arrasto, que ficam para tras e desenham fios.
  { life: 2.2, vary: 1.4, k: 0.18, jitter: 0.7 },
];

export class Particles {
  n = 0;
  // De 0,35 a 1. O motor baixa quando o quadro demora, e so as caudas pagam o preco.
  quality = 1;
  private x: Float32Array;
  private y: Float32Array;
  private z: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private vz: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private size: Float32Array;
  private k: Float32Array;
  private emitEvery: Float32Array;
  private emitT: Float32Array;
  private splitAt: Float32Array;
  private strobe: Float32Array;
  private seed: Float32Array;
  private shiftAt: Float32Array;
  private c0: Uint16Array;
  private c1: Uint16Array;
  private cShift: Uint16Array;
  private flags: Uint8Array;
  private tail: Uint8Array;
  private all: (Float32Array | Uint16Array | Uint8Array)[];

  constructor(readonly cap: number, private hooks: ParticleHooks) {
    const f = () => new Float32Array(cap);
    this.x = f();
    this.y = f();
    this.z = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.life = f();
    this.max = f();
    this.size = f();
    this.k = f();
    this.emitEvery = f();
    this.emitT = f();
    this.splitAt = f();
    this.strobe = f();
    this.seed = f();
    this.shiftAt = f();
    this.c0 = new Uint16Array(cap);
    this.c1 = new Uint16Array(cap);
    this.cShift = new Uint16Array(cap);
    this.flags = new Uint8Array(cap);
    this.tail = new Uint8Array(cap);
    this.all = [
      this.x, this.y, this.z, this.vx, this.vy, this.vz, this.life, this.max, this.size, this.k,
      this.emitEvery, this.emitT, this.splitAt, this.strobe, this.seed, this.shiftAt, this.c0, this.c1, this.cShift, this.flags, this.tail,
    ];
  }

  get crowded() {
    return this.n > this.cap * 0.75;
  }

  spawn(s: StarSpawn) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.x[i] = s.x;
    this.y[i] = s.y;
    this.z[i] = s.z;
    this.vx[i] = s.vx;
    this.vy[i] = s.vy;
    this.vz[i] = s.vz;
    this.life[i] = this.max[i] = s.life;
    this.size[i] = s.size;
    this.k[i] = s.k;
    this.c0[i] = s.c0;
    this.c1[i] = s.c1;
    this.flags[i] = s.flags ?? 0;
    this.emitEvery[i] = s.emit ?? 0;
    this.emitT[i] = Math.random() * (s.emit ?? 0);
    this.tail[i] = s.tail ?? 0;
    this.splitAt[i] = s.splitAt ?? 0;
    this.strobe[i] = s.strobe ?? 0;
    this.cShift[i] = s.shift ?? 0;
    this.shiftAt[i] = s.shift === undefined ? 0 : s.shiftAt ?? 0;
    this.seed[i] = Math.random();
  }

  ember(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, k: number, c0: number, c1: number) {
    if (this.n >= this.cap) return;
    const i = this.n++;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.life[i] = this.max[i] = life;
    this.size[i] = size;
    this.k[i] = k;
    this.c0[i] = c0;
    this.c1[i] = c1;
    this.flags[i] = FLAG_EMBER;
    this.emitEvery[i] = 0;
    this.emitT[i] = 0;
    this.tail[i] = 0;
    this.splitAt[i] = 0;
    this.strobe[i] = 0;
    this.shiftAt[i] = 0;
    this.seed[i] = Math.random();
  }

  // Cor atual da estrela. Sem troca, shiftAt vale 0 e a vida restante nunca chega la.
  private hue(i: number) {
    return this.life[i] > this.shiftAt[i] ? this.c0[i] : this.cShift[i];
  }

  private kill(i: number) {
    const last = --this.n;
    if (i === last) return;
    for (const a of this.all) a[i] = a[last];
  }

  update(dt: number) {
    for (let i = this.n - 1; i >= 0; i--) {
      const life = this.life[i] - dt;
      const flags = this.flags[i];
      if (life <= 0) {
        if (flags & FLAG_CRACKLE) this.crackle(i);
        this.kill(i);
        continue;
      }
      if (flags & FLAG_SPLIT && life <= this.splitAt[i]) {
        this.split(i);
        this.kill(i);
        continue;
      }
      this.life[i] = life;

      // Arrasto quadratico no ar parado, mais gravidade.
      const drag = this.k[i] * Math.sqrt(this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i] + this.vz[i] * this.vz[i]);
      this.vx[i] -= this.vx[i] * drag * dt;
      this.vy[i] -= this.vy[i] * drag * dt + G * dt;
      this.vz[i] -= this.vz[i] * drag * dt;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;

      const every = this.emitEvery[i];
      if (every > 0 && !this.crowded) {
        const step = every / this.quality;
        let t = this.emitT[i] + dt;
        const prof = TAILS[this.tail[i]];
        while (t >= step) {
          t -= step;
          this.ember(
            this.x[i], this.y[i], this.z[i],
            this.vx[i] * 0.25 + rand(-prof.jitter, prof.jitter),
            this.vy[i] * 0.25 + rand(-prof.jitter, prof.jitter),
            this.vz[i] * 0.25 + rand(-prof.jitter, prof.jitter),
            prof.life + Math.random() * prof.vary,
            this.size[i] * 0.55,
            prof.k,
            this.hue(i),
            EMBER
          );
        }
        this.emitT[i] = t;
      }
    }
  }

  // A estrela estala ao fim da queima, como nas bombas de crackle.
  private crackle(i: number) {
    const x = this.x[i], y = this.y[i], z = this.z[i];
    this.ember(x, y, z, 0, 0, 0, 0.07, 3.4, 4, WHITE, WHITE);
    for (let j = 0; j < 3; j++) {
      this.ember(x, y, z, rand(-14, 14), rand(-14, 14), rand(-14, 14), rand(0.25, 0.6), 0.9, 2, WHITE, GOLD);
    }
    this.hooks.crackle(x, y, z);
  }

  // Crossette. A carga interna divide a estrela em quatro, em cruz, perpendicular a trajetoria.
  private split(i: number) {
    const vx = this.vx[i], vy = this.vy[i], vz = this.vz[i];
    const sp = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
    const dx = vx / sp, dy = vy / sp, dz = vz / sp;
    let ax = -dz, ay = 0, az = dx;
    const al = Math.sqrt(ax * ax + az * az);
    if (al < 1e-3) ax = 1;
    else { ax /= al; az /= al; }
    const bx = dy * az - dz * ay, by = dz * ax - dx * az, bz = dx * ay - dy * ax;
    const off = Math.random() * Math.PI;
    const push = rand(26, 34);
    for (let c = 0; c < 4; c++) {
      const a = off + (c * Math.PI) / 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      this.spawn({
        x: this.x[i], y: this.y[i], z: this.z[i],
        vx: vx * 0.45 + (ax * ca + bx * sa) * push,
        vy: vy * 0.45 + (ay * ca + by * sa) * push,
        vz: vz * 0.45 + (az * ca + bz * sa) * push,
        life: rand(1.0, 1.4), size: this.size[i] * 0.8, k: 0.05,
        c0: this.hue(i), c1: EMBER, emit: 0.05, tail: 2,
      });
    }
    this.hooks.split(this.x[i], this.y[i], this.z[i]);
  }

  // As riscas saem agrupadas por cor, alfa e espessura, e cada grupo vira um unico stroke.
  // Chamar stroke por estrela era o gargalo.
  private buckets = new Map<number, Bucket>();
  private used: Bucket[] = [];

  private seg(id: number, level: number, wl: number, x0: number, y0: number, x1: number, y1: number) {
    const key = (id * 9 + level) * 4 + wl;
    let b = this.buckets.get(key);
    if (!b) {
      b = { style: strokeStyle(id, level), width: WIDTHS[wl], v: [], n: 0 };
      this.buckets.set(key, b);
    }
    if (b.n === 0) this.used.push(b);
    b.v[b.n++] = x0;
    b.v[b.n++] = y0;
    b.v[b.n++] = x1;
    b.v[b.n++] = y1;
  }

  // Cada estrela vira uma risca fina na direcao do movimento, como no obturador de uma camera,
  // com um ponto pequeno e brilhante na frente.
  draw(ctx: CanvasRenderingContext2D, cam: Camera, time: number, calm: boolean) {
    ctx.globalCompositeOperation = "lighter";
    const { cx, hy, f, camY, k: ks } = cam;
    const right = cx * 2 + 40;
    for (let i = 0; i < this.n; i++) {
      const z = this.z[i];
      if (z < 20) continue;
      const p = f / z;
      const sx = cx + this.x[i] * p;
      const sy = hy - (this.y[i] - camY) * p;
      if (sx < -40 || sx > right || sy < -40 || sy > hy + 40) continue;

      const t = this.life[i] / this.max[i];
      const age = this.max[i] - this.life[i];
      const ember = (this.flags[i] & FLAG_EMBER) !== 0;
      const burnout = ember ? t : this.flags[i] & FLAG_HOLD ? 1 : Math.min(1, this.life[i] / (0.28 * this.max[i]));
      let a = Math.min(1, age / 0.05) * burnout;
      const strobe = this.strobe[i];
      if (strobe > 0) {
        const ph = ((time + this.seed[i] * strobe) % strobe) / strobe;
        a *= calm ? 0.6 : ph < 0.16 ? 1 : 0.03;
      } else if (!calm) {
        a *= 0.86 + 0.14 * Math.sin(time * 37 + this.seed[i] * 90);
      }
      const level = Math.round(a * (ember ? 0.7 : 1) * 8);
      if (level < 1) continue;

      const w = Math.max(0.7, this.size[i] * 0.62 * ks * (REF_Z / z));
      const wl = w < 1 ? 0 : w < 1.45 ? 1 : w < 2.05 ? 2 : 3;
      const id = t > 0.36 ? this.hue(i) : this.c1[i];
      const dx = this.vx[i] * p;
      const dy = this.vy[i] * p;

      if (ember) {
        this.seg(id, level, wl, sx - dx * 0.06, sy + dy * 0.06, sx, sy);
      } else {
        const m1x = sx - dx * 0.07, m1y = sy + dy * 0.07;
        this.seg(id, Math.max(1, Math.round(level * 0.4)), wl, sx - dx * 0.17, sy + dy * 0.17, m1x, m1y);
        this.seg(id, level, wl, m1x, m1y, sx, sy);
        const d = w * 2.6;
        ctx.globalAlpha = a;
        ctx.drawImage(spriteAt(id), sx - d / 2, sy - d / 2, d, d);
      }
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = "round";
    for (const b of this.used) {
      ctx.strokeStyle = b.style;
      ctx.lineWidth = b.width;
      ctx.beginPath();
      const v = b.v;
      for (let j = 0; j < b.n; j += 4) {
        ctx.moveTo(v[j], v[j + 1]);
        ctx.lineTo(v[j + 2], v[j + 3]);
      }
      ctx.stroke();
      b.n = 0;
    }
    this.used.length = 0;
  }
}

interface Bucket {
  style: string;
  width: number;
  v: number[];
  n: number;
}

const WIDTHS = [0.8, 1.2, 1.7, 2.4];
