import { useMemo, useState } from "react"
import { Check, X } from "lucide-react"
import { cn } from "cn"
import { PARTS, compare, confirmed, fills, research, type Part, type Piece, type Point, type Version } from "@/lib/idea.ts"
import { Field, Seconds, Wrong } from "@/ui/ask"
import { RING, TURNS } from "@/ui/film/flower.ts"
import { Petal } from "@/ui/flower"
import { Globe, ListChecks, Maximize, PencilLine, Search } from "@/ui/icons"
import { fades, sized, swaps } from "@/ui/motion"
import { Button } from "@/ui/parts/button"
import { Textarea } from "@/ui/parts/textarea"
import { begin, doing, quick, run, set, show, useKept, useNow, type Job } from "@/ui/store"
import { Swap } from "@/ui/swap"
import { Tip } from "@/ui/tip"

export interface Room { w: number; stacked: boolean }
const COLUMN = 426
/** The least room the flower needs, with its names. */
export const HIGH = 350
/** Where the flower stands on the open card. On a phone it leaves room for the longest name beside it, 90 px. */
export const SPOT = ({ w, stacked }: Room) => { const size = stacked ? Math.round(Math.min(252, w * 0.63, ((w / 2 - 96) * 48) / (RING[5] + 1))) : 288; return { size, x: (stacked ? w : COLUMN - 4) / 2 - size / 2, y: stacked ? 44 : 48 } }

export const KEYS = Object.keys(PARTS) as Part[]
export const said = (v: Version) => v.sheet?.points ?? []
export const guesses = (v: Version) => said(v).filter((p) => p.basis === "guess").length

/** The parts of an idea, each at the tip of its petal: they grow and shrink with the flower they are on. Where some petals are lit, only their names are. */
export function Names({ v, room, lit = [], pointed, onPick }: { v: Version; room: Room; lit?: number[]; pointed: number | null; onPick?: (p: Part) => void }) {
  const { part } = useNow(), { size } = SPOT(room), unit = size / 48, known = fills(v.sheet)
  return <div ref={swaps} className="absolute inset-0 animate-in fill-mode-backwards animation-delay-100 animation-duration-300 fade-in-0">{KEYS.map((key, i) => {
    const turn = (TURNS[i] * Math.PI) / 180, out = (RING[5] + 1) * unit, at = size / 2 + Math.sin(turn) * out, top = 17 * unit - Math.cos(turn) * out
    const side = TURNS[i] < 0 ? "-translate-y-1/2 text-end" : TURNS[i] > 0 ? "-translate-y-1/2 text-start" : "-translate-x-1/2 -translate-y-full"
    const look = cn("absolute rounded-md py-1 text-[13px] leading-4 font-medium whitespace-pre", room.stacked ? "px-1" : "px-1.5", side, lit.length ? lit.includes(i) ? "text-foreground" : "text-muted-foreground" : known[i] === 1 ? "text-foreground" : "text-muted-foreground")
    const style = { top, ...(TURNS[i] < 0 ? { right: size - at } : { left: at }) }
    // On two lines when it is long, so that its box is no wider than its words.
    const name = PARTS[key].replace(/^(.{8,}?) (?=.{5})/, "$1\n")
    return onPick
      ? <button key={key} type="button" data-hit aria-pressed={part === key} data-pointed={pointed === i || undefined} onClick={() => onPick(key)} style={style} className={cn(look, "pointer-events-auto outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-muted aria-pressed:text-foreground data-pointed:text-foreground")}>{name}</button>
      : <span key={key} style={style} className={look}>{name}</span>
  })}</div>
}

/** Not written where it is used: a `ref` that is another one each time would fade the card in again each time. */
const face = (el: HTMLElement | null) => { const size = sized(el), gone = swaps(el); return () => { size?.(); gone() } }

