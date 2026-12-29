import { cn } from "@/cn"
import { Flower, Nomiss } from "@/flower"
import { Abacus, CircleHelp, Clock, Copy, Done, Globe, Hammer, Notice, PencilLine, RefreshCw, Route, Search, SlidersHorizontal, Speech, moves, type Icon } from "@/icons"
import { swaps } from "@/motion"
import { Cat } from "@/nod"
import type { Action } from "@/palette"

/** Something to do with the idea. `line` says what comes of it, or what there is of that already. */
export interface Option extends Action { does: "change" | "ask" | "turn" | "look" | "now" | "copy" | "count" | "try" | "build"; line: string; /** Its label where there is less room. */ short?: string; /** It is open. */ on?: boolean; off?: boolean; /** It is what to do with a score like this. */ fits?: boolean }

/** How large each is on the map, and how far from the card it is about: its words beside its picture, or below it where there is less room. `slim` is the one that others hang from. */
export const SIZE = { wide: { w: 208, h: 70, far: 88 }, small: { w: 84, h: 74, far: 64 }, slim: { w: 136, h: 34, far: 22 } }

/** What each is about, and what does it: they move as a hand comes near. */
const ART: Record<Option["does"], (fills: (number | null)[]) => [React.ReactNode, Icon]> = {
  change: (fills) => [<Flower fills={fills} className="size-8" />, PencilLine],
  ask: () => [<CircleHelp className="size-7.5" />, Done],
  turn: () => [<span className="fanned"><i /><i /><i /></span>, Route],
  look: () => [<Globe className="size-7.5" />, Search],
  now: () => [<Clock className="size-7.5" />, Search],
  copy: () => [<Cat className="size-7.5" />, Copy],
  count: () => [<Abacus className="size-7.5" />, SlidersHorizontal],
  try: () => [<Notice className="size-7.5" />, Speech],
  build: () => [<Nomiss className="size-8" />, Hammer],
}

/** One of them, with a picture of what it does. */
export function Choice({ option: { does, label, short = label, line, run, on, off, fits }, look, fills }: { option: Option; look: keyof typeof SIZE; fills: (number | null)[] }) {
  const [thing, Tool] = ART[does](fills), slim = look === "slim"
  return (
    <button type="button" data-hit data-fits={fits && !slim || undefined} aria-label={look === "small" && short !== label ? label : undefined} aria-description={slim ? undefined : line} aria-expanded={does === "change" || does === "build" ? !!on : undefined} disabled={off} onClick={run} onPointerEnter={(e) => e.pointerType !== "touch" && moves(e.currentTarget)}
      className={cn("option group/option flex size-full min-w-0 items-center border border-dashed bg-card text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50", slim ? "justify-center gap-2 rounded-full text-[13px] font-medium" : look === "wide" ? "gap-3 rounded-2xl p-2 pe-3 text-start" : "flex-col gap-1 rounded-2xl pt-1.5 pb-2 text-center")}>
      {slim ? <><RefreshCw className="size-4 text-muted-foreground" />{line}</> : <>
        <span aria-hidden className={cn("thing", look === "small" && "size-10! [&>:first-child]:scale-85")}>{thing}<Tool className="tool" /></span>
        <span className="grid w-full min-w-0 grid-cols-1">
          <span className={cn("truncate font-medium", look === "small" && "text-xs tracking-tight")}>{look === "small" ? short : label}</span>
          {look === "wide" && <span aria-hidden className="line relative h-5 text-[13px] leading-5 text-muted-foreground"><span key={line} ref={swaps} className="block truncate">{line}</span></span>}
        </span>
      </>}
    </button>
  )
}
