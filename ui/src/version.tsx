import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { cn } from "@/cn"
import { KNOWN, PARTS, RIGHT, briefed, compare, confirmed, copied, counted, fills, finds, looked, research, score, there, type Heard, type Part, type Piece, type Point, type Version } from "@/idea"
import { Field, Home, ROW, Rolling, Seconds, Typed, Wrong } from "@/ask"
import { Face } from "@/avatar"
import { From } from "@/details"
import { RING } from "@/film/flower.ts"
import { Flower, Nomiss, PLACES, Petal } from "@/flower"
import { ArrowUpRight, Check, ChevronDown, FileText, Folder, Globe, ListChecks, LoaderCircle, Maximize, Minus, PencilLine, UserRound, X } from "@/icons"
import { fades, grows, pops, sized, still, swaps } from "@/motion"
import { ALL, COPY, NOW, PLAN, SUM, TRY, WORK, asks, marks } from "@/next"
import { Button } from "@/parts/button"
import { usePrefs } from "@/prefs"
import { Fold } from "@/settings"
import { play } from "@/sound"
import { Step } from "@/step"
import { GUEST, answer, begin, bringIn, choose, doing, failed, leaveStep, quick, run, scoring, set, show, take, takeBack, useKept, useLine, useLive, useNow, type Job } from "@/store"
import { Swap } from "@/swap"
import { Tip } from "@/tip"

export interface Room { w: number; stacked: boolean; /** The largest the flower may be. */ most: number }
/** How wide the flower's side of the card is. */
const column = ({ w }: Room) => Math.max(408, Math.min(492, Math.round(w * 0.52)))
/** The least room the flower needs, with its names, and how high the card is at least: one step after the other changes nothing around it. */
export const HIGH = 350, LEAST = 448
/** Half of what the flower measures up to the names, in its drawing of 48 by 48. */
const OUT = RING[5] + 1
const tight = ({ w }: Room) => w < 500, slim = ({ w }: Room) => w < 330
/** Where the flower stands on the open card, its petals `out` as far as there is something in its middle. It leaves room for the longest name beside it, which is longer with its number, and is in the middle of the card's height with the name above it. On a phone it is `small` and without names over what the person is to do. */
export const SPOT = (room: Room, small = false, out = 0) => {
  const { w, stacked, most } = room, mid = (stacked ? w : column(room) - 4) / 2, name = tight(room) ? out && !slim(room) ? 112 : 96 : out ? 130 : 108, size = small ? 132 : Math.round(Math.min(most, w * 0.63, ((mid - name) * 48) / (OUT + out)))
  return { size, x: mid - size / 2, y: small ? 18 : tight(room) ? 44 : stacked ? 48 : Math.round(HIGH / 2 + 13 - size / 2) }
}

export const KEYS = Object.keys(PARTS) as Part[]
export const said = (v: Version) => v.sheet?.points ?? []
export const guesses = (v: Version) => said(v).filter((p) => p.basis === "guess").length

