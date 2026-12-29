import { useEffect, useRef, useState } from "react"
import { cn } from "@/cn"
import { counted, stale, version, type Count, type Idea, type Version } from "@/idea"
import { From } from "@/details"
import { Abacus, Globe, RefreshCw } from "@/icons"
import { fades, pops } from "@/motion"
import { Button } from "@/parts/button"
import { Boxes, Crowd, HERE, Heap, SIZES, Which } from "@/seeds"
import { Fold, Segmented } from "@/settings"
import { play } from "@/sound"
import { Head } from "@/step"
import { failed, quick, run, useNow } from "@/store"
import { about, comes, comesTo, each, earns, even, having, most, much, plain, range, reach, read, starts } from "@/sum"
import { Tip } from "@/tip"
import { side } from "@/version"

type Ends = [low: number, high: number]
type Part = keyof typeof plain
const PARTS: [Part, string][] = [["sum", "The sum"], ["start", "To start"], ["market", "The market"]]

/** The idea as a sum: what it leaves, what it takes to start and how many people there are, one at a time. Each says one thing in plain words and shows it in seeds, and below stand the numbers it hangs on. Each of those says what it stands on, and has two ends one can pull: the words and the seeds change with them, and nobody else says that. */
export function Sum({ idea, v }: { idea: Idea; v: Version }) {
  const { job } = useNow(), of = counted(idea, v)!, had = of.numbers!, all = each(had)
  const [pulled, setPulled] = useState<{ name: string; to: Ends }>(), sum = pulled ? having(had, pulled.name, pulled.to) : had, matters = most(sum)?.name
  const [part, setPart] = useState<Part>("sum"), [open, setOpen] = useState<string>(), [at, setAt] = useState(() => Math.max(0, sum.lines.findIndex((row) => row.of.some((n) => n.name === matters)))), hand = useRef(pulled)
  /** Until it is kept it is as they want it. */
  const save = (one: NonNullable<typeof pulled>) => {
    setPulled(one)
    const [low, high] = one.to, done = () => setPulled((now) => now === one ? undefined : now)
    if (low === high && all.find((n) => n.name === one.name)!.basis === "guess") play("right")
    void quick("number", { name: one.name, low, high }, v.id).then(done, (e: Error) => { done(); failed(e) })
  }
  /** What was pulled is kept as the hand lets go of it. */
  const lets = () => { const one = hand.current; hand.current = undefined; if (one) save(one) }
  const { lines, once = [], people = [] } = sum, parts = PARTS.filter(([is]) => is === "sum" || (is === "start" ? once : people).length), dir = side(sum.title)
  const rod = (n: Count) => <Rod n={n} was={all.find((m) => m.name === n.name)!} mark={open === n.name ? even(sum, n)?.[0] : undefined} onPull={(to) => setPulled(hand.current = { name: n.name, to })} />
  const more = (n: Count) => <More n={n} worth={even(sum, n)} onWrite={(to) => save({ name: n.name, to })} />
  const opens = (n: Count) => ({ open: open === n.name, onOpen: () => setOpen(open === n.name ? undefined : n.name) })
  /** Numbers under each other, each with its rod. `by` is what stands before each but the first. */
  const list = (of: Count[], by: string) => (
    <ul className="grid grid-cols-1 gap-0.5">{of.map((n, j) => (
      <li key={n.name} className="grid grid-cols-[minmax(0,1fr)_min(36%,9.5rem)] items-center gap-x-3">
        <Name n={n} {...opens(n)}>{j > 0 && <span aria-hidden className="text-muted-foreground">{by} </span>}<Much n={n} /> {n.name}{n.name === matters && <> <span ref={fades} className={TAG}>Matters most</span></>}</Name>
        {rod(n)}
        <div className="col-span-2"><Fold open={open === n.name}>{more(n)}</Fold></div>
      </li>
    ))}</ul>
  )
  const ways = (picture: React.ReactNode) => <Tip label="50 ways it can go, all as likely" offset={6}><div>{picture}</div></Tip>
  // Where a long word leaves no room beside its name, how much it comes to stands below that.
  const total = "flex flex-wrap items-baseline gap-x-3 font-medium", ends = (comes: string) => <span className="ms-auto text-end tabular-nums"><bdi dir="ltr">{comes}</bdi></span>
  const body: Record<Part, () => React.ReactNode> = {
    sum: () => <>
      {range(sum)[0] < range(sum)[1] && ways(<Heap sum={sum} />)}
      <div dir={dir} className="grid grid-cols-1 gap-1.5">{lines.map((row, i) => (
        <div key={i} role="group" aria-label={row.name}>
          <button type="button" data-hit aria-expanded={at === i} disabled={lines.length === 1} onClick={() => setAt(at === i ? -1 : i)} className={cn(ROW, total, at !== i && "text-muted-foreground")}><span className="min-w-0 grow basis-[min-content] wrap-break-word">{row.name}</span>{ends((row.out ? "\u2212 " : "") + comesTo(comes(row), sum.unit))}</button>
          <Fold open={at === i}>{list(row.of, "×")}</Fold>
        </div>
      ))}</div>
    </>,
    start: () => <>
      {earns(sum) && ways(<Boxes sum={sum} />)}
      <div dir={dir} role="group" aria-label="To start" className="grid grid-cols-1 gap-1.5">{earns(sum) && <p className={cn(total, "py-1")}>Paid once{ends(comesTo(starts(sum), sum.money!))}</p>}{list(once, "+")}</div>
    </>,
    market: () => <>
      <Crowd sum={sum} />
      <ul dir={dir} aria-label="The market" className="grid grid-cols-1 gap-1">{people.map((n, i) => <li key={n.name}>
        <Name n={n} {...opens(n)}><span className="flex items-start gap-2"><Which i={i} /><span className="min-w-0 flex-1"><Much n={n} /> {n.name}</span><span className="shrink-0 text-xs leading-5 text-muted-foreground">{SIZES[i]}</span></span></Name>
        <Fold open={open === n.name}><div className="pt-2">{rod(n)}</div>{more(n)}</Fold>
      </li>)}</ul>
    </>,
  }
  return (
    <div role="group" aria-label="The numbers" className="numbers">
      <Head sign={<Abacus />} name={of === v ? "The numbers" : `The numbers of version ${of.id}`}>
        {stale(idea, v, had.v ? version(idea, had.v) : of, had.at) && <Tip label="Count it again" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="Count it again" disabled={!!job} onClick={() => void run("count")}><RefreshCw /></Button></Tip>}
      </Head>
      <h2 dir={dir} className="mt-1 mb-3 text-[15px] leading-6 text-pretty text-muted-foreground wrap-anywhere">{sum.title}</h2>
      {parts.length > 1 && <Segmented label="Which numbers" value={part} onChange={(to) => { setPart(to); setOpen(undefined) }} options={parts} className="flex flex-wrap *:[button]:flex-auto" />}
      <div className="panes mt-4 text-[13px] leading-5" onPointerUp={() => setTimeout(lets) /* as the knobs do */} onPointerCancel={lets} onKeyUp={lets}
        // Not as the hand takes one of them: Firefox has pulled it a little by then.
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) lets() }}>
        {parts.map(([is]) => <section key={is} inert={part !== is} className="grid grid-cols-1 content-start gap-3">
          <output className="plain">{plain[is](sum, HERE)}</output>
          {body[is]()}
        </section>)}
      </div>
      {!had.looked && all.some((n) => n.basis === "guess" && !n.url) && <Button variant="outline" size="sm" data-hit disabled={!!job} onClick={() => void run("dig")} className="mt-3"><Globe />Look them up</Button>}
    </div>
  )
}

