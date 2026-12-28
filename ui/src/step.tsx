import { useEffect, useRef, useState } from "react"
import { Check, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/cn"
import { PARTS, fills, research, type Idea, type Version } from "@/idea"
import { Field, Rolling, Seconds } from "@/ask"
import { Brief } from "@/brief"
import { Copycat } from "@/copycat"
import { Flower, Petal } from "@/flower"
import { CircleHelp, Globe, RefreshCw } from "@/icons"
import { Lately } from "@/lately"
import { mascot } from "@/mascot"
import { follows, pops } from "@/motion"
import { ALL, COPY, FOUND, NOW, PLAN, SUM, TRY, WORK, asks, finds, news, skips, some, type Ask, type Given } from "@/next"
import { Sum } from "@/numbers"
import { Button } from "@/parts/button"
import { Kbd } from "@/parts/kbd"
import { Counted } from "@/proven"
import { Fold } from "@/settings"
import { play } from "@/sound"
import { askOthers, doing, failed, forward, give, given, onward, quick, set, useNow, type Job, type Kind } from "@/store"
import { Swap } from "@/swap"
import { Steps } from "@/timeline"
import { Tip, taken } from "@/tip"
import { Trying } from "@/try"
import { KEYS, Source, side } from "@/version"

// What the card shows in place of the text, one thing at a time: a guess, a question, what was found, or what the AI is at.

export const BIG = "mt-2 mb-3 text-[19px] leading-7 font-medium text-pretty wrap-anywhere"
export const Head = ({ sign, name, children }: { sign: React.ReactNode; name: React.ReactNode; children?: React.ReactNode }) => (
  <div className="flex h-7 items-center gap-2 text-[13px] text-muted-foreground"><span className="grid w-5 shrink-0 place-items-center [&_svg]:size-4">{sign}</span><span className="min-w-0 flex-1 truncate">{name}</span>{children}</div>
)

export function Step({ idea, v, step, job }: { idea: Idea; v: Version; step: string; job: Job | null }) {
  useNow()
  // The night goes over into its morning.
  if (step === COPY || step === WORK && job?.what === "copy") return <Copycat idea={idea} v={v} job={step === WORK ? job : null} />
  if (step === WORK) return job && <Working job={job} />
  if (step === FOUND) return <Found idea={idea} v={v} />
  if (step === NOW) return <Lately idea={idea} v={v} />
  if (step === TRY) return <Trying idea={idea} />
  if (step === SUM) return <Sum idea={idea} v={v} />
  if (step === PLAN) return <Brief idea={idea} v={v} />
  if (step === ALL) return <Counted sheet={v.sheet!} />
  const all = asks(v, given()), one = all.find(({ q }) => q === step)!
  return <Asked v={v} ask={one} all={all.filter((a) => !a.point === !one.point)} />
}

export interface Answer { says: string; /** It is theirs. */ on?: boolean; does: () => void; /** What opens below it. */ opens?: React.ReactNode; open?: boolean; /** What Next presses (forward.tsx), and with which keys. */ keys?: string | false; /** It is no answer, and makes its own sound. */ aside?: boolean; /** Not now. */ off?: boolean }
const MARK = "grid size-6 shrink-0 place-items-center rounded-md border text-xs text-muted-foreground pointer-coarse:[&_[data-n]]:opacity-0 tabular-nums transition-colors group-aria-pressed/row:border-primary group-aria-pressed/row:bg-primary group-aria-pressed/row:text-primary-foreground [&_svg]:size-3.5"

/** Ways to answer, by pointer or by the number they show. Enter is the first one, where that is a yes. */
export function Answers({ all, yes }: { all: Answer[]; yes?: boolean }) {
  // One press can start work: the second click of a double one, or a key held down, is no answer to what has just come up.
  const [since] = useState(() => performance.now()), pick = (one?: Answer) => { if (one && !one.off && performance.now() - since > 250) one.does() }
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
    <ul onKeyDown={(e) => { if (e.repeat && e.key === "Enter") e.preventDefault() }} className="-mx-2 grid grid-cols-1">
      {all.map((one, i) => (
        <li key={one.says}>
          <button type="button" data-hit data-next={one.keys ? "" : undefined} data-quiet={one.aside ? "" : undefined} aria-pressed={!!one.on} aria-expanded={one.opens ? !!one.open : undefined} disabled={one.off} onClick={(e) => e.detail < 2 && pick(one)}
            className="group/row relative flex min-h-10 w-full items-start gap-3 rounded-lg p-2 text-start text-[15px] leading-6 transition-[color,background-color,opacity] outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50">
            {one.keys && <span aria-hidden className="holds" />}
            <span aria-hidden data-mark className={MARK}><Swap on={!!one.on} from={<span data-n>{i + 1}</span>} to={<Check />} /></span>
            <span dir={side(one.says)} className={cn("along min-w-0 flex-1 wrap-anywhere first-letter:uppercase", one.aside && "text-muted-foreground")}>{one.says}</span>
            {one.keys && <Kbd className="mt-0.5 pointer-coarse:hidden">{one.keys}</Kbd>}
          </button>
          {one.opens && <Fold open={!!one.open}>{one.opens}</Fold>}
        </li>
      ))}
    </ul>
  )
}

