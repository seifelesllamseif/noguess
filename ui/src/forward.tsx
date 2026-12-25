import { useEffect, useRef, useState } from "react"
import { cn } from "cn"
import { research } from "@/idea"
import { Flower } from "@/flower"
import { mascot } from "@/mascot"
import { still, swaps } from "@/motion"
import { FOUND, says } from "@/next"
import { Button } from "@/parts/button"
import { Kbd } from "@/parts/kbd"
import { setPref, usePrefs } from "@/prefs"
import { Switch } from "@/settings"
import { play } from "@/sound"
import { current, forward, goesOn, isAway, justCame, next, run, set, useNow, waits } from "@/store"
import { Tip, taken } from "@/tip"

/** How long it waits before it goes on by itself: long enough to do something else instead, and longer where there is something new to see. And until he shows where it goes on. */
const SOON = 1400, LOOK = 6000, IDLE = 2600

/** Whether the person goes from one thing to the next with Tab: Space presses what they are at then. */
let tabs = false
addEventListener("keydown", (e) => { if (e.key === "Tab") tabs = true }, true)
addEventListener("pointerdown", () => { tabs = false }, true)

const elsewhere = () => tabs || !!document.querySelector("[role=dialog], [role=menu]")

/** He says it with words once: from then on he only points. */
let told = false

/** The one button for whatever comes next, always in the same place. Space presses it from anywhere, and where the person wants that it goes on by itself. */
export function Next() {
  const now = useNow(), { auto } = usePrefs(), { idea, job, step, fresh, card, part, tab, building } = now, v = current(idea), to = next(now), busy = !to || waits(to, now)
  const button = useRef<HTMLButtonElement>(null), what = JSON.stringify([idea?.id, v?.id, step, to]), label = busy ? "Working" : says(to, step)

  const itself = auto && !busy && to.does !== "build" && goesOn(now), long = step === FOUND || fresh === v?.id ? LOOK : SOON
  useEffect(() => {
    if (!itself) return
    let t = 0
    const wait = () => { t = window.setTimeout(() => document.querySelector("[role=dialog], [role=menu]") ? wait() : forward(), long) }
    wait()
    return () => clearTimeout(t)
  }, [itself, long, what])
  // While the person answers, the AI is not idle: it looks for what nobody looked for yet.
  const looks = auto && !job && !!idea && !!v?.sheet && to?.does === "answer" && !!step && step !== FOUND && !research(idea, v)
  useEffect(() => { if (looks) void run("look") }, [looks])

  // Where nothing opens by itself, he comes over once and shows where it goes on.
  const [shows, setShows] = useState(false), done = useRef(new Set<string>()), here = `${idea?.id} ${v?.id} ${to?.does}`, idle = !busy && !auto && !step && !card && !part && !tab && !building
  useEffect(() => {
    if (!idle || done.current.has(here)) return
    const t = [
      // Not to who is on their way with Tab, or has something open: he would stand before what they are at.
      setTimeout(() => { if (elsewhere()) return; done.current.add(here); setShows(true) }, IDLE),
      // By then he is on his way.
      setTimeout(() => { if (elsewhere()) return; mascot.does("points", to!.does === "build" ? "Ready to build" : told ? undefined : matchMedia("(pointer: coarse)").matches ? "On from here" : "Press Space", button.current!); told = true }, IDLE + 140),
      setTimeout(() => setShows(false), IDLE + 6500),
    ]
    return () => { t.forEach(clearTimeout); setShows(false) }
  }, [idle, here])

  const press = useRef(() => {})
  press.current = () => {
    if (busy) return
    play("tap")
    if (!still()) button.current!.animate({ scale: ["1", "0.96", "1"] }, { duration: 180, easing: "ease-out" })
    forward()
  }
  useEffect(() => {
    let last = 0
    const key = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || taken(e) || tabs && document.activeElement?.closest("button, a, summary, [tabindex='0']")) return
      // What was pressed with the pointer has the focus still, and would be pressed again as the key comes up.
      e.preventDefault()
      if (e.type === "keyup" || e.repeat || performance.now() - last < 160 || justCame()) return
      last = performance.now()
      press.current()
    }
    addEventListener("keydown", key)
    addEventListener("keyup", key)
    return () => { removeEventListener("keydown", key); removeEventListener("keyup", key) }
  }, [])
  return (
    <Button ref={button} disabled={busy} onClick={(e) => e.detail < 2 && forward()} className="relative w-46 overflow-clip px-2 max-sm:w-auto max-sm:min-w-32 max-sm:flex-1">
      {/* On the edge of the bar at its beginning he covers nothing. */}
      <span aria-hidden data-edge={shows ? "" : undefined} className="absolute -top-2.25 -left-5" />
      {itself && <span key={what} aria-hidden style={{ animationDuration: `${long}ms` }} className="fills absolute inset-0 bg-primary-foreground/20" />}
      <span key={label} ref={swaps} className="relative flex items-center gap-2">
        {busy && <Flower fills={[0, 0, 0, 0, 0, 0]} working className="size-4" />}{label}{!busy && <Kbd className="bg-primary-foreground/15 text-[11px] text-primary-foreground pointer-coarse:hidden">Space</Kbd>}
      </span>
    </Button>
  )
}

/** The AI goes on by itself, one thing after the other, and stops where only the person can go on. */
export function Auto() {
  const { auto } = usePrefs(), { idea } = useNow(), away = isAway(idea)
  return (
    <Tip label="It goes on by itself, and asks only what you alone know">
      <label className={cn("flex h-8 items-center gap-2 rounded-lg px-2 font-medium transition-colors", (!auto || away) && "text-muted-foreground")}>Auto<Switch label="Auto" on={auto && !away} disabled={away} onChange={(on) => { setPref("auto", on); set({ held: null }) }} /></label>
    </Tip>
  )
}
