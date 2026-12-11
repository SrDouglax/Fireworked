import { FLAG_CRACKLE, FLAG_EMBER, FLAG_SPLIT, type Particles } from "./Particles";
import { EMBER, GOLD, colorOf } from "./Sprites";
import { rand, speedForRadius } from "../physics";

export type ShellId = "peony" | "mum" | "ring" | "heart" | "willow" | "palm" | "crossette" | "crackle" | "strobe" | "change" | "pistil" | "brocade" | "dahlia" | "horsetail" | "whistle" | "salute";

export interface BurstContext {
  p: Particles;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  inch: number;
  R: number;
  hue: number;
  hue2: number;
}

export interface ShellDef {
  id: ShellId;
  name: string;
  dot: string;
  weight: number;
  blurb: string;
  // Segundos de previa no cartao antes de repetir. Padrao 4,2, para as de queima longa.
  hold?: number;
  // Claroes proprios do estouro, com o raio em multiplos do raio da esfera. Sem isto vale o clarao suave padrao.
  flash?: { life: number; power: number; rad: number }[];
  burst(c: BurstContext): void;
}

// Pares de cores de composicoes reais. Estroncio, bario, cobre, sodio, calcio, magnesio.
export const PALETTES: [number, number][] = [
  [352, 42],
  [135, 185],
  [215, 285],
  [44, 20],
  [-1, 215],
  [28, 350],
  [285, 330],
  [180, 135],
];

const unit = () => {
  const z = Math.random() * 2 - 1;
  const a = Math.random() * Math.PI * 2;
  const m = Math.sqrt(1 - z * z);
  return [Math.cos(a) * m, z, Math.sin(a) * m] as const;
};

function basis() {
  const [nx, ny, nz] = unit();
  let ax = -nz, az = nx;
  const al = Math.hypot(ax, az) || 1;
  ax /= al;
  az /= al;
  const bx = ny * az, by = nz * ax - nx * az, bz = -ny * ax;
  return { a: [ax, 0, az], b: [bx, by, bz] } as const;
}

interface StarOpts {
  k: number;
  speed: number;
  life: [number, number];
  size: number;
  c0: number;
  c1?: number;
  flags?: number;
  emit?: number;
  tail?: number;
  strobe?: [number, number];
  splitAt?: number;
  // Segunda cor da estrela e a fatia da vida, entre as duas, em que a troca acontece.
  shift?: number;
  shiftFrac?: [number, number];
}

function star(c: BurstContext, dx: number, dy: number, dz: number, o: StarOpts) {
  const s = o.speed * rand(0.94, 1.06);
  const life = rand(o.life[0], o.life[1]);
  const fr = o.shiftFrac ?? [0.26, 0.38];
  c.p.spawn({
    x: c.x, y: c.y, z: c.z,
    vx: c.vx + dx * s, vy: c.vy + dy * s, vz: c.vz + dz * s,
    life,
    size: o.size * rand(0.85, 1.15),
    k: o.k * rand(0.93, 1.07),
    c0: o.c0,
    c1: o.c1 ?? EMBER,
    flags: o.flags,
    emit: o.emit,
    tail: o.tail,
    splitAt: o.splitAt,
    strobe: o.strobe ? rand(o.strobe[0], o.strobe[1]) : 0,
    shift: o.shift,
    shiftAt: life * (1 - rand(fr[0], fr[1])),
  });
}

const starCount = (inch: number, per: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(inch * per)));

function sphere(c: BurstContext, n: number, R: number, o: Omit<StarOpts, "speed" | "c0"> & { second?: number; hue?: number }) {
  const speed = speedForRadius(o.k, R);
  for (let i = 0; i < n; i++) {
    const [dx, dy, dz] = unit();
    const hue = o.second !== undefined && Math.random() < 0.28 ? o.second : o.hue ?? c.hue;
    star(c, dx, dy, dz, { ...o, speed, c0: colorOf(hue) });
  }
}

