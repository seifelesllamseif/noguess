import { Minus } from "lucide-react"
import { cn } from "cn"
import { COUNTS, proven, type Sheet } from "@/idea"
import { Rolling } from "@/ask"
import { Petal } from "@/flower"
import { Scale } from "@/icons"
import { ALL } from "@/next"
import { play } from "@/sound"
import { BIG, Head } from "@/step"
import { set, useNow } from "@/store"

/** How much of a version is proven, where there is only room for a number. */
export const Percent = ({ n }: { n?: number | null }) => n == null ? null : <span className="shrink-0 text-xs leading-5 font-normal text-muted-foreground tabular-nums">{n}%<span className="sr-only"> proven</span></span>

/** The same in the middle of the flower it is counted from. Pressed, it says how. */
export function Middle({ sheet }: { sheet: Sheet }) {
  const { percent } = proven(sheet), on = useNow().step === ALL
  return <button type="button" data-hit aria-label={`${percent}% proven`} aria-pressed={on} onClick={() => { play(on ? "down" : "up"); set({ step: on ? null : ALL, part: null, card: null }) }} className="middle animate-in fill-mode-backwards animation-delay-100 animation-duration-300 fade-in-0"><b><Rolling n={percent} />%</b><span aria-hidden className="max-sm:hidden">proven</span></button>
}

const KINDS: [keyof typeof COUNTS, string, React.ReactNode][] = [
  ["shown", "A page, others or a try", <Petal fill={1} />], ["said", "Your own word", <Petal fill={0.5} />], ["guess", "A guess", <Petal fill={0} />], ["none", "Nothing said yet", <Petal fill={null} />], ["against", "Speaks against it", <Minus className="size-4" />],
]
/** 4½ is how one counts by hand. */
const halves = (n: number) => `${n}`.replace("-", "\u2212").replace(/\b0?\.5/, "½")

/** How that is counted: nobody rates an idea, its lines do. */
export function Counted({ sheet }: { sheet: Sheet }) {
  const { all, sum, percent } = proven(sheet)
  return (
    <div role="group" aria-label="How much is proven" aria-live="polite">
      <Head sign={<Scale />} name="How much is proven" />
      <h2 className={BIG}>{percent}%</h2>
      <div className="printer"><div className="slip">
        <dl className="grid gap-2.5">{KINDS.map(([kind, name, sign]) => { const n = all.filter((is) => is === kind).length; return <div key={kind} className={cn("flex items-center gap-2 px-1", !n && "text-muted-foreground")}><dt className="flex min-w-0 flex-1 items-center gap-2">{sign}{name}</dt><dd className="shrink-0 tabular-nums">{n} × {halves(COUNTS[kind])}</dd></div> })}</dl>
        <p className="total flex justify-between px-1 font-medium"><span>Altogether</span><span className="tabular-nums">{halves(sum)} of {all.length}</span></p>
      </div></div>
    </div>
  )
}
