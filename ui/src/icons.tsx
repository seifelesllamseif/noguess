import { cn } from "@/cn"
import type { State } from "@/idea"
import { still } from "@/motion"
import { usePrefs } from "@/prefs"

/**
 * The icons that are nomiss's own: flat ends, sharp corners, a line that is cut somewhere, and one solid piece. What has a
 * `data-m` moves when its button is pressed. Small signs (a tick, a cross, arrows, the marks of a step) are Lucide's.
 * With round corners, as Settings says, `soft` bends every corner of the same drawing, and page.css rounds the ends of both.
 */
type Props = React.SVGProps<SVGSVGElement>
export type Icon = React.ComponentType<{ className?: string; strokeWidth?: number; "aria-hidden"?: boolean }>
const drawn = (parts: React.ReactNode) => ({ className, ...props }: Props) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" {...props} className={cn("drawn", className)}>{parts}</svg>
)
type Point = [x: number, y: number, arc?: string]
/** The same path with each corner between two straight lines bent by `r`, or by half the shorter line. */
function soft(path: string, r: number) {
  const lines: { points: Point[]; closed: boolean }[] = []
  let x = 0, y = 0
  for (const [, command, rest] of path.matchAll(/([a-z])([^a-z]*)/gi)) {
    const n = rest.match(/-?\d*\.?\d+/g)?.map(Number) ?? [], kind = command.toUpperCase(), from = command !== kind
    if (kind === "Z") { const line = lines.at(-1)!; line.closed = true; [x, y] = line.points[0]; continue }
    const size = kind === "A" ? 7 : kind === "H" || kind === "V" ? 1 : 2
    for (let i = 0; i < n.length; i += size) {
      const end = n.slice(i, i + size), [ox, oy] = from ? [x, y] : [0, 0]
      if (kind === "H") x = ox + end[0]
      else if (kind === "V") y = oy + end[0]
      else [x, y] = [ox + end.at(-2)!, oy + end.at(-1)!]
      if (kind === "M" && !i) lines.push({ points: [], closed: false })
      lines.at(-1)!.points.push([x, y, kind === "A" ? end.slice(0, 5).join(" ") : undefined])
    }
  }
  return lines.map(({ points: all, closed }) => {
    const first = all[0], last = all.at(-1)!
    const points = closed && !last[2] && first[0] === last[0] && first[1] === last[1] ? all.slice(0, -1) : all, n = points.length
    return points.map((at, i) => {
      const before = points[(i + n - 1) % n], after = points[(i + 1) % n], go = i ? at[2] ? `A${at[2]} ` : "L" : "M"
      if (!closed && (!i || i === n - 1) || at[2] || after[2]) return `${go}${at[0]} ${at[1]}`
      const [a, b] = [before, after].map((to) => { const far = Math.hypot(to[0] - at[0], to[1] - at[1]), part = Math.min(r, far / 2) / far; return [at[0] + (to[0] - at[0]) * part, at[1] + (to[1] - at[1]) * part].join(" ") })
      return `${go}${a}Q${at[0]} ${at[1]} ${b}`
    }).join("") + (closed ? "Z" : "")
  }).join("")
}
const cache = new Map<string, string>()
export function Path({ d, r = 2.4, ...props }: { d: string; r?: number; "data-m"?: string; className?: string; pathLength?: string; fill?: string; stroke?: string; strokeWidth?: string; strokeLinejoin?: "bevel" }) {
  const round = usePrefs().corners === "round", key = r + d
  if (round && !cache.has(key)) cache.set(key, soft(d, r))
  return <path {...props} d={round ? cache.get(key) : d} />
}
/** A line that draws itself. */
const Draw = ({ d }: { d: string }) => <Path data-m="draw" pathLength="1" d={d} />
/** The solid piece: a shape, or a square about a point. */
const Solid = ({ d, m }: { d: string; m?: string }) => <Path data-m={m} r={1.6} d={d} fill="currentColor" stroke="none" />
const Dot = ({ x, y, s = 3, m }: { x: number; y: number; s?: number; m?: string }) => <Solid m={m} d={`M${x - s / 2} ${y - s / 2}h${s}v${s}h${-s}z`} />
/** A ring cut in `n` places, `gap` tenths of a piece wide. */
const Ring = ({ x = 12, y = 12, r, n, gap, at = 0, m }: { x?: number; y?: number; r: number; n: number; gap: number; at?: number; m?: string }) =>
  <circle data-m={m} cx={x} cy={y} r={r} pathLength={n * 10} strokeDasharray={`${10 - gap} ${gap}`} strokeDashoffset={-gap / 2 - at} />

