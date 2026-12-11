import { G, INCH_ALT, MIN_TUBE_INCH, REF_Z, apexTime, clamp, launchSpeed, rand, speedForRadius } from "../physics";
import type { Sfx } from "./Audio";
import type { Engine } from "./Engine";
import { FLAG_CRACKLE, FLAG_HOLD, type Particles } from "./Particles";
import { PALETTES, type BurstContext, type ShellDef, type ShellId } from "./Shells";
import { EMBER, colorOf } from "./Sprites";

type Pal = [number, number];

export type GroundKind = "cake" | "candle";
export type CakePattern = "fanLeft" | "fanRight" | "v" | "line" | "random";

export interface GroundSpec {
  kind: GroundKind;
  // Posicao lateral como fracao da meia largura visivel na profundidade z, de -1 a 1.
  x?: number;
  z?: number;
  inch?: number;
  pattern?: CakePattern;
  pal?: Pal;
}

interface Env {
  e: Engine;
  p: Particles;
  sfx: Sfx;
}

interface Effect {
  // Devolve falso quando o efeito acabou.
  update(dt: number): boolean;
}

const MAX_LIVE = 14;
const pickOf = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

function unit(): [number, number, number] {
  const z = Math.random() * 2 - 1;
  const a = Math.random() * Math.PI * 2;
  const m = Math.sqrt(1 - z * z);
  return [Math.cos(a) * m, z, Math.sin(a) * m];
}

// Estouro de bomba pequena. Parecido com os de Shells.ts, mas com bem menos estrelas, porque um tubo
// de 1 a 3 polegadas leva uma carga pequena e uma bateria inteira dispara dezenas deles em segundos.
interface Bloom {
  base: number;
  per: number;
  k: number;
  life: [number, number];
  size: number;
  reach?: number;
  emit?: number;
  tail?: number;
  flags?: number;
  strobe?: [number, number];
}

function bloom(c: BurstContext, o: Bloom) {
  const n = Math.round(o.base + o.per * c.inch);
  const speed = speedForRadius(o.k, c.R * (o.reach ?? 1));
  for (let i = 0; i < n; i++) {
    const [dx, dy, dz] = unit();
    const s = speed * rand(0.94, 1.06);
    c.p.spawn({
      x: c.x, y: c.y, z: c.z,
      vx: c.vx + dx * s, vy: c.vy + dy * s, vz: c.vz + dz * s,
      life: rand(o.life[0], o.life[1]),
      size: o.size * rand(0.85, 1.15),
      k: o.k * rand(0.93, 1.07),
      c0: colorOf(c.hue2 !== c.hue && Math.random() < 0.28 ? c.hue2 : c.hue),
      c1: EMBER,
      flags: o.flags,
      emit: o.emit,
      tail: o.tail,
      strobe: o.strobe ? rand(o.strobe[0], o.strobe[1]) : 0,
    });
  }
}

// Abertura de uma bola de roman candle. Poucas estrelas e raio de uns 5 m.
const OPEN: Bloom = { base: 10, per: 6, k: 0.03, life: [1.0, 1.5], size: 1.3 };

const small = (id: ShellId, name: string, o: Bloom): ShellDef => ({ id, name, dot: "", weight: 0, blurb: "", burst: (c) => bloom(c, o) });

const CAKE_DEFS: ShellDef[] = [
  small("peony", "Cake peony", { base: 14, per: 10, k: 0.03, life: [1.8, 2.4], size: 1.4 }),
  small("peony", "Cake peony", { base: 14, per: 10, k: 0.03, life: [1.8, 2.4], size: 1.4 }),
  small("mum", "Cake mum", { base: 10, per: 8, k: 0.032, life: [2.0, 2.6], size: 1.5, emit: 0.06, tail: 0 }),
  small("mum", "Cake mum", { base: 10, per: 8, k: 0.032, life: [2.0, 2.6], size: 1.5, emit: 0.06, tail: 0 }),
  small("willow", "Cake willow", { base: 10, per: 5, k: 0.04, life: [3.2, 4.2], size: 1.5, reach: 0.8, emit: 0.05, tail: 1 }),
  small("crackle", "Cake crackle", { base: 14, per: 10, k: 0.03, life: [1.4, 2.2], size: 1.4, flags: FLAG_CRACKLE }),
  small("strobe", "Cake strobe", { base: 14, per: 10, k: 0.03, life: [2.2, 3.2], size: 1.5, strobe: [0.16, 0.34] }),
];

