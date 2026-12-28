import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/cn"
import { PARTS, aged, compare, fills, left, proven, research, tokens, type Find, type Heard, type Idea, type Research, type Version } from "@/idea"
import { Field, Wrong } from "@/ask"
import { Face } from "@/avatar"
import { Flower, Logo, Petal } from "@/flower"
import { Go } from "@/go"
import { Copy, FileText, Globe, History, ListChecks, PencilLine, RefreshCw, Route, Scale, Speech, UserRound, type Icon } from "@/icons"
import { fades, grows, swaps } from "@/motion"
import { Button, buttonLook } from "@/parts/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/parts/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/parts/dropdown-menu"
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from "@/parts/tabs"
import { Percent } from "@/proven"
import { Segmented } from "@/settings"
import { GUEST, answer, current, go, hear, quick, run, set, takeBack, useLine, useNow, type Kind, type Tab } from "@/store"
import { Swap } from "@/swap"
import { Tip } from "@/tip"
import { KEYS, Marked, Points, Remark, Said, Source, guesses, side } from "@/version"

const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
const day = (at: string) => { const d = new Date(at); return `${String(d.getFullYear()).slice(2)} ${MONTH[d.getMonth()]} ${d.getDate()}` }
/** When a search was made, and what it took. */
const took = ({ at, searches, tokens: used }: Research) => [day(at), searches && `${searches} ${searches === 1 ? "search" : "searches"}`, used && tokens(used)].filter(Boolean).join(", ")
const KINDS: [Kind, string][] = [["against", "Speaks against it"], ["answers", "What you asked"], ["others", "What there is already"], ["support", "Speaks for it"]]
const TEXT = "max-w-[42rem] py-6 text-[17px] leading-8 text-pretty whitespace-pre-line wrap-anywhere"
const READ = "text-[15px] leading-7 text-pretty wrap-anywhere"

const Row = ({ title, kind, children }: { title: ReactNode; kind?: Kind; children: ReactNode }) => (
  <section data-kind={kind} className="grid scroll-mt-4 grid-cols-1 gap-3 py-6 first:scroll-mt-40"><h3 className="flex items-start gap-2.5 text-[17px] leading-6 font-semibold tracking-tight text-pretty [&_svg]:mt-0.5 [&_svg]:size-5 [&_svg]:shrink-0">{title}</h3>{children}</section>
)

