import { INCH_ALT, REF_Z, rand } from "../physics";
import type { Engine } from "./Engine";
import { SHELL_BY_ID, pickShell } from "./Shells";

// Calibres tipicos de um show. Os pequenos aparecem mais, os grandes sao raros.
const CALIBERS: [number, number][] = [[3, 0.16], [4, 0.22], [5, 0.2], [6, 0.24], [8, 0.14], [10, 0.04]];

function pickInch(max: number) {
  const pool = CALIBERS.filter(([i]) => i <= max);
  const total = pool.reduce((t, [, w]) => t + w, 0);
  let r = Math.random() * total;
  for (const [inch, w] of pool) {
    r -= w;
    if (r <= 0) return inch;
  }
  return pool[0]?.[0] ?? 3;
}

export class Show {
  enabled = true;
  private wait = 1.2;

  constructor(private engine: Engine) {}

  private shoot(inch: number, x?: number, z?: number, id?: string) {
    const e = this.engine;
    const def = id ? SHELL_BY_ID[id as keyof typeof SHELL_BY_ID] : pickShell();
    const depth = z ?? rand(300, 460);
    const lateral = (e.halfWidth * depth) / REF_Z;
    const X = x ?? rand(-0.85, 0.85) * lateral;
    e.launch(X, depth, inch * INCH_ALT * rand(0.92, 1.08), def);
  }

  update(dt: number) {
    if (!this.enabled) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    const e = this.engine;
    const inch = pickInch(e.maxInch);
    if (Math.random() < 0.14) {
      const x = rand(-0.6, 0.6) * e.halfWidth;
      const n = Math.round(rand(2, 4));
      for (let i = 0; i < n; i++) {
        e.schedule(i * 0.32, () => this.shoot(Math.max(3, inch - 1), x + (i - n / 2) * 22, 350));
      }
      this.wait = rand(3, 5);
    } else {
      this.shoot(inch);
      this.wait = rand(0.9, 2.6);
    }
  }

  // Encerramento. Uma saraivada de calibres variados e, no fim, a bomba maior.
  finale() {
    const e = this.engine;
    for (let i = 0; i < 20; i++) {
      e.schedule(i * 0.17 + rand(0, 0.12), () => this.shoot(pickInch(Math.min(8, e.maxInch))));
    }
    e.schedule(4.2, () => this.shoot(Math.min(10, e.maxInch), 0, 380, Math.random() < 0.5 ? "peony" : "mum"));
  }
}