/** The parts of an idea, each at the tip of its petal, and that of the stem beside it: they grow and shrink with the flower they are on, and with a score each says its own. Where some petals are lit their names stand out, or are the `only` ones. */
export function Names({ v, room, lit = [], pointed, out = 0, only, onPick }: { v: Version; room: Room; lit?: number[]; pointed: number | null; out?: number; only?: boolean; onPick?: (p: Part) => void }) {
  const { part } = useNow(), known = fills(v.sheet), share = (n: number) => `${(n / 48) * 100}%`
  return <div ref={swaps} className="absolute inset-0 animate-in fill-mode-backwards animation-delay-100 animation-duration-300 fade-in-0">{KEYS.map((key, i) => {
    if (only && !lit.includes(i)) return
    const stem = PLACES[i].turn === 180, to = stem ? -90 : PLACES[i].turn, turn = (to * Math.PI) / 180, across = stem ? 4.2 : Math.abs(Math.sin(turn)) * (OUT + out), top = share(stem ? 30 + out : 17 - Math.cos(turn) * (OUT + out)), on = pointed === i || lit.includes(i)
    const side = to < 0 ? "-translate-y-1/2 text-end" : to > 0 ? "-translate-y-1/2 text-start" : "-translate-x-1/2 -translate-y-full"
    // Its petal is larger then, and moves it away.
    const look = cn("absolute rounded-md py-1 font-medium whitespace-pre transition-[color,background-color,transform] duration-300 ease-soft motion-reduce:transition-none", slim(room) ? "px-[4px] text-[12px] leading-[14px]" : tight(room) ? "px-[4px] text-[13px] leading-[16px]" : "px-[6px] text-[14px] leading-[18px]", side, (lit.length ? lit.includes(i) : (known[i] ?? 0) >= KNOWN) ? "text-foreground" : "text-muted-foreground")
    const style = { top, [to < 0 ? "right" : "left"]: share(24 + across), transform: on ? `translate(${Math.sin(turn) * 5}px, ${-Math.cos(turn) * 5}px)` : undefined }
    // On more lines when it is long, so that its box is no wider than its words, nor than the room there is.
    const name = <>{PARTS[key].replace(slim(room) && to && !stem ? /(?=.{10})(.{1,9}) /g : /^(.{8,}?) (?=.{5})/, "$1\n")}{out > 0 && <b className="font-bold text-foreground tabular-nums"> {Math.round((known[i] ?? 0) * 100)}</b>}</>
    return onPick
      ? <button key={key} type="button" data-hit aria-pressed={part === key} data-pointed={pointed === i || undefined} onClick={() => onPick(key)} style={style} className={cn(look, "pointer-events-auto outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:bg-muted aria-pressed:text-foreground data-pointed:text-foreground")}>{name}</button>
      : <span key={key} style={style} className={look}>{name}</span>
  })}</div>
}

/** Not written where it is used: a `ref` that is another one each time would fade the card in again each time. */
export const face = (el: HTMLElement | null) => { const size = sized(el), gone = swaps(el); return () => { size?.(); gone() } }

/** What a card is at in place of its text: a step that is still there. */
export const stepOf = ({ step, idea, job, goes }: ReturnType<typeof useNow>, v: Version) => step && idea && (step === WORK ? goes[idea.id] || job?.idea.id === idea.id : step === TRY ? idea.try : step === SUM ? counted(idea, v) : step === PLAN ? briefed(idea, v) : step === COPY ? copied(idea, v) : step === NOW ? looked(idea, v) : step === ALL ? score(idea, v) !== null : asks(v).some(({ q }) => q === step)) ? step : null

/** Which petal is pointed at, and what it is to press one: the words of a part do both too. */
interface Pointing { pointed: number | null; onPoint: (i: number | null) => void; onPick: (p: Part) => void }

