import { Firework } from "./Firework";
import { SparklePool } from "./SparklePool";

interface FireworkedEngineOptions {
  fireworks: Firework[];
}

export class FireworkedEngine {
  fireworks: Firework[] = [];
  sparklePool: SparklePool;
  private lastTime: number = 0;

  constructor(public ctx: CanvasRenderingContext2D, options?: FireworkedEngineOptions) {
    this.fireworks = options?.fireworks || [];
    this.sparklePool = new SparklePool(2000); //
    this.ctx.globalCompositeOperation = "lighter";
    this.ctx.globalCompositeOperation = "source-over";
  }

  mainLoop(currentTime: number = 0) {
    const deltaTime = (currentTime - this.lastTime) / 1000;
    this.lastTime = currentTime;

    this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);

    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const firework = this.fireworks[i];
      firework.update(deltaTime, this.sparklePool);
      firework.draw(this.ctx);

      if (firework.exploded && !firework.hasValidChildren()) {
        this.fireworks.splice(i, 1);
      }
    }

    requestAnimationFrame((time) => this.mainLoop(time));
  }

  addFirework(firework: Firework) {
    this.fireworks.push(firework);
  }
}