const STANDS = { guess: "A guess", found: "From the web", said: "Known" }, ROW = "-mx-2 w-[calc(100%+1rem)] rounded-lg px-2 py-1 text-start transition-colors outline-none enabled:hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", TAG = "inline-block rounded-full bg-foreground/10 px-2 text-xs leading-5 font-medium whitespace-nowrap"
const Much = ({ n }: { n: Count }) => <bdi dir="ltr" className="font-medium tabular-nums">{much(n)}</bdi>

/** What a number is, and what it stands on. It opens on the rest there is to it. */
function Name({ n, open, onOpen, children }: { n: Count; open: boolean; onOpen: () => void; children: React.ReactNode }) {
  return (
    <button type="button" data-hit aria-expanded={open} onClick={onOpen} className={cn(ROW, "wrap-anywhere aria-expanded:bg-foreground/5")}>
      <span className="sr-only">{STANDS[n.basis]}: </span>{children}
      {n.url && <> <Globe aria-hidden className="inline size-3.5 align-[-0.15em] text-muted-foreground" />{n.basis !== "found" && <span className="sr-only">, a page says something of it</span>}</>}
    </button>
  )
}

/** How much it is, to pull. Its beads are hollow while it is a guess. */
function Rod({ n, was, mark, onPull }: { n: Count; was: Count; mark?: number; onPull: (to: Ends) => void }) {
  const [first] = useState(() => reach(was)), { top, step } = Math.max(n.high, was.high) > first.top ? reach(was) : first, held = useRef<"low" | "high" | "either">(undefined), free = useRef(0), notch = useRef(0)
  const here = useRef<HTMLDivElement>(null), known = n.basis !== "guess", knew = useRef(known)
  // Not the rod itself: it would move away from the hand that holds it.
  useEffect(() => { if (known && !knew.current) pops(here.current!.firstElementChild!, here.current!); knew.current = known }, [known])
  const pull = (which: "low" | "high") => (e: React.ChangeEvent<HTMLInputElement>) => {
    const to = +e.target.value
    let end = held.current ?? which
    // Where they lie on each other, the way it is pulled says which of them it is.
    if (end === "either") end = held.current = to < n.low ? "low" : "high"
    if (Math.round((to / top) * 24) !== notch.current) play("tick", (notch.current = Math.round((to / top) * 24)) / 2)
    // It takes the other end along where it runs into it.
    onPull(end === "low" ? [to, Math.max(to, n.high)] : [Math.min(Math.max(to, step), n.low), Math.max(to, step)])
  }
  /** Not at once: Firefox sets it once more right after the hand let go of it. */
  const lets = () => { free.current = window.setTimeout(() => { held.current = undefined }) }
  const end = (which: "low" | "high", name: string) => <input type="range" min={0} max={top} step={step} value={n[which]} aria-label={`${name}, ${n.name}`} aria-valuetext={much({ low: n[which], high: n[which], percent: n.percent })} onChange={pull(which)}
    onPointerDown={() => { clearTimeout(free.current); held.current = n.low === n.high ? "either" : which }} onPointerUp={lets} onPointerCancel={lets} />
  return (
    <div ref={here} dir="ltr" className="ends" data-known={known || undefined} style={{ "--a": n.low / top, "--b": n.high / top } as React.CSSProperties}>
      <i aria-hidden />{mark !== undefined && mark <= top && <i aria-hidden className="mark" style={{ "--at": mark / top } as React.CSSProperties} />}{end("low", "At least")}{end("high", "At most")}
    </div>
  )
}

