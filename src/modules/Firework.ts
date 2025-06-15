import { GRAVITY } from "../const";
import { Sparkle } from "./Sparkle";
import type { SparklePool } from "./SparklePool";
import { Vector3 } from "./Vector3";

export class Firework {
  children: (Firework | Sparkle)[] = [];
  exploded: boolean = false;
  public isRocket: boolean = true;
  public trailParticles: Sparkle[] = [];
  private currentTrailTime: number = 0;

  constructor(
    public position: Vector3 = new Vector3(),
    public velocity: Vector3 = new Vector3(),
    public acceleration: Vector3 = new Vector3(0, -20, 0),
    public color: string = "white",
    public size: number = 1,
    public lifetime: number = 5,
    public explosionContent: (Firework | Sparkle)[] = []
  ) {
    if (color === "white") {
      this.color = this.getRandomFireworkColor();
    }
  }

  private getRandomFireworkColor(): string {
    const colors = [
      "rgba(255, 0, 0, 1)",
      "rgba(0, 255, 0, 1)",
      "rgba(0, 0, 255, 1)",
      "rgba(255, 255, 0, 1)",
      "rgba(255, 0, 255, 1)",
      "rgba(0, 255, 255, 1)",
      "rgba(255, 165, 0, 1)",
      "rgba(128, 0, 128, 1)",
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    if (this.isRocket && !this.exploded) {
      this.trailParticles.forEach((p) => p.draw(ctx));

      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.position.x, this.position.y, this.size, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.exploded) {
      this.children.forEach((child) => {
        child.draw(ctx);
      });
    }
  }

  public update(deltaTime: number, sparklePool: SparklePool): void {
    for (let i = this.trailParticles.length - 1; i >= 0; i--) {
      const p = this.trailParticles[i];
      p.update(deltaTime);
      if (!p.active) {
        sparklePool.release(p);
        this.trailParticles.splice(i, 1);
      }
    }

    if (this.exploded) {
      for (let i = this.children.length - 1; i >= 0; i--) {
        const child = this.children[i];
        child.update(deltaTime, sparklePool);

        if (child instanceof Sparkle && !child.active) {
          sparklePool.release(child);
          this.children.splice(i, 1);
        } else if (child instanceof Firework) {
          child.update(deltaTime, sparklePool);
        }
      }
      return;
    }

    if (this.isRocket) {
      this.currentTrailTime += deltaTime;
      const trailInterval = 0.05;
      while (this.currentTrailTime >= trailInterval) {
        const trailSpark = sparklePool.get();
        if (trailSpark) {
          trailSpark.init(
            this.position,
            this.velocity.multiplyScalar(-0.1),
            GRAVITY,
            `rgba(255, 255, 255, ${Math.random() * 0.5 + 0.3})`,
            Math.random() * 0.8 + 0.5,
            Math.random() * 0.5 + 0.3
          );
          this.trailParticles.push(trailSpark);
        }
        this.currentTrailTime -= trailInterval;
      }
    }

    this.velocity = this.velocity.add(this.acceleration.multiplyScalar(deltaTime));
    this.velocity = this.velocity.add(GRAVITY.multiplyScalar(deltaTime));
    this.position = this.position.add(this.velocity.multiplyScalar(deltaTime).add(Vector3.random(-0.5, 0.5, 0, 0, 0, 0)));
    this.lifetime -= deltaTime;

    if (this.lifetime <= 0) {
      this.explode(sparklePool);
      this.isRocket = false;
      return;
    }
  }

  public explode(sparklePool: SparklePool): void {
    this.exploded = true;
    this.isRocket = false;

    let sparkColor = this.color;
    if (Math.random() > 0.8) {
      sparkColor = "rgba(255, 223, 100, 1)";
    }

    if (this.explosionContent.length > 0) {
      this.explosionContent.forEach((item) => {
        item.position = this.position.clone();
        this.children.push(item);
        item.velocity.add(this.velocity);
      });
    } else {
      const numSparks = 100 + Math.random() * 50;
      for (let i = 0; i < numSparks; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 100 + 50;
        const x = Math.cos(angle) * speed;
        const y = Math.sin(angle) * speed;
        const z = 0;

        const spark = sparklePool.get();
        if (!spark) continue;

        const sparkVelocity = new Vector3(x, y, z).add(Vector3.random(-50, 50, -50, 50, -50, 50));

        const sparkLifetime = Math.random() * 1.5 + 1;
        const sparkSize = Math.random() * 2 + 1;
        spark.init(this.position.clone(), sparkVelocity, new Vector3(0, 0, 0), sparkColor, sparkSize, sparkLifetime);
        this.children.push(spark);
      }
    }
  }

  public hasValidChildren(): boolean {
    if (this.isRocket && !this.exploded) {
      return true;
    }

    return this.children.some((child) => {
      if (child instanceof Firework) {
        return child.hasValidChildren() || !child.exploded;
      } else if (child instanceof Sparkle) {
        return child.lifetime > 0;
      }
    });
  }
}