export const SHELLS: ShellDef[] = [
  {
    id: "peony", name: "Peony", dot: "hsl(335 90% 66%)", weight: 3, blurb: "A clean sphere of bright stars with no tails.",
    burst(c) {
      sphere(c, starCount(c.inch, 26, 70, 260), c.R, { k: 0.03, life: [2.3, 3.1], size: 1.6, second: c.hue2 });
      if (c.inch >= 5 && Math.random() < 0.45) {
        sphere(c, starCount(c.inch, 9, 24, 80), c.R * 0.45, { k: 0.03, life: [2.0, 2.6], size: 1.5, second: undefined });
      }
    },
  },
  {
    id: "mum", name: "Mum", dot: "hsl(48 100% 62%)", weight: 3, blurb: "A sphere of stars that leave sparkling tails.",
    burst(c) {
      sphere(c, starCount(c.inch, 20, 60, 200), c.R, { k: 0.032, life: [2.4, 3.2], size: 1.7, emit: 0.045, tail: 0, second: c.hue2 });
    },
  },
  {
    id: "ring", name: "Ring", dot: "hsl(190 90% 62%)", weight: 2, blurb: "Stars in a single plane, seen as a tilted ring.",
    burst(c) {
      const { a, b } = basis();
      const speed = speedForRadius(0.03, c.R);
      const n = starCount(c.inch, 9, 36, 90);
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2 + rand(-0.02, 0.02);
        const ca = Math.cos(t), sa = Math.sin(t);
        star(c, a[0] * ca + b[0] * sa, a[1] * ca + b[1] * sa, a[2] * ca + b[2] * sa, { k: 0.03, speed, life: [2.3, 2.8], size: 1.7, c0: colorOf(c.hue) });
      }
      if (c.inch >= 5) {
        for (let i = 0; i < n / 2; i++) {
          const t = (i / (n / 2)) * Math.PI * 2;
          const ca = Math.cos(t), sa = Math.sin(t);
          star(c, a[0] * ca + b[0] * sa, a[1] * ca + b[1] * sa, a[2] * ca + b[2] * sa, { k: 0.03, speed: speed * 0.55, life: [2.1, 2.5], size: 1.5, c0: colorOf(c.hue2) });
        }
      }
    },
  },
  {
    id: "heart", name: "Heart", dot: "hsl(350 92% 60%)", weight: 0.7, blurb: "A shaped shell that holds a heart for a moment.",
    burst(c) {
      const k = 0.04;
      const speed = speedForRadius(k, c.R);
      const yaw = rand(-0.5, 0.5);
      const ex = Math.cos(yaw), ez = Math.sin(yaw);
      const n = starCount(c.inch, 12, 48, 110);
      const pink = colorOf(Math.random() < 0.5 ? 350 : 330);
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const hx = (16 * Math.sin(t) ** 3) / 17;
        const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
        star(c, hx * ex, hy, hx * ez, { k, speed, life: [2.5, 2.9], size: 1.8, c0: pink, flags: 0 });
      }
    },
  },
  {
    id: "willow", name: "Willow", dot: "hsl(40 95% 58%)", weight: 2, blurb: "Slow golden stars with long tails that droop.", hold: 5.4,
    burst(c) {
      sphere(c, starCount(c.inch, 13, 50, 150), c.R * 0.8, { k: 0.04, life: [4.2, 5.4], size: 1.8, emit: 0.03, tail: 1, second: undefined });
    },
  },
  {
    id: "palm", name: "Palm", dot: "hsl(140 70% 56%)", weight: 2, blurb: "A few heavy comets that arch like palm fronds.",
    burst(c) {
      const arms = Math.round(rand(6, 9));
      const speed = speedForRadius(0.02, c.R * 1.05);
      const off = Math.random() * Math.PI;
      for (let i = 0; i < arms; i++) {
        const a = off + (i / arms) * Math.PI * 2 + rand(-0.12, 0.12);
        const up = rand(0.12, 0.7);
        const m = Math.sqrt(1 - up * up);
        for (let j = 0; j < 2; j++) {
          star(c, Math.cos(a) * m, up, Math.sin(a) * m, {
            k: 0.02, speed: speed * (j === 0 ? 1 : 0.8), life: [3.0, 3.5], size: 3.1, c0: colorOf(c.hue), emit: 0.02, tail: 2,
          });
        }
      }
    },
  },
  {
    id: "crossette", name: "Crossette", dot: "hsl(275 85% 68%)", weight: 2, blurb: "Big stars that split into four crosses mid air.",
    burst(c) {
      const n = starCount(c.inch, 1.6, 8, 18);
      sphere(c, n, c.R * 0.7, { k: 0.025, life: [2.4, 2.5], size: 2.6, flags: FLAG_SPLIT, splitAt: 1.25, emit: 0.04, tail: 2, second: c.hue2 });
    },
  },
  {
    id: "crackle", name: "Crackle", dot: "hsl(0 0% 96%)", weight: 2, blurb: "Stars that burn out with a sharp pop.",
    burst(c) {
      sphere(c, starCount(c.inch, 20, 70, 200), c.R, { k: 0.03, life: [1.8, 2.7], size: 1.6, flags: FLAG_CRACKLE, second: undefined });
    },
  },
  {
    id: "strobe", name: "Strobe", dot: "hsl(55 40% 90%)", weight: 1.4, blurb: "Stars that blink as they fall.",
    burst(c) {
      sphere(c, starCount(c.inch, 18, 60, 170), c.R, { k: 0.03, life: [3.0, 4.2], size: 1.7, strobe: [0.16, 0.34], second: undefined });
    },
  },
  {
    id: "change", name: "Color change", dot: "hsl(150 70% 58%)", weight: 2, blurb: "Stars that switch color halfway through the burn.",
    burst(c) {
      sphere(c, starCount(c.inch, 24, 70, 240), c.R, { k: 0.03, life: [3.2, 4.0], size: 1.6, shift: colorOf(c.hue2) });
    },
  },
  {
    id: "pistil", name: "Pistil", dot: "hsl(8 85% 60%)", weight: 2, blurb: "A sphere with a smaller core in a second color.",
    burst(c) {
      sphere(c, starCount(c.inch, 18, 56, 170), c.R, { k: 0.03, life: [2.6, 3.3], size: 1.6, second: undefined });
      sphere(c, starCount(c.inch, 7, 22, 62), c.R * 0.4, { k: 0.03, life: [2.1, 2.7], size: 1.6, hue: c.hue2 });
    },
  },
  {
    id: "brocade", name: "Brocade", dot: "hsl(32 100% 54%)", weight: 1.2, blurb: "Dense golden tails that hang and fall like hair.", hold: 7.2,
    burst(c) {
      sphere(c, starCount(c.inch, 10, 36, 90), c.R * 0.9, { k: 0.055, life: [5.6, 7.0], size: 2.0, emit: 0.034, tail: 3, second: undefined });
    },
  },
  {
    id: "dahlia", name: "Dahlia", dot: "hsl(300 80% 68%)", weight: 1, blurb: "A few large comets that open in petals.",
    burst(c) {
      const petals = Math.round(Math.min(12, Math.max(7, c.inch * 1.7)));
      const k = 0.03;
      const speed = speedForRadius(k, c.R * 0.9);
      const off = Math.random() * Math.PI * 2;
      for (let i = 0; i < petals; i++) {
        // Direcoes espalhadas por igual na esfera (espiral de Fibonacci). Cada petala e um leque curto de tres estrelas.
        const y = 1 - (2 * (i + 0.5)) / petals;
        const r = Math.sqrt(1 - y * y);
        const a = off + i * 2.39996;
        const dx = Math.cos(a) * r, dy = y, dz = Math.sin(a) * r;
        const [rx, ry, rz] = unit();
        const dot = rx * dx + ry * dy + rz * dz;
        let tx = rx - dot * dx, ty = ry - dot * dy, tz = rz - dot * dz;
        const tl = Math.hypot(tx, ty, tz) || 1;
        tx /= tl; ty /= tl; tz /= tl;
        for (const [spread, scale] of [[-0.13, 0.9], [0, 1], [0.13, 0.9]]) {
          let ex = dx + tx * spread, ey = dy + ty * spread, ez = dz + tz * spread;
          const el = Math.hypot(ex, ey, ez);
          ex /= el; ey /= el; ez /= el;
          star(c, ex, ey, ez, { k, speed: speed * scale, life: [3.2, 3.8], size: 2.8, c0: colorOf(c.hue), emit: 0.035, tail: 1 });
        }
      }
    },
  },
  {
    id: "horsetail", name: "Horsetail", dot: "hsl(42 90% 62%)", weight: 1, blurb: "A narrow fan that climbs, then falls in long arcs.", hold: 6.6,
    burst(c) {
      const k = 0.04;
      const cone = Math.cos(0.7);
      const n = starCount(c.inch, 8, 28, 70);
      for (let i = 0; i < n; i++) {
        const cy = rand(cone, 1);
        const sy = Math.sqrt(1 - cy * cy);
        const a = Math.random() * Math.PI * 2;
        star(c, Math.cos(a) * sy, cy, Math.sin(a) * sy, {
          k, speed: speedForRadius(k, c.R * rand(0.75, 1.3)), life: [4.8, 6.0], size: 2.0, c0: colorOf(c.hue), emit: 0.04, tail: 3,
        });
      }
    },
  },
  {
    id: "whistle", name: "Whistle", dot: "hsl(190 25% 88%)", weight: 1, blurb: "Fast stars that shriek as they fly.",
    burst(c) {
      sphere(c, starCount(c.inch, 4, 14, 40), c.R * 0.95, { k: 0.05, life: [1.6, 2.4], size: 1.8, emit: 0.05, tail: 0, second: undefined });
    },
  },
  {
    id: "salute", name: "Salute", dot: "hsl(48 40% 94%)", weight: 0.7, blurb: "A blinding flash and a hard bang, with barely a spark.", hold: 2.4,
    flash: [{ life: 0.14, power: 1.8, rad: 2.2 }, { life: 0.09, power: 8, rad: 0.7 }],
    burst(c) {
      sphere(c, starCount(c.inch, 2.5, 10, 26), c.R * 0.3, { k: 0.1, life: [0.35, 0.85], size: 1.4, flags: FLAG_EMBER, c1: GOLD, second: undefined });
    },
  },
];

