import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/cn"
import { blind, finds, score, searched, stands, type Idea, type Version } from "@/idea"
import { Seconds, useSeen } from "@/ask"
import { Flower, Logo } from "@/flower"
import { Check, ChevronRight, RefreshCw } from "@/icons"
import { still } from "@/motion"
import { ALL, ENDS, asks, endOf, fits, isRun, some, trying } from "@/next"
import { Kbd } from "@/parts/kbd"
import { doing, given, next, recheck, set, toBuild, tries, useLive, useNow, ways, work, type Kind, type Work } from "@/store"
import { Tip } from "@/tip"
import { side } from "@/version"

// The score of an idea, and the way there. It is how full its flower is: nobody rates it, and nothing here goes on by itself once it is there.

/** The same where there is only room for a number. */
export const Scored = ({ n }: { n?: number | null }) => n == null ? null : <span className="shrink-0 text-xs leading-5 font-semibold tabular-nums"><span className="sr-only">Score </span>{n}</span>

/** A number on its way to another one. */
function Counting({ n, from }: { n: number; from: number }) {
  const here = useRef<HTMLSpanElement>(null), at = useRef(from)
  useLayoutEffect(() => {
    const was = at.current, since = performance.now(), says = (much: number) => { here.current!.textContent = `${at.current = Math.round(was + (n - was) * much)}` }
    let frame = 0
    const tick = (now: number) => { const t = Math.min(1, Math.max(0, now - since) / 900); says(1 - (1 - t) ** 3); if (t < 1) frame = requestAnimationFrame(tick) }
    if (still()) says(1); else tick(since)
    return () => cancelAnimationFrame(frame)
  }, [n])
  return <span ref={here} />
}

