import { useLayoutEffect, useRef } from "react"
import { cn } from "@/cn"
import { RING, STEM, TURNS, flower, path, type Petal as Shape } from "@/film/flower.ts"
import { Home } from "@/nod"

const { y, petals, dot } = flower(0)
/** The same petal with its foot at 0, to grow from there. */
const rooted = (p: Shape) => path(p.map((v, i) => (i === 1 || i === 3 ? v : v - p[0])) as Shape)
export const LEAF = rooted(RING)
/** Where each part of an idea is on it: six are petals, and what is hard to copy holds them up. */
export const PLACES = [...TURNS.map((turn) => ({ turn, foot: RING[0], d: LEAF })), { turn: 180, foot: STEM[0], d: rooted(STEM) }]
/** Nod is larger than the dot he is, and stands a little lower. */
const LIVES = 4.3, STANDS = dot.y + dot.r + 0.9 - LIVES

/** The logo in a drawing of 48 by 48. */
export const Mark = () => <>
  <g transform={`translate(24 ${y})`}>{petals.slice(0, -1).map(({ turn, petal }) => <path key={turn} transform={`rotate(${turn})`} d={path(petal)} />)}</g>
  <circle cx="24" cy={dot.y} r={dot.r} />
</>
export const Logo = ({ className }: { className?: string }) => <svg aria-hidden viewBox="0 0 48 48" fill="currentColor" className={cn("size-4.5 shrink-0", className)}><Mark /></svg>

const STAR = flower(9)
/** nomiss's own logo, which ours turns into: a project that is built with it. */
export const Nomiss = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 48 48" fill="currentColor" className={cn("size-4.5 shrink-0", className)}>
    <g transform={`translate(24 ${STAR.y})`}>{STAR.petals.map(({ turn, petal }) => <path key={turn} transform={`rotate(${turn})`} d={path(petal)} />)}</g>
    <circle cx="24" cy={STAR.dot.y} r={STAR.dot.r} />
  </svg>
)

/** How much of a part is known, from 0 to 1; null where nothing is said about it. */
type Fill = number | null

/** Full as far as it is known: twice as much is twice as large. The rest is a pale petal, or an outline where there is room for one: dashed while nothing is said. */
const Leaf = ({ d, fill }: { d: string; fill: Fill }) => (
  <g className="leaf" data-none={fill === null || undefined}>
    <path className="pale" d={d} />
    <path className="line" d={d} />
    <path className="full" d={d} style={{ transform: `scale(${Math.sqrt(fill ?? 0)})` }} />
  </g>
)

/** They move one after the other, the way one writes a question mark. */
const order = (i: number) => ({ "--i": i }) as React.CSSProperties

const BUDS: Fill[] = PLACES.map(() => 0)

/** The logo as the idea itself: each petal is one part of it, and so is the stem. */
export function Flower({ fills = BUDS, open, late, working, lit = [], out = 0, className, alive, onPick, onPoint }: {
  fills?: Fill[]
  /** Its dot is Nod. */
  alive?: boolean
  /** Large, with outlines and petals to press. */
  open?: boolean
  /** It opens just now: its petals fill after that. */
  late?: boolean
  working?: boolean
  /** The petals it is about just now. */
  lit?: number[]
  /** Its petals are so much further out, to have room for something in its middle. */
  out?: number
  className?: string
  onPick?: (i: number) => void
  onPoint?: (i: number | null) => void
}) {
  const svg = useRef<SVGSVGElement>(null)
  // Each petal is somewhere in its breath when the work is done, and goes to rest from there.
  useLayoutEffect(() => {
    if (!working) return
    const el = svg.current!
    el.dataset.working = ""
    return () => {
      const leaves = [...el.querySelectorAll(".leaf")], was = leaves.map((l) => { const { transform, opacity } = getComputedStyle(l); return { transform, opacity } })
      delete el.dataset.working
      leaves.forEach((l, i) => l.animate([was[i], { transform: "none", opacity: 1 }], { duration: 300, easing: "ease-out" }))
    }
  }, [working])
  return (
    <svg ref={svg} aria-hidden viewBox="0 0 48 48" fill="currentColor" data-open={open || undefined} data-picked={!!lit.length || undefined} style={late ? { "--wait": "0.42s" } as React.CSSProperties : undefined} className={cn("flower size-5 shrink-0 overflow-visible", className)}>
      <g transform={`translate(24 ${y})`}>
        {PLACES.map(({ turn, foot, d }, i) => (
          <g key={i} data-hit={onPick && ""} data-lit={lit.includes(i) || undefined} style={{ ...order(i), transform: `rotate(${turn}deg) translateY(${-foot - out}px)` }} onClick={onPick && (() => onPick(i))} onPointerEnter={onPoint && ((e) => { if (e.pointerType !== "touch") onPoint(i) })} onPointerLeave={onPoint && (() => onPoint(null))} className={cn("petal", onPick && "cursor-pointer")}>
            <Leaf d={d} fill={fills[i]} />
          </g>
        ))}
      </g>
      {/* Another one for each change: it lands when the petals have. */}
      {alive ? <Home at={`translate(24px, ${STANDS + out}px) scale(${LIVES})`} /> : <circle key={fills.join()} cx="24" cy={dot.y + out} r={dot.r} className="dot" />}
    </svg>
  )
}

/** One petal as a sign: full for what is known, an outline for a guess, dashed where nothing is said. With `i` it points as that part does in the flower. */
export const Petal = ({ fill, i, className }: { fill: Fill; i?: number; className?: string }) => (
  <svg aria-hidden viewBox="-6.6 -6.6 13.2 13.2" fill="currentColor" data-open className={cn("flower sign size-4 shrink-0", className)}>
    <g transform={`rotate(${i === undefined ? 0 : PLACES[i].turn}) translate(0 ${(RING[5] - RING[0]) / 2})`} className="petal"><Leaf d={LEAF} fill={fill} /></g>
  </svg>
)
