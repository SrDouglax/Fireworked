import { INCH_ALT, REF_Z, rand } from "../physics";
import type { Engine } from "./Engine";
import type { GroundSpec } from "./Ground";
import { PALETTES, SHELL_BY_ID, pickShell, type ShellId } from "./Shells";

type Pal = [number, number];
interface Shot {
  at?: number;
  inch: number;
  id?: ShellId;
  pal?: Pal;
  x?: number;
  z?: number;
}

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

const pickOf = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const palette = (): Pal => pickOf(PALETTES);
const line = (n: number, from: number, to: number) => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / Math.max(1, n - 1));

// Um show de verdade tem atos. Cada um tem um desenho proprio e eles se alternam, com respiro entre eles,
// ate o gran finale. Depois da pausa o roteiro recomeca.
export class Show {
  enabled = false;
  private wait = 0.8;
  private acts = 0;
  private last = "";

  constructor(private engine: Engine) {}

  restart() {
    this.wait = 0.8;
    this.acts = 0;
    this.last = "";
  }

  private shoot(s: Shot) {
    const e = this.engine;
    const go = () => {
      const def = s.id ? SHELL_BY_ID[s.id] : pickShell();
      const depth = s.z ?? rand(300, 460);
      const lateral = (e.halfWidth * depth) / REF_Z;
      const X = (s.x ?? rand(-0.85, 0.85)) * lateral;
      const inch = Math.min(s.inch, e.maxInch);
      e.launch(X, depth, inch * INCH_ALT * rand(0.94, 1.06), def, s.pal ?? undefined);
    };
    if (s.at) e.schedule(s.at, go);
    else go();
  }

  private fire(shots: Shot[]) {
    for (const s of shots) this.shoot(s);
  }

  // Acende um efeito de solo no instante `at`, no mesmo relogio dos tiros aereos.
  private light(at: number, spec: GroundSpec) {
    const go = () => this.engine.ground.ignite(spec);
    if (at) this.engine.schedule(at, go);
    else go();
  }

  private small() {
    return Math.min(4, this.engine.maxInch);
  }

  private mid() {
    return Math.min(5 + Math.round(Math.random()), this.engine.maxInch);
  }

  private big() {
    return Math.min(8, this.engine.maxInch);
  }

  private ACTS: Record<string, () => number> = {
    // Poucas bombas pequenas e espacadas, para o olho se acostumar.
    abertura: () => {
      const n = 4;
      this.fire(Array.from({ length: n }, (_, i) => ({ at: i * 1.1, inch: this.small(), id: pickOf<ShellId>(["peony", "mum", "peony"]), pal: palette() })));
      // As duas fontes acesas dos lados seguram a cena enquanto as bombas sobem.
      this.light(0, { kind: "fountain", x: -0.72, silver: false, height: rand(7, 9), z: 285, duration: rand(18, 24) });
      this.light(0.5, { kind: "fountain", x: 0.72, silver: false, height: rand(7, 9), z: 285, duration: rand(18, 24) });
      return n * 1.1 + 2;
    },
    // Uma linha de bombas iguais, da esquerda para a direita (ou ao contrario), mudando de cor a cada tiro.
    varredura: () => {
      const n = 9 + Math.floor(Math.random() * 4);
      const xs = line(n, -0.85, 0.85);
      if (Math.random() < 0.5) xs.reverse();
      const id = pickOf<ShellId>(["peony", "mum", "ring"]);
      const start = Math.floor(Math.random() * PALETTES.length);
      this.fire(xs.map((x, i) => ({ at: i * 0.27, x, inch: this.mid(), id, pal: PALETTES[(start + i) % PALETTES.length], z: 380 })));
      return n * 0.27 + 2.5;
    },
    // Pares simetricos que se abrem do centro para as bordas ou se fecham das bordas para o centro.
    espelho: () => {
      const n = 4;
      const fs = line(n, 0.1, 0.8);
      if (Math.random() < 0.5) fs.reverse();
      const id = pickOf<ShellId>(["peony", "mum", "crossette", "ring"]);
      const pal = palette();
      this.fire(fs.flatMap((f, i) => [-f, f].map((x) => ({ at: i * 0.75, x, inch: this.mid() + 1, id, pal, z: 370 }))));
      return n * 0.75 + 3;
    },
    // Cortina dourada de willow e palm lado a lado, com crackle por cima na descida.
    cortina: () => {
      const xs = line(7, -0.8, 0.8);
      const id: ShellId = Math.random() < 0.65 ? "willow" : "palm";
      this.fire(xs.map((x, i) => ({ at: i * 0.1, x, inch: this.big(), id, z: 400 })));
      this.fire([-0.4, 0, 0.4].map((x, i) => ({ at: 2.2 + i * 0.25, x, inch: this.mid(), id: "crackle" as ShellId, z: 340 })));
      return 8;
    },
    // Duas baterias em leque que se cruzam no centro, depois bombas medias fechando a cena.
    leque: () => {
      const inch = pickOf([2, 2, 3]);
      this.light(0, { kind: "cake", x: -0.5, pattern: "fanRight", inch });
      this.light(0.4, { kind: "cake", x: 0.5, pattern: "fanLeft", inch });
      this.fire(line(3, -0.4, 0.4).map((x, i) => ({ at: 4 + i * 0.5, x, inch: this.mid(), id: pickOf<ShellId>(["peony", "mum"]), z: 380 })));
      return 8;
    },
    // Tres roman candles em tempos diferentes, com bombas pequenas entre eles.
    velas: () => {
      const xs = [-0.6, 0, 0.6];
      if (Math.random() < 0.5) xs.reverse();
      xs.forEach((x, i) => this.light(i * 1.2, { kind: "candle", x }));
      this.fire(Array.from({ length: 4 }, (_, i) => ({ at: 2 + i * 1.3, inch: this.small(), id: pickOf<ShellId>(["peony", "mum"]), pal: palette() })));
      return 9;
    },
    // Fileira de fontes alternando ouro e prata, e willows subindo por cima delas.
    fontes: () => {
      const xs = line(5, -0.8, 0.8);
      xs.forEach((x, i) => this.light(i * 0.5, { kind: i % 2 ? "gerb" : "fountain", x, silver: i % 2 === 1, duration: rand(12, 18) }));
      this.fire(xs.map((x, i) => ({ at: 3 + i * 0.4, x, inch: this.mid(), id: i % 2 ? ("crossette" as ShellId) : ("willow" as ShellId), z: 390 })));
      return 8;
    },
    // Uma bomba grande e figurada sozinha, e silencio depois para ela respirar.
    destaque: () => {
      const id = pickOf<ShellId>(["heart", "ring", "palm", "mum", "willow"]);
      this.fire([{ inch: Math.min(10, this.engine.maxInch), id, x: rand(-0.3, 0.3), z: 380 }]);
      return 6.5;
    },
    // Rajada de strobe e crackle, estalando de todos os lados.
    brilho: () => {
      const n = 12;
      this.fire(Array.from({ length: n }, (_, i) => ({ at: i * 0.22 + rand(0, 0.1), inch: this.mid(), id: i % 3 === 0 ? ("crackle" as ShellId) : ("strobe" as ShellId) })));
      return n * 0.22 + 4;
    },
    // Tema de cor: varios tipos diferentes numa mesma paleta, em posicoes aleatorias.
    tema: () => {
      const pal = palette();
      const n = 9;
      const ids: ShellId[] = ["peony", "mum", "ring", "crossette", "peony", "mum", "ring", "crossette", "mum"];
      this.fire(ids.slice(0, n).map((id, i) => ({ at: i * 0.55, inch: this.mid(), id, pal })));
      return n * 0.55 + 3;
    },
    // Crescendo: calibres sobem a cada tiro e termina com uma bomba grande no centro.
    crescendo: () => {
      const inches = [3, 3, 4, 4, 5, 6, 6];
      const pal = palette();
      const max = this.engine.maxInch;
      this.fire(inches.map((inch, i) => ({ at: i * 0.5, inch: Math.min(inch, max), id: pickOf<ShellId>(["peony", "mum"]), pal, x: (i % 2 ? 1 : -1) * rand(0.15, 0.6) })));
      this.fire([{ at: inches.length * 0.5 + 0.8, inch: Math.min(9, max), id: "mum", pal, x: 0, z: 380 }]);
      return inches.length * 0.5 + 5;
    },
  };

