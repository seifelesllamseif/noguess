import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { ChevronDown, Square } from "lucide-react"
import { cn } from "cn"
import { STATES, type State } from "@/lib/idea.ts"
import { Build } from "@/ui/build"
import { Canvas, fitAll, goHere, stay, useHere, useZoom, viewport, zoomAt } from "@/ui/canvas"
import { Above } from "@/ui/cards"
import { Details } from "@/ui/details"
import "@/ui/glass"
import { CircleHelp, Globe, Hammer, Maximize, OF_STATE, PanelLeft, PencilLine, Plus, Redo2, Route, Settings, SunMoon, Target, Undo2 } from "@/ui/icons"
import { grows, swaps } from "@/ui/motion"
import { Palette, type Action } from "@/ui/palette"
import { Button } from "@/ui/parts/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/ui/parts/dropdown-menu"
import { Separator } from "@/ui/parts/separator"
import { TooltipProvider } from "@/ui/parts/tooltip"
import { SettingsPanel } from "@/ui/settings"
import { Sidebar } from "@/ui/sidebar"
import { around, back, current, forth, load, run, set, setState, show, stop, useNow } from "@/ui/store"
import { toggleTheme, useDark } from "@/ui/theme"
import { MOD, Quiet, SHIFT, Tip } from "@/ui/tip"
import { World, roomFor } from "@/ui/world"

const MIN = "noguess-min"
const onSize = (l: () => void) => { addEventListener("resize", l); return () => removeEventListener("resize", l) }

export default function App() {
  const [ready, setReady] = useState(false)
  useEffect(() => { void Promise.all([load(), document.fonts.ready]).then(() => setReady(true)) }, [])
  return <TooltipProvider delay={400}>{ready ? <Page /> : <div className="h-dvh bg-muted dark:bg-background" />}</TooltipProvider>
}