const PAGE = <><Path d="M12.4 3H5v18h14V9.6" /><Solid d="M14.6 2 20 7.4h-5.4z" /></>

export const Settings = drawn(<g data-m="turn"><Path d="M9.3 5.6h5.4l3.7 3.7v5.4l-3.7 3.7H9.3l-3.7-3.7V9.3z" /><Path strokeWidth="3.6" d="M12 4.8V1.6M12 19.2v3.2M4.8 12H1.6M19.2 12h3.2M17.1 6.9l2.2-2.2M17.1 17.1l2.2 2.2M6.9 17.1l-2.2 2.2M6.9 6.9 4.7 4.7" /><Dot x={12} y={12} s={3.6} /></g>)
export const CircleHelp = drawn(<><Path d="M8.5 18H4V4h12.5L20 7.5V18h-7.5l-4 3.6z" /><g data-m="wave"><Path d="M9.2 9.7V8h5.4v3.4H12v1.9" /><Dot x={12} y={15.3} s={2} /></g></>)
/** The same bubble: what was said. */
export const Speech = drawn(<><Path d="M8.5 18H4V4h12.5L20 7.5V18h-7.5l-4 3.6z" /><Draw d="M8 9h8" /><Draw d="M8 13h4.5" /></>)
export const History = drawn(<><Path data-m="back" d="M4.7 7.6A8.5 8.5 0 1 1 3.6 13.4M4 2.8v5.4h5.4" /><Path d="M12 7v6h4.4" /></>)
export const FileText = drawn(<>{PAGE}<Draw d="M8.5 13h7" /><Draw d="M8.5 17h4" /></>)
export const CircleAlert = drawn(<><Path d="M12.5 3H8.3L3 8.3v7.4L8.3 21h7.4l5.3-5.3V8.3L17.5 4.8" /><g data-m="wave"><Path strokeWidth="2.4" d="M12 7v6" /><Dot x={12} y={16} s={2.4} /></g></>)
export const Info = drawn(<><Ring r={9} n={2} gap={1.5} at={-2.5} /><Path strokeWidth="2.4" d="M12 11v6.2" /><Dot x={12} y={7.7} s={2.4} /></>)
export const Target = drawn(<><Dot m="grow" x={12} y={12} s={3.4} /><Ring m="grow" r={5} n={2} gap={2} at={2.5} /><Ring m="grow" r={9} n={4} gap={2} /></>)
export const Search = drawn(<g data-m="wave"><Ring x={10.2} y={10.2} r={7} n={1} gap={1.3} at={-1.25} /><Path strokeWidth="3.4" d="m16.6 16.6 5 5" /></g>)
export const Plus = drawn(<Path data-m="turn" strokeWidth="2.4" d="M12 3.5v17M3.5 12h17" />)
export const Undo2 = drawn(<Path data-m="left" d="M9.5 3.5 4 9l5.5 5.5M4.5 9h12L20 12.5v4M17 20H9.5" />)
export const Redo2 = drawn(<Path data-m="right" d="M14.5 3.5 20 9l-5.5 5.5M19.5 9h-12L4 12.5v4M7 20h7.5" />)
export const ListChecks = drawn(<><Draw d="M2.8 7 5.4 9.6 10 4.4" /><Path data-m="grow" d="M4 14.5h5v5H4z" /><Path d="M13 7h8.5M13 17h5" /></>)
export const PanelLeft = drawn(<><Path d="M13 5H3v14h18V5h-4.5" /><Solid m="left" d="M6 8h4v8H6z" /></>)
export const Maximize = drawn(<><Path data-m="grow" d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /><Dot m="grow" x={12} y={12} s={3.4} /></>)
export const Copy = drawn(<><Path d="M6 15.5H3.5v-12h12V6" /><Path data-m="apart" d="M9 9h11.5v7.7l-3.8 3.8H9z" /></>)
export const Download = drawn(<><g data-m="drop"><Path d="M12 2.5v3M12 7v3" /><Solid d="M6 9.5h12l-6 6z" /></g><Path d="M4 15.5v5h16v-5" /></>)
export const FileDown = drawn(<>{PAGE}<g data-m="drop"><Path d="M12 10.5v3" /><Solid d="M8 13h8l-4 4.5z" /></g></>)
export const ImageDown = drawn(<><Path d="M12.5 4H4v16h16v-8.5" /><Dot m="rise" x={18} y={6} s={5} /><Path d="m4.5 17.5 5-5 3.5 3.5 2.5-2.5 4 4" /></>)
export const SlidersHorizontal = drawn(<><Path d="M2.5 7H6M15 7h6.5M2.5 17H9M18 17h3.5" /><Solid m="right" d="M7.5 4H13.5v6H7.5z" /><Path data-m="left" d="M11.5 14.5h4.5v5h-4.5z" /></>)
export const RefreshCw = drawn(<g data-m="half"><Path d="M4 11.5V6h11M20 12.5V18H9" /><Solid d="M14.5 1.5 20 6l-5.5 4.5zM9.5 13.5 4 18l5.5 4.5z" /></g>)
export const SunMoon = drawn(<><Path data-m="wave" d="M20 14.7A8.6 8.6 0 1 1 9.3 4a7.4 7.4 0 0 0 10.7 10.7z" /><Solid m="grow" d="m17.5 2 3 3-3 3-3-3z" /></>)
export const Globe = drawn(<><Ring r={9} n={2} gap={1.5} at={-2.5} /><Path data-m="open" strokeLinejoin="bevel" d="M12 3 8 8v8l4 5 4-5V8z" /><Path d="M3 12h18" /></>)
export const PencilLine = drawn(<><Path data-m="wave" d="M15.5 3.5l5 5L9 20H4v-5zM12 7l5 5" /><Draw d="M13.5 20h8" /></>)
export const Power = drawn(<><Path data-m="drop" strokeWidth="2.6" d="M12 2v9.5" /><Path d="M8 5.2 4 9.2v6.6L8.7 20.5h6.6L20 15.8V9.2l-4-4" /></>)
export const Route = drawn(<><Draw d="M10 18.5h9.5V12h-15V5.5h9" /><Dot m="grow" x={5.5} y={18.5} s={6} /><Path data-m="grow" d="M16 3h5v5h-5z" /></>)