export const SHELL_BY_ID = Object.fromEntries(SHELLS.map((s) => [s.id, s])) as Record<ShellId, ShellDef>;

export function pickShell(): ShellDef {
  const total = SHELLS.reduce((t, s) => t + s.weight, 0);
  let r = Math.random() * total;
  for (const s of SHELLS) {
    r -= s.weight;
    if (r <= 0) return s;
  }
  return SHELLS[0];
}

// Pares de alto contraste, usados na troca de cor e no pistilo. Vermelho e verde, prata e dourado, azul e dourado.
const CONTRASTS: [number, number][] = [
  [352, 135],
  [-1, 44],
  [215, 44],
  [285, 135],
  [135, 352],
  [352, 55],
];

export function pickPalette(def: ShellDef): [number, number] {
  if (def.id === "change" || def.id === "pistil") return CONTRASTS[Math.floor(Math.random() * CONTRASTS.length)];
  if (def.id === "willow") return [40, 30];
  if (def.id === "brocade") return [36, 28];
  if (def.id === "horsetail") return Math.random() < 0.5 ? [40, 30] : [-1, 44];
  if (def.id === "strobe" || def.id === "crackle" || def.id === "whistle" || def.id === "salute") return [-1, 44];
  if (def.id === "heart") return [350, 330];
  return PALETTES[Math.floor(Math.random() * PALETTES.length)];
}

export const RANDOM_BLURB = "Any shell, picked for you each time.";