/** A guess to call right, or a question. What they write counts as it is written: going on takes it along. */
function Asked({ v, ask: { q, options, point, n }, all }: { v: Version; ask: Ask; all: Ask[] }) {
  const mine = given()[q], own = mine?.said !== undefined && !options.includes(mine.said), at = all.findIndex((a) => a.q === q), { job } = useNow()
  const [writes, setWrites] = useState(own), [text, setText] = useState(own ? mine!.said! : ""), [was] = useState(mine), here = useRef<HTMLDivElement>(null), going = useRef(0)
  useEffect(() => () => clearTimeout(going.current), [])
  const right = (on: boolean) => quick("confirm", { n, text: point!.text, on }).catch((e: Error) => { give({ [q]: undefined }); failed(e) })
  /** Long enough to see what was picked. */
  const answer = (as: Given, ms = 320) => {
    if (going.current) return
    if (mine?.how === "right") void right(false)
    give({ [q]: as })
    going.current = window.setTimeout(onward, ms)
  }
  const yes = () => {
    if (going.current) return
    if (mine?.how !== "right") { play("right"); pops(here.current!.querySelector("[data-mark]")!); mascot.does("clap"); void right(true) }
    give({ [q]: { how: "right" } })
    going.current = window.setTimeout(onward, 520)
  }
  const writing: Answer = {
    says: point ? "Not quite" : "Something else", on: own, open: writes, does: () => setWrites(!writes),
    opens: <div className="pb-1"><Field label={point ? "What is it then?" : "In your own words"} action="Next" focus={writes} value={text} onAway={() => { setWrites(false); here.current!.querySelector<HTMLElement>("[aria-expanded]")!.focus({ preventScroll: true }) }}
      onChange={(said) => { setText(said); if (mine?.how === "right") void right(false); give({ [q]: said.trim() ? { said } : undefined }) }} onSend={() => answer({ said: text }, 0)} /></div>,
  }
  const skip: Answer = { says: "Skip", aside: true, on: mine?.how === "skip", keys: skips(was, mine) && "Hold Space", does: () => { play("tap"); answer({ how: "skip" }, 240) } }
  const unsure: Answer = { says: "I don’t know", on: mine?.how === "unsure", does: () => { mascot.does("think", "I’ll find out"); answer({ how: "unsure" }) } }
  return (
    <div ref={here} role="group" aria-label={point ? "A guess" : "A question"} aria-live="polite" dir={side(point?.text ?? q)}>
      <Head sign={point ? <Petal i={KEYS.indexOf(point.part)} fill={fills(v.sheet)[KEYS.indexOf(point.part)]} /> : <CircleHelp />} name={point ? PARTS[point.part] : "A question for you"}>
        {!point && !job && <Tip label="Ask me something else" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="Ask me something else" onClick={() => askOthers(all.map((a) => a.q))}><RefreshCw /></Button></Tip>}
        {at > 0 && <Tip label="The one before" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="The one before" onClick={() => { play("down"); set({ step: all[at - 1].q }) }}><ChevronLeft className="rtl:-scale-x-100" /></Button></Tip>}
        <span dir="ltr" className="flex shrink-0 tabular-nums"><Rolling n={at + 1} />&nbsp;of {all.length}</span>
      </Head>
      <h2 className={BIG}>{point?.text ?? q}</h2>
      {point?.url && <div className="-mt-1 mb-3"><Source url={point.url} quote={point.quote} check /></div>}
      <Answers yes={!!point} all={point ? [{ says: "That’s right", on: mine?.how === "right", does: yes }, writing, unsure, skip]
        : [...options.map((said): Answer => ({ says: said, on: mine?.said === said, does: () => { play("pick", options.indexOf(said)); answer({ said, how: "pick" }) } })), writing, unsure, skip]} />
    </div>
  )
}

/** What a search brought back, in a few words. */
function Found({ idea, v }: { idea: Idea; v: Version }) {
  const web = research(idea, v), n = finds(web)
  if (!web || !n) return <div role="group" aria-label="Found on the web" aria-live="polite"><Head sign={<Globe />} name="On the web" /><h2 className={BIG}>Nothing found</h2></div>
  const kinds: [Kind, string, string?][] = [["against", "speak against it", web.against[0]?.text], ["answers", "for what you asked"], ["others", "close to it already", web.others.map((o) => o.name).join(", ")], ["support", "speak for it", web.support[0]?.text]]
  return (
    <div role="group" aria-label="Found on the web" aria-live="polite">
      <Head sign={<Globe />} name="On the web" />
      <h2 className={BIG}>Found {some(n, "thing")}</h2>
      <ul className="-mx-2 mb-3 grid grid-cols-1">{kinds.map(([kind, what, first]) => web[kind].length > 0 && (
        <li key={kind}><button type="button" data-hit onClick={() => set({ tab: "web", kind })} className="group/row flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-start text-sm leading-5 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <span className="w-6 shrink-0 text-center text-base font-semibold tabular-nums">{web[kind].length}</span><span className="min-w-0 flex-1"><span className="block font-medium">{what}</span>{first && <span dir={side(first)} className="along block truncate text-[13px] text-muted-foreground">{first}</span>}</span>
          <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground transition-[translate,color] duration-200 ease-spring group-hover/row:translate-x-0.5 group-hover/row:text-foreground motion-reduce:transition-none" />
        </button></li>
      ))}</ul>
      <Answers yes all={[
        { says: "Work it in", does: forward, keys: "Space" }, { says: "Read it first", does: () => set({ tab: "web" }) },
        { says: "Leave it out", does: () => { give({ [FOUND]: { how: "skip" } }, news(idea, v, (id) => given(undefined, id))?.id); onward() } },
      ]} />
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