/** How much it is, to write, how much it has to be, and how one could find out. */
const More = ({ n, worth, onWrite }: { n: Count; worth?: [number, string]; onWrite: (to: Ends) => void }) => (
  <div className="grid gap-2 pt-1.5 pb-3">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Written n={n} onWrite={onWrite} />
      {worth && <span dir="ltr" className="text-muted-foreground">Worth it {worth[1]} about <bdi className="tabular-nums">{about(worth[0])}{n.percent && "%"}</bdi></span>}
    </div>
    {/* What a page says of it, else their own words for it, else how they could find it out. */}
    {n.url ? <div><p dir={side(n.says!)} className="text-pretty wrap-anywhere">{n.says}</p><From {...n} url={n.url} /></div>
      : <p dir={side(n.quote ?? n.how)} className="text-pretty text-muted-foreground wrap-anywhere">{n.quote ? `“${n.quote}”` : n.basis === "guess" && n.how}</p>}
  </div>
)

/** The same in letters, for who knows it to the point. */
function Written({ n, onWrite }: { n: Count; onWrite: (to: Ends) => void }) {
  const [text, setText] = useState<string>(), done = () => { const to = text === undefined ? undefined : read(text, n.percent); setText(undefined); if (to) onWrite(to) }
  return <input dir="ltr" aria-label={`How much, ${n.name}`} value={text ?? much(n)} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} onBlur={done} autoComplete="off"
    // Safari would put the caret between the old digits as one lets go.
    onMouseDown={(e) => { if (e.currentTarget !== document.activeElement) { e.preventDefault(); e.currentTarget.focus() } }}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.stopPropagation(); setText(undefined) } }}
    className="h-7 max-w-full min-w-14 rounded-md border border-input bg-background px-2 text-center font-medium tabular-nums outline-none field-sizing-content focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:text-base dark:bg-input/30" />
}