/** The version the person is at: what is known of it, and what it says, or the one thing they are at. */
export function Opened({ v, room, spot, step, job, ...points }: { v: Version; room: Room; spot: ReturnType<typeof SPOT>; step: string | null; job: Job | null } & Pointing) {
  const { idea, part, last, from } = useNow()
  const close = part ? () => set({ part: null }) : step ? leaveStep : !idea && last ? () => show(last) : null, label = close ? "Close" : "Open"
  return (
    <div data-size={`open${v.id}`} ref={face} style={{ width: room.w, minHeight: room.stacked ? undefined : LEAST }}
      className={cn("pointer-events-none absolute top-0 left-0 animate-in fill-mode-backwards animation-delay-100 animation-duration-300 fade-in-0 *:pointer-events-auto", !room.stacked && "flex")}>
      <div className="pointer-events-none! shrink-0" style={room.stacked ? { height: spot.y + spot.size + 14 } : { width: column(room), height: HIGH }} />
      {/* Not `relative`: what goes stays where it was on the card, while what comes finds its own middle. */}
      <div className={cn("min-w-0", !room.stacked ? "flex-1 self-center py-10 ps-2 pe-8" : tight(room) ? "px-4 pb-5" : "px-8 pb-8")}>
        <div key={idea ? part ?? (step === WORK && job?.what === "copy" ? COPY : step) ?? "text" : from ? "from" : "new"} ref={swaps} dir={idea && !(step && !part) ? side(v.text) : undefined}>
          {!idea ? from ? <FromNomiss /> : <NewIdea /> : part ? <OnePart v={v} part={part} /> : step ? <Step idea={idea} v={v} step={step} job={job} /> : <Words v={v} job={job} {...points} />}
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

/** The `dir` of what a person or the AI wrote, and of what is around only that: Arabic and Hebrew are read from the right, also where a line starts with a name in other letters. What the page itself says is English, and stands on the left.
 *  A line in a row of the page goes where the row does (`along`), whichever side it is read from. */
export const side = (text: string) => { const of = (letters: RegExp) => text.match(letters)?.length ?? 0; return of(/[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/g) * 2 > of(/\p{L}/gu) ? "rtl" : "ltr" }
export const NAME = "text-[22px] leading-7 font-semibold tracking-tight text-balance wrap-anywhere"

const EDGE = "-mx-px rounded-[0.2em] px-px no-underline"
type Bit = Piece & { part?: Part }
/** A text in which what came and what went is marked: the words, not the spaces and lines between them. `Key` is for the words of a part that stand out. */
export const Marked = ({ pieces, fresh, Key }: { pieces: Bit[]; fresh?: boolean; Key?: React.ComponentType<{ part: Part; children: string }> }) => pieces.map((p, i) => {
  const says = (t: string) => p.part && Key ? <Key part={p.part}>{t}</Key> : t
  return p.kind === "same" ? <Fragment key={i}>{says(p.text)}</Fragment> : p.text.split(/(^\s+|\s*\n\s*|\s+$)/).map((t, j) => !t.trim() ? t
    : p.kind === "new" ? <ins key={`${i} ${j}`} style={{ "--i": i } as React.CSSProperties} className={cn(EDGE, fresh ? "fresh" : "box-decoration-clone bg-success/20")}>{says(t)}</ins>
    : <del key={`${i} ${j}`} className={cn(EDGE, "box-decoration-clone bg-destructive/12 text-destructive line-through")}>{t}</del>)
})

/** The idea in its own words, those that matter most standing out: each belongs to a petal, and one lights up with the other. */
export function Said({ v, pieces, pointed = null, onPoint, onPick, className }: { v: Version; pieces?: Piece[]; className: string } & Partial<Pointing>) {
  const { marks: on } = usePrefs(), text = pieces ? pieces.map((p) => p.text).join("") : v.text, keys = useMemo(() => on ? marks(text, said(v)) : [], [text, v.sheet, on])
  const bits = useMemo(() => {
    let at = 0
    // Each piece is cut where the words of a part begin and end.
    return (pieces ?? [{ text, kind: "same" as const }]).flatMap((p) => {
      const from = at, end = at += p.text.length, edges = [...new Set([from, ...keys.flatMap((m) => [m.from, m.to]).filter((n) => n > from && n < end), end])]
      return edges.slice(1).map((to, i): Bit => ({ text: text.slice(edges[i], to), kind: p.kind, part: keys.find((m) => m.from <= edges[i] && m.to >= to)?.part }))
    })
  }, [text, keys, pieces])
  const Key = useMemo(() => ({ part, children }: { part: Part; children: string }) => {
    const i = KEYS.indexOf(part)
    return <mark data-part={i} data-hit={onPick && ""} onClick={onPick && (() => onPick(part))} onPointerEnter={onPoint && ((e) => { if (e.pointerType !== "touch") onPoint(i) })} onPointerLeave={onPoint && (() => onPoint(null))}>{children}</mark>
  }, [!!onPick])
  return <p dir={side(text)} data-marked={keys.length ? pointed ?? "" : undefined} className={cn("said", className)}>{keys.length || pieces ? <Marked pieces={bits} fresh Key={Key} /> : text}</p>
}

/** A text that is higher than that is cut, in px. */
const LONG = 320
/** What it is called and what it says. What is new in a version is marked as it comes, and the mark goes by itself. A long text ends where one has seen what it is about. */
function Words({ v, job, ...points }: { v: Version; job: Job | null } & Pointing) {
  const { idea, fresh } = useNow(), before = fresh === v.id ? idea!.versions.find((x) => x.id === v.parent) : undefined
  const pieces = useMemo(() => before && compare(before.text, v.text).filter((p) => p.kind !== "gone"), [before?.text, v.text])
  const found = finds(research(idea!, v)).length
  const left = (v.sheet?.next.length ?? 0) + idea!.open.length, open = guesses(v), doesNow = useLive().at === "next" ? "Picking what to find out next" : doing("read")
  const text = useRef<HTMLDivElement>(null), [long, setLong] = useState(false)
  useLayoutEffect(() => {
    const said = text.current!.firstElementChild as HTMLElement, read = () => setLong(said.offsetHeight > LONG), room = new ResizeObserver(read)
    read()
    room.observe(said)
    return () => room.disconnect()
  }, [])
  const chip = (tab: "parts" | "next" | "web" | "heard", icon: React.ReactNode, label: string, n: number, of?: number) => n > 0 && (
    <Button variant="outline" size="sm" data-hit onClick={() => set({ tab })}>{icon}{label}<span dir="ltr" className="flex text-muted-foreground"><Rolling n={n} />{of && <>&nbsp;of {of}</>}</span></Button>
  )
  return <>
    <h2 key={idea!.name} ref={swaps} dir={side(idea!.name)} className={cn(NAME, "along")}>{idea!.name}</h2>
    <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-pretty text-muted-foreground"><span><span className="tabular-nums">{v.id}</span> <bdi>{v.title}</bdi></span><Home folder={!idea!.map?.off && idea!.map?.folder} /></p>
    <div ref={text} data-cut={long || undefined} className="cut mt-4"><Said v={v} pieces={pieces} {...points} className="text-[15px] leading-6.5 text-pretty whitespace-pre-line wrap-anywhere" /></div>
    {long && <Button variant="outline" size="sm" data-hit onClick={() => set({ tab: "idea" })} className="relative mx-auto -mt-6 flex rounded-full bg-card dark:bg-card"><FileText />Read all</Button>}
    <div className="relative mt-5 min-h-7">
      <div key={job?.what === "read" ? "reading" : v.sheet ? "read" : "not"} ref={swaps} className="flex flex-wrap items-center gap-2 max-sm:gap-1 max-sm:[&_button]:px-2 max-[374px]:[&_svg]:hidden">
        {job?.what === "read" ? <p role="status" className="flex min-h-7 items-center gap-2 text-sm"><span key={doesNow} ref={swaps} className="shimmer">{doesNow}</span><Seconds since={job.since} /></p>
          : !v.sheet ? !GUEST && <Button variant="outline" size="sm" data-hit disabled={!!job} onClick={scoring}>Score it</Button>
          : <>{chip("parts", <Petal fill={0} className="size-3.5" />, "Guesses", open, said(v).length)}{chip("next", <ListChecks />, "To find out", left)}{chip("web", <Globe />, "Web", found)}{chip("heard", <UserRound />, GUEST ? "Your answers" : "Answers", idea!.heard?.length ?? 0)}</>}
      </div>
    </div>
  </>
}

const OnePart = ({ v, part }: { v: Version; part: Part }) => <>
  <h2 className="flex items-center gap-2.5 pe-8 text-lg leading-7 font-semibold"><Petal i={KEYS.indexOf(part)} fill={fills(v.sheet)[KEYS.indexOf(part)]} className="size-5" />{PARTS[part]}</h2>
  <div className="mt-4"><Points v={v} part={part} /></div>
</>

/** What is said about one part, where each line comes from, and what the person can do about a guess. */
export function Points({ v, part, more, asks }: { v: Version; part: Part; /** They open one at a time, and this is what else there is to each. */ more?: (p: Point) => React.ReactNode; /** What is asked where there is none. */ asks?: string }) {
  const [open, setOpen] = useState(-1), own = said(v).map((point, n) => ({ point, n })).filter(({ point }) => point.part === part)
  if (!own.length) return <Nothing part={part} asks={asks} />
  return <ul className={cn("grid", more ? "gap-2" : "gap-5")}>{own.map(({ point, n }, i) => <Line key={n} v={v} point={point} n={n} opens={more && { on: open === i, turn: () => { play(open === i ? "down" : "up"); setOpen(open === i ? -1 : i) }, more: more(point) }} />)}</ul>
}

const MARK = "flex min-h-7 items-center gap-1.5 text-[13px] text-muted-foreground"
export const site = (url: string) => { try { return new URL(url).host.replace(/^www\./, "") } catch { return url } }
/** The page it is from, which opens at the words that show it. With `check` nobody saw it there yet, and that is for the person to do. */
export const Source = ({ url, quote, check }: { url: string; quote?: string; check?: boolean }) => (
  <a href={there(url, quote)} target="_blank" rel="noreferrer" data-hit className={cn(MARK, "w-fit rounded-md underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50", check && "text-foreground")}><Globe className="size-3.5" />{check && "Check it on "}{site(url)}<ArrowUpRight className="-ms-1 size-3.5" /></a>
)

const LINE = "text-[15px] leading-6 text-pretty wrap-anywhere"
export function Line({ v, point, n, opens }: { v: Version; point: Point; n: number; opens?: { on: boolean; turn: () => void; more: React.ReactNode } }) {
  const { job, idea, me } = useNow(), [writing, setWriting] = useState(false), [why, setWhy] = useState(""), quite = useRef<HTMLButtonElement>(null)
  // What was opened gives the focus back.
  useEffect(() => { if (!writing && document.activeElement === document.body) quite.current?.focus({ preventScroll: true }) }, [writing])
  const guess = point.basis === "guess", heard = idea!.heard?.filter((h) => h.about === point.text) ?? [], mine = GUEST ? heard[0] : undefined
  // A guest only says that it is right: it is known once the person took that in.
  const right = GUEST ? mine?.said === "" : point.basis === "said" && confirmed(v, point), may = GUEST ? guess && !!me?.answers : guess || right
  const says = guess ? "A guess" : point.by ? GUEST ? "You said" : `${point.by} said` : GUEST ? "Known" : point.from === "try" ? "You tried it" : point.from === "seen" ? "You saw it" : point.from ? "Its map says" : "You said"
  const failed = (e: Error) => setWhy(e.message)
  const press = () => {
    setWhy("")
    if (!right) play("right")
    void (GUEST ? right ? takeBack(mine!.at) : answer(point.text) : quick("confirm", { n, text: point.text, on: !right })).catch(failed)
  }
  const send = async (said: string) => {
    setWhy("")
    if (!GUEST) return run("answer", { answers: [{ q: `${RIGHT} ${point.text}`, said }] })
    try { await answer(point.text, said); setWriting(false); return true } catch (e) { failed(e as Error); return false }
  }
  const line = <InPlace text={mine?.said || point.text} plain={point.text} on={writing} label="What is it then?" busy={!GUEST && !!job} onSend={send} onAway={() => setWriting(false)} />
  const rest = <>
      {!writing && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {point.url && <From url={point.url} quote={point.quote} date={point.now && point.date} check={guess} />}
            {point.basis === "found" ? null : may ? <Verdict right={right} quite={quite} said={!!mine?.said} by={!GUEST && point.by ? point.by : undefined} onRight={press} onQuite={() => setWriting(true)} />
              : <span className={cn(MARK, "relative")}>{point.by && !GUEST ? <Face name={point.by} className="size-4" /> : <Petal fill={guess ? 0 : 1} className="size-3.5 text-foreground" />}<span key={guess ? "guess" : "said"} ref={swaps}>{says}</span></span>}
            {!guess && point.against && <span className={MARK}><Minus className="size-3.5" />Speaks against it</span>}
            {!GUEST && point.basis !== "found" && <Agreed all={[...v.words.filter((w) => w.asked === RIGHT && w.said === point.text && w.by), ...heard.filter((h) => !h.said)] as Heard[]} but={point.by} />}
          </div>
        )}
      {!writing && heard.filter((h) => h.said).map((h) => <Remark key={h.by + h.at} h={h} />)}
      <Wrong>{why}</Wrong>
  </>
  if (!opens) return <li data-writing={writing || undefined} className="line grid gap-1.5">{line}{rest}</li>
  return (
    <li data-writing={writing || undefined} className="line">
      <div className={cn("relative", !writing && "pe-7", !opens.on && "[&_p]:line-clamp-2")}>{line}{!writing && <button type="button" data-hit aria-expanded={opens.on} aria-label={point.text} onClick={opens.turn} className="absolute -inset-x-2 inset-y-1 flex justify-end rounded-lg px-2 pt-2.25 text-muted-foreground transition-colors outline-none hover:bg-foreground/5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"><ChevronDown aria-hidden className={cn("size-4 transition-transform duration-300 ease-spring motion-reduce:transition-none", opens.on && "rotate-180")} /></button>}</div>
      <Fold open={opens.on || writing}><div className="grid gap-2 pt-1.5 pb-1">{!writing && opens.more}{rest}</div></Fold>
    </li>
  )
}

/** Whether a guess is right. The petal of the line lies between the two answers and leans to the one a hand is near; called right it fills, and the other answer folds away until that is taken back. */
function Verdict({ right, said, by, quite, onRight, onQuite }: { right: boolean; /** A guest wrote what it is instead. */ said: boolean; by?: string; quite: React.RefObject<HTMLButtonElement | null>; onRight: () => void; onQuite: () => void }) {
  const knob = useRef<HTMLSpanElement>(null), was = useRef(right)
  useEffect(() => { if (right && !was.current) pops(knob.current!.firstElementChild!, knob.current!); was.current = right }, [right])
  return (
    <span dir="ltr" data-right={right || undefined} data-said={said || undefined} className="verdict">
      <span className="other" inert={right}><button ref={quite} type="button" data-hit onClick={onQuite}>Not quite</button></span>
      <span ref={knob} aria-hidden className="knob">{by ? <Face name={by} className="size-4" /> : <Petal fill={right ? 1 : 0} className="size-4" />}</span>
      <Tip label={right ? "Take it back" : "It is known then"} offset={6}><button type="button" data-hit aria-pressed={right} onClick={onRight}>That’s right</button></Tip>
    </span>
  )
}

/** A line, which opens where it stands to be put right, with its words in it, and folds back. After Pin UI's Edit Prompt (THIRD-PARTY.md). */
export function InPlace({ text, plain, on, label, busy, onSend, onAway }: { text: string; /** What the line says while nobody writes in it. */ plain: string; on: boolean; label: string; busy: boolean; onSend: (said: string) => Promise<boolean>; onAway: () => void }) {
  // Kept with its line: a new version that comes meanwhile does not take the words along.
  const [draft, keep] = useLine<string | null>(plain, null), said = draft ?? text, same = !said.trim() || said.trim() === plain, opened = useRef(false), away = () => { keep(null); onAway() }
  if (on) opened.current = true
  return (
    <div ref={grows} data-hit className={cn("relative -mx-3 -my-2 overflow-clip rounded-xl border border-transparent px-3 py-2 transition-[border-color,background-color,box-shadow] duration-200", on && "border-input bg-background shadow-sm has-[:focus-visible]:border-ring dark:bg-input/30")}>
      {on ? (
        <form className="opens" onSubmit={(e) => { e.preventDefault(); if (!same && !busy) void onSend(said.trim()).then((went) => went && keep(null)) }}>
          <textarea aria-label={label} autoFocus rows={1} dir="auto" value={said} maxLength={2000} onChange={(e) => keep(e.target.value)} onFocus={(e) => e.target.setSelectionRange(said.length, said.length)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form!.requestSubmit() }
              if (e.key === "Escape") { e.stopPropagation(); away() }
            }} className={cn(LINE, "block w-full resize-none field-sizing-content bg-transparent outline-none max-sm:text-base max-sm:leading-6")} />
          <div className="flex justify-end gap-1.5 pt-2"><Button variant="ghost" size="sm" onClick={away} className="text-muted-foreground">Cancel</Button><Button type="submit" size="sm" disabled={same || busy}>Send</Button></div>
        </form>
      ) : <p dir={side(plain)} className={cn(LINE, opened.current && "opens")}>{plain}</p>}
    </div>
  )
}