function palFor(id: ShellId, i: number, base: number, mode: number, fixed?: Pal): Pal {
  if (fixed) return fixed;
  if (id === "willow") return [40, 30];
  if (id === "crackle" || id === "strobe") return [-1, 44];
  if (mode === 0) return PALETTES[(base + i) % PALETTES.length];
  if (mode === 1) return PALETTES[base % PALETTES.length];
  return PALETTES[(base + (i % 2)) % PALETTES.length];
}

interface Tube {
  dx: number;
  lean: number;
}

const LEAN = 0.5;
const PATTERN_NAMES: Record<CakePattern, string> = { fanLeft: "fan left", fanRight: "fan right", v: "V", line: "line", random: "random" };

// Geometria dos tubos, na ordem em que disparam. O angulo e medido a partir da vertical.
function planTubes(pattern: CakePattern, n: number): Tube[] {
  const tubes: Tube[] = [];
  const f = (i: number) => (n > 1 ? i / (n - 1) : 0);
  const span = Math.min(24, 4 + n * 0.55);
  const flip = Math.random() < 0.5 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    if (pattern === "fanLeft") tubes.push({ dx: 0, lean: -LEAN * f(i) });
    else if (pattern === "fanRight") tubes.push({ dx: 0, lean: LEAN * f(i) });
    else if (pattern === "v") tubes.push({ dx: 0, lean: (i % 2 ? 1 : -1) * LEAN * (0.08 + 0.92 * f(i)) });
    else if (pattern === "line") tubes.push({ dx: flip * (f(i) - 0.5) * span, lean: rand(-0.05, 0.05) });
    else tubes.push({ dx: rand(-1, 1) * 1.5, lean: rand(-LEAN, LEAN) });
  }
  return tubes;
}

// Uma bateria de tubos. Cada tubo e uma bomba pequena, disparada em sequencia rapida.
class Cake implements Effect {
  private i = 0;
  private t = 0;
  private next = 0;

  constructor(
    private env: Env,
    private X: number,
    private Z: number,
    private plan: Tube[],
    private inch: number,
    private defs: ShellDef[],
    private gap: number,
    private base: number,
    private mode: number,
    private fixed?: Pal
  ) {}

  update(dt: number) {
    this.t += dt;
    while (this.i < this.plan.length && this.t >= this.next) {
      this.fire(this.plan[this.i], this.i);
      this.i++;
      this.next += this.gap * rand(0.8, 1.2);
    }
    return this.i < this.plan.length;
  }

  private fire(tube: Tube, i: number) {
    const e = this.env.e;
    const def = this.defs.length > 1 ? pickOf(this.defs) : this.defs[0];
    const X = this.X + tube.dx;
    const pal = palFor(def.id, i, this.base, this.mode, this.fixed);
    e.launch(X, this.Z, this.inch * INCH_ALT * rand(0.94, 1.06), def, pal, {
      lean: tube.lean, y0: e.groundY(X, this.Z), minInch: MIN_TUBE_INCH,
    });
  }
}

// Arrasto das bolas de estrela, por metro. Sao pesadas e perdem pouca velocidade, por isso mais baixo que o das bombas.
const BALL_DRAG = 0.012;

interface Ball {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  t: number; fuse: number;
  hue: number; hue2: number;
}

// Roman candle. Um tubo longo que expele bolas de estrela, uma de cada vez, com um intervalo irregular.
// A bola sobe em arco com cauda de faiscas. Algumas so queimam ate cair, outras abrem uma bolinha de estrelas.
class Candle implements Effect {
  private i = 0;
  private t = 0;
  private next = rand(0.1, 0.4);
  private opening: Ball[] = [];

  constructor(private env: Env, private X: number, private Z: number, private n: number, private lean: number, private pal: Pal) {}

  update(dt: number) {
    this.t += dt;
    while (this.i < this.n && this.t >= this.next) {
      this.fire(this.i++);
      this.next += rand(0.4, 1.0);
    }
    for (let j = this.opening.length - 1; j >= 0; j--) {
      const b = this.opening[j];
      const drag = BALL_DRAG * Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
      b.vx -= b.vx * drag * dt;
      b.vy -= b.vy * drag * dt + G * dt;
      b.vz -= b.vz * drag * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.t += dt;
      if (b.t >= b.fuse) {
        this.open(b);
        this.opening.splice(j, 1);
      }
    }
    return this.i < this.n || this.opening.length > 0;
  }