export const Folder = drawn(<><Path d="M15 7.5h6V20H3V4.5h6.5l3 3" /><Solid m="rise" d="M6.5 11.5h7v5h-7z" /></>)
export const Link = drawn(<g transform="rotate(-45 12 12)"><Path data-m="right" d="M9.5 7.5H4.7L1.9 10.3v3.4l2.8 2.8h4.8" /><Path data-m="left" d="M14.5 7.5h4.8l2.8 2.8v3.4l-2.8 2.8h-4.8" /><Path d="M7.5 12h9" /></g>)
export const Invite = drawn(<><Path data-m="rise" d="M5.5 3.5h4.6l2.4 2.4v5.2h-7z" /><Path d="M2.5 20.5v-3L6 14.5h6l3.5 3v3" /><Path data-m="rise" d="M19 7v7M15.5 10.5h7" /></>)
export const UserRound = drawn(<><Path data-m="rise" d="M8 3.5h5.2L16 6.3v5.2H8z" /><Path d="M4 21v-3.2L7.5 15h9l3.5 2.8V21" /></>)
export const Trash2 = drawn(<><Path data-m="rise" d="M3.5 6.5h17M9 3h6" /><Path d="m5.7 9.5 1 11h10.6l1-11M12 11.5v5" /></>)

/** What a step of the AI's work is (timeline.tsx). Each moves the way what it stands for does, for as long as that goes on (page.css). */
export const Thinking = drawn(<><Ring m="ratchet" r={8.5} n={3} gap={3.2} /><Dot m="beat" x={12} y={12} s={4.8} /></>)
export const Reading = drawn(<>{PAGE}<Path data-m="line" pathLength="1" d="M8.5 9.5h3" /><Path data-m="line" pathLength="1" d="M8.5 13.2h7" /><Path data-m="line" pathLength="1" d="M8.5 16.9h7" /></>)
export const Writing = drawn(<><g data-m="pen"><Path data-m="scribble" d="M2.5 18.5v-3.4l8-8 3.4 3.4-8 8z" /></g><Path data-m="ink" pathLength="1" d="M2.5 21.8h12" /></>)
/** That is done. */
export const Done = drawn(<><Path r={3.9} d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8z" fill="currentColor" stroke="none" /><Path data-m="tick" pathLength="1" stroke="var(--background)" strokeWidth="2.4" d="m7.4 12.4 3.2 3.2 6-6.6" /></>)

/** An idea that grows. */
export const Sprout = drawn(<><Path d="M12 21.5V10.5" /><Path data-m="grow" d="M12 15H7.5L3.5 11V8H8l4 4z" /><Solid m="grow" d="M12 11h4.6L21.5 6.1V2.5H17L12 7.5z" /></>)
/** Left for another time. */
export const Pause = drawn(<><Solid m="grow" d="M5.5 4h5v16h-5z" /><Path data-m="grow" d="M14.5 5h3.5v14h-3.5z" /></>)
export const Dropped = drawn(<><Ring r={9} n={2} gap={1.5} at={-2.5} /><Path data-m="grow" strokeWidth="2.4" d="m8.7 8.7 6.6 6.6M15.3 8.7l-6.6 6.6" /></>)
export const Hammer = drawn(<g data-m="wave"><Solid d="M4.5 3h11L20 7.5v3.3H4.5z" /><Path strokeWidth="3" d="M11 12.8v8.7" /></g>)
/** What something would cost. */
export const Scale = drawn(<><Path d="M12 2.5V17M4.5 6.5H10M14 6.5h5.5M7.5 20.5h9" /><Path data-m="rise" d="M4.9 9 2 15.5h5.8z" /><Solid m="drop" d="M19.1 8.5 16 16h6.2z" /></>)

/** What it comes to: beads that are pushed along their rods. */
export const Abacus = drawn(<><Path d="M4 2.5v19M20 2.5v19M4 7.5h16M4 16.5h16" /><Solid m="right" d="M6.5 4.5h3.4v6H6.5z" /><Solid m="right" d="M11 4.5h3.4v6H11z" /><Solid m="left" d="M14 13.5h3.4v6H14z" /></>)
/** Something to try out there: a sheet that is put up, with strips to tear off. One is gone. */
export const Notice = drawn(<><Path d="M20 12.5V3H4v18h11.5" /><Draw d="M8 7.5h8" /><Path d="M4 13h11.5M7.8 13v8M11.6 13v8M15.4 13v8" /><Solid m="drop" d="M18 15.5h3.8V23H18z" /></>)
/** That its time is now: the last part of an hour. */
export const Clock = drawn(<><Ring r={9} n={2} gap={1.5} at={-2.5} /><Solid m="turn" d="M12 12V5.5A6.5 6.5 0 0 1 18.5 12z" /></>)
/** What is built first: something that goes into its box, which stands open. */
export const Crate = drawn(<><Path d="M4.2 10v10.5h15.6V10M4.2 10 1.8 5.4M19.8 10l2.4-4.6" /><Solid m="drop" d="M8.7 7.6h6.6v6.6H8.7z" /></>)

/** The small signs, as Lucide draws them (THIRD-PARTY.md). */
const sign = (parts: React.ReactNode) => ({ className, ...props }: Props) => (
  <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props} className={cn("lucide", className)}>{parts}</svg>
)
export const ArrowDown = sign(<path d="M12 5v14m7-7-7 7-7-7" />)
export const ArrowRight = sign(<path d="M5 12h14m-7-7 7 7-7 7" />)
export const ArrowUp = sign(<path d="m5 12 7-7 7 7m-7 7V5" />)
export const ArrowUpRight = sign(<path d="M7 7h10v10M7 17 17 7" />)
export const Check = sign(<path d="M20 6 9 17l-5-5" />)
export const ChevronDown = sign(<path d="m6 9 6 6 6-6" />)
export const ChevronLeft = sign(<path d="m15 18-6-6 6-6" />)
export const ChevronRight = sign(<path d="m9 18 6-6-6-6" />)
export const CornerDownLeft = sign(<path d="M20 4v7a4 4 0 0 1-4 4H4m5-5-5 5 5 5" />)
export const Ellipsis = sign(<path d="M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm7 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zM6 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0z" />)
export const LoaderCircle = sign(<path d="M21 12a9 9 0 1 1-6.219-8.56" />)
export const Minus = sign(<path d="M5 12h14" />)
export const Square = sign(<rect width="18" height="18" x="3" y="3" rx="2" />)
export const X = sign(<path d="M18 6 6 18M6 6l12 12" />)