/** A line of theirs, with a pencil to put it right where it stands. */
export function Own({ label, text, onSay }: { label: string; text: string; onSay: (said: string) => unknown }) {
  const [on, setOn] = useState(false), away = () => setOn(false)
  return <>
    <div className="min-w-0 flex-1"><InPlace text={text} plain={text} on={on} label={label} busy={false} onSend={async (said) => { try { await onSay(said); away(); return true } catch (e) { failed(e as Error); return false } }} onAway={away} /></div>
    {!on && <Button variant="ghost" size="icon-sm" data-hit aria-label={`${label}: change it`} onClick={() => setOn(true)} className="-my-0.5 text-muted-foreground"><PencilLine /></Button>}
  </>
}

/** Those who call a guess right, each asked without the others: each face lands on it as they say so, and they are counted, also once that is taken in. Where it is one, whose face the line has already (`but`), that says it. After Pin UI's Chat Reactions. */
function Agreed({ all: said, but }: { all: Pick<Heard, "by" | "face">[]; but?: string }) {
  const { idea } = useNow(), all = [...new Map(said.map((h) => [h.by, h])).values()], names = all.map((h) => h.by).join(", ")
  if (all.every((h) => h.by === but)) return null
  return (
    <Tip label={names} offset={6}><button ref={fades} type="button" data-hit aria-label={`${names}: that’s right`} onClick={() => set({ tab: idea!.heard?.length ? "heard" : "words" })} className="flex h-7 items-center gap-1.5 rounded-full border bg-muted/60 ps-1 pe-2.5 text-[13px] outline-none transition-colors hover:border-ring focus-visible:ring-3 focus-visible:ring-ring/50">
      <span className="flex -space-x-1.5">{all.slice(0, 4).map((h) => <Face key={h.by} name={h.by} face={h.face} className="lands size-5 ring-2 ring-card" />)}</span><Check className="size-3.5" />{all.length > 1 && <Rolling n={all.length} />}
    </button></Tip>
  )
}

