import { miniature } from "./Icons";
import { Preview } from "./Preview";
import { RANDOM_BLURB, SHELLS, SHELL_BY_ID, pickShell, type ShellDef, type ShellId } from "./Shells";

export type Pick = ShellId | "random";

export interface ControlState {
  shell: Pick;
  auto: boolean;
  slow: boolean;
  sound: boolean;
}

export interface ControlEvents {
  auto(on: boolean): void;
  slow(on: boolean): void;
  sound(on: boolean): void;
  finale(): void;
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

// Teclas dos tipos, na ordem de SHELLS. Os nove primeiros ficam nos numeros, o resto nas letras.
const KEYS = "123456789qwertyu";

interface Entry {
  name: string;
  dot: string;
  key: string;
  blurb: string;
}

export class Controls {
  private chips: HTMLButtonElement[] = [];
  private entries = new Map<Pick, Entry>();
  private idle = 0;
  private preview = new Preview($("card-canvas") as HTMLCanvasElement);
  private hideTimer = 0;
  private touch = false;
  private popOpen = false;

  constructor(readonly state: ControlState, private on: ControlEvents) {
    const group = $("shells");
    const make = (id: Pick, name: string, dot: string, key: string, blurb: string) => {
      this.entries.set(id, { name, dot, key, blurb });
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", `${name}. ${blurb}`);
      b.title = `${name} (${key.toUpperCase()})`;
      b.dataset.shell = id;
      b.innerHTML = `<span class="mini" style="color:${dot}">${miniature(id)}</span><span>${name}</span><span class="key" aria-hidden="true">${key.toUpperCase()}</span>`;
      b.addEventListener("pointerdown", (e) => (this.touch = e.pointerType !== "mouse"));
      b.addEventListener("click", (e) => {
        this.setShell(id);
        // Com o dedo a grade fica aberta para olhar as outras previas. Mouse e teclado escolhem e fecham.
        if (this.touch && e.detail > 0) {
          this.show(id);
          this.armClose(4000);
        } else {
          this.closePop();
          if (e.detail === 0) $("picker").focus({ preventScroll: true });
          else b.blur();
        }
      });
      b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && this.show(id));
      b.addEventListener("focus", () => b.matches(":focus-visible") && this.show(id));
      group.append(b);
      this.chips.push(b);
    };
    make("random", "Random", "hsl(0 0% 88%)", "0", RANDOM_BLURB);
    SHELLS.forEach((s, i) => make(s.id, s.name, s.dot, KEYS[i], s.blurb));

    group.addEventListener("pointerleave", () => this.popOpen && this.show(this.state.shell));
    group.addEventListener("keydown", (e) => this.arrows(e));
    $("picker").addEventListener("click", (e) => {
      if (this.popOpen) this.closePop();
      else {
        this.openPop();
        if (e.detail === 0) this.chips.find((c) => c.dataset.shell === this.state.shell)?.focus();
      }
    });
    window.addEventListener("pointerdown", (e) => {
      if (this.popOpen && !(e.target as Element).closest("#pop, #picker")) this.closePop();
    });

    new ResizeObserver(() => document.documentElement.style.setProperty("--bar-w", `${$("bar").getBoundingClientRect().width}px`)).observe($("bar"));
    this.toggle("auto", () => this.set("auto", !this.state.auto));
    this.toggle("slow", () => this.set("slow", !this.state.slow));
    this.toggle("sound", () => this.set("sound", !this.state.sound));
    $("finale").addEventListener("click", () => this.on.finale());

    const fs = $("full");
    if (document.fullscreenEnabled) fs.addEventListener("click", () => this.fullscreen());
    else fs.hidden = true;

    window.addEventListener("keydown", (e) => this.key(e));
    for (const ev of ["pointermove", "pointerdown", "keydown"]) window.addEventListener(ev, () => this.wake(), { passive: true });
    this.render();
    this.wake();
  }

  private openPop() {
    this.popOpen = true;
    $("pop").classList.add("open");
    $("pop").setAttribute("aria-hidden", "false");
    $("picker").setAttribute("aria-expanded", "true");
    this.show(this.state.shell);
  }

