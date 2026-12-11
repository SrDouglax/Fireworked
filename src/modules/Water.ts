// Reflexo no lago. O que ja foi desenhado acima do horizonte e espelhado abaixo dele em faixas finas,
// com uma ondulacao que cresce para perto do observador e uma perda de brilho com a profundidade.
// Reaproveita o proprio quadro, entao nao custa uma segunda passada de particulas. Faixas mais grossas
// baixam o custo quando a maquina esta sofrendo.
const SQUASH = 0.55;

export function reflect(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, W: number, H: number, hy: number, dpr: number, time: number, calm: boolean, BAND: number) {
  const depth = H - hy;
  if (depth < 12) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  const amp = calm ? 0.3 : 1;
  for (let d = 0; d < depth; d += BAND) {
    const u = d / depth;
    const srcH = BAND / SQUASH;
    const srcY = hy - (d + BAND) / SQUASH;
    if (srcY < 0) break;
    const wobble = Math.sin(d * 0.37 + time * 1.7 + Math.sin(d * 0.09 + time * 0.6) * 2.2) * (0.4 + 2.4 * u) * amp;
    ctx.globalAlpha = 0.62 * (1 - 0.7 * u);
    ctx.save();
    ctx.translate(0, (hy + d + BAND) * dpr);
    ctx.scale(1, -1);
    ctx.drawImage(canvas, 0, srcY * dpr, W * dpr, srcH * dpr, wobble * dpr, 0, W * dpr, BAND * dpr);
    ctx.restore();
  }
  ctx.restore();
}