/** The version the person is at: what is known of it, and what it says. */
export function Opened({ v, room, job }: { v: Version; room: Room; job: Job | null }) {
  const { idea, part, rows } = useNow(), spot = SPOT(room)
  const close = part ? () => set({ part: null }) : !idea && rows?.length ? () => show(rows[0].id) : null, label = close ? "Close" : "Open"
  return (
    <div data-size={`open${v.id}`} ref={face} style={{ width: room.w }}
      className={cn("pointer-events-none absolute top-0 left-0 animate-in fill-mode-backwards animation-delay-100 animation-duration-300 fade-in-0 *:pointer-events-auto", !room.stacked && "flex")}>
      <div className="pointer-events-none! shrink-0" style={room.stacked ? { height: spot.y + spot.size + 14 } : { width: COLUMN, height: HIGH }} />
      {/* Not `relative`: what goes stays where it was on the card, while what comes finds its own middle. */}
      <div className={cn("min-w-0", room.stacked ? "px-4 pb-5" : "flex-1 self-center py-10 pe-10")}>
        <div key={idea ? part ?? "text" : "new"} ref={swaps} dir={side(v.text)}>
          {!idea ? <NewIdea /> : part ? <OnePart v={v} part={part} /> : <Words v={v} job={job} />}
        </div>
      </div>
      {(idea || close) && (
        <Tip label={label} offset={6}>
          <Button variant="ghost" size="icon-sm" data-hit aria-label={label} onClick={() => close ? close() : set({ tab: "idea" })} className="absolute top-3 right-3 text-muted-foreground"><Swap on={!!close} from={<Maximize />} to={<X />} /></Button>
        </Tip>
      )}
    </div>
  )
}

/** For the `dir` of what is around a text: what belongs to Arabic or Hebrew stands on its side. */
export const side = (text: string) => /^\P{L}*[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/u.test(text) ? "rtl" : undefined
export const NAME = "text-[22px] leading-7 font-semibold tracking-tight text-balance wrap-anywhere"

const EDGE = "-mx-px rounded-[0.2em] px-px no-underline"
/** A text in which what came and what went is marked: the words, not the spaces and lines between them. */
export const Marked = ({ pieces, fresh }: { pieces: Piece[]; fresh?: boolean }) => pieces.map((p, i) => p.kind === "same" ? p.text : p.text.split(/(^\s+|\s*\n\s*|\s+$)/).map((t, j) => !t.trim() ? t
  : p.kind === "new" ? <ins key={`${i} ${j}`} style={{ "--i": i } as React.CSSProperties} className={cn(EDGE, fresh ? "fresh" : "box-decoration-clone bg-success/20")}>{t}</ins>
  : <del key={`${i} ${j}`} className={cn(EDGE, "box-decoration-clone bg-destructive/12 text-destructive line-through")}>{t}</del>))

/** The idea in its own words. What is new in a version is marked as it comes, and the mark goes by itself. */
function Words({ v, job }: { v: Version; job: Job | null }) {
  const { idea, fresh } = useNow(), before = fresh === v.id ? idea!.versions.find((x) => x.id === v.parent) : undefined
  const pieces = useMemo(() => before && compare(before.text, v.text).filter((p) => p.kind !== "gone"), [before?.text, v.text])
  const web = research(idea!, v), found = web ? web.others.length + web.support.length + web.against.length + web.answers.length : 0
  const left = (v.sheet?.next.length ?? 0) + idea!.open.length, open = guesses(v)
  const chip = (tab: "parts" | "next" | "web", icon: React.ReactNode, label: string, n: number) => n > 0 && (
    <Button variant="outline" size="sm" data-hit onClick={() => set({ tab })}>{icon}{label}<span className="relative text-muted-foreground tabular-nums"><span key={n} ref={swaps} className="block">{n}</span></span></Button>
  )
  return <>
    <h2 key={idea!.name} ref={swaps} dir="auto" className={cn(NAME, "pe-8")}>{idea!.name}</h2>
    <p className="mt-1 text-sm text-pretty text-muted-foreground"><span className="tabular-nums">{v.id}</span> <bdi>{v.title}</bdi></p>
    <p dir="auto" className="mt-4 text-[15px] leading-6.5 text-pretty whitespace-pre-line wrap-anywhere">{pieces ? <Marked pieces={pieces} fresh /> : v.text}</p>
    <div className="relative mt-5 min-h-7">
      <div key={job?.what === "read" ? "reading" : v.sheet ? "read" : "not"} ref={swaps} className="flex flex-wrap items-center gap-2 max-sm:gap-1 max-sm:[&_button]:px-2 max-[374px]:[&_svg]:hidden">
        {job?.what === "read" ? <p role="status" className="flex min-h-7 items-center gap-2 text-sm"><span className="shimmer">{doing("read")}</span><Seconds since={job.since} /></p>
          : !v.sheet ? <Button variant="outline" size="sm" data-hit disabled={!!job} onClick={() => void run("read")}><Search />Find the guesses</Button>
          : <>{chip("parts", <Petal fill={0} className="size-3.5" />, "Guesses", open)}{chip("next", <ListChecks />, "To find out", left)}{chip("web", <Globe />, "Web", found)}</>}
      </div>
    </div>
  </>
}

const OnePart = ({ v, part }: { v: Version; part: Part }) => <>
  <h2 className="flex items-center gap-2.5 pe-8 text-lg leading-7 font-semibold"><Petal i={KEYS.indexOf(part)} fill={fills(v.sheet)[KEYS.indexOf(part)]} className="size-5" />{PARTS[part]}</h2>
  <div className="mt-4"><Points v={v} part={part} /></div>
</>

/** What is said about one part, where each line comes from, and what the person can do about a guess. */
export function Points({ v, part }: { v: Version; part: Part }) {
  const own = said(v).map((point, n) => ({ point, n })).filter(({ point }) => point.part === part)
  if (!own.length) return <Nothing part={part} />
  return <ul className="grid gap-5">{own.map(({ point, n }) => <Line key={n} v={v} point={point} n={n} />)}</ul>
}

const MARK = "flex min-h-7 items-center gap-1.5 text-[13px] text-muted-foreground"
const site = (url: string) => { try { return new URL(url).host.replace(/^www\./, "") } catch { return url } }
export const Source = ({ url }: { url: string }) => (
  <a href={url} target="_blank" rel="noreferrer" data-hit className={cn(MARK, "w-fit rounded-md underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50")}><Globe className="size-3.5" />{site(url)}</a>
)

function Line({ v, point, n }: { v: Version; point: Point; n: number }) {
  const { job } = useNow(), [writing, setWriting] = useState(false), [text, setText] = useState(""), [why, setWhy] = useState("")
  const right = point.basis === "said" && confirmed(v, point), guess = point.basis === "guess"
  const press = () => { setWhy(""); void quick("confirm", { n, text: point.text, on: !right }).catch((e: Error) => setWhy(e.message)) }
  return (
    <li className="grid gap-1.5">
      <p dir="auto" className="text-[15px] leading-6 text-pretty wrap-anywhere">{point.text}</p>
      {writing ? <div className="-mx-1"><Field label="What is it then?" value={text} busy={!!job} onChange={setText} onSend={() => void run("answer", { answers: [{ q: `Is this right? ${point.text}`, said: text.trim() }] })} onAway={() => setWriting(false)} /></div>
        : point.basis === "found" ? <Source url={point.url!} />
        : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={cn(MARK, "relative")}><Petal fill={guess ? 0 : 1} className="size-3.5 text-foreground" /><span key={guess ? "guess" : "said"} ref={swaps}>{guess ? "A guess" : "You said"}</span></span>
            {(guess || right) && (
              <span className="flex items-center gap-1.5">
                <Button variant={right ? "default" : "outline"} size="sm" data-hit aria-pressed={right} onClick={press}><Check />That’s right</Button>
                {guess && <Button ref={fades} variant="ghost" size="sm" data-hit onClick={() => setWriting(true)} className="text-muted-foreground"><PencilLine />Not quite</Button>}
              </span>
            )}
          </div>
        )}
      <Wrong>{why}</Wrong>
    </li>
  )
}