  private closePop() {
    window.clearTimeout(this.hideTimer);
    this.popOpen = false;
    $("pop").classList.remove("open");
    $("pop").setAttribute("aria-hidden", "true");
    $("picker").setAttribute("aria-expanded", "false");
    this.preview.stop();
  }

  private armClose(ms: number) {
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.closePop(), ms);
  }

  // Cartao com uma previa viva da bomba, que usa o mesmo codigo das bombas reais.
  private show(id: Pick) {
    const e = this.entries.get(id)!;
    $("card-name").textContent = e.name;
    $("card-key").textContent = e.key.toUpperCase();
    $("card-desc").textContent = e.blurb;
    if ($("card").offsetParent === null) this.preview.stop();
    else this.preview.show(id === "random" ? null : SHELL_BY_ID[id]);
  }

  // Setas andam pela grade. A largura da fileira sai das colunas que o CSS montou.
  private arrows(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key];
    const i = this.chips.indexOf(document.activeElement as HTMLButtonElement);
    if (step === undefined || i < 0) return;
    const cols = getComputedStyle($("shells")).gridTemplateColumns.split(" ").length;
    const to = this.chips[i + (e.key.endsWith("Left") || e.key.endsWith("Right") ? step : step * cols)];
    if (!to) return;
    e.preventDefault();
    to.focus();
  }

  private toggle(id: string, fn: () => void) {
    $(id).addEventListener("click", fn);
  }

  private set(key: "auto" | "slow" | "sound", value: boolean) {
    this.state[key] = value;
    this.on[key](value);
    this.render();
  }

  private setShell(id: Pick) {
    this.state.shell = id;
    this.render();
  }

  private cycle(dir: number) {
    const order: Pick[] = ["random", ...SHELLS.map((s) => s.id)];
    this.setShell(order[(order.indexOf(this.state.shell) + dir + order.length) % order.length]);
    if (this.popOpen) this.show(this.state.shell);
  }

  private fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  }

  private key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "0") this.setShell("random");
    else if (KEYS.includes(k) && SHELLS[KEYS.indexOf(k)]) this.setShell(SHELLS[KEYS.indexOf(k)].id);
    else if (k === "[") this.cycle(-1);
    else if (k === "]") this.cycle(1);
    else if (k === "escape" && this.popOpen) {
      this.closePop();
      $("picker").focus({ preventScroll: true });
    }
    else if (k === "a") this.set("auto", !this.state.auto);
    else if (k === "s") this.set("slow", !this.state.slow);
    else if (k === "m") this.set("sound", !this.state.sound);
    else if (k === "f") this.fullscreen();
    else if (k === " " || k === "enter") {
      if (document.activeElement instanceof HTMLButtonElement) return;
      e.preventDefault();
      this.on.finale();
    } else if (k === "h") document.body.classList.toggle("bare");
  }

  private render() {
    for (const c of this.chips) c.setAttribute("aria-checked", String(c.dataset.shell === this.state.shell));
    const cur = this.entries.get(this.state.shell)!;
    $("picker-mini").style.color = cur.dot;
    $("picker-mini").innerHTML = miniature(this.state.shell);
    $("picker-name").textContent = cur.name;
    $("picker").setAttribute("aria-label", `Shell type, ${cur.name}`);
    for (const id of ["auto", "slow", "sound"] as const) $(id).setAttribute("aria-pressed", String(this.state[id]));
  }

  pick(): ShellDef {
    return this.state.shell === "random" ? pickShell() : SHELL_BY_ID[this.state.shell];
  }

  setInfo(text: string) {
    $("info").textContent = text;
  }

  dismissHint() {
    $("hint").classList.add("gone");
  }

  // A barra some depois de alguns segundos parada e volta com qualquer movimento.
  private wake() {
    document.body.classList.remove("idle");
    window.clearTimeout(this.idle);
    this.idle = window.setTimeout(() => {
      if (!this.popOpen && !$("bar").matches(":hover, :focus-within")) document.body.classList.add("idle");
    }, 3500);
  }
}