/** What the dialog shows of a version, tab by tab: what it holds, how much that is, and what can be done with all of it. A tab with nothing in it is not there. */
function useTabs(idea: Idea, v: Version) {
  const { job } = useNow(), web = research(idea, v), found = web ? web.others.length + web.support.length + web.against.length + web.answers.length : 0
  // What a guest is shown nobody works in from here.
  const out = web && !GUEST ? left(web, v) : []
  const next = v.sheet?.next ?? [], heard = idea.heard ?? []
  const tabs: { tab: Tab; label: string; icon: Icon; n?: number; there: boolean; body: () => ReactNode; action?: ReactNode }[] = [
    { tab: "idea", label: "Idea", icon: FileText, there: true, body: () => <Said v={v} className={TEXT} />, action: <CopyIt text={`${idea.name}\n\n${v.text}`} /> },
    { tab: "compare", label: "Compare", icon: History, there: idea.versions.length > 1, body: () => <Compare key={v.id} idea={idea} v={v} /> },
    { tab: "parts", label: "Guesses", icon: ({ className }) => <Petal fill={0} className={className} />, n: guesses(v), there: !!v.sheet, body: () => KEYS.map((part, i) => <Row key={part} title={<><Petal i={i} fill={fills(v.sheet)[i]} />{PARTS[part]}</>}><div className="ps-7.5"><Points v={v} part={part} /></div></Row>) },
    { tab: "next", label: "To find out", icon: ListChecks, n: next.length + idea.open.length, there: next.length + idea.open.length > 0, body: () => <>
      {next.map((q) => <Ask key={q} q={q} label={GUEST ? "Your answer" : "What did you find?"} />)}
      {idea.open.map(({ q, how, looked }) => <Ask key={q} q={q} label="Your answer" note={how === "look up" && !looked ? <><Globe />For the next web search</> : undefined} drop />)}
    </> },
    { tab: "ways", label: "Directions", icon: Route, n: v.directions?.length, there: !!v.directions?.length, body: () => v.directions!.map((way, i) => (
      <Row key={way.title} title={way.title}>
        <p dir={side(way.text)} className={cn(READ, "max-w-[42rem]")}>{way.text}</p>
        <p className="flex max-w-[42rem] items-start gap-2.5 leading-6 text-muted-foreground"><Scale className="mt-1 size-4 shrink-0" /><span className="sr-only">What it costs: </span><span dir={side(way.cost)} className="along text-pretty">{way.cost}</span></p>
        <Go says="Go this way" onGo={() => run("take", { n: i, title: way.title })} room={256} disabled={!!job} className="mt-1 w-fit" />
      </Row>
    )) },
    { tab: "web", label: "Web", icon: Globe, n: found, there: found > 0, action: <><span className="whitespace-nowrap text-muted-foreground tabular-nums">{web && took(web)}</span>{!GUEST && <>{web && <Trends {...web} />}<Button variant="ghost" disabled={!!job} onClick={() => void run("look")} className="text-muted-foreground"><RefreshCw />Search again</Button><Button disabled={!!job} onClick={() => void run("use")}>Work it in</Button></>}</>, body: () => web && <>
      {[true, false].map((not) => KINDS.map(([kind, title]) => { const list = (web[kind] as Find[]).filter((f) => out.includes(f) === not); return list.length > 0 && <Row key={kind + not} kind={kind} title={<span className="flex flex-wrap gap-x-2.5"><span>{title}</span>{not && <span className="text-[13px] font-normal tracking-normal text-muted-foreground">not worked in</span>}</span>}><Finds list={list} /></Row> }))}
      {web.gap && <Row title="What nobody seems to do yet"><p dir={side(web.gap)} className={cn(READ, "max-w-[42rem]")}>{web.gap}</p></Row>}
    </> },
    { tab: "heard", label: GUEST ? "Your answers" : "Answers", icon: UserRound, n: heard.length, there: heard.length > 0, action: !GUEST && <>{heard.length > 1 && <LetGo heard={heard} />}<Button disabled={!!job} onClick={() => void hear()}>Work them in</Button></>, body: () => heard.map((h) => <Told key={h.by + h.at} h={h} />) },
    { tab: "words", label: v.words.some((w) => w.by) ? "What was said" : "Your words", icon: Speech, there: !GUEST, body: () => v.words.map((w, i) => (
      <div key={i} className="grid gap-1 py-5">{w.by && <p className="flex items-center gap-2 leading-6 font-medium"><Face name={w.by} className="size-5" /><bdi>{w.by}</bdi></p>}{w.asked && <p dir={side(w.asked)} className="leading-6 text-pretty text-muted-foreground">{w.asked}</p>}<p dir={side(w.said)} className={cn(READ, "max-w-[42rem] whitespace-pre-line")}>{w.said}</p></div>
    )) },
  ]
  return tabs.filter((t) => t.there)
}

export function CopyIt({ text, size = "icon" }: { text: string; size?: "icon" | "icon-sm" }) {
  const [done, setDone] = useState(false)
  const copy = () => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1400) }, () => {})
  return <Tip label={done ? "Copied" : "Copy"} offset={6}><Button variant="ghost" size={size} data-hit aria-label="Copy" onClick={copy} className="text-muted-foreground"><Swap on={done} from={<Copy />} to={<Check />} /></Button></Tip>
}

/** What went and what came between this version and another: the one it grew out of, or any that is picked. */
function Compare({ idea, v }: { idea: Idea; v: Version }) {
  const others = idea.versions.filter((x) => x.id !== v.id), [id, setId] = useState(String(v.parent ?? others.at(-1)!.id)), other = others.find((x) => String(x.id) === id)!
  const row = useRef<HTMLDivElement>(null)
  useEffect(() => { row.current!.querySelector("[aria-checked=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" }) }, [id])
  const [from, to] = other.id < v.id ? [other, v] : [v, other], pieces = useMemo(() => compare(from.text, to.text), [from.text, to.text])
  return (
    <div className="grid gap-5 py-6">
      <div ref={row} dir="ltr" className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-muted-foreground">With</span>
        {others.length > 1 ? <Segmented label="Compare with version" value={id} onChange={setId} options={others.map((x) => [String(x.id), String(x.id)])} className="max-w-full overflow-x-auto" /> : <span className="-me-1 text-muted-foreground tabular-nums">{id}</span>}
        <bdi key={id} ref={swaps} className="min-w-0 text-pretty">{other.title}</bdi>
      </div>
      <div key={id} ref={swaps} className="grid gap-3">
        {from.id === to.parent && to.change && <p dir={side(to.change)} className="max-w-[42rem] text-[15px] leading-6 text-pretty text-muted-foreground">{to.change}</p>}
        <p dir={side(to.text)} className={cn(TEXT, "py-0")}><Marked pieces={pieces} /></p>
      </div>
    </div>
  )
}