  private next(): number {
    if (this.acts === 0) {
      this.acts = 1;
      this.last = "abertura";
      return this.ACTS.abertura() + 1.2;
    }
    if (this.acts >= 7) {
      this.acts = 0;
      this.last = "";
      return this.finale() + rand(8, 11);
    }
    const names = Object.keys(this.ACTS).filter((k) => k !== "abertura" && k !== this.last);
    const name = pickOf(names);
    this.last = name;
    this.acts++;
    return this.ACTS[name]() + rand(0.6, 1.6);
  }

  update(dt: number) {
    if (!this.enabled) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = this.next();
  }

  // Encerramento em tres tempos. Varredura de mums, chuva densa de bombas e uma cortina dourada que
  // abre caminho para a maior bomba no centro. Fontes nos dois lados e baterias somam ao solo.
  // Devolve a duracao em segundos.
  finale(): number {
    const e = this.engine;
    this.light(0, { kind: "fountain", x: -0.8, silver: false, height: 12, z: 285, duration: 20 });
    this.light(0, { kind: "fountain", x: 0.8, silver: false, height: 12, z: 285, duration: 20 });
    this.light(2.5, { kind: "cake", x: 0.55, pattern: "fanLeft", inch: 2 });
    this.light(2.5, { kind: "cake", x: -0.55, pattern: "fanRight", inch: 2 });
    this.light(5, { kind: "cake", x: 0, pattern: "v", inch: 3 });
    this.light(7, { kind: "gerb", x: -0.35, silver: true, duration: 12 });
    this.light(7, { kind: "gerb", x: 0.35, silver: true, duration: 12 });
    const sweepStart = Math.random() < 0.5;
    const xs = line(14, -0.85, 0.85);
    if (!sweepStart) xs.reverse();
    this.fire(xs.map((x, i) => ({ at: i * 0.18, x, inch: this.mid(), id: "mum" as ShellId, pal: PALETTES[i % PALETTES.length], z: 380 })));
    for (let i = 0; i < 26; i++) {
      this.fire([{ at: 3 + i * 0.13 + rand(0, 0.1), inch: pickInch(Math.min(8, e.maxInch)) }]);
    }
    this.fire(line(7, -0.8, 0.8).map((x, i) => ({ at: 6.8 + i * 0.08, x, inch: this.big(), id: "willow" as ShellId, z: 400 })));
    this.fire([{ at: 8.6, inch: Math.min(10, e.maxInch), id: Math.random() < 0.5 ? "peony" : "mum", x: 0, z: 380 }]);
    return 12;
  }
}
