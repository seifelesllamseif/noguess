import { useRef } from "react"
import { ArrowRight } from "lucide-react"
import { cn } from "@/cn"
import { still } from "@/motion"
import { play } from "@/sound"

/** Where it lets go: the hand is at the end of the way by then, and the handle jumps to it. */
const GIVES = 0.75
/** A spring's way home, from the speed it was let go with. */
function spring(speed: number, stiff: number, damp: number, duration: number): KeyframeAnimationOptions {
  let at = 0
  const steps = Array.from({ length: Math.round(duration * 0.06) }, () => {
    for (let i = 0; i < 4; i++) { speed += (stiff * (1 - at) - damp * speed) / 240; at += speed / 240 }
    return at.toFixed(3)
  })
  return { duration, easing: `linear(0, ${steps}, 1)` }
}

/**
 * Goes somewhere: a handle to pull along its way. The further, the harder it pulls back, and a tag leans on its string
 * (`--pull` and `--lean` in page.css, from 0 to 1). Let go too early, it is home again, and so it is when `onGo` says that it did
 * not go. A click or Enter has it run by itself.
 */
export function Go({ says, room, tall = 28, shown, disabled, onGo, className }: { says: string; room: number; tall?: number; /** Its way, before a hand is near. */ shown?: boolean; disabled: boolean; onGo: () => Promise<boolean>; className?: string }) {
  const ref = useRef<HTMLButtonElement>(null), hand = useRef<{ from: number; far: number; x: number; at: number; speed: number; notch: number }>(undefined), pulled = useRef(false)
  const on = () => ref.current!.closest<HTMLElement>(".way, .hung") ?? ref.current!
  const now = (what: string) => Number(getComputedStyle(on()).getPropertyValue(what))
  /** Both go to `to` from where they are, each in its own time, and stay there. With no time given the handle is just there, and the tag comes after. */
  const move = (to: number, pull?: KeyframeAnimationOptions, lean = pull ?? { duration: 120, easing: "ease-out" }, then?: () => void) => {
    const el = on(), was = { "--pull": now("--pull"), "--lean": now("--lean") }
    for (const a of el.getAnimations()) if (a.id === "pull" || a instanceof CSSAnimation) a.cancel() // its own, and the hint in page.css
    for (const [what, from] of Object.entries(was)) {
      el.style.setProperty(what, String(to))
      const time = what === "--pull" ? pull : lean
      if (time && !still()) el.animate({ [what]: [from, to] }, { ...time, id: "pull" }).onfinish = () => what === "--pull" && then?.()
    }
    if (still()) then?.()
  }
  const home = (speed = 0) => {
    const at = now("--pull"), fast = at > 0.02 ? Math.max(-20, Math.min(20, -speed / at)) : 0
    if (at > 0.1) play("down")
    move(0, spring(fast, 170, 11, 950), spring(fast, 70, 3.4, 1900))
  }
  const end = () => {
    const el = ref.current!
    if (el.dataset.went) return
    el.dataset.went = "true"
    play("run", Math.round(now("--pull") * 12))
    move(1, { duration: 150 + 330 * (1 - now("--pull")), easing: "cubic-bezier(0.45, 0, 0.2, 1)" }, undefined, () => {
      if (!el.isConnected || el.closest(".leaving")) return // its version was left meanwhile
      play("go")
      navigator.vibrate?.(10)
      void onGo().then((went) => { if (!went && el.isConnected) { delete el.dataset.went; home() } })
    })
  }
  const up = (e: React.PointerEvent) => {
    const h = hand.current
    hand.current = undefined
    delete ref.current!.dataset.held
    if (h && pulled.current) {
      // A hand that stopped first throws nothing, and neither does one that scrolls.
      const speed = e.type === "pointerup" && performance.now() - h.at < 80 ? h.speed : 0
      if (speed > 2.5 && now("--pull") > 0.3) end(); else home(speed)
    }
    setTimeout(() => { pulled.current = false }) // by then the click that comes with it has passed
  }
  return (
    <button ref={ref} type="button" disabled={disabled} dir="ltr" data-shown={shown || undefined} style={{ "--room": room + "px", "--tall": tall + "px" } as React.CSSProperties}
      onClick={() => { if (!pulled.current) end() }}
      onPointerDown={(e) => {
        if (e.button || ref.current!.dataset.went) return
        e.currentTarget.setPointerCapture(e.pointerId)
        ref.current!.dataset.held = ""
        const far = (room - tall) * (on().getBoundingClientRect().width / on().offsetWidth) // of the hand, for all of the way, as it is on the screen
        hand.current = { from: e.clientX - Math.atanh(Math.max(0, now("--pull"))) * far, far, x: e.clientX, at: performance.now(), speed: 0, notch: 0 }
      }}
      onPointerMove={(e) => {
        const h = hand.current
        if (!h || !pulled.current && Math.abs(e.clientX - h.x) <= 3) return
        const to = Math.tanh(Math.max(0, (e.clientX - h.from) / h.far)), at = performance.now()
        h.speed = h.speed * 0.5 + (to - now("--pull")) / Math.max(1, at - h.at) * 500
        h.at = at
        pulled.current = true
        move(to)
        const notch = Math.round(to * 12)
        if (notch !== h.notch) play("tick", h.notch = notch)
        if (to > GIVES) { hand.current = undefined; end() }
      }}
      onPointerUp={up} onPointerCancel={up}
      className={cn("pull pointer-events-auto relative h-(--tall) touch-pan-y rounded-md ps-[calc(var(--tall)+0.5rem)] pe-1.5 text-[13px] font-medium whitespace-nowrap outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50", className)}>
      {says}
      <span aria-hidden className="road" />
      <span aria-hidden data-says={says} className="ink bg-primary ps-[calc(var(--tall)+0.5rem)] text-start leading-(--tall) text-primary-foreground before:content-[attr(data-says)]"><ArrowRight /></span>
    </button>
  )
}