function Page() {
  const now = useNow(), { idea, job, card, part, scene, rows, wrong, news } = now, v = current(idea), { back: before, on: after } = around(now)
  const width = useSyncExternalStore(onSize, () => innerWidth), dark = useDark()
  const [min, setMin] = useState(() => { const saved = sessionStorage.getItem(MIN); return saved ? saved === "1" : innerWidth < 768 || !rows?.length })
  const [finding, setFinding] = useState(false), [settings, setSettings] = useState(false)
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

  const toggle = () => setMin((m) => !m), change = () => set({ card: card === "change" ? null : "change", wrong: null })
  const ask = () => v?.questions?.length ? set({ card: card === "questions" ? null : "questions", wrong: null }) : void run("ask")
  const tiles: Action[] = !idea || job ? [] : [
    { label: "Change it", icon: PencilLine, keys: "say edit write", run: () => set({ card: "change", wrong: null }) },
    { label: "Ask me", icon: CircleHelp, keys: "questions", run: () => { if (card !== "questions") ask() } },
    { label: "Directions", icon: Route, keys: "other ways turn", run: () => void run("turn") },
    { label: "Web", icon: Globe, keys: "search research look", run: () => void run("look") },
  ]
  const actions: Action[] = [
    { label: "New idea", icon: Plus, keys: "start another", run: () => void show(null) },
    ...(!idea ? [] : [
      ...(job ? [{ label: "Stop", icon: Square, keys: "cancel", run: stop }] : []),
      ...(v?.sheet ? [{ label: "Build it", icon: Hammer, keys: "nomiss hand over map", run: () => set({ building: true }) }] : []),
      ...(before ? [{ label: `Back to ${before.id} ${before.title}`, icon: Undo2, keys: "undo", shortcut: [MOD, "Z"], run: back }] : []),
      ...(after ? [{ label: `On to ${after.id} ${after.title}`, icon: Redo2, keys: "redo forward", shortcut: [SHIFT, MOD, "Z"], run: forth }] : []),
    ]),
    { label: dark ? "Light theme" : "Dark theme", icon: SunMoon, keys: "mode", run: toggleTheme },
    { label: "Settings", icon: Settings, keys: "preferences glass corners sounds", run: () => { setMin(false); setSettings(true) } },
    { label: min ? "Show the sidebar" : "Hide the sidebar", icon: PanelLeft, shortcut: [MOD, "B"], run: toggle },
    ...(!idea ? [] : [
      { label: "See everything", icon: Maximize, keys: "zoom fit all", shortcut: [SHIFT, "1"], run: fitAll },
      ...(Object.keys(STATES) as State[]).filter((s) => s !== idea.state).map((s) => ({ label: `Mark as ${STATES[s].toLowerCase()}`, icon: OF_STATE[s], keys: "state", run: () => setState(s) })),
    ]),
  ]

  const live = useRef({ change, part })
  live.current = { change, part }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey, typing = e.target instanceof Element && e.target.closest("input, textarea")
      if (mod && !e.shiftKey && e.key === "k") { e.preventDefault(); return setFinding((f) => !f) }
      if (mod && !e.shiftKey && e.code === "KeyB") { e.preventDefault(); return toggle() }
      if (typing || e.altKey || !current() || document.querySelector("[role=dialog], [role=menu]")) return
      if (mod && /^[zy]$/i.test(e.key)) { e.preventDefault(); return e.shiftKey || e.key === "y" ? forth() : back() }
      if (mod) return
      if (e.key === "Escape") set({ part: null })
      else if (e.key === "c") { e.preventDefault(); live.current.change() }
      else if (e.shiftKey && e.code === "Digit1") fitAll()
      else if (e.shiftKey && e.code === "Digit2") goHere()
      else if (e.shiftKey && e.code === "Digit0") zoomAt(1, undefined, undefined, true)
      else if (e.key === "+" || e.key === "=") zoomAt(viewport.z * 1.5, undefined, undefined, true)
      else if (e.key === "-") zoomAt(viewport.z / 1.5, undefined, undefined, true)
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  }, [])

  const tool = "gap-1.5 px-2 max-sm:w-8 max-sm:px-0", gone = !idea && "pointer-events-none opacity-0"
  return (
    <div className="relative h-dvh overflow-hidden bg-muted text-sm dark:bg-background">
      <Canvas inert={under} onBackground={() => { if (card || part) set({ card: null, part: null }) }}><h1 className="sr-only">{idea?.name ?? "noguess"}</h1><World key={scene} room={roomFor(width - beside - (width < 640 ? 24 : 80))} /></Canvas>

      <Sidebar min={min} onToggle={toggle} onSearch={() => setFinding(true)} settings={settings} onSettings={() => setSettings((s) => !s)} />
      <SettingsPanel open={settings && !min} onClose={() => setSettings(false)} />

      <header inert={!idea || under} className={cn("absolute top-3 right-3 z-10 flex h-12 items-center gap-1 rounded-xl border bg-sidebar px-2 text-sidebar-foreground shadow-md transition-[opacity,translate] duration-300 ease-spring", gone, !idea && "motion-safe:-translate-y-3")}>
        <States state={idea?.state ?? "shaping"} />
        <Zoom />
        <Button disabled={!v?.sheet} onClick={() => set({ building: true })} className="ms-1"><Hammer className="max-sm:hidden" />Build it</Button>
      </header>

      {/* Centred in the room beside the open sidebar (18rem plus its 0.75rem gap), so the two never overlap; what is above it has that room too. */}
      <section inert={!idea || under} aria-label="Tools" className={cn("absolute bottom-3 left-1/2 z-10 flex h-12 w-max max-w-(--room) -translate-x-1/2 items-center gap-1 rounded-xl border border-transparent p-2 text-sidebar-foreground transition-[left,opacity,translate] duration-300 ease-spring motion-reduce:transition-none [--room:calc(100vw-1.5rem)]", !min && "md:left-[calc(50%+9.75rem)] md:[--room:calc(100vw-21rem)]", gone, !idea && "motion-safe:translate-y-3")}>
        {/* Its glass is behind it: a blur on the bar itself would leave the cards above it, which are in it, nothing to blur. */}
        <div aria-hidden className="behind absolute -inset-px -z-10 rounded-xl border bg-sidebar shadow-md" />
        <div id="above" ref={above} className="pointer-events-none absolute inset-x-0 bottom-full flex flex-col items-center *:pointer-events-auto"><Above /></div>
        <Quiet value={!!(job || card || wrong || news)}>
          <GoButton at={v?.id} />
          <Separator orientation="vertical" className="mx-1 h-6 self-center! max-sm:hidden" />
          <span ref={grows} className="relative flex overflow-clip [overflow-clip-margin:4px]">
            <span key={job ? "stop" : "do"} ref={swaps} className="flex items-center gap-1">
              {job ? <Button variant="secondary" onClick={stop} className="px-3"><Square className="size-3 fill-current" />Stop</Button> : <>
                <Tip label="Say what you would change" keys={["C"]}><Button variant={card || wrong || news ? "secondary" : "default"} aria-expanded={card === "change"} onClick={change}><PencilLine /><span className="max-[389px]:sr-only">Change it</span></Button></Tip>
                <Tip label={v?.questions?.length ? "Questions for you" : "Have it ask what matters"}><Button variant="ghost" aria-expanded={card === "questions"} onClick={ask} className={cn(tool, v?.questions?.length && "max-sm:w-auto max-sm:px-2")}><CircleHelp /><span className="max-sm:sr-only">Ask me</span>{!!v?.questions?.length && <span className="text-muted-foreground tabular-nums">{v.questions.length}</span>}</Button></Tip>
                <Tip label="Other ways it could go"><Button variant="ghost" onClick={() => void run("turn")} className={tool}><Route /><span className="max-sm:sr-only">Directions</span></Button></Tip>
                <Tip label="See what the web says"><Button variant="ghost" onClick={() => void run("look")} className={tool}><Globe /><span className="max-sm:sr-only">Web</span></Button></Tip>
              </>}
            </span>
          </span>
          <Slide on={!!(before || after)}><span className="flex items-center gap-1"><Separator orientation="vertical" className="mx-1 h-6 self-center! max-sm:hidden" />
            <Tip label={before ? `Back to ${before.id} ${before.title}` : "Back"} keys={[MOD, "Z"]}><Button variant="ghost" size="icon" aria-label="Back to the version before" disabled={!before} onClick={back} className="text-muted-foreground"><Undo2 /></Button></Tip>
            <Tip label={after ? `On to ${after.id} ${after.title}` : "On"} keys={[SHIFT, MOD, "Z"]}><Button variant="ghost" size="icon" aria-label="On to the version after" disabled={!after} onClick={forth} className="text-muted-foreground"><Redo2 /></Button></Tip>
          </span></Slide>
        </Quiet>
      </section>

      <Details />
      <Build />
      <Palette open={finding} onClose={() => setFinding(false)} tiles={tiles} actions={actions} />
    </div>
  )
}

