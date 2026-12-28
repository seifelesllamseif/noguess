import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Check, ChevronDown, Ellipsis, Square } from "lucide-react"
import { cn } from "@/cn"
import { STATES, copied as cloned, counted, looked, research, unplanned, type State } from "@/idea"
import { GoButton, Slide, Zoom } from "@/bar"
import { Build } from "@/build"
import { Canvas, fitAll, mapKey, stay, viewport } from "@/canvas"
import { Above } from "@/cards"
import { lacks } from "@/copycat"
import { Details } from "@/details"
import { AS, ExportDialog, Making, quickExport, ready as canGo, type Kind } from "@/export"
import { Nomiss } from "@/flower"
import { Auto, Next } from "@/forward"
import "@/glass"
import { Guest } from "@/guest"
import { Abacus, CircleHelp, Clock, Copy, Download, FileDown, Globe, Hammer, ImageDown, Invite, Maximize, Notice, OF_STATE, PanelLeft, PencilLine, Plus, Power, Redo2, Route, Settings, SlidersHorizontal, SunMoon, Undo2 } from "@/icons"
import { tells } from "@/lately"
import { grows, swaps } from "@/motion"
import { COPY, NOW, SUM, TRY, dayOf, finds, isOver } from "@/next"
import { Cat, Company } from "@/nod"
import { SIZE, type Option } from "@/options"
import { Palette, type Action } from "@/palette"
import { Button } from "@/parts/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/parts/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/parts/popover"
import { Separator } from "@/parts/separator"
import { TooltipProvider } from "@/parts/tooltip"
import { usePrefs } from "@/prefs"
import { isPhone, SettingsPanel } from "@/settings"
import { Share } from "@/share"
import { play } from "@/sound"
import { Sidebar } from "@/sidebar"
import { Swap } from "@/swap"
import { GUEST, around, ask, atWork, back, bringIn, current, end, forth, given, leaveStep, load, run, set, setState, show, stop, toBuild, useNow } from "@/store"
import { comesTo, range } from "@/sum"
import { toggleTheme, useDark } from "@/theme"
import { MOD, Quiet, REDO, SHIFT, Tip } from "@/tip"
import { guesses } from "@/version"
import { World, roomFor } from "@/world"

const MIN = "noguess-min"
const onSize = (l: () => void) => { addEventListener("resize", l); return () => removeEventListener("resize", l) }

export default function App() {
  const [ready, setReady] = useState(false), { door } = useNow()
  // With its letters: what is drawn is measured by them.
  useEffect(() => { void Promise.all([load(), document.fonts.load("1em Inter")]).then(() => setReady(true)) }, [])
  return <TooltipProvider delay={400}>{ready ? GUEST || door ? <Guest /> : <Page /> : <div className="h-dvh bg-muted dark:bg-background" />}</TooltipProvider>
}