  private fire(i: number) {
    const { e, p } = this.env;
    const X = this.X + rand(-0.3, 0.3);
    const y = e.groundY(X, this.Z);
    const v0 = launchSpeed(rand(30, 55), BALL_DRAG);
    const lean = Math.tan(this.lean + rand(-0.06, 0.06));
    const vx = v0 * lean;
    const vz = v0 * rand(-0.03, 0.03);
    const rise = apexTime(v0, BALL_DRAG);
    const hue = this.pal[i % 2];
    const opens = Math.random() < 0.4;
    const fuse = rise * rand(0.93, 1);
    p.spawn({
      x: X, y, z: this.Z, vx, vy: v0, vz,
      life: opens ? fuse : rise + rand(0.5, 1.2),
      size: 2.1, k: BALL_DRAG, c0: colorOf(hue), c1: EMBER,
      flags: opens ? FLAG_HOLD : 0, emit: 0.03, tail: 2,
    });
    if (opens) this.opening.push({ x: X, y, z: this.Z, vx, vy: v0, vz, t: 0, fuse, hue, hue2: this.pal[1 - (i % 2)] });
    e.flash(X, y + 2, this.Z, 30, 3, 0.3);
    this.env.sfx.mortar(e.pan(X, this.Z), Math.hypot(X, y, this.Z), 1);
  }

  private open(b: Ball) {
    const { e, p, sfx } = this.env;
    bloom({ p, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, inch: 1, R: rand(4.5, 6.5), hue: b.hue, hue2: b.hue2 }, OPEN);
    e.flash(b.x, b.y, b.z, b.hue < 0 ? 45 : b.hue, 7, 0.25, 0.3);
    sfx.pop(e.pan(b.x, b.z), Math.hypot(b.x, b.y, b.z));
  }
}

// Efeitos de solo e baterias. Vivem no mesmo pool de particulas e no mesmo relogio do motor, entao
// obedecem ao teto de particulas, a qualidade adaptativa e a camera lenta sem tratamento especial.
export class GroundFx {
  private live: Effect[] = [];
  private env: Env;

  constructor(e: Engine, p: Particles, sfx: Sfx) {
    this.env = { e, p, sfx };
  }

  get count() {
    return this.live.length;
  }

  // Acende um efeito e devolve uma descricao curta dele, para a linha de informacao.
  ignite(spec: GroundSpec): string {
    if (this.live.length >= MAX_LIVE) return "";
    const { e } = this.env;
    const Z = spec.z ?? rand(290, 420);
    const lateral = (e.halfWidth * Z) / REF_Z;
    const X = clamp(spec.x ?? rand(-0.8, 0.8), -1.05, 1.05) * lateral;
    return spec.kind === "candle" ? this.candle(spec, X, Z) : this.cake(spec, X, Z);
  }

  private candle(spec: GroundSpec, X: number, Z: number) {
    const n = Math.round(rand(8, 14));
    const lean = rand(-0.12, 0.12);
    this.live.push(new Candle(this.env, X, Z, n, lean, spec.pal ?? pickOf(PALETTES)));
    return `Roman candle, ${n} balls`;
  }

  private cake(spec: GroundSpec, X: number, Z: number) {
    const inch = clamp(Math.round(spec.inch ?? pickOf([1, 1, 2, 2, 3])), MIN_TUBE_INCH, Math.max(MIN_TUBE_INCH, Math.floor(this.env.e.maxInch)));
    const n = Math.round(inch === 1 ? rand(16, 36) : inch === 2 ? rand(12, 25) : rand(9, 16));
    const pattern = spec.pattern ?? pickOf<CakePattern>(["fanLeft", "fanRight", "v", "line", "random"]);
    const mixed = Math.random() < 0.25;
    const one = pickOf(CAKE_DEFS);
    const defs = mixed ? CAKE_DEFS : [one];
    const gap = rand(0.09, 0.17);
    this.live.push(new Cake(this.env, X, Z, planTubes(pattern, n), inch, defs, gap, Math.floor(Math.random() * PALETTES.length), Math.floor(Math.random() * 3), spec.pal));
    return `Cake, ${PATTERN_NAMES[pattern]}, ${n} tubes of ${inch} in`;
  }

  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      if (!this.live[i].update(dt)) this.live.splice(i, 1);
    }
  }
}
