import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { cn } from "@/cn"
import type { Box } from "@/place.ts"
import { usePrefs } from "@/prefs"

export const viewport = {
  x: 0, y: 0, z: 1,
  canvas: null as HTMLElement | null,
  world: null as HTMLElement | null,
  /** What the sidebar covers. */
  left: 0,
  /** Every card there is, those the person is at, and the one that grew out of. */
  all: [] as Box[],
  here: [] as Box[],
  before: undefined as Box | undefined,
  /** The view goes along with those, until it is moved by hand. */
  follow: true,
  /** There is no room for the version before: it is out of the way as long as the view follows. */
  alone: false,
}

const listeners = new Set<() => void>()
const subscribe = (l: () => void) => (listeners.add(l), () => { listeners.delete(l) })
function apply(anim = false) {
  const { world, canvas, x, y, z } = viewport
  if (!world || !canvas) return
  for (const el of [world, canvas]) el.toggleAttribute("data-anim", anim)
  world.toggleAttribute("data-alone", viewport.follow && viewport.alone)
  world.style.transform = `translate(${x}px, ${y}px) scale(${z})`
  world.style.setProperty("--z", String(z))
  const g = 24 * (z < 0.5 ? z * 2 : z)
  canvas.style.backgroundSize = `${g}px ${g}px`
  canvas.style.backgroundPosition = `${x}px ${y}px`
  listeners.forEach((l) => l())
}
export const useZoom = () => useSyncExternalStore(subscribe, () => Math.round(viewport.z * 100))

const union = (bs: Box[]): Box => {
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y))
  return { x, y, w: Math.max(...bs.map((b) => b.x + b.w)) - x, h: Math.max(...bs.map((b) => b.y + b.h)) - y }
}
/** What the bars leave of it, which are as high as the person's text is large. */
const area = () => {
  const { left, canvas } = viewport, above = document.getElementById("above")!, y = 16 + 3 * parseFloat(getComputedStyle(document.documentElement).fontSize)
  return { x: left, y, w: canvas!.clientWidth - left, h: above.parentElement!.offsetTop - 12 - above.offsetHeight - y }
}
const pad = () => (area().w < 640 ? 12 : 40)
/** Above and below, the bars keep a distance of their own. */
const low = () => Math.min(pad(), 16)
const whole = (r: Box) => { const a = area(); return Math.min((a.w - 2 * pad()) / r.w, (a.h - 2 * low()) / r.h) }
const clamp = (z: number) => Math.min(4, Math.max(viewport.all.length ? Math.min(whole(union(viewport.all)) * 0.8, 1) : 1, 0.05, z))

/** What the browser scrolled by itself, with its search or to what has the focus, becomes part of the view. */
function scrolled() {
  const { canvas, world } = viewport, x = canvas!.scrollLeft, y = canvas!.scrollTop
  if (!x && !y) return
  viewport.x -= x
  viewport.y -= y
  canvas!.scrollTo(0, 0)
  apply()
  void world!.offsetWidth // a move from here starts here
}

/** All of it in the middle, or what can still be read of it from its top: no smaller than `least`, and no larger than `most`. */
function fit(boxes: Box[], anim: boolean, least = 0, most = 1, keeps = false) {
  if (!viewport.canvas || !boxes.length) return
  scrolled()
  const a = area(), r = union(boxes), all = whole(r), { before: from, z: was } = viewport
  let z = clamp(Math.max(Math.min(least ? Math.floor(all * 20) / 20 : all, most), Math.min((a.w - 2 * pad()) / r.w, least)))
  // It goes along with what changes, but one line more or less in a card moves nothing nearer or further away.
  if (keeps && was <= all && was <= most && was > z / 1.13) z = was
  viewport.z = z
  viewport.x = a.x + (a.w - r.w * z) / 2 - r.x * z
  viewport.y = a.y + Math.max((a.h - r.h * z) / 2, low()) - r.y * z
  // Where what it grew out of has no room beside it, only its line shows: half a name is no name.
  viewport.alone = !!from && from.x * z + viewport.x < a.x + 8
  apply(anim)
}
export const fitAll = () => { viewport.follow = false; fit(viewport.all, true) }
/** As large as there is room for, on a large screen more than life-size. */
export const goHere = (anim = true, keeps = false) => { const phone = innerWidth < 640; viewport.follow = true; fit(viewport.here, anim, phone ? 1 : 0.7, phone ? 1 : 1.25, keeps) }
export const goTo = (boxes: Box[]) => { viewport.follow = false; fit(boxes, true, 1) }
/** What the person is at changed its size, or the room it has. */
export const stay = (anim = true) => { if (viewport.follow) goHere(anim, true); else apply(anim) }