/** What someone else says to a line. */
export const Remark = ({ h }: { h: Heard }) => (
  <div ref={fades} className="flex items-start gap-2 text-[13px] leading-5"><Face name={h.by} face={h.face} className="lands size-5" /><div className="min-w-0 flex-1 text-pretty wrap-anywhere"><p className="text-muted-foreground">{GUEST ? "You said" : <bdi>{h.by}</bdi>}</p><p dir={side(h.said)}>{h.said}</p></div></div>
)

function Nothing({ part, asks }: { part: Part; asks?: string }) {
  const { job, idea, me } = useNow(), about = PARTS[part], [text, keep] = useLine(about, ""), [why, setWhy] = useState(""), heard = idea!.heard?.filter((h) => h.about === about) ?? []
  const send = () => void (GUEST ? answer(about, text.trim()).then(() => keep(null), (e: Error) => setWhy(e.message)) : run("answer", { answers: [{ q: about, said: text.trim() }] }).then((went) => went && keep(null)))
  return (
    <div className="grid gap-2">
      {!asks && <p className="text-[15px] leading-6 text-muted-foreground"><bdi>Nothing about it yet</bdi></p>}
      {heard.map((h) => <Remark key={h.by + h.at} h={h} />)}
      {(!GUEST || me?.answers) && <div className="-mx-1"><Field label={`${about}, in your own words`} hint={asks ?? "In your own words"} focus={false} value={text} busy={!GUEST && !!job} onChange={keep} onSend={send} /></div>}
      <Wrong>{why}</Wrong>
    </div>
  )
}