function Nothing({ part }: { part: Part }) {
  const { job } = useNow(), [text, setText] = useState("")
  return <div className="grid gap-2"><p className="text-[15px] leading-6 text-muted-foreground"><bdi>Nothing is said about it yet.</bdi></p><div className="-mx-1"><Field label={`${PARTS[part]}, in your own words`} hint="In your own words" focus={false} value={text} busy={!!job} onChange={setText} onSend={() => void run("answer", { answers: [{ q: PARTS[part], said: text.trim() }] })} /></div></div>
}

function NewIdea() {
  const [text, keep] = useKept("draft-new", ""), [why, setWhy] = useState(""), [busy, setBusy] = useState(false)
  const start = async () => {
    setBusy(true)
    try { await begin(text.trim()); keep(null) } catch (e) { setWhy((e as Error).message); setBusy(false) }
  }
  return (
    <form data-hit onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) void start() }}>
      <h2 className={NAME}>What is the idea?</h2>
      <Textarea aria-label="Your idea" placeholder="I keep thinking about…" autoFocus dir="auto" value={text} maxLength={8000} onChange={(e) => keep(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.repeat) e.currentTarget.form!.requestSubmit() }}
        className="mt-4 max-h-80 min-h-36 resize-none overscroll-contain px-3.5 py-3 text-[15px] leading-6.5 md:text-[15px]" />
      <Wrong>{why}</Wrong>
      <Button type="submit" size="lg" disabled={!text.trim() || busy} className="ms-auto mt-3 flex px-4">Start</Button>
    </form>
  )
}
