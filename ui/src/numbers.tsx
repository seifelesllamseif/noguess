import { useEffect, useRef, useState } from "react"
import { cn } from "cn"
import { counted, type Count, type Idea, type Version } from "@/idea"
import { From } from "@/details"
import { Petal } from "@/flower"
import { Abacus, Globe, RefreshCw } from "@/icons"
import { fades, pops } from "@/motion"
import { Button } from "@/parts/button"
import { Fold } from "@/settings"
import { play } from "@/sound"
import { BIG, Head } from "@/step"
import { failed, quick, run, useNow } from "@/store"
import { about, back, comes, comesTo, each, even, having, leaves, months, most, much, range, reach, read, starts } from "@/sum"
import { Tip } from "@/tip"
import { side } from "@/version"

type Ends = [low: number, high: number]

/** The idea as a sum, on a slip that is printed. One line of it is open at a time, and filled as far as its numbers are known. Each of its numbers says what it stands on, and has two ends one can pull: what it comes to changes with them, and nobody else says that. */
export function Sum({ idea, v }: { idea: Idea; v: Version }) {
  const { job } = useNow(), of = counted(idea, v)!, had = of.numbers!, all = each(had)
  const [pulled, setPulled] = useState<{ name: string; to: Ends }>(), sum = pulled ? having(had, pulled.name, pulled.to) : had, matters = most(sum)?.name
  const [open, setOpen] = useState(matters), [at, setAt] = useState(() => Math.max(0, sum.lines.findIndex((row) => row.of.some((n) => n.name === matters)))), hand = useRef(pulled)
  /** Until it is kept it is as they want it. */
  const save = (one: NonNullable<typeof pulled>) => {
    setPulled(one)
    const [low, high] = one.to, done = () => setPulled((now) => now === one ? undefined : now)
    if (low === high && all.find((n) => n.name === one.name)!.basis === "guess") play("right")
    void quick("number", { name: one.name, low, high }, v.id).then(done, (e: Error) => { done(); failed(e) })
  }
  /** What was pulled is kept as the hand lets go of it. */
  const lets = () => { const one = hand.current; hand.current = undefined; if (one) save(one) }
  const { lines, once = [], people = [] } = sum, pays = months(sum)
  /** A line that opens on its numbers. `by` is what stands before each but the first. */
  const line = (i: number, name: string, of: Count[], comes: string, by = "", alone = false) => (
    <div key={i} role="group" aria-label={name}>
      {!alone && <button type="button" data-hit aria-expanded={at === i} onClick={() => setAt(at === i ? -1 : i)} className={cn(ROW, "font-medium")}>
        <span aria-hidden className="mt-0.5 shrink-0"><Petal fill={of.filter((n) => n.basis !== "guess").length / of.length} /></span>
        <span className="min-w-0 wrap-anywhere">{name}</span>
        <span className="ms-auto shrink-0 tabular-nums"><bdi dir="ltr">{comes}</bdi></span>
      </button>}
      <Fold open={at === i || alone}><ul>{of.map((n, j) => (
        <Number key={n.name} n={n} by={j ? by : ""} tag={of === people ? ["TAM", "SAM", "SOM"][j] : n.name === matters && "Matters most"} open={open === n.name} onOpen={() => setOpen(open === n.name ? undefined : n.name)}>
          <Pull n={n} was={all.find((m) => m.name === n.name)!} pays={even(sum, n)} onPull={(to) => setPulled(hand.current = { name: n.name, to })} onWrite={(to) => save({ name: n.name, to })} />
        </Number>
      ))}</ul></Fold>
    </div>
  )
  return (
    <div role="group" aria-label="The numbers" dir={side(sum.title)}>
      <Head sign={<Abacus />} name={of === v ? "The numbers" : `The numbers of version ${of.id}`}>
        <Tip label="Count it again" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="Count it again" disabled={!!job} onClick={() => void run("count")}><RefreshCw /></Button></Tip>
      </Head>
      <h2 className={BIG}>{sum.title}</h2>
      <div className="printer" onPointerUp={() => setTimeout(lets) /* as the knobs do */} onPointerCancel={lets} onKeyUp={lets} onBlur={lets}>
        <div className="slip">
          {lines.map((row, i) => line(i, row.name, row.of, (row.out ? "\u2212 " : "") + comesTo(comes(row), sum.unit), "×", lines.length === 1))}
          <p className="total flex flex-wrap items-baseline justify-between gap-x-3 px-2"><span className="font-medium">{leaves(sum)}</span><output className="ms-auto text-[22px] leading-8 font-semibold tracking-tight tabular-nums"><bdi dir="ltr">{comesTo(range(sum), sum.unit)}</bdi></output></p>
          {once.length > 0 && line(lines.length, "To start", once, comesTo(starts(sum), sum.money!), "+")}
          {pays && <p className="flex justify-between gap-x-3 ps-7.5 pe-2"><span>Months to earn it back</span><output className="shrink-0 font-medium tabular-nums">{back(pays)}</output></p>}
          {people.length > 0 && line(lines.length + 1, "The market", people, much(people[0]))}
        </div>
      </div>
      {all.some((n) => n.basis === "guess" && !n.url) && <Button variant="outline" size="sm" data-hit disabled={!!job} onClick={() => void run("dig")} className="mt-3"><Globe />Look them up</Button>}
    </div>
  )
}

