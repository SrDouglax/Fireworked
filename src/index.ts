import { FireworkedEngine } from "./modules/Engine";
import { Firework } from "./modules/Firework";
import { Vector3 } from "./modules/Vector3";
import "./style.css";

function main() {
  const app = document.getElementById("app") as HTMLCanvasElement | null;
  const ctx = app?.getContext("2d");
  if (ctx) {
    const canvas = ctx.canvas;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const center = new Vector3(ctx.canvas.width / 2, ctx.canvas.height / 2, 0);
    const subExplosions = [];
    for (let i = 0; i < 3; i++) {
      subExplosions.push(new Firework(new Vector3(), Vector3.random(-50, 50, -20, -50, -50, 50), undefined, "white", 2, 3));
    }
    const newEngine = new FireworkedEngine(ctx, {
      fireworks: [new Firework(center, undefined, undefined, undefined, undefined, undefined, subExplosions)],
    });

    canvas.addEventListener("click", (event) => {
      const mousePos = new Vector3(event.clientX, event.clientY, 0);
      newEngine.addFirework(new Firework(mousePos));
    });

    newEngine.mainLoop();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  main();
});