export const OF_STATE: Record<State, Icon> = { shaping: Sprout, parked: Pause, dropped: Dropped, building: Hammer }

const MOVES: Record<string, Keyframe[]> = {
  turn: [{ rotate: "0deg" }, { rotate: "90deg" }],
  half: [{ rotate: "0deg" }, { rotate: "180deg" }],
  back: [{ rotate: "0deg" }, { rotate: "-360deg" }],
  wave: [{ rotate: "0deg" }, { rotate: "-14deg" }, { rotate: "10deg" }, { rotate: "0deg" }],
  rise: [{ translate: "0 0" }, { translate: "0 -1.8px" }, { translate: "0 0" }],
  drop: [{ translate: "0 -4px", opacity: 0 }, { translate: "0 0", opacity: 1 }],
  left: [{ translate: "0 0" }, { translate: "-2.5px 0" }, { translate: "0 0" }],
  right: [{ translate: "0 0" }, { translate: "2.5px 0" }, { translate: "0 0" }],
  apart: [{ translate: "-3px -3px" }, { translate: "0 0" }],
  open: [{ scale: "1 1" }, { scale: "0.72 1" }, { scale: "1 1" }],
  grow: [{ scale: "0.7" }, { scale: "1" }],
  draw: [{ strokeDasharray: "1 1", strokeDashoffset: 1 }, { strokeDasharray: "1 1", strokeDashoffset: 0 }],
}

/** The first icon in `el` does what it stands for, or all of them. */
export function moves(el: Element | null | undefined, all = true) {
  if (still()) return
  const parts = [...el?.querySelectorAll(".drawn") ?? []].slice(0, all ? undefined : 1).flatMap((icon) => [...icon.querySelectorAll<SVGElement>("[data-m]")])
  parts.forEach((part, i) => part.animate(MOVES[part.dataset.m!] ?? MOVES.grow, { duration: 380, delay: i * 50, easing: "cubic-bezier(0.2, 0, 0, 1)", fill: "backwards" }))
}
// Before the click does its work: a menu closes on it.
addEventListener("click", (e) => { if (e.target instanceof Element) moves(e.target.closest("button, a, [role^=menuitem], [role=tab], [role=option], [role=switch]"), false) }, true)
