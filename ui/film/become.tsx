"use client";
import { useEffect, useRef } from "react";
import { LASTS, paint } from "./film.ts";

/** Plays noguess turning into nomiss, once. */
export function Become() {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = at.current!, ctx = canvas.getContext("2d")!, { color, fontFamily } = getComputedStyle(canvas);
    const dense = devicePixelRatio, w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * dense; canvas.height = h * dense; ctx.scale(dense, dense);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, start = 0;
    const draw = (now: number) => {
      start ||= now;
      const t = still ? LASTS : (now - start) / 1000 - 0.35;
      ctx.clearRect(0, 0, w, h);
      paint(ctx, w, h, Math.max(0, t), color, fontFamily);
      if (t < LASTS) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={at} className="mx-auto block h-72 w-full text-foreground" role="img" aria-label="The noguess logo opens into the nomiss logo" />;
}