/** In a row: its room opens and closes with it. */
const Slide = ({ on, children }: { on: boolean; children: React.ReactNode }) => (
  <span inert={!on} className={cn("grid transition-[grid-template-columns,margin,opacity] duration-220 ease-spring motion-reduce:transition-none", on ? "grid-cols-[1fr]" : "-ms-1 grid-cols-[0fr] opacity-0")}><span className="min-w-0 overflow-clip [overflow-clip-margin:4px]">{children}</span></span>
)

/** Back to the version the person is at. There already, it is a lit icon, as in a maps app. */
function GoButton({ at }: { at?: number }) {
  const here = useHere(), label = `Go to version ${at}`
  return (
    <Tip label={here ? "You are here" : label} keys={[SHIFT, "2"]}>
      <Button variant="ghost" aria-label={label} aria-current={here ? "location" : undefined} onClick={() => goHere()} className={cn("gap-0 px-2", !here && "text-muted-foreground")}><Target /><Slide on={!here}><span className="ps-2 pe-1 max-sm:hidden">{label}</span></Slide></Button>
    </Tip>
  )
}

/** Where the idea stands: the person says so, at any time. */
function States({ state }: { state: State }) {
  const Sign = OF_STATE[state]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" aria-label={`${STATES[state]}, mark it as something else`} className="gap-1.5 px-2" />}>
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

function Zoom() {
  const pct = useZoom(), to = (z: () => number) => () => zoomAt(z(), undefined, undefined, true)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" aria-label={`Zoom, ${pct}%`} className="gap-1 px-2 tabular-nums max-sm:hidden" />}>{pct}%<ChevronDown className="text-muted-foreground" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={to(() => viewport.z * 1.5)}>Zoom in<DropdownMenuShortcut>+</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={to(() => viewport.z / 1.5)}>Zoom out<DropdownMenuShortcut>−</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={to(() => 1)}>Zoom to 100%<DropdownMenuShortcut>{SHIFT}0</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={fitAll}>See everything<DropdownMenuShortcut>{SHIFT}1</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={() => goHere()}>Go to this version<DropdownMenuShortcut>{SHIFT}2</DropdownMenuShortcut></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