/** Something nobody knows yet: what the person says to it goes into the idea, and what a guest says waits for them. */
function Ask({ q, label, note, drop }: { q: string; label: string; note?: ReactNode; drop?: boolean }) {
  const { job, idea, me } = useNow(), [writing, setWriting] = useState(false), [text, keep] = useLine(q, ""), [why, setWhy] = useState(""), heard = idea!.heard?.filter((h) => h.about === q) ?? []
  const send = () => void (GUEST ? answer(q, text.trim()).then(() => { keep(null); setWriting(false) }, (e: Error) => setWhy(e.message)) : run("answer", { answers: [{ q, said: text.trim() }] }).then((went) => went && keep(null)))
  return (
    <section className="grid gap-2 py-5">
      <p dir={side(q)} className="max-w-[42rem] text-[15px] leading-6 font-medium text-pretty wrap-anywhere">{q}</p>
      {note && <p className="flex items-center gap-1.5 text-[13px] leading-5 text-muted-foreground [&_svg]:size-3.5">{note}</p>}
      {heard.map((h) => <Remark key={h.by + h.at} h={h} />)}
      {writing ? <div className="-mx-1 max-w-[42rem]"><Field label={label} value={text} busy={!GUEST && !!job} onChange={keep} onSend={send} onAway={() => setWriting(false)} /></div>
        : (!GUEST || me?.answers) && <div className="flex gap-1.5"><Button variant="secondary" size="sm" onClick={() => { if (!text && heard[0] && GUEST) keep(heard[0].said); setWriting(true) }}><PencilLine /><bdi>{label}</bdi></Button>{drop && !GUEST && <Button variant="ghost" size="sm" onClick={() => void quick("close", { q }).catch((e: Error) => set({ tab: null, wrong: { why: e.message } }))} className="text-muted-foreground">Let it go</Button>}</div>}
      <Wrong>{why}</Wrong>
    </section>
  )
}

/** What someone who was shown the idea said: it waits here until the person works it in, or lets it go. */
function Told({ h }: { h: Heard }) {
  const [why, setWhy] = useState("")
  const away = () => void (GUEST ? takeBack(h.at) : quick("unhear", { heard: [h] })).catch((e: Error) => setWhy(e.message))
  return (
    <section ref={fades} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 py-5">
      <Face name={h.by} face={h.face} className="size-7" />
      {!GUEST && <p className="pt-0.5 leading-6 font-medium"><bdi>{h.by}</bdi></p>}
      <div className={cn("col-start-2 grid gap-1", GUEST ? "pt-0.5 max-sm:col-span-2" : "col-span-2")}>
        {h.about && <p dir={side(h.about)} className="along max-w-[42rem] leading-6 text-pretty wrap-anywhere text-muted-foreground">{h.about}</p>}
        <p dir={h.said ? side(h.said) : undefined} className={cn(READ, "along max-w-[42rem] whitespace-pre-line")}>{h.said || <span className="flex items-center gap-1.5"><Check className="size-4" />That’s right</span>}</p>
        <Wrong>{why}</Wrong>
      </div>
      <Button variant="ghost" size="sm" onClick={away} className={cn("col-start-3 row-start-1 text-muted-foreground", GUEST && "max-sm:col-start-2 max-sm:row-start-2 max-sm:-ms-2.5 max-sm:w-fit")}>{GUEST ? "Take it back" : "Let it go"}</Button>
    </section>
  )
}

/** All that is on the screen at once. It is gone for good, so that takes a second press. */
function LetGo({ heard }: { heard: Heard[] }) {
  const { job } = useNow(), [sure, setSure] = useState(false), not = () => setSure(false)
  const go = () => void quick("unhear", { heard }).catch((e: Error) => set({ tab: null, wrong: { why: e.message } }))
  return <Button variant="ghost" disabled={!!job} onBlur={not} onMouseLeave={not} onClick={() => sure ? go() : setSure(true)} className="text-muted-foreground max-sm:order-last"><span key={String(sure)} ref={swaps}>{sure ? `Let all ${heard.length} go?` : "Let them go"}</span></Button>
}

/** How often people type that into Google: only there can one see it. */
export const Trends = ({ land = "", typed = [], size }: Pick<Research, "land" | "typed"> & { size?: "sm" }) => typed.length > 0 && (
  <Tip label={typed.join(", ")} offset={6}><a href={`https://trends.google.com/trends/explore?date=today%205-y&geo=${land.toUpperCase()}&q=${typed.map((words) => encodeURIComponent(words.replaceAll(",", " "))).join(",")}`} target="_blank" rel="noreferrer" className={cn(buttonLook({ variant: "ghost", size }), "text-muted-foreground")}><span className={size ? "sr-only" : "max-sm:hidden"}>Google</span>Trends<ArrowUpRight /></a></Tip>
)

