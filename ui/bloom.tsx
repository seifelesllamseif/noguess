import { useEffect, useRef } from "react"
import { still } from "@/ui/motion"

// Dot patterns of the 8 by 8 ordered dither: how bright a place must be for its dot to show.
const DITHER = Array.from({ length: 64 }, (_, i) => {
  let x = i % 8, y = (i >> 3) ^ x, n = 0
  for (let bit = 0; bit < 3; bit++, x >>= 1, y >>= 1) n = (n << 2) | ((y & 1) << 1) | (x & 1)
  return (n + 0.5) / 64
})
const CELLS = 120

/** The flower of an idea's own, and the one its project has in nomiss: its name says how many petals and how they turn. They open one after the other, from the middle out, as `open` goes from 0 to 1. */
function paint(canvas: HTMLCanvasElement, dot: number, name: string, ink: string, open: number) {
  const seed = [...name].reduce((n, c) => n + c.codePointAt(0)!, 0), petals = 5 + ((seed + 2) % 8), turn = (seed % 7) / 7, g = canvas.getContext("2d")!
  const all = Array.from({ length: petals }, (_, i) => { const a = ((i + turn) / petals) * Math.PI * 2 - Math.PI / 2; return { i, cos: Math.cos(a), sin: Math.sin(a), long: petals % 2 || i % 2 === 0 ? 0.96 : 0.7 } })
  canvas.width = canvas.height = CELLS * dot // which also clears it
  g.fillStyle = ink
  for (let row = 0; row < CELLS; row++) for (let col = 0; col < CELLS; col++) {
    const x = (col + 0.5) / CELLS * 2 - 1, y = (row + 0.5) / CELLS * 2 - 1, r = Math.hypot(x, y)
    let light = 0.16 * Math.exp(-r * r * 3.2)
    for (const { i, cos, sin, long } of all) {
      const along = (x * cos + y * sin) / long
      if (along < 0.12 || along > 1) continue
      const width = (0.85 / petals) * Math.sin(Math.PI * along ** 0.85), t = Math.abs(y * cos - x * sin) / width
      if (t < 1) light = Math.max(light, (along < open * petals - i ? 1 : 0.2) * (0.5 + 0.55 * along) * (1 - 0.6 * Math.exp(-((t / 0.16) ** 2)) - 0.45 * t ** 3))
    }
    if (r < 0.12) light = r < 0.045 || r > 0.095 ? 0 : 0.9
    if (light > DITHER[(row % 8) * 8 + (col % 8)]) g.fillRect(col * dot, row * dot, dot, dot)
  }
}
/** The same as a picture. */
export function bloom(name: string, ink: string, open: number) {
  const canvas = document.createElement("canvas")
  paint(canvas, 5, name, ink, open)
  return canvas.toDataURL()
}
/** On an invitation. It opens as far as `want` says, from 0 to 1, and takes its time. */
export function Bloom({ name, size, want }: { name: string; size: number; want: () => number }) {
  const ref = useRef<HTMLCanvasElement>(null), says = useRef(want)
  says.current = want
  useEffect(() => {
    let open = 0, drawn = -1, last = 0, frame = 0
    const dot = Math.max(1, Math.round((size / CELLS) * devicePixelRatio))
    const tick = (now: number) => {
      const to = says.current()
      open = still() ? to : open + (to - open) * (1 - Math.exp(-7 * Math.min(0.1, (now - last) / 1000)))
      last = now
      if (Math.abs(open - drawn) > 0.002) paint(ref.current!, dot, name, "#fafafa", drawn = open)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [name, size])
  return <canvas ref={ref} aria-hidden style={{ width: size, height: size }} className="block shrink-0" />
}
/** How far it is open while something is on its way: it opens and closes. */
export const breathing = () => still() ? 0.5 : 0.5 - 0.5 * Math.cos(performance.now() / 700)