function Page() {
  const now = useNow(), { idea, job, card, part, step, scene, rows, from, wrong, news } = now, v = current(idea), { back: before, on: after } = around(now), { mascot } = usePrefs(), busy = atWork(now)
  const width = useSyncExternalStore(onSize, () => innerWidth), high = useSyncExternalStore(onSize, () => innerHeight), dark = useDark()
  const [min, setMin] = useState(() => { const saved = sessionStorage.getItem(MIN); return saved ? saved === "1" : matchMedia("(width < 48rem)").matches || !rows?.length })
  const [finding, setFinding] = useState(false), [settings, setSettings] = useState(false), [sharing, setSharing] = useState(false), [exporting, setExporting] = useState<boolean | Kind>(false), [copied, setCopied] = useState(false), [asking, setAsking] = useState("")
  const above = useRef<HTMLDivElement>(null)
  const beside = min || width < 768 ? 0 : 312
  // What can be done with the idea is on wires around its card, with words where that keeps enough room for its own. In a small window it is in the toolbar.
  const free = width - beside, roomy = width >= 640 && free >= 580, wide = free >= 1016, kit = SIZE[wide ? "wide" : "small"]
  // Its card is a little smaller rather than high and narrow.
  const left = free - (idea && roomy ? kit.w + kit.far : 0) - (width < 640 ? 24 : 80), room = idea && roomy && free >= 780 ? Math.max(720, left) : left
  // On a phone the sidebar covers all of it.
  const under = !min && isPhone()
  // Not in an effect: those of what is in here run first, and place the map by it.
  viewport.left = beside
  useEffect(() => { sessionStorage.setItem(MIN, min ? "1" : "0"); stay() }, [min])
  // What the person is at stays in the room that is left.
  useEffect(() => {
    const room = new ResizeObserver(() => stay())
    for (const el of [viewport.canvas!, above.current!]) room.observe(el)
    return () => room.disconnect()
  }, [])

  /** At once, or after the person said in which language. */
  const send = (kind: Kind) => {
    if (!idea || !v) return
    if (!canGo(idea, v, kind)) return setExporting(kind)
    void quickExport(kind, idea, v).then(() => { if (kind === "md") { setCopied(true); setTimeout(() => setCopied(false), 1400) } }, () => {})
  }
  const toggle = () => setMin((m) => !m), change = () => set({ card: card === "change" ? null : "change", wrong: null })
  /** Where it can go is known in a moment. Until then it shows that it opens, and keeps the focus, which it gets back later. */
  const hand = () => { const { id } = idea!; if (asking === id) return; setAsking(id); void toBuild().finally(() => setAsking((is) => is === id ? "" : is)) }
  const found = finds(idea && v ? research(idea, v) : undefined), open = v?.questions?.filter(({ q }) => !given(now)[q]).length ?? 0
  const sum = idea && v && counted(idea, v)?.numbers, clone = idea && v && cloned(idea, v), fresh = idea && v && looked(idea, v), it = idea?.try, opens = (step: string) => () => { play("up"); set({ step, card: null, part: null, wrong: null }) }
  const tools: Option[] = !idea || !v ? [] : [
    { does: "change", label: "Change it", line: "Any part of it", icon: PencilLine, keys: "say edit write", run: change, on: card === "change", off: !!job },
    { does: "ask", label: "Ask me", line: open ? `${open} to answer` : "What matters most", icon: CircleHelp, keys: "questions", run: ask, off: !!job },
    { does: "turn", label: "Directions", line: v.directions?.length ? "Three others" : "Other ways to go", icon: Route, keys: "other ways turn", run: () => void run("turn"), off: !!job },
    { does: "look", label: "Web", line: found ? `${found} found` : "What is out there", icon: Globe, keys: "search research look", run: () => { if (found) set({ tab: "web", card: null }); else void run("look") }, off: !!job },
    { does: "now", label: "Why now", line: fresh ? tells(v).line : "What is new", icon: Clock, keys: "trend timing new lately news", run: fresh ? opens(NOW) : () => void run("now"), off: !v.sheet || !!job && !fresh },
    { does: "copy", label: "Copycat", line: clone ? `Lacks ${lacks(v)}` : "Can it be copied?", icon: Cat, keys: "copy clone moat hard defend unique overnight", run: clone ? opens(COPY) : () => void run("copy"), off: !v.sheet || !!job && !clone },
    { does: "count", label: "Numbers", line: sum ? comesTo(range(sum), sum.unit) : "How big it could be", icon: Abacus, keys: "count sum money market size price", run: sum ? opens(SUM) : () => void run("count"), off: !v.sheet || !!job && !sum },
    { does: "try", label: "Try it", line: !it ? "A small real test" : !it.since ? "See what to try" : isOver(it) ? "What happened?" : `Day ${dayOf(it)} of ${it.days}`, icon: Notice, keys: "test experiment validate real people", run: it ? opens(TRY) : () => void run("try"), off: !it && (!!job || !guesses(v)) },
    { does: "build", label: "Build it", line: "nomiss or a PDF", icon: Hammer, keys: "nomiss hand over map pdf", run: hand, off: !v.sheet || busy || !!job && unplanned(idea, v), on: asking === idea.id || !!now.building },
  ]
  const tiles: Action[] = job ? [] : tools.slice(0, -1).filter((t) => !t.off)
  const actions: Action[] = [
    { label: "New idea", icon: Plus, keys: "start another", run: () => void show(null) },
    { label: "Bring in from nomiss", icon: Nomiss, keys: "project map folder import open", run: () => void bringIn() },
    ...(!idea ? [] : [
      ...(job ? [{ label: "Stop", icon: Square, keys: "cancel", run: stop }] : []),
      ...tools.slice(-1).filter((t) => !t.off),
      { label: "Share", icon: Invite, keys: "invite people link send access", run: () => setSharing(true) },
      { label: "Export", icon: Download, keys: "pdf png svg save download print picture", run: () => setExporting(true) },
      { label: AS.md, icon: Copy, keys: "export text", run: () => send("md") },
      ...(before ? [{ label: `Back to ${before.id} ${before.title}`, icon: Undo2, keys: "undo", shortcut: [MOD, "Z"], run: back }] : []),
      ...(after ? [{ label: `On to ${after.id} ${after.title}`, icon: Redo2, keys: "redo forward", shortcut: REDO, run: forth }] : []),
    ]),
    { label: dark ? "Light theme" : "Dark theme", icon: SunMoon, keys: "mode", run: toggleTheme },
    { label: "Settings", icon: Settings, keys: "preferences glass corners sounds", run: () => { setMin(false); setSettings(true) } },
    { label: min ? "Show the sidebar" : "Hide the sidebar", icon: PanelLeft, shortcut: [MOD, "B"], run: toggle },
    ...(!idea ? [] : [
      { label: "See everything", icon: Maximize, keys: "zoom fit all", shortcut: [SHIFT, "1"], run: fitAll },
      ...(busy ? [] : Object.keys(STATES) as State[]).filter((s) => s !== idea.state).map((s) => ({ label: `Mark as ${STATES[s].toLowerCase()}`, icon: OF_STATE[s], keys: "state", run: () => setState(s) })),
    ]),
    ...(job ? [] : [{ label: "Stop noguess", icon: Power, keys: "shut down quit close exit", run: () => void end() }]),
  ]

  const live = useRef({ change, part, step })
  live.current = { change, part, step }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey, typing = e.target instanceof Element && e.target.closest("input, textarea")
      if (mod && !e.shiftKey && e.key === "k") { e.preventDefault(); return setFinding((f) => !f) }
      if (mod && !e.shiftKey && e.code === "KeyB") { e.preventDefault(); return toggle() }
      if (typing || e.altKey || !current() || document.querySelector("[role=dialog], [role=menu]")) return
      if (mod && /^[zy]$/i.test(e.key)) { e.preventDefault(); return e.shiftKey || e.key === "y" ? forth() : back() }
      if (mod) return
      if (e.key === "Escape") { if (live.current.part) set({ part: null }); else if (live.current.step) leaveStep() }
      else if (e.key === "c") { e.preventDefault(); live.current.change() }
      else mapKey(e)
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  }, [])

  const leaves = cn("transition-[opacity,translate] duration-300 ease-spring motion-reduce:transition-none", !idea && "pointer-events-none opacity-0 motion-safe:translate-y-3")
  return (
    <div className="relative h-dvh overflow-hidden bg-muted text-sm dark:bg-background">
      <Canvas inert={under} onBackground={() => { if (card || part) set({ card: null, part: null }) }}><h1 className="sr-only">{idea?.name ?? "noguess"}</h1><World key={scene} room={roomFor(room, idea || from ? 0 : high)} tools={roomy ? tools : undefined} wide={wide} /></Canvas>

      <Sidebar min={min} onToggle={toggle} onSearch={() => setFinding(true)} settings={settings} onSettings={() => setSettings((s) => !s)} />
      <SettingsPanel open={settings && !min} onClose={() => setSettings(false)} />

      {/* Without an idea there is only what ends noguess. */}
      <header data-floor inert={under} className="absolute top-3 right-3 z-10 flex h-12 items-center gap-1 rounded-xl border bg-sidebar px-2 text-sidebar-foreground shadow-md">
        <Slide on={!!idea}><span className="flex items-center gap-1">
          <States state={idea?.state ?? "shaping"} busy={busy} />
          <Zoom />
          <DropdownMenu>
            <Tip label={copied ? "Copied" : "Export"} side="bottom"><DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Export" className="max-sm:hidden" />}><Making icon={<Swap on={copied} from={<Download />} to={<Check />} />} /></DropdownMenuTrigger></Tip>
            {v && <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="flex gap-1"><span className="shrink-0 tabular-nums">Version {v.id},</span><bdi className="truncate">{v.title}</bdi></DropdownMenuLabel>
                <DropdownMenuItem onClick={() => send("pdf")}><FileDown />{AS.pdf}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => send("png")}><ImageDown />{AS.png}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => send("svg")}><ImageDown />{AS.svg}</DropdownMenuItem>
                <DropdownMenuItem onClick={() => send("md")}><Copy />{AS.md}</DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setExporting(true)}><SlidersHorizontal />More options…</DropdownMenuItem>
            </DropdownMenuContent>}
          </DropdownMenu>
        </span></Slide>
        <Quit />
        <Slide on={!!idea}><span className="flex items-center gap-1"><Share open={sharing && !!idea} onOpen={setSharing} /></span></Slide>
      </header>

      {/* Centred in the room that is left, so that the bars never overlap; what is above it has that room too, and stays where there is no idea to do anything with. In a narrow window they do: a card lies over the sidebar, the bar alone under it. */}
      <section data-floor inert={under} aria-label="Tools" style={{ left: `calc(50% + ${beside / 2}px)`, "--room": `calc(100vw - ${beside}px - 1.5rem)` } as React.CSSProperties} className={cn("absolute bottom-3 z-10 flex min-h-12 w-max max-w-(--room) -translate-x-1/2 items-center rounded-xl border border-transparent p-2 text-sidebar-foreground sm:has-[#above>section]:z-20 transition-[left] duration-300 ease-spring motion-reduce:transition-none", !idea && "pointer-events-none", under && "opacity-0")}>
        {/* Its glass is behind it: a blur on the bar itself would leave the cards above it, which are in it, nothing to blur. */}
        <div aria-hidden className={cn("behind absolute -inset-px -z-10 rounded-xl border bg-sidebar shadow-md", leaves)} />
        <div id="above" data-perch ref={above} className="pointer-events-none absolute inset-x-0 bottom-full flex flex-col items-center *:pointer-events-auto"><Above options={tools} back={before && back} forth={after && forth} /></div>
        <Quiet value={!!(job || card || wrong || news)}><div inert={!idea} className={cn("flex items-center gap-1 max-[18rem]:flex-wrap max-[18rem]:justify-center", leaves)}>
          <GoButton label={`Go to version ${v?.id}`} />
          <Separator orientation="vertical" className="mx-1 h-6 self-center! max-sm:hidden" />
          <Next />
          <Slide on={!!job}><Button variant="ghost" onClick={stop} className="px-3 max-[24.3rem]:w-8 max-[24.3rem]:px-0"><Square className="size-3 fill-current" /><span className="max-[24.3rem]:sr-only">Stop</span></Button></Slide>
          <Auto />
          {!roomy && <Slide on={!job}><Tip label="What you can do with it"><Button variant="ghost" size="icon" aria-label="More" aria-expanded={card === "options"} onClick={() => set({ card: card === "options" ? null : "options", wrong: null })} className="text-muted-foreground"><Ellipsis /></Button></Tip></Slide>}
          <span className="max-sm:hidden"><Slide on={!!(before || after)}><span className="flex items-center gap-1"><Separator orientation="vertical" className="mx-1 h-6 self-center!" />
            <Tip label={before ? `Back to ${before.id} ${before.title}` : "Back"} keys={[MOD, "Z"]}><Button variant="ghost" size="icon" aria-label="Back to the version before" disabled={!before} onClick={back} className="text-muted-foreground"><Undo2 /></Button></Tip>
            <Tip label={after ? `On to ${after.id} ${after.title}` : "On"} keys={REDO}><Button variant="ghost" size="icon" aria-label="On to the version after" disabled={!after} onClick={forth} className="text-muted-foreground"><Redo2 /></Button></Tip>
          </span></Slide></span>
        </div></Quiet>
      </section>

      {mascot !== "off" && <Company />}
      <Details />
      <Build onPdf={() => { if (idea && v && !canGo(idea, v)) set({ building: null }); send("pdf") }} />
      <ExportDialog idea={idea} v={v} open={exporting} onClose={() => setExporting(false)} onReady={(kind) => { setExporting(false); setTimeout(() => send(kind), 200) }} />
      <Palette open={finding} onClose={() => setFinding(false)} tiles={tiles} actions={actions} />
    </div>
  )
}