/** Which page it is from, how old that is, and that nobody found it there. */
export const From = ({ url, date, quote }: Pick<Find, "url" | "date" | "quote">) => (
  <div className="flex flex-wrap items-center gap-x-3 text-[13px] text-muted-foreground"><Source url={url} /><bdi>{[date && aged(date), !quote && "not checked"].filter(Boolean).join(", ")}</bdi></div>
)

/** What pages show, each with its own words for it and how old it is. */
const Finds = ({ list }: { list: Find[] }) => (
  <ul className="grid max-w-[42rem] gap-5">{list.map((f, i) => (
    <li key={i} className="grid gap-1">
      {(f.name ?? f.q) && <p dir={side((f.name ?? f.q)!)} className="along text-[15px] leading-6 font-medium text-pretty">{f.name ?? f.q}</p>}
      <p dir={side(f.text)} className="text-[15px] leading-6 text-pretty wrap-anywhere text-foreground/90">{f.text}</p>
      {f.quote && <blockquote dir={side(f.quote)} className="my-1 border-s-2 ps-3 text-[13px] leading-5 text-pretty wrap-anywhere text-muted-foreground">{f.quote}</blockquote>}
      <From {...f} />
    </li>
  ))}</ul>
)

const NAV = "flex h-auto w-full flex-none items-center justify-start gap-3 rounded-lg border-0 px-3 py-2.5 text-[15px] font-medium text-foreground/70 after:hidden hover:bg-muted/60 hover:text-foreground data-active:bg-transparent data-active:text-foreground data-active:shadow-none dark:data-active:bg-transparent max-sm:w-auto max-sm:shrink-0 max-sm:py-2 [&_svg]:size-4.5"

/** One frame, which stays: only the words that differ go and come. */
function Frame({ idea, v, asked }: { idea: Idea; v: Version; asked: Tab }) {
  const tabs = useTabs(idea, v), at = tabs.find((t) => t.tab === asked) ?? tabs[0], { kind } = useNow(), pane = useRef<HTMLDivElement>(null)
  // It opens at the finds that were pressed.
  useEffect(() => { if (kind) pane.current!.querySelector(`[data-kind=${kind}]`)?.scrollIntoView() }, [kind])
  return (
    <Tabs value={at.tab} onValueChange={(tab: Tab) => set({ tab, kind: null })} orientation="vertical" className="relative flex min-h-0 flex-1 flex-row gap-0 max-sm:flex-col">
      <nav className="flex w-72 shrink-0 flex-col gap-6 overflow-y-auto border-e bg-popover px-4 pt-6 pb-4 max-sm:w-full max-sm:gap-3 max-sm:overflow-visible max-sm:border-e-0 max-sm:border-b max-sm:px-2 max-sm:pt-4 max-sm:pb-2">
        <div ref={grows}>
          <DialogHeader key={v.id} ref={swaps} className="gap-1 px-3">
            <div className="flex items-start gap-2.5"><Flower fills={fills(v.sheet)} className="mt-1" /><DialogTitle className="min-w-0 flex-1 text-lg leading-7 font-semibold text-pretty wrap-anywhere"><bdi>{v.title}</bdi></DialogTitle></div>
            <DialogDescription className="ps-7.5 leading-6 tabular-nums">{day(v.at)}{!!v.tokens && `, ${tokens(v.tokens)}`}</DialogDescription>
          </DialogHeader>
        </div>
        <TabsList className="relative isolate h-auto w-full flex-[1_0_auto] flex-col items-stretch justify-start gap-1 bg-transparent p-0 max-sm:flex-none max-sm:flex-row max-sm:justify-start max-sm:overflow-x-auto">
          {tabs.map(({ tab, label, icon: Sign, n }) => <TabsTrigger key={tab} value={tab} className={cn(NAV, tab === "words" && "sm:mt-auto")}><Sign />{label}{!!n && <span className="ms-auto text-xs text-muted-foreground tabular-nums">{n}</span>}</TabsTrigger>)}
          <TabsIndicator />
        </TabsList>
      </nav>
      <div ref={pane} className="relative min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain bg-muted/85 px-10 pt-12 pb-12 max-sm:px-5 max-sm:pt-6">
        <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b pb-6">
          <h2 key={at.label} ref={swaps} className="text-2xl font-semibold tracking-tight">{at.label}</h2>
          {at.action && <div key={at.tab} ref={swaps} className="flex flex-wrap items-center gap-x-3 gap-y-2 max-sm:gap-x-1">{at.action}</div>}
        </div>
        <TabsContent key={v.id + at.tab} ref={swaps} value={at.tab} dir={side(v.text)} className="divide-y">{at.body()}</TabsContent>
      </div>
    </Tabs>
  )
}

