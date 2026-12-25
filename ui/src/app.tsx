import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Check, ChevronDown, Ellipsis, LoaderCircle, Square } from "lucide-react"
import { cn } from "cn"
import { STATES, type State } from "@/idea"
import { GoButton, Slide, Zoom } from "@/bar"
import { Build } from "@/build"
import { Canvas, fitAll, mapKey, stay, viewport } from "@/canvas"
import { Above } from "@/cards"
import { Details } from "@/details"
import { AS, ExportDialog, quickExport, ready as canGo, type Kind } from "@/export"
import { Nomiss } from "@/flower"
import { Auto, Next } from "@/forward"
import "@/glass"
import { Guest } from "@/guest"
import { CircleHelp, Copy, Download, FileDown, Globe, Hammer, ImageDown, Invite, Maximize, OF_STATE, PanelLeft, PencilLine, Plus, Power, Redo2, Route, Settings, SlidersHorizontal, SunMoon, Undo2 } from "@/icons"
import { grows, swaps } from "@/motion"
import { Company } from "@/nod"
import { Palette, type Action } from "@/palette"
import { Button } from "@/parts/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/parts/dropdown-menu"
import { Separator } from "@/parts/separator"
import { TooltipProvider } from "@/parts/tooltip"
import { usePrefs } from "@/prefs"
import { SettingsPanel } from "@/settings"
import { Share } from "@/share"
import { Sidebar } from "@/sidebar"
import { Swap } from "@/swap"
import { GUEST, around, ask, atWork, back, bringIn, build, current, end, forth, leaveStep, load, next, run, set, setState, show, stop, useNow } from "@/store"
import { toggleTheme, useDark } from "@/theme"
import { MOD, Quiet, REDO, SHIFT, Tip } from "@/tip"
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
  const [min, setMin] = useState(() => { const saved = sessionStorage.getItem(MIN); return saved ? saved === "1" : innerWidth < 768 || !rows?.length })
  const [finding, setFinding] = useState(false), [settings, setSettings] = useState(false), [sharing, setSharing] = useState(false), [exporting, setExporting] = useState<boolean | Kind>(false), [copied, setCopied] = useState(false), [asking, setAsking] = useState(false)
  const above = useRef<HTMLDivElement>(null)
  const beside = min || width < 768 ? 0 : 312
  // On a phone the sidebar covers all of it.
  const under = !min && width < 640
  // Not in an effect: those of what is in here run first, and place the map by it.
  viewport.inset = { left: beside, top: 64, right: 0, bottom: 72 }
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
  /** Where it can go is known in a moment. After that the button shows that it is on its way. */
  const hand = () => { const late = setTimeout(() => setAsking(true), 150); void build().finally(() => { clearTimeout(late); setAsking(false) }) }
  const tools: (Action & { does: string })[] = [
    { label: "Ask me", icon: CircleHelp, keys: "questions", does: "It asks what matters", run: ask },
    { label: "Directions", icon: Route, keys: "other ways turn", does: "Other ways it could go", run: () => void run("turn") },
    { label: "Web", icon: Globe, keys: "search research look", does: "What the web says about it", run: () => void run("look") },
  ]
  const tiles: Action[] = !idea || job ? [] : [{ label: "Change it", icon: PencilLine, keys: "say edit write", run: () => set({ card: "change", wrong: null }) }, ...tools]
  const actions: Action[] = [
    { label: "New idea", icon: Plus, keys: "start another", run: () => void show(null) },
    { label: "Bring in from nomiss", icon: Nomiss, keys: "project map folder import open", run: () => void bringIn() },
    ...(!idea ? [] : [
      ...(job ? [{ label: "Stop", icon: Square, keys: "cancel", run: stop }] : []),
      ...(v?.sheet && !busy ? [{ label: "Build it", icon: Hammer, keys: "nomiss hand over map", run: hand }] : []),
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

  const gone = !idea && "pointer-events-none opacity-0", leaves = cn("transition-[opacity,translate] duration-300 ease-spring motion-reduce:transition-none", gone, !idea && "motion-safe:translate-y-3")
  return (
    <div className="relative h-dvh overflow-hidden bg-muted text-sm dark:bg-background">
      <Canvas inert={under} onBackground={() => { if (card || part) set({ card: null, part: null }) }}><h1 className="sr-only">{idea?.name ?? "noguess"}</h1><World key={scene} room={roomFor(width - beside - (width < 640 ? 24 : 80), idea || from ? 0 : high)} /></Canvas>

      <Sidebar min={min} onToggle={toggle} onSearch={() => setFinding(true)} settings={settings} onSettings={() => setSettings((s) => !s)} />
      <SettingsPanel open={settings && !min} onClose={() => setSettings(false)} />

      <header data-floor inert={!idea || under} className={cn("absolute top-3 right-3 z-10 flex h-12 items-center gap-1 rounded-xl border bg-sidebar px-2 text-sidebar-foreground shadow-md transition-[opacity,translate] duration-300 ease-spring", gone, !idea && "motion-safe:-translate-y-3")}>
        <States state={idea?.state ?? "shaping"} busy={busy} />
        <Zoom />
        {idea && v && <DropdownMenu>
          <Tip label={copied ? "Copied" : "Export"} side="bottom"><DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="Export" className="max-sm:hidden" />}><Swap on={copied} from={<Download />} to={<Check />} /></DropdownMenuTrigger></Tip>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex gap-1"><span className="shrink-0 tabular-nums">Version {v.id},</span><bdi className="truncate">{v.title}</bdi></DropdownMenuLabel>
              <DropdownMenuItem onClick={() => send("md")}><Copy />{AS.md}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => send("pdf")}><FileDown />{AS.pdf}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => send("png")}><ImageDown />{AS.png}</DropdownMenuItem>
              <DropdownMenuItem onClick={() => send("svg")}><ImageDown />{AS.svg}</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setExporting(true)}><SlidersHorizontal />More options…</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>}
        {idea && <Share open={sharing} onOpen={setSharing} />}
        {/* Loud only when nothing is left to do before that. */}
        <Button variant={next(now)?.does === "build" ? "default" : "secondary"} disabled={!v?.sheet || asking || busy} onClick={hand} className="ms-1"><span className="max-sm:hidden"><Swap on={asking} from={<Hammer />} to={<LoaderCircle className="animate-spin" />} /></span>Build it</Button>
      </header>

      {/* Centred in the room beside the open sidebar (18rem plus its 0.75rem gap), so the two never overlap; what is above it has that room too, and stays where there is no idea to do anything with. */}
      <section data-floor inert={under} aria-label="Tools" className={cn("absolute bottom-3 left-1/2 z-10 flex h-12 w-max max-w-(--room) -translate-x-1/2 items-center rounded-xl border border-transparent p-2 text-sidebar-foreground transition-[left] duration-300 ease-spring motion-reduce:transition-none [--room:calc(100vw-1.5rem)]", !min && "md:left-[calc(50%+9.75rem)] md:[--room:calc(100vw-21rem)]", !idea && "pointer-events-none", under && "opacity-0")}>
        {/* Its glass is behind it: a blur on the bar itself would leave the cards above it, which are in it, nothing to blur. */}
        <div aria-hidden className={cn("behind absolute -inset-px -z-10 rounded-xl border bg-sidebar shadow-md", leaves)} />
        <div id="above" data-perch ref={above} className="pointer-events-none absolute inset-x-0 bottom-full flex flex-col items-center *:pointer-events-auto"><Above /></div>
        <Quiet value={!!(job || card || wrong || news)}><div inert={!idea} className={cn("flex items-center gap-1", leaves)}>
          <GoButton label={`Go to version ${v?.id}`} />
          <Separator orientation="vertical" className="mx-1 h-6 self-center! max-sm:hidden" />
          <Next />
          <Slide on={!!job}><Button variant="ghost" onClick={stop} className="px-3 max-[389px]:w-8 max-[389px]:px-0"><Square className="size-3 fill-current" /><span className="max-[389px]:sr-only">Stop</span></Button></Slide>
          <Auto />
          <Slide on={!job}><span className="flex items-center gap-1"><Separator orientation="vertical" className="mx-1 h-6 self-center! max-sm:hidden" />
            <Tip label="Say what you would change" keys={["C"]}><Button variant="ghost" aria-expanded={card === "change"} onClick={change} className="max-sm:w-8 max-sm:px-0 max-[389px]:hidden"><PencilLine /><span className="max-sm:sr-only">Change it</span></Button></Tip>
            <DropdownMenu>
              <Tip label="More to do with it"><DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label="More" className="text-muted-foreground" />}><Ellipsis /></DropdownMenuTrigger></Tip>
              <DropdownMenuContent side="top" align="end" className="w-60">
                <DropdownMenuItem onClick={change} className="min-[390px]:hidden"><PencilLine />Change it</DropdownMenuItem>
                {tools.map(({ label, does, icon: Sign, run }) => <DropdownMenuItem key={label} onClick={run} className="items-start"><Sign className="mt-0.5" /><span className="grid">{label}<span className="text-[13px] text-muted-foreground">{does}</span></span></DropdownMenuItem>)}
                {(before || after) && <DropdownMenuGroup className="sm:hidden"><DropdownMenuSeparator />
                  {before && <DropdownMenuItem onClick={back}><Undo2 /><bdi className="truncate">Back to {before.title}</bdi></DropdownMenuItem>}
                  {after && <DropdownMenuItem onClick={forth}><Redo2 /><bdi className="truncate">On to {after.title}</bdi></DropdownMenuItem>}
                </DropdownMenuGroup>}
              </DropdownMenuContent>
            </DropdownMenu>
          </span></Slide>
          <span className="max-sm:hidden"><Slide on={!!(before || after)}><span className="flex items-center gap-1"><Separator orientation="vertical" className="mx-1 h-6 self-center!" />
            <Tip label={before ? `Back to ${before.id} ${before.title}` : "Back"} keys={[MOD, "Z"]}><Button variant="ghost" size="icon" aria-label="Back to the version before" disabled={!before} onClick={back} className="text-muted-foreground"><Undo2 /></Button></Tip>
            <Tip label={after ? `On to ${after.id} ${after.title}` : "On"} keys={REDO}><Button variant="ghost" size="icon" aria-label="On to the version after" disabled={!after} onClick={forth} className="text-muted-foreground"><Redo2 /></Button></Tip>
          </span></Slide></span>
        </div></Quiet>
      </section>

      {mascot !== "off" && <Company />}
      <Details />
      <Build />
      <ExportDialog idea={idea} v={v} open={exporting} onClose={() => setExporting(false)} onReady={(kind) => { setExporting(false); setTimeout(() => send(kind), 200) }} />
      <Palette open={finding} onClose={() => setFinding(false)} tiles={tiles} actions={actions} />
    </div>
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
