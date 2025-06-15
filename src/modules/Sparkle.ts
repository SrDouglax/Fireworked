import { GRAVITY } from "../const";
import { Vector3 } from "./Vector3";

export class Sparkle {
  private baseColor: { r: number; g: number; b: number } = { r: 255, g: 0, b: 0 };

  public position: Vector3 = new Vector3();
  public velocity: Vector3 = new Vector3();
  public acceleration: Vector3 = new Vector3();
  public color: string = "rgba(255, 0, 0, 1)";
  public size: number = 2;
  public initialLifetime: number = 5;
  public lifetime: number = 0;
  public active: boolean = false;

  constructor() {}

  init(position: Vector3, velocity: Vector3, acceleration: Vector3, color: string, size: number, initialLifetime: number) {
    this.position.copy(position);
    this.velocity.copy(velocity);
    this.acceleration.copy(acceleration);
    this.color = color;
    this.size = size;
    this.initialLifetime = Math.max(0.1, initialLifetime);
    this.lifetime = this.initialLifetime;
    this.baseColor = this.parseColor(color);
  }

  public activate(): void {
    this.active = true;
  }

  private parseColor(color: string): { r: number; g: number; b: number } {
    const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      return {
        r: parseInt(match[1]),
        g: parseInt(match[2]),
        b: parseInt(match[3]),
      };
    }
    return { r: 255, g: 0, b: 0 };
  }

  public draw(ctx: CanvasRenderingContext2D): void {
    if (this.lifetime <= 0) return;

    const progress = this.lifetime / this.initialLifetime;
    const opacity = progress;
    const currentSize = this.size * progress;

    const gradient = ctx.createRadialGradient(this.position.x, this.position.y, 0, this.position.x, this.position.y, currentSize);

    gradient.addColorStop(0, `rgba(${this.baseColor.r}, ${this.baseColor.g}, ${this.baseColor.b}, ${opacity})`);
    gradient.addColorStop(1, `rgba(${this.baseColor.r}, ${this.baseColor.g}, ${this.baseColor.b}, ${opacity * 0})`);

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(this.position.x, this.position.y, currentSize, 0, Math.PI * 2);
    ctx.fill();
  }

  public update(deltaTime: number): void {
    if (!this.active || this.lifetime <= 0) {
      if (this.active) {
        this.active = false;
      }
      return;
    }

    this.velocity = this.velocity.add(this.acceleration.multiplyScalar(deltaTime));
    this.velocity = this.velocity.add(GRAVITY.multiplyScalar(deltaTime));
    const drag = 0.99;
    this.velocity = this.velocity.multiplyScalar(drag);
    this.position = this.position.add(this.velocity.multiplyScalar(deltaTime));
    this.lifetime -= deltaTime;
  }
}
