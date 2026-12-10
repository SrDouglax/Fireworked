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

export class Controls {
  private chips: HTMLButtonElement[] = [];
  private idle = 0;
  private preview = new Preview($("card-canvas") as HTMLCanvasElement);
  private hideTimer = 0;
  private touch = false;

  constructor(readonly state: ControlState, private on: ControlEvents) {
    const group = $("shells");
    const make = (id: Pick, name: string, dot: string, key: string, blurb: string) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.setAttribute("role", "radio");
      b.setAttribute("aria-label", `${name}. ${blurb}`);
      b.dataset.shell = id;
      b.innerHTML = `<span class="mini" style="color:${dot}">${miniature(id)}</span><span>${name}</span>`;
      b.addEventListener("pointerdown", (e) => (this.touch = e.pointerType !== "mouse"));
      b.addEventListener("click", () => {
        this.setShell(id);
        if (this.touch) {
          this.open(b, id, name, key, blurb);
          this.hideTimer = window.setTimeout(() => this.close(), 2600);
        }
      });
      b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && this.open(b, id, name, key, blurb));
      b.addEventListener("pointerleave", () => this.later());
      b.addEventListener("focus", () => b.matches(":focus-visible") && this.open(b, id, name, key, blurb));
      b.addEventListener("blur", () => this.later());
      group.append(b);
      this.chips.push(b);
    };
    make("random", "Random", "hsl(0 0% 88%)", "0", RANDOM_BLURB);
    SHELLS.forEach((s, i) => make(s.id, s.name, s.dot, String(i + 1), s.blurb));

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

  // Cartao com uma previa viva da bomba, ancorado no chip sob o ponteiro ou o foco.
  private open(chip: HTMLElement, id: Pick, name: string, key: string, blurb: string) {
    window.clearTimeout(this.hideTimer);
    const card = $("card");
    $("card-name").textContent = name;
    $("card-key").textContent = key;
    $("card-desc").textContent = blurb;
    const r = chip.getBoundingClientRect();
    const w = card.offsetWidth || 208;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
    card.style.left = `${left}px`;
    card.style.bottom = `${window.innerHeight - $("bar").getBoundingClientRect().top + 8}px`;
    card.classList.add("open");
    this.preview.show(id === "random" ? null : SHELL_BY_ID[id]);
  }

  private later() {
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.close(), 120);
  }

  private close() {
    $("card").classList.remove("open");
    this.preview.stop();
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

  private fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  }

  private key(e: KeyboardEvent) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "0") this.setShell("random");
    else if (/^[1-9]$/.test(k) && SHELLS[Number(k) - 1]) this.setShell(SHELLS[Number(k) - 1].id);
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
      if (!$("bar").matches(":hover, :focus-within")) document.body.classList.add("idle");
    }, 3500);
  }
}