const EXAMPLE = "Everyone in my building owns a drill and uses it once a year. Maybe we could lend each other things?", MOST = 8000
/** Other ways to begin than to write, and what the bar says while one is pointed at. */
const BEGINNINGS = [["From nomiss", "Something you have built already"], ["Your notes", "A text file with what you have"], ["An example", "This is how rough it may be"]]

/** The bar for the first words, and behind it, for as long as it is empty, the other ways to begin. After Pin UI's Prompt Composer. */
function NewIdea() {
  const [text, keep] = useKept("draft-new", ""), [busy, setBusy] = useState(false), [at, setAt] = useState<number | null>(null)
  const here = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null), typing = useRef(0)
  const write = (words: string) => { clearInterval(typing.current); typing.current = 0; keep(words) }
  useEffect(() => () => clearInterval(typing.current), [])
  const start = () => { const words = typing.current ? EXAMPLE : text.trim(); write(words); setBusy(true); void begin(words).then(() => keep(null), (e: Error) => { failed(e); setBusy(false) }) }
  const focus = () => here.current!.querySelector("textarea")!.focus()
  const example = () => {
    let n = 0
    focus()
    if (still()) return write(EXAMPLE)
    typing.current = window.setInterval(() => { if (++n < EXAMPLE.length) keep(EXAMPLE.slice(0, n)); else write(EXAMPLE) }, 14)
  }
  const read = async (notes?: File) => {
    if (!notes) return
    // Four bytes are the most that one letter has.
    const words = notes.size > MOST * 4 ? null : (await notes.text()).trim()
    if (words === null || words.length > MOST) return failed(Error(`${notes.name} is longer than the ${MOST.toLocaleString("en")} letters that fit here`))
    if (!words || /[\0\ufffd]/.test(words)) return failed(Error(words ? `${notes.name} is not a text file` : `There is nothing in ${notes.name}`))
    set({ wrong: null })
    write(words)
    focus()
  }
  const does = [() => void bringIn(), () => file.current!.click(), example], art = [<Nomiss />, [0, 1, 2, 3].map((n) => <i key={n} style={{ "--n": n } as React.CSSProperties} />), <Flower fills={[1, 1, 1, 1, 1, 1, 1]} open />]
  return (
    <div ref={here} className="composer">
      <h2 className="sr-only">What is your idea?</h2>
      <div inert={!!text} className="fan">
        {BEGINNINGS.map(([name], i) => (
          <button key={name} type="button" data-hit data-at={at === i || undefined} style={{ "--i": i } as React.CSSProperties} onClick={() => { play("pick", i + 1); setAt(null); does[i]() }}
            onPointerEnter={(e) => { if (e.pointerType !== "touch") { play("pluck", i); setAt(i) } }} onPointerLeave={() => setAt(null)} onFocus={(e) => { if (e.target.matches(":focus-visible")) setAt(i) }} onBlur={() => setAt(null)}>
            <span className="card"><span className="block text-[13px] leading-4 font-medium text-muted-foreground">{name}</span><span aria-hidden className="art">{art[i]}</span></span>
          </button>
        ))}
        <input ref={file} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" hidden onChange={(e) => { void read(e.target.files?.[0]); e.target.value = "" }} />
      </div>
      <Field label="Your idea" hint={at === null ? "What is your idea?" : BEGINNINGS[at][1]} action="Score it" says value={text} most={MOST} busy={busy} onChange={write} onSend={start} />
    </div>
  )
}