const CRUMB = "relative flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-2 text-sm text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:font-medium aria-[current]:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground [&_svg]:size-4 [&_svg]:shrink-0"

/** In the same place on every tab: which version this is, and the way to any other. */
function Path({ idea, v }: { idea: Idea; v: Version }) {
  const i = idea.versions.indexOf(v)
  if (GUEST) return <p className="flex h-11 shrink-0 items-center gap-1.5 border-b bg-popover ps-4 pe-11 text-muted-foreground"><Logo className="size-4" /><bdi className="truncate">{idea.name}</bdi></p>
  return (
    <nav aria-label="Versions" className="flex h-11 shrink-0 items-center gap-0.5 border-b bg-popover ps-4 pe-11 max-sm:ps-3">
      <span className="flex min-w-0 items-center gap-1.5 text-muted-foreground max-sm:hidden"><Logo className="size-4" /><bdi className="truncate">{idea.name}</bdi></span>
      <span aria-hidden className="ms-2 text-muted-foreground/50 max-sm:hidden">/</span>
      <DropdownMenu>
        <DropdownMenuTrigger ref={grows} aria-label={`Version ${v.id}, show another`} aria-current="page" className={cn(CRUMB, "shrink-0")}><span key={v.id} ref={swaps} className="tabular-nums">Version {v.id}</span><ChevronDown className="size-3.5! opacity-60 transition-[rotate] duration-200 ease-spring in-aria-expanded:rotate-180 motion-reduce:transition-none" /></DropdownMenuTrigger>
        <DropdownMenuContent sideOffset={6} className="max-h-[min(32rem,var(--available-height))] w-max max-w-[min(24rem,calc(100vw-2rem))] min-w-44">
          {idea.versions.toReversed().map((x) => <DropdownMenuItem key={x.id} aria-current={x === v || undefined} onClick={() => go(x.id)} className="items-start text-foreground/75 aria-[current]:font-medium aria-[current]:text-foreground"><Flower fills={fills(x.sheet)} /><span style={{ minWidth: `${idea.versions.at(-1)!.id}`.length + "ch" }} className="text-end text-muted-foreground tabular-nums">{x.id}</span><span dir={side(x.title)} className="along min-w-0 flex-1 pe-4 text-pretty">{x.title}</span>{x.sheet && <Percent n={proven(x.sheet).percent} />}{x === v && <Check className="mt-0.5" />}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      <span className="ms-auto flex shrink-0 ps-1">
        {([["Older", idea.versions[i - 1], ChevronLeft, "←"], ["Newer", idea.versions[i + 1], ChevronRight, "→"]] as const).map(([word, to, Sign, key]) => (
          <Tip key={word} label={to ? `${word}: ${to.title}` : word} keys={[key]} side="bottom" offset={6}><Button variant="ghost" size="icon-sm" aria-label={`${word} version`} disabled={!to} onClick={() => go(to!.id)} className="text-muted-foreground"><Sign /></Button></Tip>
        ))}
      </span>
    </nav>
  )
}

/** The version the person is at, to read in full. */
export function Details() {
  const { tab, idea } = useNow(), v = current(idea), last = useRef<Tab>("idea"), popup = useRef<HTMLDivElement>(null)
  // What it showed stays while it closes.
  if (tab) last.current = tab
  // What had the focus can be gone where one went.
  useEffect(() => { if (tab && document.activeElement === document.body) popup.current?.focus() }, [v?.id])
  const arrows = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key], from = e.target as Element
    // A menu is in here for React, but not on the page.
    if (!step || !idea || !v || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !popup.current?.contains(from) || from.closest("input, textarea, [role=radio]")) return
    const to = idea.versions[idea.versions.indexOf(v) + step]
    if (to) { e.preventDefault(); go(to.id) }
  }
  return (
    <Dialog open={!!tab && !!v} onOpenChange={(open) => !open && set({ tab: null, kind: null })}>
      <DialogContent ref={popup} initialFocus={popup} onKeyDown={arrows} className="flex h-[min(90vh,60rem)] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-[min(72rem,94vw)]">
        {idea && v && <><Path idea={idea} v={v} /><Frame idea={idea} v={v} asked={last.current} /></>}
      </DialogContent>
    </Dialog>
  )
}
