import { useEffect, useRef, useState } from "react"
import { cn } from "@/cn"
import { Face, person } from "@/avatar"
import { Bloom, breathing } from "@/bloom"
import { Go } from "@/go"
import { fades, leave, still, swaps } from "@/motion"
import { enter, useKept, useNow } from "@/store"

/** How it falls and swings, after Pin UI's Lamp Switch (THIRD-PARTY.md): a cord that gives, and what hangs on it. */
const FALLS = 0.55, KEEPS = 0.22
/** Hangs `el` from the top of the window (`.hung` in page.css). `push` has it swing, and it can be held. */
function hang(el: HTMLElement) {
  const from = -el.offsetHeight - 60
  let y = from, down = 0, turn = 0, side = 0, fell = 0, last = 0, frame = 0, held = false
  const tick = (now: number) => {
    const time = Math.min(0.1, (now - last) / 1000 || 1 / 60)
    last = now
    if (fell < FALLS) {
      fell += time
      const t = Math.min(1, fell / FALLS)
      y = from * (1 - t * t)
      if (t === 1) { down = (-2 * from / FALLS) * KEEPS; side = -13 }
    } else if (!held) for (let i = 0, n = Math.ceil(time * 240), s = time / n; i < n; i++) {
      down += (-230 * y - 7 * down) * s; y += down * s
      side += (-9 * turn - 1.7 * side) * s; turn += side * s
    }
    el.style.setProperty("--fall", y.toFixed(2))
    el.style.setProperty("--swing", turn.toFixed(3))
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  return {
    push: (speed: number) => { side += speed },
    /** In a hand that is `across` from where it took it, `below` the top. */
    hold: (across: number, below: number) => {
      const to = -14 * Math.tanh(Math.atan2(across, below) * (180 / Math.PI) / 14), time = Math.max(0.004, (performance.now() - last) / 1000)
      side = held ? side * 0.6 + ((to - turn) / time) * 0.4 : 0
      turn = to
      held = true
    },
    drop: () => { held = false; side = Math.max(-60, Math.min(60, side)) },
    stop: () => cancelAnimationFrame(frame),
  }
}

/** Once they are in, it goes up on its cord, and the idea is behind it. */
const up = (el: HTMLElement | null) => () => {
  const parent = el?.offsetParent as HTMLElement | null
  if (el && parent) queueMicrotask(() => { if (!el.isConnected && parent.isConnected) leave(el, parent, { inset: "0", zIndex: "20" }, -innerHeight, 1, 520) })
}

const WIDE = 300, PAD = 24
const SAYS = {
  key: ["Not the whole link", "Open the one noguess printed"], stopped: ["It is stopped", "Start it again, then reload"],
  over: ["This link is over", "Ask for a new one"], away: ["No answer yet", "Trying again"],
}
/** Before the idea: an invitation on a cord. The flower of the idea is on it, and opens with every letter of the name one signs with. */
export function Door() {
  const { door, called } = useNow(), own = door === "key" || door === "stopped", [name, keep] = useKept("name", ""), [why, setWhy] = useState(""), [who, setWho] = useState<{ name: string; face?: string } | null>(null)
  const tag = useRef<HTMLDivElement>(null), hung = useRef<ReturnType<typeof hang>>(undefined), signed = name.trim()
  // The more of a name there is, the more it opens, and all the way as they pull.
  const want = () => door === "over" || own ? 0 : door === "away" ? breathing() : Math.max(1 - 0.62 ** signed.length, Number(getComputedStyle(tag.current!).getPropertyValue("--pull")))
  useEffect(() => {
    if (!door || still()) return
    const it = hung.current = hang(tag.current!)
    return () => { it.stop(); hung.current = undefined }
  }, [!door])
  // Their face, once they stop for a moment.
  useEffect(() => {
    if (!signed) return setWho(null)
    let over = false
    const t = setTimeout(() => void person(signed).then((p) => { if (!over) setWho(p) }), 350)
    return () => { over = true; clearTimeout(t) }
  }, [signed])
  const go = async () => {
    setWhy("")
    const { name: me, face } = await person(signed)
    return enter(me, face).then(() => true, (e: Error) => { setWhy(e.message); hung.current?.push(24); return false })
  }
  const from = useRef<number>(undefined)
  return (
    <main ref={up} className="bg-dots absolute inset-0 overflow-clip [background-size:22px_22px]">
      {door && (
        <div ref={tag} className="hung absolute inset-x-0 top-0 mx-auto w-(--wide)" style={{ "--wide": WIDE + "px" } as React.CSSProperties}>
          <span aria-hidden className="cord" />
          <div className="tag dark bg-background text-foreground dark:bg-card"
            onPointerDown={(e) => { if (e.button || !hung.current || (e.target as Element).closest("input, button")) return; from.current = e.clientX; e.currentTarget.setPointerCapture(e.pointerId) }}
            onPointerMove={(e) => { if (from.current !== undefined) hung.current?.hold(e.clientX - from.current, e.clientY) }}
            onPointerUp={() => { from.current = undefined; hung.current?.drop() }} onPointerCancel={() => { from.current = undefined; hung.current?.drop() }}>
            <p className="px-6 text-center text-[13px] leading-5 text-muted-foreground"><bdi className="block truncate">{called || (own ? "noguess" : "An idea")}</bdi></p>
            {/* On a phone held sideways it is as small as the name needs. */}
            <div className="relative mx-auto size-[clamp(3rem,100dvh-18.5rem,240px)] *:first:size-full!">
              <Bloom name={called} size={240} want={want} />
              {who && door === "name" && <span key={who.name + who.face} ref={fades} className="lands absolute top-1/2 left-1/2 -mt-5.5 -ml-5.5 rounded-full ring-4 ring-background dark:ring-card"><Face name={who.name} face={who.face} className="size-11 text-base" /></span>}
            </div>
            <div key={door} ref={swaps} className="mt-2">
              {door === "name" ? (
                <form onSubmit={(e) => { e.preventDefault(); e.currentTarget.querySelector("button")!.click() }}>
                  <h1 className="sr-only">What is your name?</h1>
                  <input autoFocus aria-label="Your name" placeholder="Your name" maxLength={80} dir="auto" autoComplete="name" spellCheck={false} enterKeyHint="go" value={name}
                    onChange={(e) => { keep(e.target.value); setWhy(""); hung.current?.push(e.target.value.length % 2 ? 2.4 : -2.4) }}
                    style={{ fontSize: Math.max(18, Math.min(34, (34 * 13) / Math.max(1, name.length))) }}
                    className="h-12 w-full min-w-0 bg-transparent font-semibold tracking-tight outline-none transition-[font-size] duration-200 ease-spring placeholder:text-muted-foreground motion-reduce:transition-none" />
                  <span aria-hidden data-on={!!signed || undefined} data-wrong={!!why || undefined} className="line-in" />
                  <p role="alert" className="h-9 pt-1.5 text-[13px] leading-5 whitespace-nowrap text-destructive">{why && <span key={why} ref={fades} className="inline-block animate-in animation-duration-200 fade-in-0">{why}</span>}</p>
                  <Go says="Open the idea" tall={44} room={WIDE - 2 * PAD} shown={!!signed} disabled={!signed} onGo={go} className="text-[15px]" />
                </form>
              ) : (
                <div role="status" className="pb-2">
                  <h1 className="text-[26px] leading-8 font-semibold tracking-tight whitespace-nowrap">{SAYS[door][0]}</h1>
                  <p className={cn("mt-1 text-[15px] leading-6 text-muted-foreground", door === "away" && "shimmer w-fit")}>{SAYS[door][1]}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