const STANDS = { guess: "A guess", found: "From the web", said: "Known" }, ROW = "flex w-full items-start gap-1.5 rounded-lg px-2 py-1 text-start transition-colors outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
/** One number, with a sign for what it stands on, and what there is to do with it below. */
function Number({ n, by, tag, open, onOpen, children }: { n: Count; by: string; tag?: string | false; open: boolean; onOpen: () => void; children: React.ReactNode }) {
  const sign = useRef<HTMLSpanElement>(null), was = useRef(n.basis)
  useEffect(() => { if (n.basis === "said" && was.current === "guess") pops(sign.current!); was.current = n.basis }, [n.basis])
  return (
    <li>
      <button type="button" data-hit aria-expanded={open} onClick={onOpen} className={ROW}>
        <span aria-hidden className="w-2.5 shrink-0 text-muted-foreground">{by}</span>
        <span ref={sign} className="relative mt-0.5 shrink-0">{n.basis === "found" ? <Globe className="size-4" /> : <Petal fill={n.basis === "guess" ? 0 : 1} />}<span className="sr-only">{STANDS[n.basis]}: </span></span>
        <span className="min-w-0 flex-1 wrap-anywhere">
          <bdi dir="ltr" className="font-medium tabular-nums">{much(n)}</bdi> {n.name}
          {n.url && n.basis !== "found" && <> <Globe aria-hidden className="inline size-3.5 align-[-0.15em] text-muted-foreground" /><span className="sr-only">, a page says something of it</span></>}
          {tag && <> <span ref={fades} className="inline-block rounded-full bg-foreground/10 px-2 text-xs leading-5 font-medium whitespace-nowrap">{tag}</span></>}
        </span>
      </button>
      <Fold open={open}>{children}</Fold>
    </li>
  )
}

/** How much it is, to pull or to write, how much it has to be, and how one could find out. */
function Pull({ n, was, pays, onPull, onWrite }: { n: Count; was: Count; pays?: [number, string]; onPull: (to: Ends) => void; onWrite: (to: Ends) => void }) {
  const [first] = useState(() => reach(was)), { top, step } = Math.max(n.high, was.high) > first.top ? reach(was) : first, held = useRef<"low" | "high" | "either">(undefined), free = useRef(0), notch = useRef(0)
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
    <div className="grid gap-2 px-2 pt-1 pb-3">
      <div dir="ltr" className="ends" data-one={n.low === n.high || undefined} style={{ "--a": n.low / top, "--b": n.high / top } as React.CSSProperties}>
        <i aria-hidden />{pays && pays[0] <= top && <i aria-hidden className="pays" style={{ "--at": pays[0] / top } as React.CSSProperties} />}{end("low", "At least")}{end("high", "At most")}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Written n={n} onWrite={onWrite} />
        {pays && <span dir="ltr" className="text-muted-foreground">Worth it {pays[1]} about <bdi className="tabular-nums">{about(pays[0])}{n.percent && "%"}</bdi></span>}
      </div>
      {/* What a page says of it, else their own words for it, else how they could find it out. */}
      {n.url ? <div><p dir={side(n.says!)} className="text-pretty wrap-anywhere">{n.says}</p><From {...n} url={n.url} /></div>
        : <p dir={side(n.quote ?? n.how)} className="text-pretty text-muted-foreground wrap-anywhere">{n.quote ? `“${n.quote}”` : n.basis === "guess" && n.how}</p>}
    </div>
  )
}

/** The same in letters, for who knows it to the point. */
function Written({ n, onWrite }: { n: Count; onWrite: (to: Ends) => void }) {
  const [text, setText] = useState<string>(), done = () => { const to = text === undefined ? undefined : read(text, n.percent); setText(undefined); if (to) onWrite(to) }
  return <input dir="ltr" aria-label={`How much, ${n.name}`} value={text ?? much(n)} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} onBlur={done} autoComplete="off"
    // Safari would put the caret between the old digits as one lets go.
    onMouseDown={(e) => { if (e.currentTarget !== document.activeElement) { e.preventDefault(); e.currentTarget.focus() } }}
    onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.stopPropagation(); setText(undefined) } }}
    className="h-7 max-w-full min-w-14 rounded-md border border-input bg-background px-2 text-center font-medium tabular-nums outline-none field-sizing-content focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:text-base dark:bg-input/30" />
}
