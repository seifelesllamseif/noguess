import { useEffect, useRef, useState } from "react"
import { cn } from "@/cn"
import type { Idea, Question, Version } from "@/idea"
import { Field, Rolling, Seconds, useSeen } from "@/ask"
import { Brief } from "@/brief"
import { Copycat } from "@/copycat"
import { Flower } from "@/flower"
import { Check, ChevronLeft, Search } from "@/icons"
import { Lately } from "@/lately"
import { mascot } from "@/mascot"
import { follows } from "@/motion"
import { ALL, COPY, NOW, PLAN, SUM, TRY, WORK, asks, unsaid, type Given } from "@/next"
import { Sum } from "@/numbers"
import { Button } from "@/parts/button"
import { Kbd } from "@/parts/kbd"
import { ASK, Running, Score, Way } from "@/score"
import { Fold } from "@/settings"
import { play } from "@/sound"
import { doing, give, given, onward, set, useNow, type Job } from "@/store"
import { Swap } from "@/swap"
import { Steps } from "@/timeline"
import { Tip, taken } from "@/tip"
import { Trying } from "@/try"
import { side } from "@/version"

// What the card shows in place of the text, one thing at a time: a question, what the AI is at, the score, or what one can do with the idea.

export const BIG = "mt-2 mb-3 text-[19px] leading-7 font-medium text-pretty wrap-anywhere"
export const Head = ({ sign, name, children }: { sign: React.ReactNode; name: React.ReactNode; children?: React.ReactNode }) => (
  <div className="flex h-7 items-center gap-2 text-[13px] text-muted-foreground"><span className="grid w-5 shrink-0 place-items-center [&_svg]:size-4">{sign}</span><span className="min-w-0 flex-1 truncate">{name}</span>{children}</div>
)

export function Step({ idea, v, step, job }: { idea: Idea; v: Version; step: string; job: Job | null }) {
  const { goes } = useNow()
  // The night goes over into its morning.
  if (step === COPY || step === WORK && job?.what === "copy") return <Copycat idea={idea} v={v} job={step === WORK ? job : null} />
  if (step === WORK) return goes[idea.id] ? <Running idea={idea} v={v} /> : job && <Working job={job} />
  if (step === ALL) return <Score idea={idea} v={v} />
  if (step === NOW) return <Lately idea={idea} v={v} />
  if (step === TRY) return <Trying idea={idea} />
  if (step === SUM) return <Sum idea={idea} v={v} />
  if (step === PLAN) return <Brief idea={idea} v={v} />
  const all = asks(v)
  return <Asked ask={all.find(({ q }) => q === step)!} all={all} />
}

export interface Answer { says: string; /** It is theirs. */ on?: boolean; does: () => void; /** What opens below it. */ opens?: React.ReactNode; open?: boolean; /** What Next presses (forward.tsx), and with which keys. */ keys?: string | false; /** It is no answer, and makes its own sound. */ aside?: boolean; /** Not now. */ off?: boolean }
const MARK = "grid size-7 shrink-0 place-items-center rounded-lg border text-sm text-muted-foreground pointer-coarse:[&_[data-n]]:opacity-0 tabular-nums transition-colors group-aria-pressed/row:border-primary group-aria-pressed/row:bg-primary group-aria-pressed/row:text-primary-foreground [&_svg]:size-4"

/** Ways to answer, by pointer or by the number they show. Enter is the first one, where that is a yes. */
export function Answers({ all, yes }: { all: Answer[]; yes?: boolean }) {
  // One press can start work.
  const seen = useSeen(), pick = (one?: Answer) => { if (one && !one.off && seen()) one.does() }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || taken(e)) return
      if (/^[1-9]$/.test(e.key)) { e.preventDefault(); pick(all[Number(e.key) - 1]) } // or it is written in the field that opens
      else if (yes && e.key === "Enter" && !(e.target as Element).closest?.("button, a")) pick(all[0])
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  })
  return (
    <ul onKeyDown={(e) => { if (e.repeat && e.key === "Enter") e.preventDefault() }} className="-mx-2.5 grid grid-cols-1 gap-0.5">
      {all.map((one, i) => (
        <li key={one.says}>
          <button type="button" data-hit data-next={one.keys ? "" : undefined} data-quiet={one.aside ? "" : undefined} aria-pressed={!!one.on} aria-expanded={one.opens ? !!one.open : undefined} disabled={one.off} onClick={(e) => e.detail < 2 && pick(one)}
            className="group/row relative flex min-h-12 w-full items-start gap-3.5 rounded-xl px-2.5 py-2.5 text-start text-[17px] leading-7 max-sm:min-h-11.5 max-sm:py-2 max-sm:text-base max-sm:leading-7 transition-[color,background-color,opacity] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50 aria-pressed:bg-accent">
            {one.keys && <span aria-hidden className="holds" />}
            <span aria-hidden data-mark className={MARK}><Swap on={!!one.on} from={<span data-n>{i + 1}</span>} to={<Check />} /></span>
            <span dir={side(one.says)} className={cn("along min-w-0 flex-1 wrap-anywhere first-letter:uppercase", one.aside && "text-muted-foreground")}>{one.says}</span>
            {one.keys && <Kbd className="mt-1 pointer-coarse:hidden">{one.keys}</Kbd>}
          </button>
          {one.opens && <Fold open={!!one.open}>{one.opens}</Fold>}
        </li>
      ))}
    </ul>
  )
}

