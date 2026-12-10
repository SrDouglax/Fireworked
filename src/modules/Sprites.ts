const sprites: HTMLCanvasElement[] = [];
const index = new Map<string, number>();

function make(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  sprites.push(c);
  return sprites.length - 1;
}

// Ponto incandescente. Centro quase branco, cor da composicao no meio, borda transparente.
export function glowId(hue: number, sat = 100, light = 60): number {
  const key = `g${Math.round(hue)}|${sat}|${light}`;
  const known = index.get(key);
  if (known !== undefined) return known;
  const id = make((g, s) => {
    const h = Math.round(hue);
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, `hsla(${h},${Math.min(sat, 40)}%,${Math.min(100, light + 36)}%,1)`);
    grad.addColorStop(0.16, `hsla(${h},${sat}%,${Math.min(100, light + 12)}%,0.95)`);
    grad.addColorStop(0.42, `hsla(${h},${sat}%,${light}%,0.32)`);
    grad.addColorStop(1, `hsla(${h},${sat}%,${light}%,0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });
  index.set(key, id);
  return id;
}

// Nuvem macia, sem nucleo. Serve para fumaca e para o brilho que ela recebe das explosoes.
export function softId(hue: number, sat: number, light: number): number {
  const key = `s${Math.round(hue)}|${sat}|${light}`;
  const known = index.get(key);
  if (known !== undefined) return known;
  const id = make((g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, `hsla(${Math.round(hue)},${sat}%,${light}%,1)`);
    grad.addColorStop(0.5, `hsla(${Math.round(hue)},${sat}%,${light}%,0.45)`);
    grad.addColorStop(1, `hsla(${Math.round(hue)},${sat}%,${light}%,0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }, 96);
  index.set(key, id);
  return id;
}

export const spriteAt = (id: number) => sprites[id];

export const WHITE = glowId(0, 0, 100);
export const GOLD = glowId(42, 100, 60);
export const EMBER = glowId(18, 100, 46);
export const colorOf = (hue: number) => (hue < 0 ? WHITE : glowId(hue));
