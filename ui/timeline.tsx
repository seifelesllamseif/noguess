import { useEffect, useMemo, useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "cn"
import { PARTS } from "@/lib/idea.ts"
import { Rolling, Seconds } from "@/ui/ask"
import { Flower } from "@/ui/flower"
import { CircleAlert, CircleHelp, Done, ListChecks, Path, Reading, Route, Search as Looking, Thinking, Writing } from "@/ui/icons"
import { follows, smooth } from "@/ui/motion"
import { Fold } from "@/ui/settings"
import { doing, grows, useKept, useLive, usePart, type Job, type Search, type Work } from "@/ui/store"

// How the AI's work shows while it goes on, after Pin UI's Thinking Timeline and Code Stream (THIRD-PARTY.md). Nothing in it is
// made up: a search and its pages are there once they are, and a step once that part of the answer is being written.
interface Step {
  key: string
  says: string
  sign?: React.ReactNode
  /** It hangs on a branch of the last one that does not. */
  hangs?: boolean
  search?: Search
  /** What is written, as it comes. */
  text?: string
}

/** The petal of the part it is at. */
const Marking = () => { const part = usePart(); return <Flower fills={[1, 1, 1, 1, 1, 1]} lit={part && [Object.keys(PARTS).indexOf(part)]} /> }

function steps(what: Work, { searched, at, text, names }: ReturnType<typeof useLive>): Step[] {
  const think = { key: "think", sign: <Thinking /> }, write = { key: "write", sign: <Writing /> }
  if (what === "look") return [{ ...think, says: "Thinking of what to look for" }, ...searched.map((search, i) => ({ key: `search ${i}`, says: search.words, search, hangs: true })), ...(at ? [{ ...write, says: "Writing down what they say" }] : [])]
  const marks = at === "points" || at === "gone" || at === "next"
  return [
    { ...think, says: "Thinking it through" },
    ...(grows(what) && text ? [{ ...write, says: "Writing it again", text }] : []),
    ...names.map((name, i) => ({ key: `name ${i}`, says: name, sign: what === "turn" ? <Route /> : <CircleHelp />, hangs: true })),
    ...(marks ? [{ key: "points", says: "Marking the guesses", sign: <Marking /> }] : []),
    ...(at === "next" ? [{ key: "next", says: "Picking what to find out next", sign: <ListChecks /> }] : []),
  ]
}
/** What it is at now, for who does not see it. */
export function useStep(what: Work) { return steps(what, useLive()).at(-1)!.says }

/** The signs of a step's life, on top of each other: one gives way to the next, and the last is a tick that stays. */
const Signs = ({ all, at }: { all: React.ReactNode[]; at: number }) => (
  <span aria-hidden className="signs grid h-5 place-items-center">{all.map((sign, i) => <span key={i} data-seen={i === at || undefined} className={cn("grid place-items-center", i === all.length - 1 && "text-success")}>{sign}</span>)}</span>
)

/** Everything it did so far, one under the other, and what it is at now. */
export function Steps({ what, className }: { what: Work; className?: string }) {
  const all = steps(what, useLive())
  return (
    <ol className={className}>
      {all.map(({ key, says, sign, hangs, search, text }, i) => {
        // Searches go on beside each other. The last one is read until something comes of it.
        const last = i === all.length - 1, pages = search?.pages, none = pages?.length === 0, on = search ? !pages || last && !none : last
        return (
          <li key={key} data-on={on || undefined} data-none={none || undefined} className={cn("step grid grid-cols-[1.5rem_minmax(0,1fr)_auto] gap-x-1.5 pb-2.5 text-[13px] leading-5 last:pb-0", hangs && "hangs ps-6")}>
            {hangs && <svg aria-hidden viewBox="0 0 24 20" className="branch"><Path r={8} pathLength="1" d="M12-8V10H25" /><Path r={8} pathLength="1" d="M12-8V10H25" /></svg>}
            {search ? <Signs all={[<Looking className="looks" />, <Reading />, none ? <CircleAlert className="text-warning" /> : <Done />]} at={!pages ? 0 : on ? 1 : 2} /> : <Signs all={[sign, <Done />]} at={on ? 0 : 1} />}
            <span dir="auto" className={cn("w-fit max-w-full text-pretty wrap-anywhere", on ? "shimmer" : "text-muted-foreground")}>{says}</span>
            {search && <Took {...search} />}
            {search && <Pages list={search.pages} />}
            {text !== undefined && <Stream text={text} />}
          </li>
        )
      })}
    </ol>
  )
}

/** How long one search goes on, and in the end how long it took, to a tenth of a second. */
function Took({ since, took }: { since: number; took?: number }) {
  const [, again] = useState(0)
  useEffect(() => { if (took === undefined) { const t = setInterval(() => again((n) => n + 1), 100); return () => clearInterval(t) } }, [took])
  return <span aria-hidden className="ps-2 text-xs leading-5 text-muted-foreground tabular-nums">{((took ?? performance.now() - since) / 1000).toFixed(1)}s</span>
}

const CHIP = "flex h-7 max-w-full min-w-0 items-center gap-1.5 rounded-full border bg-muted px-2.5 text-[13px] whitespace-nowrap", BONES = ["7.5rem", "5.75rem", "6.5rem"], FEW = 3
/** The pages a search brought back. Until then their places, which light passes over. */
function Pages({ list }: { list: Search["pages"] }) {
  const [all, setAll] = useState(false), shown = all ? list : list?.slice(0, FEW), more = (list?.length ?? 0) - FEW
  return (
    <span className="col-span-2 col-start-2 flex min-h-9 flex-wrap gap-1.5 pt-1.5 pb-0.5">
      {!list ? BONES.map((width, i) => <span key={width} aria-hidden style={{ width, "--i": i } as React.CSSProperties} className={cn(CHIP, "bone relative overflow-clip")} />)
        : !list.length ? <span className="leading-7 text-muted-foreground">No page found</span>
        : <>
          {shown!.map(({ name, url }, i) => <a key={url} href={url} target="_blank" rel="noreferrer" data-hit style={{ "--i": i % 5 } as React.CSSProperties} className={cn(CHIP, "chip outline-none transition-colors hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50")}><span className="truncate">{name}</span></a>)}
          {!all && more > 0 && <button type="button" data-hit onClick={() => setAll(true)} style={{ "--i": FEW } as React.CSSProperties} className={cn(CHIP, "chip text-muted-foreground outline-none transition-colors hover:border-ring hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50")}>{more} more</button>}
        </>}
    </span>
  )
}

/** The text as it is written, each word coming out of a blur. Its room is there from the first word on, so that nothing around it moves. */
export function Stream({ text }: { text: string }) {
  const words = useMemo(() => text.split(/(?<=\s)/), [text])
  return <p ref={follows} dir="auto" tabIndex={-1} className="goes-on col-span-2 col-start-2 mt-1 h-30 touch-pan-y overflow-y-auto overscroll-contain text-[13px] leading-5 text-pretty whitespace-pre-line wrap-anywhere text-foreground outline-none">{words.map((w, i) => <span key={i} className="word">{w}</span>)}</p>
}

/** On the toolbar while something is looked for whose place is not on the map, or out of view there. Its first line folds the rest away, and it stays that way. */
export function Strip({ job, elsewhere }: { job: Job; elsewhere: boolean }) {
  const [open, setOpen] = useKept("steps", true), says = `${doing(job.what)}${elsewhere ? `, for ${job.idea.name}` : ""}`, step = useStep(job.what), pages = useLive().searched.reduce((n, s) => n + (s.pages?.length ?? 0), 0)
  const line = <><Flower fills={[0, 0, 0, 0, 0, 0]} working /><span className="shimmer min-w-0 flex-1 truncate">{says}</span>{pages > 0 && <span className="flex text-xs leading-5 text-muted-foreground max-sm:hidden"><Rolling n={pages} />&nbsp;{pages === 1 ? "page" : "pages"}</span>}<Seconds since={job.since} /></>, ROW = "flex min-h-9 w-full items-center gap-2.5 px-3 py-1.5 text-start text-sm"
  return (
    <div ref={smooth} className={cn("card-in mb-2 max-w-(--room) self-center overflow-clip rounded-xl border bg-popover shadow-md", elsewhere ? "w-max" : "w-[min(26rem,var(--room))]")}>
      <span role="status" className="sr-only">{says}{!elsewhere && `: ${step}`}</span>
      {elsewhere ? <div aria-hidden className={ROW}>{line}</div> : <>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cn(ROW, "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset")}>{line}<ChevronDown className={cn("size-3.5 text-muted-foreground transition-[rotate] duration-200 ease-soft motion-reduce:transition-none", !open && "-rotate-90")} /></button>
        <Fold open={open}><div ref={follows} className={cn("goes-on overflow-y-auto overscroll-contain px-2.5 pt-1 pb-3", job.what === "look" ? "h-60" : grows(job.what) ? "h-52" : "h-32")}><Steps what={job.what} /></div></Fold>
      </>}
    </div>
  )
}
