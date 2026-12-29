import { useEffect, useRef } from "react"
import { searched } from "@/idea"
import { Flower, LEAF } from "@/flower"
import { mascot } from "@/mascot"
import { still, swaps } from "@/motion"
import { isAsk, isRun, says, unsaid } from "@/next"
import { Button } from "@/parts/button"
import { Kbd } from "@/parts/kbd"
import { setPref, usePrefs } from "@/prefs"
import { play } from "@/sound"
import { atWork, away, current, forward, given, goesOn, isAway, justCame, knows, learns, next, run, set, useNow, waits } from "@/store"
import { Tip, taken } from "@/tip"

/** How long Auto waits before it begins: long enough to do something else instead. Until it takes them for gone who does not touch a thing, and until he shows where it goes on. */
const SOON = 1400, IDLE = 20_000
/** How long Space is kept pressed to say that they do not know, and how often that clicks. As long as in `.holds`. */
const HOLD = 460, NOTCHES = 4

/** Whether the person goes from one thing to the next with Tab: Space presses what they are at then. */
let tabs = false
addEventListener("keydown", (e) => { if (e.key === "Tab") tabs = true }, true)
addEventListener("pointerdown", () => { tabs = false }, true)
/** When somebody was last seen here. */
let seen = Date.now()
for (const what of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(what, () => { seen = Date.now() }, { capture: true, passive: true })

const elsewhere = () => tabs || !!document.querySelector("[role=dialog], [role=menu]")

/** The one button for whatever comes next, always in the same place. Space presses it from anywhere. Up to the score it goes on by itself, once somebody wants that.
 *  A question is not passed by with a tap: Space is held for a moment, and what fills meanwhile is what is chosen. */
export function Next() {
  const now = useNow(), { auto } = usePrefs(), { idea, job, step, goes, card, part, tab, building, wrong, news } = now, v = current(idea), to = next(now), mine = step ? given(now)[step] : undefined
  // As it came up: the word on the button stays while one sees what was picked.
  const asked = useRef({ step, was: mine })
  if (asked.current.step !== step) asked.current = { step, was: mine }
  const open = isAsk(step) && unsaid(asked.current.was, mine), runs = !!idea && !!goes[idea.id], asks = isAsk(step) || to?.does === "answer"
  const on = (runs || auto) && !job && !!to && goesOn(now), itself = on && !asks && isRun(to), wait = runs ? 0 : SOON, busy = !to || !open && (waits(to, now) || runs && itself)
  const button = useRef<HTMLButtonElement>(null), what = JSON.stringify([idea?.id, v?.id, step, to]), label = busy ? "Working" : says(to, step, open)

  useEffect(() => {
    if (!itself) return
    let t = 0
    const goes = () => { t = window.setTimeout(() => document.querySelector("[role=dialog], [role=menu]") ? goes() : forward(true), wait) }
    goes()
    return () => clearTimeout(t)
  }, [itself, wait, what])
  // While they answer, the AI is not idle. And who is away does not know: with Auto it goes on without them.
  const web = !!idea && !!v && !!searched(idea, v)
  useEffect(() => {
    if (!on || !asks || !v!.sheet) return
    if (!web) return void run("look")
    if (!auto) return
    const t = setInterval(() => {
      if (Date.now() - seen < IDLE || document.querySelector("[role=dialog], [role=menu]") || [...document.querySelectorAll<HTMLTextAreaElement>(".node textarea")].some((t) => t.value.trim() && !t.closest("[inert]"))) return
      away()
    }, 500)
    return () => clearInterval(t)
  }, [on, asks, web, auto, v?.id, !!v?.sheet])

  // Who has never gone on yet, and has been here for a while without doing a thing, is shown once how that goes. Whoever only reads is left alone.
  const idle = !busy && !on && !step && !card && !part && !tab && !building && !wrong && !news
  useEffect(() => {
    if (!idle || knows("next")) return
    const t = setTimeout(() => {
      // Not to who is on their way with Tab, or has something open: that is what they are at.
      if (elsewhere()) return
      learns("next")
      mascot.does("points", to!.does === "build" ? "Ready to build" : matchMedia("(pointer: coarse)").matches ? "On from here" : "Press Space", button.current!)
    }, IDLE)
    return () => { clearTimeout(t); mascot.returns() }
  }, [idle, what])

  // On a card that says what going on means there, it presses that: one sees what was chosen.
  const chosen = () => document.querySelector<HTMLElement>("[data-next]:enabled"), go = () => { const row = chosen(); learns("next"); if (row) row.click(); else forward() }
  const press = useRef((_: number) => {}), held = useRef<{ at: number; t: number; all: HTMLElement[]; goes: () => void }>(null)
  const lets = (go?: () => void) => {
    if (!held.current) return
    clearInterval(held.current.t)
    for (const el of held.current.all) delete el.dataset.holds
    held.current = null
    if (go) go(); else play("down")
  }
  press.current = (at) => {
    if (busy || held.current || !open && justCame()) return
    const goes = () => {
      play("tap")
      if (!still()) button.current!.animate({ scale: ["1", "0.96", "1"] }, { duration: 180, easing: "ease-out" })
      go()
    }, row = chosen()
    if (!open || !row) return goes()
    const since = performance.now()
    let n = 0
    // Never at the first tick: after a page stood still, that one can be before the key which came up meanwhile.
    held.current = { at, goes, all: [button.current!, row], t: window.setInterval(() => { if (++n < 2 || performance.now() - since < HOLD - 10) play("tick", n * 3); else lets(goes) }, HOLD / NOTCHES) }
    for (const el of held.current.all) el.dataset.holds = ""
    play("tick")
  }
  // What was asked is not there any more.
  useEffect(() => () => lets(() => {}), [step])
  useEffect(() => {
    let last = 0
    const key = (e: KeyboardEvent) => {
      const up = e.type === "keyup", had = held.current
      // By the times of the keys themselves: a page that is busy comes to neither of them at once.
      if (up ? e.code === "Space" : e.code !== "Space") lets(up && had && e.timeStamp - had.at >= HOLD ? had.goes : undefined)
      if (e.code !== "Space" || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || taken(e) || tabs && document.activeElement?.closest("button, a, summary, [tabindex='0']")) return
      // What was pressed with the pointer has the focus still, and would be pressed again as the key comes up.
      e.preventDefault()
      if (up || e.repeat || performance.now() - last < 160) return
      last = performance.now()
      press.current(e.timeStamp)
    }
    // Who does something else meanwhile, or is gone, has let go of it.
    const other = () => lets()
    addEventListener("keydown", key)
    addEventListener("keyup", key)
    addEventListener("pointerdown", other, true)
    addEventListener("blur", other)
    return () => { removeEventListener("keydown", key); removeEventListener("keyup", key); removeEventListener("pointerdown", other, true); removeEventListener("blur", other) }
  }, [])
  return (
    <Button ref={button} disabled={busy} onClick={(e) => e.detail < 2 && go()} className="relative w-50 overflow-clip px-2 max-sm:w-auto max-sm:min-w-32 max-sm:flex-1 max-[18rem]:-order-1 max-[18rem]:min-w-0 max-[18rem]:basis-full max-[18rem]:px-0">
      <span aria-hidden className="holds" />
      {itself && !busy && <span key={what} aria-hidden style={{ animationDuration: `${wait}ms` }} className="fills absolute inset-0 bg-primary-foreground/20" />}
      <span key={label} ref={swaps} className="relative flex items-center gap-2">
        {busy && <Flower working className="size-4" />}{label}{!busy && <Kbd className="bg-primary-foreground/15 text-[11px] text-primary-foreground pointer-coarse:hidden">{open ? "Hold Space" : "Space"}</Kbd>}
      </span>
    </Button>
  )
}

/** It goes on by itself up to the score, also where nobody is there to answer. A wheel of petals: closed while it is off, it rolls over and opens, and turns for as long as something goes on. */
export function Auto() {
  const { auto } = usePrefs(), now = useNow(), off = isAway(now.idea), on = auto && !off
  return (
    <Tip label="It goes on by itself to your score">
      <button type="button" role="switch" aria-checked={on} disabled={off} data-turns={on && atWork(now) || undefined} onClick={() => { play(on ? "down" : "run", 4); setPref("auto", !on); set({ held: null }) }} className="auto">
        <span>Auto</span>
        <svg aria-hidden viewBox="-12 -12 24 24" fill="currentColor">{[0, 1, 2, 3, 4, 5].map((n) => <path key={n} style={{ "--n": n } as React.CSSProperties} d={LEAF} />)}</svg>
      </button>
    </Tip>
  )
}
