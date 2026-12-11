import "../ground.css";
import type { Engine } from "./Engine";
import type { GroundKind } from "./Ground";

interface Entry {
  kind: GroundKind;
  name: string;
  key: string;
}

// Na ordem do atalho G, que acende o proximo.
const ENTRIES: Entry[] = [
  { kind: "fountain", name: "Fountain", key: "U" },
  { kind: "candle", name: "Roman candle", key: "R" },
  { kind: "cake", name: "Cake", key: "C" },
  { kind: "gerb", name: "Gerb", key: "E" },
];

export interface GroundHooks {
  unlock(): void;
  info(text: string): void;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Botao unico na barra que abre um menu de efeitos de solo, mais atalhos. O efeito nasce na posicao
// lateral do ultimo ponteiro sobre o cenario, ou perto do centro se ainda nao houve ponteiro.
export class GroundControls {
  private button = $("ground");
  private menu = document.createElement("div");
  private items: HTMLButtonElement[] = [];
  private x: number | null = null;
  private cycle = 0;

  constructor(private engine: Engine, private hooks: GroundHooks) {
    this.menu.className = "gmenu";
    this.menu.id = "gmenu";
    this.menu.setAttribute("role", "menu");
    this.menu.setAttribute("aria-label", "Ground effects");
    for (const entry of ENTRIES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "gitem";
      b.setAttribute("role", "menuitem");
      b.innerHTML = `<span>${entry.name}</span><kbd>${entry.key}</kbd>`;
      b.addEventListener("click", () => {
        this.close();
        this.fire(entry);
      });
      this.menu.append(b);
      this.items.push(b);
    }
    document.body.append(this.menu);
    this.button.setAttribute("aria-controls", "gmenu");
    this.button.addEventListener("click", () => (this.isOpen ? this.close() : this.open()));

    const canvas = $("app");
    for (const ev of ["pointermove", "pointerdown"]) canvas.addEventListener(ev, (e) => (this.x = (e as PointerEvent).clientX), { passive: true });
    window.addEventListener("pointerdown", (e) => {
      if (this.isOpen && !this.menu.contains(e.target as Node) && !this.button.contains(e.target as Node)) this.close();
    });
    window.addEventListener("keydown", (e) => this.key(e));
  }

  private get isOpen() {
    return this.menu.classList.contains("open");
  }

  private open() {
    const r = this.button.getBoundingClientRect();
    const w = this.menu.offsetWidth || 184;
    this.menu.style.left = `${Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8)}px`;
    this.menu.style.bottom = `${window.innerHeight - $("bar").getBoundingClientRect().top + 8}px`;
    this.menu.classList.add("open");
    this.button.setAttribute("aria-expanded", "true");
    this.items[0].focus();
  }

  private close(refocus = false) {
    this.menu.classList.remove("open");
    this.button.setAttribute("aria-expanded", "false");
    if (refocus) this.button.focus();
  }

  private fire(entry: Entry) {
    this.hooks.unlock();
    const half = window.innerWidth / 2;
    const x = this.x === null ? 0 : (this.x - half) / half;
    const text = this.engine.ground.ignite({ kind: entry.kind, x: x + (Math.random() - 0.5) * 0.06 });
    if (text) this.hooks.info(text);
  }

  private key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (this.isOpen) {
      const at = this.items.indexOf(document.activeElement as HTMLButtonElement);
      if (k === "escape") this.close(true);
      else if (k === "arrowdown" || k === "arrowup") {
        e.preventDefault();
        this.items[(at + (k === "arrowdown" ? 1 : this.items.length - 1) + this.items.length) % this.items.length].focus();
      }
    }
    if (k === "g") this.fire(ENTRIES[this.cycle++ % ENTRIES.length]);
    else {
      const entry = ENTRIES.find((n) => n.key.toLowerCase() === k);
      if (entry) this.fire(entry);
    }
  }
}