/** A project that is built already, to think about again: one of those found on this computer, or another folder. */
function FromNomiss() {
  const all = useNow().from!, [typed, keep] = useKept("draft-from", "~/"), [types, setTypes] = useState(false), [why, setWhy] = useState(""), [busy, setBusy] = useState(""), gone = useRef(new AbortController())
  useEffect(() => { gone.current = new AbortController(); return () => gone.current.abort() }, [])
  const doing = async (what: string, work: () => Promise<void>) => { setBusy(what); setWhy(""); try { await work() } catch (e) { if (!gone.current.signal.aborted) { setWhy((e as Error).message); setBusy("") } } }
  const bring = (folder: string) => doing(folder, async () => { await take(folder); keep(null) })
  const pick = () => doing("window", async () => {
    const got = await choose(gone.current.signal)
    if (got?.folder) return bring(got.folder)
    if (!got) setTypes(true)
    setBusy("")
  })
  return (
    <form data-hit onSubmit={(e) => { e.preventDefault(); if (typed.trim() && !busy) void bring(typed.trim()) }}>
      <h2 className={NAME}>Which project is it?</h2>
      {all.length > 0 ? <ul className="goes-on -mx-2 mt-3 grid max-h-66 touch-pan-y max-sm:max-h-[clamp(6.5rem,calc(100dvh-35rem),16.5rem)] grid-cols-1 gap-0.5 overflow-y-auto overscroll-contain">{all.map(({ folder, name }) => (
        <li key={folder}><button type="button" disabled={!!busy} onClick={() => void bring(folder)} className={cn(ROW, "items-center py-1.5 disabled:opacity-60")}>
          <span className="grid size-6 shrink-0 place-items-center">{busy === folder ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <Nomiss />}</span><span className="grid min-w-0 flex-1"><bdi className="truncate font-medium">{name}</bdi><span className="truncate text-[13px] leading-5 text-muted-foreground">{folder}</span></span>
        </button></li>
      ))}</ul> : <p className="mt-3 text-[15px] leading-6 text-pretty text-muted-foreground">No nomiss map on this computer</p>}
      {types && <div ref={fades} className="mt-3"><Typed focus value={typed} onChange={keep} /></div>}
      <Wrong>{why}</Wrong>
      <div className="mt-3 flex items-center justify-between gap-2">
        <Button variant="ghost" size="lg" onClick={() => set({ from: null })} className="-ms-2 px-2.5 text-muted-foreground">Back</Button>
        {types ? <Button type="submit" size="lg" disabled={!typed.trim() || !!busy} className="px-4"><Nomiss />Bring it in</Button>
          : <Button variant={all.length ? "outline" : "default"} size="lg" disabled={!!busy} onClick={() => void pick()} className="px-3.5">{busy === "window" ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <Folder />}{all.length ? "Another folder…" : "Choose a folder…"}</Button>}
      </div>
    </form>
  )
}