function isHere() {
  const { canvas, here: [b], x, y, z } = viewport
  if (!canvas || !b || z < 0.6) return false
  const a = area(), left = b.x * z + x, top = b.y * z + y
  return left > a.x - 24 && left + b.w * z < a.x + a.w + 24 && top < a.y + a.h - 120 && top + b.h * z > a.y + 120
}
export const useHere = () => useSyncExternalStore(subscribe, isHere)

export function zoomAt(z: number, px?: number, py?: number, anim = false) {
  const a = area(), preset = px === undefined
  px ??= a.x + a.w / 2
  py ??= a.y + a.h / 2
  z = clamp(z)
  viewport.follow = false
  viewport.x = px - ((px - viewport.x) / viewport.z) * z
  viewport.y = py - ((py - viewport.y) / viewport.z) * z
  viewport.z = z
  if (preset) keepInView()
  apply(anim)
}

function keepInView() {
  const a = area(), m = union(viewport.all), z = viewport.z
  const axis = (pos: number, start: number, size: number, from: number, len: number, p: number) =>
    size * z <= len - p * 2 ? from + (len - size * z) / 2 - start * z
      : Math.min(from + p - start * z, Math.max(from + len - p - (start + size) * z, pos))
  viewport.x = axis(viewport.x, m.x, m.w, a.x, a.w, pad())
  viewport.y = axis(viewport.y, m.y, m.h, a.y, a.h, low())
}

/** Moves the view no further than it takes to have all of `b`, or where it begins, in the part of it the panels leave free. */
export function see(b: Box) {
  const a = area(), { x, y, z, canvas } = viewport, m = 16
  const by = (at: number, size: number, from: number, room: number) => Math.max(from - at, Math.min(0, from + room - at - size))
  const dx = by(x - canvas!.scrollLeft + b.x * z, b.w * z, a.x + m, a.w - 2 * m), dy = by(y - canvas!.scrollTop + b.y * z, b.h * z, a.y + m, a.h - 2 * m)
  viewport.x += dx
  viewport.y += dy
  if (dx || dy) apply(true)
}
/** The same for what has the focus. On its way, the page still shows it elsewhere: where it is on the map counts. */
function reveal(el: Element) {
  const world = viewport.world!, w = world.getBoundingClientRect(), r = el.getBoundingClientRect(), k = w.width / world.offsetWidth, { x, y } = viewport
  see({ x: (r.left - w.left) / k, y: (r.top - w.top) / k, w: r.width / k, h: r.height / k })
  if (x === viewport.x && y === viewport.y) return
  viewport.follow = false
  apply(true) // the version before is no longer out of the way
}

/** The keys that move it. */
export function mapKey({ key, code, shiftKey }: KeyboardEvent) {
  if (shiftKey && code === "Digit1") fitAll()
  else if (shiftKey && code === "Digit2") goHere()
  else if (shiftKey && code === "Digit0") zoomAt(1, undefined, undefined, true)
  else if (key === "+" || key === "=") zoomAt(viewport.z * 1.5, undefined, undefined, true)
  else if (key === "-") zoomAt(viewport.z / 1.5, undefined, undefined, true)
}