/** Places for so many seeds in a circle, from the inside out. */
const spread = (n: number, size: number) => Array.from({ length: n }, (_, i) => { const out = (1 - size) * Math.sqrt((i + 0.5) / n), turn = i * Math.PI * (3 - Math.sqrt(5)); return [out * Math.cos(turn), out * Math.sin(turn)] })
/** The score in the middle of the flower it is counted from, and near a hand the seeds it is made of: one for each line, full where it is known. Pressed, it opens what is behind it. */
export function Middle({ idea, v, n }: { idea: Idea; v: Version; n: number }) {
  const { step, fresh } = useNow(), on = step === ALL, all = v.sheet!.points.map((p) => p.basis !== "guess").sort((a, b) => +b - +a), size = Math.min(0.2, 0.64 / Math.sqrt(all.length || 1))
  // One that was just made counts from where the one before it was.
  const was = fresh === v.id ? idea.versions.find((x) => x.id === v.parent) : undefined
  return (
    <Tip label="The average of its seven parts" offset={4}>
      <button type="button" data-hit aria-label={`Score ${n} of 100`} aria-expanded={on} onClick={() => set({ step: on ? null : ALL, part: null, card: null })} className="middle animate-in fill-mode-backwards animation-delay-100 animation-duration-300 fade-in-0">
        <b><Counting n={n} from={fresh === v.id ? was && score(idea, was) || 0 : n} /></b>{" "}<span aria-hidden>of 100</span>
        <svg viewBox="-1 -1 2 2" aria-hidden><circle r="1.05" />{spread(all.length, size).sort((a, b) => b[1] - a[1]).map(([x, y], i) => <g key={i} style={{ "--x": `${x}px`, "--y": `${y}px`, "--i": i } as React.CSSProperties}><circle r={size * 0.86} opacity={all[i] ? 1 : 0.22} /></g>)}</svg>
      </button>
    </Tip>
  )
}
/** The pages it reads, gathering where the score will be. */
export function Gathers() {
  const n = Math.min(60, pagesOf(useLive().searched))
  return n > 0 && <svg viewBox="-1 -1 2 2" aria-hidden className="gathers">{spread(60, 0.09).slice(0, n).map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.085" />)}</svg>
}
const pagesOf = (all: ReturnType<typeof useLive>["searched"]) => all.reduce((n, s) => n + (s.pages?.length ?? 0), 0)

/** What a line stands on, as a seed: full where a page, someone else or what people did shows it, half where it is their own word, and a ring while it is a guess. */
export const Sign = ({ is }: { is: ReturnType<typeof stands> }) => <svg viewBox="-1 -1 2 2" aria-hidden className="lines size-3.5 shrink-0"><circle r={is === "shown" ? 0.86 : 0.72} className={is} />{is === "said" && <path d="M-.72 0a.72 .72 0 0 0 1.44 0Z" />}</svg>

/** How far it is: a piece for each question, a long one for what the AI does, and the flower all of it goes to. */
export const Way = ({ of, at, part = 0 }: { of: number; at: number; part?: number }) => (
  <div aria-hidden dir="ltr" className="way-to">{Array.from({ length: of }, (_, i) => <i key={i} data-on={i < at || undefined} />)}<i className="long"><i style={{ width: `${part * 100}%` }} /></i><Logo className={cn("size-5 transition-colors duration-500", at < of && "text-muted-foreground")} /></div>
)

/** How far the long piece is, for each run: it never goes back, and is never full before there is a score. */
let gone = { since: 0, at: 0, seen: 0 }
const FAR: Partial<Record<Work, [to: number, takes: number]>> = { read: [0.1, 8], look: [0.75, 22], use: [0.97, 9], answer: [0.97, 9] }
function useFar(since: number, what?: Work) {
  const [, again] = useState(0)
  useEffect(() => { const t = setInterval(() => again((n) => n + 1), 300); return () => clearInterval(t) }, [])
  const now = Date.now(), [to, takes] = what && FAR[what] || [0, 1]
  if (gone.since !== since) gone = { since, at: 0, seen: since }
  gone = { since, at: gone.at + Math.max(0, to - gone.at) * (1 - Math.exp((gone.seen - now) / 1000 / takes)), seen: now }
  return gone.at
}

type Is = "done" | "now" | "next"
const Row = ({ is, says, more, children }: { is: Is; says: string; more?: string; children?: React.ReactNode }) => (
  <li className={cn("flex gap-3.5 py-2.5 text-[17px] leading-6.5 max-sm:text-base max-sm:leading-6.5", is === "next" && "text-muted-foreground")}>
    <span aria-hidden data-is={is} className="tick"><Check /><Flower working={is === "now"} /></span>
    <span className="min-w-0 flex-1 font-medium">{says}<span className="sr-only">{is === "done" ? ", done" : is === "now" ? ", now" : ", next"}</span>{more && <span key={more} dir={side(more)} className="along block animate-in truncate text-[15px] leading-5.5 font-normal text-muted-foreground animation-duration-300 fade-in-0">{more}</span>}</span>
    <span className="flex shrink-0 text-[15px] text-muted-foreground tabular-nums">{children}</span>
  </li>
)

/** What the AI does on the way to the score: only what is part of this run, one under the other. */
export function Running({ idea, v }: { idea: Idea; v: Version }) {
  // Between two of its steps it is at the next already, and while the AI is at another idea it waits for that.
  const { job, goes: { [idea.id]: way } } = useNow(), goes = way!, live = useLive(), to = next(), other = job && job.idea.id !== idea.id ? job.idea.name : undefined, mine = job && !other ? job.what : to && isRun(to) ? work(to) : undefined, web = searched(idea, v), part = useFar(goes.since, other ? undefined : mine)
  const had = asks(v), said = had.filter(({ q }) => given()[q]?.said?.trim()).length, weighs = mine === "use" || mine === "answer"
  const looks = mine === "look" && !other, pages = looks ? pagesOf(live.searched) : goes.pages
  const at = (on: boolean, more?: string) => on ? { is: other ? "next" : "now", more: other ? `Waits for ${other}` : more } as const : { is: "next" } as const
  return (
    <div role="group" aria-label="Getting your score">
      <div className="flex items-baseline justify-between gap-3"><h2 className={ASK}>Getting your score</h2><Seconds since={goes.since} className="text-[15px]" /></div>
      <div className="mt-4 mb-3"><Way of={had.length} at={had.length} part={part} /></div>
      <ul>
        {goes.read !== undefined ? <Row is="done" says="Read your idea">{Math.round(goes.read / 1000)}s</Row> : !v.sheet && <Row {...at(mine === "read")} says={doing("read")} />}
        {said > 0 && <Row is="done" says={`Took in your ${some(said, "answer")}`} />}
        {(mine === "look" || goes.pages !== undefined || !web) && <Row {...(goes.pages !== undefined && mine !== "look" ? { is: "done", says: "Searched the web" } as const : { ...at(mine === "look", looks ? live.searched.at(-1)?.words : undefined), says: web && blind(web.v.research!) && !live.searched.length ? "Checking the pages" : doing("look") })}>{!!pages && some(pages, "page")}</Row>}
        <Row {...at(weighs)} says={doing("use")} />
      </ul>
    </div>
  )
}

/** What the card asks, and what it says of an idea: large, and on a phone a little less so. */
export const ASK = "text-[27px] leading-8.75 font-semibold tracking-[-0.015em] text-pretty wrap-anywhere max-sm:text-[22px] max-sm:leading-7.25"

/** The score, what the web says to the idea, and the three ends there are. The one that comes next is filled, and each of them is open at any time. */
export function Score({ idea, v }: { idea: Idea; v: Version }) {
  const { job } = useNow(), seen = useSeen(), n = score(idea, v)!, to = endOf(next()!), web = searched(idea, v)!.v.research!, does = { turn: ways, try: tries, build: () => void toBuild() }
  const off = { turn: !!job && !v.directions?.length, try: !trying(idea, v) && (!!job || !v.sheet?.points.length), build: job?.idea.id === idea.id }
  const speak = (kind: Kind) => web[kind].length === 1 ? "speaks" : "speak", all: [Kind, string, string?][] = [["support", `${speak("support")} for it`, web.support[0]?.text], ["against", `${speak("against")} against it`, web.against[0]?.text], ["others", "close to it already", web.others.map((o) => o.name).join(", ")], ["answers", "for what you asked", web.answers[0]?.text]]
  const rows = all.filter(([kind]) => web[kind].length).map(([kind, what, more]) => ({ sign: web[kind].length as React.ReactNode, what, more, off: false, goes: () => set({ tab: "web", kind }) }))
  if (blind(web)) rows.unshift({ sign: <RefreshCw aria-hidden className="mx-auto size-5" />, what: "None of these counts yet", more: "Check their pages again", off: !!job, goes: recheck })
  return (
    <div role="group" aria-label={`Score ${n} of 100`} aria-live="polite">
      <h2 className="text-[32px] leading-10 font-semibold tracking-[-0.02em] text-balance max-sm:text-[25px] max-sm:leading-8">{fits(n).says}</h2>
      {finds(web).length ? <ul className="-mx-2.5 mt-3 mb-4 grid grid-cols-1">{rows.map(({ sign, what, more, off, goes }) => (
        <li key={what}><button type="button" data-hit disabled={off} onClick={() => seen() && goes()} className="group/row flex w-full items-center gap-3.5 rounded-xl px-2.5 py-2 text-start transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50 max-sm:py-1.5">
          <span className="w-7 shrink-0 text-center text-xl leading-6.5 font-semibold tabular-nums">{sign}</span>
          <span className="min-w-0 flex-1"><span className="block text-base leading-5.5 font-medium max-sm:text-[15px]">{what}</span>{more && <span dir={side(more)} className="along block truncate text-[15px] leading-5.25 text-muted-foreground max-sm:text-sm">{more}</span>}</span>
          <ChevronRight aria-hidden className="size-4.5 shrink-0 text-muted-foreground transition-[translate,color] duration-200 ease-spring group-hover/row:translate-x-0.5 group-hover/row:text-foreground motion-reduce:transition-none" />
        </button></li>
      ))}</ul> : <p className="mt-3 mb-5 text-base leading-6 text-muted-foreground">Nothing found on the web</p>}
      <div className="@container"><div className="tiles">{ENDS.map((end) => {
        const is = end.does === to, full = Math.min(1, Math.max(0, (n - end.from) / (end.to - end.from)))
        return (
          <button key={end.does} type="button" data-hit data-next={is ? "" : undefined} aria-current={is || undefined} disabled={off[end.does]} onClick={(e) => e.detail < 2 && seen() && does[end.does]()}>
            {is && <span aria-hidden className="holds" />}
            <span aria-hidden className="level"><i style={{ width: `${full && Math.max(8, full * 100)}%` }} /></span>
            <b><span className="@max-[27rem]:hidden">{end.name}</span><span className="@min-[27rem]:hidden">{end.short}</span></b>
            <span className="flex h-5 items-center justify-between gap-2"><span className="truncate">{end.range}</span>{is && <Kbd className="bg-primary-foreground/15 text-[11px] text-primary-foreground @max-[27rem]:hidden pointer-coarse:hidden">Space</Kbd>}</span>
          </button>
        )
      })}</div></div>
    </div>
  )
}
