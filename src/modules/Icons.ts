import type { ShellId } from "./Shells";

// Miniaturas do formato de cada bomba, desenhadas por formulas. Usam a cor do chip via currentColor.
const C = 14;
const f = (n: number) => n.toFixed(1);
const dot = (x: number, y: number, r = 1.25, o = 1) => `<circle cx="${f(x)}" cy="${f(y)}" r="${r}" fill="currentColor" opacity="${o}"/>`;
const line = (x1: number, y1: number, x2: number, y2: number, w = 1.4, o = 1) =>
  `<path d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
const polar = (cx: number, cy: number, a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
const around = (n: number, fn: (a: number, i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn((i / n) * Math.PI * 2 - Math.PI / 2, i)).join("");

const shapes: Record<ShellId | "random", () => string> = {
  peony: () => around(14, (a) => dot(...polar(C, C, a, 9.5), 1.3)) + dot(C, C, 1.1, 0.7),

  mum: () =>
    around(12, (a, i) => {
      const [x1, y1] = polar(C, C, a, 4.2);
      const [x2, y2] = polar(C, C, a, i % 2 ? 9 : 10.4);
      return line(x1, y1, x2, y2, 1.5) + dot(x2, y2, 1.1);
    }),

  ring: () => {
    const tilt = -0.5;
    return around(14, (a) => {
      const ex = Math.cos(a) * 10.5, ey = Math.sin(a) * 4.2;
      return dot(C + ex * Math.cos(tilt) - ey * Math.sin(tilt), C + ex * Math.sin(tilt) + ey * Math.cos(tilt), 1.3);
    });
  },

  heart: () =>
    around(18, (_, i) => {
      const t = (i / 18) * Math.PI * 2;
      const x = 16 * Math.sin(t) ** 3;
      const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      return dot(C + x * 0.6, C + 0.5 - y * 0.6, 1.2);
    }),

  willow: () =>
    Array.from({ length: 9 }, (_, i) => {
      const k = i - 4;
      const ex = C + k * 3, ey = 20 + Math.abs(k) * 0.9;
      return `<path d="M${C} 6Q${f(C + k * 2)} 4 ${f(ex)} ${f(ey)}" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="${0.55 + 0.45 * (1 - Math.abs(k) / 5)}"/>`;
    }).join("") + dot(C, 6, 1.4),

  palm: () =>
    Array.from({ length: 6 }, (_, i) => {
      const k = i - 2.5;
      const ex = C + k * 4.6, ey = 21 + Math.abs(k) * 0.8;
      return `<path d="M${C} 14Q${f(C + k * 3)} 3 ${f(ex)} ${f(ey)}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>` + dot(ex, ey, 1.6);
    }).join(""),

  crossette: () =>
    around(5, (a) => {
      const [x, y] = polar(C, C, a, 8);
      return line(C, C, ...polar(C, C, a, 4.5), 1.2, 0.8) + line(x - 2.2, y, x + 2.2, y, 1.4) + line(x, y - 2.2, x, y + 2.2, 1.4);
    }),

  crackle: () =>
    around(8, (a, i) => dot(...polar(C, C, a, i % 2 ? 6 : 9.5), 1.1)) +
    [[7, 8], [21, 8], [20, 20], [8, 21]].map(([x, y]) => line(x - 1.8, y, x + 1.8, y, 1.2) + line(x, y - 1.8, x, y + 1.8, 1.2)).join(""),

  strobe: () => {
    const pts = [[14, 5], [8, 8], [20, 7], [5, 14], [14, 14], [23, 13], [9, 20], [19, 20], [14, 23], [11, 11], [18, 11], [6, 23]];
    return pts.map(([x, y], i) => dot(x, y, i % 3 === 0 ? 1.7 : 1.2, [1, 0.35, 0.7, 0.2][i % 4])).join("");
  },

  change: () =>
    around(8, (a) => dot(...polar(C, C, a, 4.6), 1.2)) +
    around(14, (a, i) => line(...polar(C, C, a, 7.4), ...polar(C, C, a, i % 2 ? 9.2 : 10.6), 1.3, 0.5)) +
    dot(C, C, 1.4),

  pistil: () => around(14, (a) => dot(...polar(C, C, a, 10), 1.2, 0.6)) + around(6, (a) => dot(...polar(C, C, a, 4.2), 1.5)) + dot(C, C, 1.6),

  brocade: () =>
    Array.from({ length: 13 }, (_, i) => {
      const k = i - 6;
      const ex = C + k * 2.2, ey = 21 + Math.abs(k) * 0.9;
      const o = 0.5 + 0.5 * (1 - Math.abs(k) / 7);
      return `<path d="M${C} 5Q${f(C + k * 1.7)} 3 ${f(ex)} ${f(ey)}" stroke="currentColor" stroke-width="1" stroke-linecap="round" fill="none" opacity="${o}"/>` + dot(ex, ey, 0.9, o);
    }).join("") + dot(C, 5, 1.5),

  dahlia: () =>
    around(6, (a) => {
      const tip = (d: number, r: number) => polar(C, C, a + d, r);
      return line(...tip(-0.2, 4), ...tip(-0.24, 8.6), 1.4) + line(...tip(0, 4), ...tip(0, 10.4), 1.4) + line(...tip(0.2, 4), ...tip(0.24, 8.6), 1.4) + dot(...tip(0, 10.4), 1.3);
    }),

  horsetail: () =>
    Array.from({ length: 7 }, (_, i) => {
      const k = i - 3;
      const ex = C + k * 3.7, ey = 15 + Math.abs(k) * 1.6;
      return `<path d="M${C} 23Q${f(C + k * 2.2)} 0 ${f(ex)} ${f(ey)}" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="${0.6 + 0.4 * (1 - Math.abs(k) / 4)}"/>` + dot(ex, ey, 1.2);
    }).join(""),

  whistle: () =>
    around(6, (a) => {
      const pts = Array.from({ length: 9 }, (_, j) => {
        const r = 3 + j * 0.95;
        const w = Math.sin(j * 1.9) * (0.5 + j * 0.16);
        return [C + Math.cos(a) * r - Math.sin(a) * w, C + Math.sin(a) * r + Math.cos(a) * w] as const;
      });
      return `<path d="M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity="0.8"/>` + dot(...pts[8], 1.4);
    }),

  salute: () =>
    around(10, (a, i) => line(...polar(C, C, a, 3.2), ...polar(C, C, a, i % 2 ? 8 : 11), i % 2 ? 1.6 : 2.2)) + dot(C, C, 2.4) + dot(5, 6, 0.9, 0.7) + dot(23, 22, 0.9, 0.7),

  random: () =>
    around(6, (a) => line(...polar(9, 10, a, 2), ...polar(9, 10, a, 5.5), 1.3)) +
    around(8, (a) => dot(...polar(19, 10, a, 4.2), 1)) +
    dot(10, 21, 1.3) + dot(15, 22, 1.1) + dot(20, 20, 1.3) + dot(15, 18, 1),
};

export function miniature(id: ShellId | "random"): string {
  return `<svg viewBox="0 0 28 28" width="24" height="24" aria-hidden="true">${shapes[id]()}</svg>`;
}