export function Canvas({ inert, onBackground, children }: { inert: boolean; onBackground: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const { background } = usePrefs()
  const [grabbing, setGrabbing] = useState(false)
  const live = useRef(onBackground)
  live.current = onBackground

  useEffect(() => {
    const el = ref.current!
    const wheel = (e: WheelEvent) => {
      const own = e.target instanceof Element ? e.target.closest("textarea:focus, .goes-on") : null
      if (own?.matches("textarea") || own && !e.ctrlKey && !e.metaKey && own.scrollHeight > own.clientHeight) return // what is longer than its place scrolls in it
      e.preventDefault()
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) return zoomAt(viewport.z * Math.exp(-e.deltaY * (e.ctrlKey && !e.metaKey ? 0.01 : 0.002)), e.clientX - r.left, e.clientY - r.top)
      viewport.follow = false
      viewport.x -= e.deltaX
      viewport.y -= e.deltaY
      apply()
    }
    // Every finger on it, and where. It goes along with one, and with what is between two, closer or further away as they part or meet.
    const on = new Map<number, [x: number, y: number]>()
    let hit: Element | null, moved = false
    const between = () => { const [a, b = a] = on.values(); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, far: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 } }
    // From anywhere, a card too, but not from where one writes, nor by a handle.
    const down = (e: PointerEvent) => {
      if (e.isPrimary) { on.clear(); moved = false }
      const what = e.target as Element
      if (what.closest("textarea, input, .pull") || e.pointerType === "touch" && what.closest(".goes-on")) return
      hit = what.closest("[data-hit]")
      on.set(e.pointerId, [e.clientX, e.clientY])
    }
    const move = (e: PointerEvent) => {
      const at = on.get(e.pointerId)
      if (!at) return
      if (!e.buttons) return up(e)
      if (!moved) {
        if (Math.abs(e.clientX - at[0]) + Math.abs(e.clientY - at[1]) <= 3) return
        moved = true
        viewport.follow = false
        // Not before: a card that is only pressed gets its own click.
        el.setPointerCapture(e.pointerId)
        setGrabbing(true)
      }
      const was = between()
      on.set(e.pointerId, [e.clientX, e.clientY])
      const is = between(), r = el.getBoundingClientRect()
      viewport.x += is.x - was.x
      viewport.y += is.y - was.y
      if (on.size > 1) zoomAt((viewport.z * is.far) / was.far, is.x - r.left, is.y - r.top)
      else apply()
    }
    const up = (e: PointerEvent) => {
      if (!on.delete(e.pointerId) || on.size) return
      if (!hit && !moved) live.current()
      setGrabbing(false)
      setTimeout(() => { moved = false }) // by then the click that comes with it has passed
    }
    // What was dragged was not pressed.
    const click = (e: MouseEvent) => { if (moved) { e.stopPropagation(); e.preventDefault() } }
    // Tab reaches cards that are out of view or under a panel: move the view to them. A field one writes in is seen with its buttons, as it grows too.
    const focus = ({ target }: Event) => { if (target instanceof Element && target.matches(":focus-visible")) reveal(target.closest("form") ?? target) }
    const scroll = () => { if (el.scrollLeft || el.scrollTop) { viewport.follow = false; scrolled() } }
    const gone = new AbortController(), { signal } = gone
    el.addEventListener("focusin", focus, { signal })
    el.addEventListener("input", focus, { signal })
    el.addEventListener("scroll", scroll, { signal })
    el.addEventListener("wheel", wheel, { passive: false, signal })
    el.addEventListener("pointerdown", down, { signal })
    el.addEventListener("pointermove", move, { signal })
    el.addEventListener("pointerup", up, { signal })
    el.addEventListener("pointercancel", up, { signal })
    el.addEventListener("click", click, { capture: true, signal })
    return () => gone.abort()
  }, [])

  return (
    <main ref={ref} inert={inert} aria-label="Canvas" data-grabbing={grabbing || undefined}
      className={cn("canvas absolute inset-0 touch-none overflow-hidden select-none", background === "dots" && "bg-dots", background === "noise" && "bg-noise", grabbing && "cursor-grabbing")}>
      {/* On a phone the map fades out where the bars begin: no half words around them. */}
      <div className="absolute inset-0 max-sm:mask-[linear-gradient(transparent_3.25rem,#000_4.75rem,#000_calc(100%-5.25rem),transparent_calc(100%-3.75rem))]">{children}</div>
    </main>
  )
}
