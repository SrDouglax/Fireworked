import { Sparkle } from "./Sparkle";

export class SparklePool {
  private pool: Sparkle[] = [];
  private nextAvailable: number = 0;

  constructor(initialSize: number) {
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(new Sparkle());
    }
    this.nextAvailable = initialSize;
  }

  get(): Sparkle | null {
    if (this.nextAvailable <= 0) {
      return null;
    }

    this.nextAvailable--;
    const sparkle = this.pool[this.nextAvailable];
    sparkle.activate();
    return sparkle;
  }

  release(sparkle: Sparkle) {
    if (this.nextAvailable < this.pool.length) {
      this.pool[this.nextAvailable] = sparkle;
      this.nextAvailable++;
    }
  }
}
