import { rand } from "../physics";

// Velocidade angular da Terra em relacao as estrelas fixas. Num show de minutos isso e quase nada,
// uns 3 px em 10 min nas estrelas mais afastadas do polo, e e assim mesmo que o ceu real se comporta.
const SIDEREAL = 7.292e-5;
const N = 190;

interface Meteor { x: number; y: number; vx: number; vy: number; t: number; life: number; len: number }

// Estrelas do fundo. Giram em torno do polo celeste no ritmo real e cintilam. A cintilacao e o que
// de fato se ve mexer, e e maior perto do horizonte, onde a luz atravessa mais atmosfera. De vez em
// quando cruza um meteoro esporadico, que no ceu escuro aparecem poucas vezes por hora.
export class Sky {
  private px = 0;
  private py = 0;
  private r = new Float32Array(N);
  private a0 = new Float32Array(N);
  private base = new Float32Array(N);
  private size = new Float32Array(N);
  private ph = new Float32Array(N * 2);
  private w = new Float32Array(N * 2);
  private hy = 0;
  private W = 0;
  private meteor: Meteor | null = null;
  private next = rand(60, 160);

  resize(W: number, hy: number) {
    this.W = W;
    this.hy = hy;
    // Perto do equador o polo fica no horizonte. Fica fora da tela, a direita.
    this.px = W * 1.35;
    this.py = hy + 40;
    for (let i = 0; i < N; i++) {
      const x = Math.random() * W;
      const y = Math.random() * hy * 0.97;
      this.r[i] = Math.hypot(x - this.px, y - this.py);
      this.a0[i] = Math.atan2(y - this.py, x - this.px);
      const bright = Math.random() < 0.08;
      this.base[i] = bright ? rand(0.55, 0.85) : rand(0.18, 0.5);
      this.size[i] = bright ? rand(1.3, 1.8) : rand(0.5, 1.1);
      this.ph[i * 2] = rand(0, 6.28);
      this.ph[i * 2 + 1] = rand(0, 6.28);
      this.w[i * 2] = rand(5, 13);
      this.w[i * 2 + 1] = rand(11, 27);
    }
  }

  draw(ctx: CanvasRenderingContext2D, t: number, dt: number, calm: boolean) {
    const ang = SIDEREAL * t;
    const hy = this.hy;
    ctx.fillStyle = "#dfe8ff";
    for (let i = 0; i < N; i++) {
      const a = this.a0[i] + ang;
      const x = this.px + Math.cos(a) * this.r[i];
      const y = this.py + Math.sin(a) * this.r[i];
      if (y > hy || y < 0 || x < 0 || x > this.W) continue;
      const low = 1 - y / hy;
      const amp = (calm ? 0.06 : 0.14) + (1 - low) * (calm ? 0.1 : 0.34);
      const s = (Math.sin(t * this.w[i * 2] + this.ph[i * 2]) + 0.6 * Math.sin(t * this.w[i * 2 + 1] + this.ph[i * 2 + 1])) / 1.6;
      ctx.globalAlpha = Math.max(0, this.base[i] * (1 + amp * s));
      const z = this.size[i];
      ctx.fillRect(x, y, z, z);
    }
    ctx.globalAlpha = 1;
    this.drawMeteor(ctx, dt, calm);
  }

  private drawMeteor(ctx: CanvasRenderingContext2D, dt: number, calm: boolean) {
    if (!this.meteor) {
      this.next -= dt;
      if (this.next > 0 || calm) return;
      const sp = rand(260, 520);
      const dir = rand(0.35, 1.1) * (Math.random() < 0.5 ? 1 : -1);
      const life = rand(0.45, 0.9);
      this.meteor = {
        x: rand(0.15, 0.85) * this.W, y: rand(0.08, 0.4) * this.hy,
        vx: Math.sin(dir) * sp, vy: Math.cos(dir) * sp * 0.6, t: 0, life, len: rand(0.08, 0.16),
      };
      this.next = rand(120, 300);
    }
    const m = this.meteor!;
    m.t += dt;
    if (m.t >= m.life) {
      this.meteor = null;
      return;
    }
    const u = m.t / m.life;
    const fade = Math.sin(Math.PI * u);
    const hx = m.x + m.vx * m.t;
    const hyy = m.y + m.vy * m.t;
    const tx = hx - m.vx * m.len;
    const ty = hyy - m.vy * m.len;
    const g = ctx.createLinearGradient(tx, ty, hx, hyy);
    g.addColorStop(0, "rgba(200,225,255,0)");
    g.addColorStop(1, `rgba(235,245,255,${0.85 * fade})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(hx, hyy);
    ctx.stroke();
  }
}
