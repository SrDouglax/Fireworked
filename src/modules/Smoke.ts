import { rand } from "../physics";
import { softId, spriteAt } from "./Sprites";
import type { Camera } from "./Particles";

const CAP = 160;
const BASE = softId(215, 18, 62);

// A fumaca e quase invisivel no escuro. So aparece quando uma explosao proxima a ilumina,
// e ai ela pega a cor da bomba. Deriva com o vento por varios segundos.
export class Smoke {
  private n = 0;
  private x = new Float32Array(CAP);
  private y = new Float32Array(CAP);
  private z = new Float32Array(CAP);
  private vx = new Float32Array(CAP);
  private vy = new Float32Array(CAP);
  private vz = new Float32Array(CAP);
  private r = new Float32Array(CAP);
  private life = new Float32Array(CAP);
  private max = new Float32Array(CAP);
  private lit = new Float32Array(CAP);
  private hue = new Float32Array(CAP);
  private all = [this.x, this.y, this.z, this.vx, this.vy, this.vz, this.r, this.life, this.max, this.lit, this.hue];

  puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, life: number) {
    if (this.n >= CAP) this.kill(0);
    const i = this.n++;
    this.x[i] = x;
    this.y[i] = y;
    this.z[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.r[i] = r;
    this.life[i] = this.max[i] = life;
    this.lit[i] = 0;
    this.hue[i] = 40;
  }

  burst(x: number, y: number, z: number, inch: number) {
    const count = Math.round(6 + inch * 2);
    const spread = inch * 3.2;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.random() * 2 - 1;
      const m = Math.sqrt(1 - e * e);
      this.puff(
        x + Math.cos(a) * m * spread * Math.random(), y + e * spread * Math.random(), z + Math.sin(a) * m * spread * Math.random(),
        Math.cos(a) * m * 3.5, e * 3.5, Math.sin(a) * m * 3.5,
        rand(0.8, 1.5) * inch * 2.2, rand(16, 28)
      );
    }
  }

  // Fumaca baixa da carga de elevacao, na boca do tubo.
  muzzle(x: number, z: number, inch: number) {
    for (let i = 0; i < 4; i++) {
      this.puff(x + rand(-2, 2), rand(1, 4), z + rand(-2, 2), rand(-1.5, 1.5), rand(0.3, 1.5), rand(-1.5, 1.5), rand(0.7, 1.2) * inch * 1.6, rand(10, 16));
    }
  }

  // A luz de uma explosao cai com o quadrado da distancia e tinge a fumaca com a cor dela.
  light(x: number, y: number, z: number, hue: number, power: number, reach: number) {
    for (let i = 0; i < this.n; i++) {
      const d2 = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2 + (this.z[i] - z) ** 2;
      const w = power / (1 + d2 / (reach * reach));
      if (w < 0.02) continue;
      const total = this.lit[i] + w;
      this.hue[i] = (this.hue[i] * this.lit[i] + hue * w) / total;
      this.lit[i] = Math.min(1.2, total);
    }
  }

  private kill(i: number) {
    const last = --this.n;
    if (i === last) return;
    for (const a of this.all) a[i] = a[last];
  }

  update(dt: number, wx: number, wz: number) {
    const decay = Math.exp(-dt / 0.55);
    for (let i = this.n - 1; i >= 0; i--) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.kill(i);
        continue;
      }
      const damp = Math.exp(-dt * 0.8);
      this.vx[i] = wx + (this.vx[i] - wx) * damp;
      this.vz[i] = wz + (this.vz[i] - wz) * damp;
      this.vy[i] *= damp;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.z[i] += this.vz[i] * dt;
      this.r[i] += dt * 0.9;
      this.lit[i] *= decay;
    }
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera, calm: boolean) {
    const gain = calm ? 0.5 : 1;
    for (let i = 0; i < this.n; i++) {
      const z = this.z[i];
      if (z < 30) continue;
      const p = cam.f / z;
      const sx = cam.cx + this.x[i] * p;
      const sy = cam.hy - (this.y[i] - cam.camY) * p;
      const d = this.r[i] * 2 * p;
      const age = this.max[i] - this.life[i];
      const fade = Math.min(1, age / 1.5) * Math.min(1, this.life[i] / 6);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.07 * fade;
      ctx.drawImage(spriteAt(BASE), sx - d / 2, sy - d / 2, d, d);
      if (this.lit[i] > 0.03) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(0.5, this.lit[i] * 0.34) * fade * gain;
        ctx.drawImage(spriteAt(softId(this.hue[i], 90, 56)), sx - d / 2, sy - d / 2, d, d);
      }
    }
    ctx.globalAlpha = 1;
  }
}

