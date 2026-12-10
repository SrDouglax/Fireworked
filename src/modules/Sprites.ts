const sprites: HTMLCanvasElement[] = [];
const index = new Map<string, number>();
const meta: { h: number; s: number; l: number }[] = [];

function make(draw: (g: CanvasRenderingContext2D, s: number) => void, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  draw(g, size);
  sprites.push(c);
  return sprites.length - 1;
}

// Ponto incandescente pequeno e duro. Centro quase branco, cor da composicao em volta,
// e uma borda curta. O brilho exagerado e o que entrega o ar de efeito de computador.
export function glowId(hue: number, sat = 100, light = 60): number {
  const key = `g${Math.round(hue)}|${sat}|${light}`;
  const known = index.get(key);
  if (known !== undefined) return known;
  const id = make((g, s) => {
    const h = Math.round(hue);
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, `hsla(${h},${Math.min(sat, 30)}%,${Math.min(100, light + 38)}%,1)`);
    grad.addColorStop(0.3, `hsla(${h},${sat}%,${Math.min(100, light + 8)}%,1)`);
    grad.addColorStop(0.55, `hsla(${h},${sat}%,${light}%,0.35)`);
    grad.addColorStop(1, `hsla(${h},${sat}%,${light}%,0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });
  index.set(key, id);
  meta[id] = { h: Math.round(hue), s: sat, l: light };
  return id;
}

// Cor da risca que a estrela deixa, com o alfa em oito degraus (1 a 8).
export function strokeStyle(id: number, level: number): string {
  const m = meta[id];
  return `hsla(${m.h},${m.s}%,${Math.min(92, m.l + 6)}%,${level / 8})`;
}

// Clarao largo e suave da explosao. Um sprite por matiz, em vez de um gradiente novo por quadro.
export function flashId(hue: number): number {
  const h = Math.round(hue / 10) * 10;
  const key = `f${h}`;
  const known = index.get(key);
  if (known !== undefined) return known;
  const id = make((g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, `hsla(${h},60%,88%,1)`);
    grad.addColorStop(0.3, `hsla(${h},100%,62%,0.35)`);
    grad.addColorStop(1, `hsla(${h},100%,50%,0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }, 128);
  index.set(key, id);
  return id;
}

export const spriteAt = (id: number) => sprites[id];

export const WHITE = glowId(0, 0, 100);
export const GOLD = glowId(40, 100, 58);
export const TAIL = glowId(36, 95, 46);
export const EMBER = glowId(18, 100, 46);
export const colorOf = (hue: number) => (hue < 0 ? WHITE : glowId(hue));
