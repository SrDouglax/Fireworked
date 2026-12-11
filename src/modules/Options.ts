import { PALETTES } from "./Shells";

export interface ShellOptions {
  inch: number;
  pal: [number, number] | null;
}

const SIZES = [0, 3, 4, 5, 6, 8, 10];
const DISTANCES: [number, string][] = [[0.5, "175 m"], [1, "350 m"], [2, "700 m"], [3, "1 km"]];

const hsl = (h: number, l = 62) => (h < 0 ? "hsl(0 0% 94%)" : `hsl(${h} 88% ${l}%)`);

// Calibre e cor da proxima bomba. Zero e Auto, no calibre pela altura do toque, na cor sorteada.
export class Options {
  inch = 0;
  pal: [number, number] | null = null;
  dist = 1;
  private distBtns: HTMLButtonElement[] = [];
  private sizeBtns: HTMLButtonElement[] = [];
  private palBtns: HTMLButtonElement[] = [];

  constructor(root: HTMLElement, private onDist: (d: number) => void) {
    root.append(this.row("Size", SIZES.map((v) => this.sizeBtn(v)), this.sizeBtns));
    const pals: (HTMLButtonElement)[] = [this.palBtn(null), ...PALETTES.map((p) => this.palBtn(p))];
    root.append(this.row("Color", pals, this.palBtns));
    root.append(this.row("Distance", DISTANCES.map(([v, l]) => this.distBtn(v, l)), this.distBtns));
    this.render();
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "-" || e.key === "=" || e.key === "+") this.step(e.key === "-" ? -1 : 1);
      else if (e.key === "Escape" && this.open) this.toggle(false);
    });
    const btn = document.getElementById("tune")!;
    btn.addEventListener("click", () => this.toggle(!this.open));
    window.addEventListener("pointerdown", (e) => {
      if (this.open && !(e.target as Element).closest("#tune-pop, #tune")) this.toggle(false);
    });
  }

  private open = false;

  private toggle(on: boolean) {
    this.open = on;
    const pop = document.getElementById("tune-pop")!;
    pop.classList.toggle("open", on);
    pop.setAttribute("aria-hidden", String(!on));
    document.getElementById("tune")!.setAttribute("aria-expanded", String(on));
  }

  get value(): ShellOptions {
    return { inch: this.inch, pal: this.pal };
  }

  private row(label: string, btns: HTMLButtonElement[], store: HTMLButtonElement[]) {
    const r = document.createElement("div");
    r.className = "opt-row";
    const l = document.createElement("span");
    l.className = "opt-label";
    l.textContent = label;
    const g = document.createElement("div");
    g.className = "opt-group";
    g.setAttribute("role", "radiogroup");
    g.setAttribute("aria-label", label);
    g.append(...btns);
    store.push(...btns);
    r.append(l, g);
    return r;
  }

  private sizeBtn(v: number) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "opt";
    b.setAttribute("role", "radio");
    b.dataset.v = String(v);
    b.textContent = v ? `${v}"` : "Auto";
    b.addEventListener("click", () => this.setSize(v));
    return b;
  }

  private palBtn(p: [number, number] | null) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = p ? "opt swatch" : "opt";
    b.setAttribute("role", "radio");
    b.dataset.v = p ? PALETTES.indexOf(p).toString() : "-1";
    if (p) {
      b.style.background = `linear-gradient(135deg, ${hsl(p[0])} 50%, ${hsl(p[1])} 50%)`;
      b.setAttribute("aria-label", `Colors ${p[0] < 0 ? "white" : "hue " + p[0]} and hue ${p[1]}`);
    } else b.textContent = "Auto";
    b.addEventListener("click", () => this.setPal(p));
    return b;
  }

  private distBtn(v: number, label: string) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "opt";
    b.setAttribute("role", "radio");
    b.dataset.v = String(v);
    b.textContent = label;
    b.addEventListener("click", () => {
      this.dist = v;
      this.onDist(v);
      this.render();
    });
    return b;
  }

  private setSize(v: number) {
    this.inch = v;
    this.render();
  }

  private setPal(p: [number, number] | null) {
    this.pal = p;
    this.render();
  }

  private step(dir: number) {
    const i = Math.max(0, Math.min(SIZES.length - 1, SIZES.indexOf(this.inch) + dir));
    this.setSize(SIZES[i]);
  }

  private render() {
    for (const b of this.sizeBtns) b.setAttribute("aria-checked", String(Number(b.dataset.v) === this.inch));
    for (const b of this.distBtns) b.setAttribute("aria-checked", String(Number(b.dataset.v) === this.dist));
    const pi = this.pal ? PALETTES.indexOf(this.pal) : -1;
    for (const b of this.palBtns) b.setAttribute("aria-checked", String(Number(b.dataset.v) === pi));
  }
}
