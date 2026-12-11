import { Controls } from "./modules/Controls";
import { Engine } from "./modules/Engine";
import { Options } from "./modules/Options";
import { GroundControls } from "./modules/GroundControls";
import { Show } from "./modules/Show";
import { Sfx } from "./modules/Audio";
import "./style.css";

const KEY = "fireworked:sound";
const read = () => {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
};
const save = (on: boolean) => {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* sem storage, sem preferencia salva */
  }
};

const canvas = document.getElementById("app") as HTMLCanvasElement;
const sfx = new Sfx();
sfx.enabled = read();
const engine = new Engine(canvas, sfx);
const show = new Show(engine);
const options = new Options(document.getElementById("opts")!, (d) => (engine.dist = d));

const controls = new Controls(
  { shell: "random", auto: false, slow: false, sound: sfx.enabled },
  {
    auto: (on) => {
      show.enabled = on;
      if (on) show.restart();
    },
    slow: (on) => {
      engine.timeScale = on ? 0.3 : 1;
      sfx.timeScale = engine.timeScale;
    },
    sound: (on) => {
      sfx.setEnabled(on);
      save(on);
    },
    finale: () => {
      sfx.unlock();
      show.finale();
    },
  }
);

new GroundControls(engine, { unlock: () => sfx.unlock(), info: (text) => controls.setInfo(text) });

engine.onTick = (dt) => show.update(dt);
engine.onInfo = (text) => controls.setInfo(text);

canvas.addEventListener("pointerdown", (e) => {
  sfx.unlock();
  controls.dismissHint();
  engine.fireAt(e.clientX, e.clientY, controls.pick(), options.value);
});
// Qualquer gesto libera o audio. Sem isso o botao de play da barra nao contava como clique.
for (const ev of ["pointerdown", "pointerup", "keydown"]) window.addEventListener(ev, () => sfx.unlock(), { passive: true });

engine.start();