/** Ends noguess itself, from where nomiss has that too. */
function Quit() {
  const { job, share } = useNow(), [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tip label="Stop noguess" side="bottom"><PopoverTrigger render={<Button variant="ghost" size="icon" aria-label="Stop noguess" className="text-muted-foreground" />}><Power /></PopoverTrigger></Tip>
      <PopoverContent side="bottom" align="end" sideOffset={8} anchor={() => document.querySelector("main ~ header")} aria-label="Stop noguess" className="w-60 gap-3 rounded-xl p-4">
        <p className="font-medium">Stop noguess?</p>
        <div className="text-muted-foreground">{job && <p>The AI stops too.</p>}{share?.open && <p>The link you shared ends.</p>}<p>Your ideas stay.</p></div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="secondary" size="sm" onClick={() => void end()} className="bg-destructive/10 text-destructive hover:bg-destructive/15">Stop</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Where the idea stands: the person says so, whenever the AI is not at it. */
function States({ state, busy }: { state: State; busy: boolean }) {
  const Sign = OF_STATE[state]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={busy} render={<Button variant="ghost" aria-label={`${STATES[state]}, mark it as something else`} className="gap-1.5 px-2" />}>
        <span ref={grows} className="relative flex"><span key={state} ref={swaps} className="flex items-center gap-1.5"><Sign /><span className="max-sm:hidden">{STATES[state]}</span></span></span><ChevronDown className="text-muted-foreground max-sm:hidden" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup value={state} onValueChange={(s: State) => setState(s)}>
          {(Object.keys(STATES) as State[]).map((s) => { const Sign = OF_STATE[s]; return <DropdownMenuRadioItem key={s} value={s} closeOnClick><Sign />{STATES[s]}</DropdownMenuRadioItem> })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
