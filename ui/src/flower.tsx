import { useEffect, useLayoutEffect, useRef } from "react"
import { cn } from "cn"
import { dot as comesAlive, type Dot as Creature, type Mood } from "@/dot"
import { RING, TURNS, flower, path, type Petal as Shape } from "@/film/flower.ts"
import { play } from "@/sound"

const { y, petals, dot } = flower(0)
const STEM = petals[TURNS.length].petal
/** The same petal with its foot at 0, to grow from there. */
const rooted = (p: Shape) => path(p.map((v, i) => (i === 1 || i === 3 ? v : v - p[0])) as Shape)
const LEAF = rooted(RING), STALK = rooted(STEM)
/** The dot that lives is larger than the one that is drawn, and stands a little lower. */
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

/** Full as far as it is known. The rest is a pale petal, or an outline where there is room for one: dashed while nothing is said. */
const Leaf = ({ d, fill }: { d: string; fill: Fill }) => (
  <g className="leaf" data-none={fill === null || undefined}>
    <path className="pale" d={d} />
    <path className="line" d={d} />
    <path className="full" d={d} style={{ transform: `scale(${fill ?? 0})` }} />
  </g>
)

/** They move one after the other, the way one writes a question mark. */
const order = (i: number) => ({ "--i": i }) as React.CSSProperties

/** The logo as the idea itself: each petal is one part of it, and the stem all of them. */
export function Flower({ fills, open, late, working, lit = [], className, alive, onPick, onPoint }: {
  fills: Fill[]
  /** In the place of its dot: one that lives. */
  alive?: React.ReactNode
  /** Large, with outlines and petals to press. */
  open?: boolean
  /** It opens just now: its petals fill after that. */
  late?: boolean
  working?: boolean
  /** The petals it is about just now. */
  lit?: number[]
  className?: string
  onPick?: (i: number) => void
  onPoint?: (i: number | null) => void
}) {
  const all = fills.reduce<number>((sum, f) => sum + (f ?? 0), 0) / fills.length, svg = useRef<SVGSVGElement>(null)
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
        {fills.map((fill, i) => (
          <g key={i} transform={`rotate(${TURNS[i]}) translate(0 ${-RING[0]})`} data-lit={lit.includes(i) || undefined} style={order(i)} onClick={onPick && (() => onPick(i))} onPointerEnter={onPoint && ((e) => { if (e.pointerType !== "touch") onPoint(i) })} onPointerLeave={onPoint && (() => onPoint(null))} className={cn("petal", onPick && "cursor-pointer")}>
            <Leaf d={LEAF} fill={fill} />
          </g>
        ))}
        <g transform={`rotate(180) translate(0 ${-STEM[0]})`} style={order(fills.length)} className="petal"><Leaf d={STALK} fill={fills.every((f) => f === null) ? null : all} /></g>
      </g>
      {/* Another one for each change: it lands when the petals have. */}
      {alive ? <g transform={`translate(24 ${STANDS}) scale(${LIVES})`}>{alive}</g> : <circle key={fills.join()} cx="24" cy={dot.y} r={dot.r} className="dot" />}
    </svg>
  )
}

/** The dot as the creature it is (dot.ts), glad each time `joy` goes up. A poke has a note, and eight of them are a scale. */
export function Dot({ mood, joy }: { mood: Mood; joy: number }) {
  const at = useRef<SVGGElement>(null), it = useRef<Creature>(null), had = useRef(0)
  useLayoutEffect(() => { it.current = comesAlive(at.current!, (n) => play("pluck", n % 8), !!at.current!.closest("[data-first]")); return it.current.end }, [])
  useEffect(() => it.current!.be(mood), [mood])
  useEffect(() => { if (joy > had.current) it.current!.glad(); had.current = joy }, [joy])
  return <g ref={at} data-hit className="dot" />
}

/** One petal as a sign: full for what is known, an outline for a guess, dashed where nothing is said. With `i` it points as that part does in the flower. */
export const Petal = ({ fill, i, className }: { fill: Fill; i?: number; className?: string }) => (
  <svg aria-hidden viewBox="-6.6 -6.6 13.2 13.2" fill="currentColor" data-open className={cn("flower sign size-4 shrink-0", className)}>
    <g transform={`rotate(${i === undefined ? 0 : TURNS[i]}) translate(0 ${(RING[5] - RING[0]) / 2})`} className="petal"><Leaf d={LEAF} fill={fill} /></g>
  </svg>
)