/** One question, and how far that is from the score. What they write counts as it is written: going on takes it along. */
function Asked({ ask: { q, options }, all }: { ask: Question; all: Question[] }) {
  const { job } = useNow(), mine = given()[q], own = mine?.said !== undefined && mine.how !== "pick", at = all.findIndex((a) => a.q === q)
  const [writes, setWrites] = useState(own), [text, setText] = useState(own ? mine!.said! : ""), [was] = useState(mine), here = useRef<HTMLDivElement>(null), going = useRef(0)
  useEffect(() => () => clearTimeout(going.current), [])
  /** Long enough to see what was picked. */
  const answer = (as: Given, ms = 320) => {
    if (going.current) return
    give({ [q]: as })
    going.current = window.setTimeout(onward, ms)
  }
  const writing: Answer = {
    says: "Something else", on: own, open: writes, does: () => setWrites(!writes),
    opens: <div className="pb-1"><Field label="In your own words" action="Next" focus={writes} value={text} onAway={() => { setWrites(false); here.current!.querySelector<HTMLElement>("[aria-expanded]")!.focus({ preventScroll: true }) }}
      onChange={(said) => { setText(said); give({ [q]: said.trim() ? { said } : undefined }) }} onSend={() => answer({ said: text }, 0)} /></div>,
  }
  const unsure: Answer = { says: "I don’t know", aside: true, on: mine?.how === "unsure", keys: unsaid(was, mine) && "Hold Space", does: () => { play("tap"); mascot.does("think", "I’ll find out"); answer({ how: "unsure" }) } }
  return (
    <div ref={here} role="group" aria-label="A question" aria-live="polite" dir={side(q)}>
      <div dir="ltr" className="flex h-7 items-center justify-between text-[15px] text-muted-foreground">
        <p className="flex whitespace-pre"><b className="flex font-semibold text-foreground"><Rolling n={at + 1} /> of {all.length}</b>, then your score</p>
        <span className="flex items-center gap-2">
          {job && <span role="status" className="flex items-center gap-1.5 text-[13px]"><Search className="looks size-3.5" /><span className="max-sm:sr-only">{doing(job.what)}</span></span>}
          {at > 0 && <Tip label="The one before" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="The one before" onClick={() => { play("down"); set({ step: all[at - 1].q }) }}><ChevronLeft /></Button></Tip>}
        </span>
      </div>
      <div className="mt-2.5 mb-5 max-sm:mb-3.5"><Way of={all.length} at={at + 1} /></div>
      <h2 className={cn(ASK, "mb-4 max-sm:mb-2.5")}>{q}</h2>
      <Answers all={[...options.map((said): Answer => ({ says: said, on: mine?.said === said, does: () => { play("pick", options.indexOf(said)); answer({ said, how: "pick" }) } })), writing, unsure]} />
    </div>
  )
}

/** What the AI is at, for as long as nobody is at something else. */
const Working = ({ job }: { job: Job }) => (
  <div role="group" aria-label={doing(job.what)}>
    <Head sign={<Flower working />} name={<span role="status" className="shimmer text-sm">{doing(job.what)}</span>}><Seconds since={job.since} /></Head>
    <div ref={follows} className={cn("goes-on mt-3 h-72 overflow-y-auto overscroll-contain pb-2")}><Steps what={job.what} /></div>
  </div>
)
