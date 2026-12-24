import { HIT, flower, path, spring } from "./flower.ts";

const PACE = 0.86;
export const LASTS = 3;
const WORD = { stay: "no", go: "gue", come: "mi", end: "ss" };

/** noguess turning into nomiss, `t` seconds in, over a ground of dots that feels it. `size` is the mark's side; the word stands under it. */
export function paint(ctx: CanvasRenderingContext2D, w: number, h: number, t: number, ink: string, font: string) {
  t *= PACE;
  const size = Math.min(h * 0.54, w * 0.5), cx = w / 2, top = h * 0.45 - size / 2, k = size / 48, f = flower(t);
  ctx.fillStyle = ink;

  // One ring runs out from where the dot lands, and the dots of the ground ride over it.
  const gap = Math.max(20, size / 15), hy = top + 24 * k, ran = (t - HIT) * size * 2.6;
  for (let x = (cx % gap) - gap; x < w + gap; x += gap)
    for (let y = (hy % gap) - gap; y < h + gap; y += gap) {
      const dx = x - cx, dy = y - hy, far = Math.hypot(dx, dy) || 1;
      const wave = ran > 0 ? Math.exp(-(((far - ran) / (size * 0.17)) ** 2)) * Math.exp(-ran / (size * 1.5)) : 0;
      ctx.globalAlpha = 0.13 + wave * 0.75;
      ctx.beginPath();
      ctx.arc(x + (dx / far) * wave * gap * 0.75, y + (dy / far) * wave * gap * 0.75, size / 380 + 0.35 + wave * size * 0.004, 0, 7);
      ctx.fill();
    }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(cx, top); ctx.scale(k, k); ctx.translate(0, f.y);
  ctx.save(); ctx.rotate((f.turn * Math.PI) / 180);
  for (const { turn, petal } of f.petals) { ctx.save(); ctx.rotate((turn * Math.PI) / 180); ctx.fill(new Path2D(path(petal))); ctx.restore(); }
  ctx.restore();
  ctx.beginPath(); ctx.ellipse(0, f.dot.y - f.y, f.dot.r / f.dot.stretch, f.dot.r * f.dot.stretch, 0, 0, 7); ctx.fill();
  ctx.restore();

  // no and ss are in both names; only the middle rolls over, and ss moves up to it.
  const px = size * 0.2, line = top + size + px * 1.5, wide = (s: string) => ctx.measureText(s).width;
  ctx.font = `600 ${px}px ${font}`; ctx.letterSpacing = `${-px * 0.02}px`; ctx.textBaseline = "alphabetic";
  const from = wide(WORD.go), middle = from + (wide(WORD.come) - from) * spring(t - HIT, 11, 0.7);
  const left = cx - (wide(WORD.stay) + middle + wide(WORD.end)) / 2, start = left + wide(WORD.stay);
  ctx.fillText(WORD.stay, left, line); ctx.fillText(WORD.end, start + middle, line);
  ctx.save(); ctx.beginPath(); ctx.rect(0, line - px * 0.95, w, px * 1.25); ctx.clip();
  const roll = (word: string, late: number, comes: boolean) => [...word].forEach((c, i) => {
    const at = spring(t - HIT - late - i * 0.045, comes ? 13 : 16, comes ? 0.68 : 1);
    ctx.globalAlpha = Math.min(1, Math.max(0, comes ? at * 1.6 : 1 - at * 1.3));
    ctx.fillText(c, start + wide(word.slice(0, i)), line + px * 1.2 * (comes ? 1 - at : -at));
  });
  roll(WORD.go, -0.04, false); roll(WORD.come, 0.06, true);
  ctx.restore();
}
