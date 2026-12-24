import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { Check } from "lucide-react"
import { Card, Field, Wrong } from "@/ui/ask"
import { Face } from "@/ui/avatar"
import { GoButton, Zoom } from "@/ui/bar"
import { Canvas, mapKey, stay, viewport } from "@/ui/canvas"
import { Details } from "@/ui/details"
import { Door } from "@/ui/door"
import { Flower, Logo } from "@/ui/flower"
import { Speech } from "@/ui/icons"
import { fades, smooth } from "@/ui/motion"
import { Button } from "@/ui/parts/button"
import { Separator } from "@/ui/parts/separator"
import { answer, current, set, useKept, useNow } from "@/ui/store"
import { Swap } from "@/ui/swap"
import { Quiet } from "@/ui/tip"
import { World, roomFor } from "@/ui/world"

const onSize = (l: () => void) => { addEventListener("resize", l); return () => removeEventListener("resize", l) }

/** What someone who was let in sees: the idea as it is now with its guesses, and room to say what they know of it. */
export function Guest() {
  const { idea, me, door } = useNow()
  return <div className="relative h-dvh overflow-clip bg-muted text-sm dark:bg-background">{idea && me && door !== "over" ? <Shown /> : <Door />}</div>
}

function Shown() {
  const { idea, me, door, scene, card, part } = useNow(), v = current(idea)!, width = useSyncExternalStore(onSize, () => innerWidth), above = useRef<HTMLDivElement>(null)
  const [sent, setSent] = useState(false), writing = card === "change"
  viewport.inset = { left: 0, top: 64, right: 0, bottom: 72 }
  useEffect(() => {
    const room = new ResizeObserver(() => stay())
    for (const el of [viewport.canvas!, above.current!]) room.observe(el)
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, textarea") || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("[role=dialog], [role=menu]")) return
      if (e.key === "Escape") set({ part: null }); else mapKey(e)
    }
    addEventListener("keydown", key)
    return () => { room.disconnect(); removeEventListener("keydown", key) }
  }, [])
  const bar = "absolute top-3 z-10 flex h-12 items-center rounded-xl border bg-sidebar px-2 text-sidebar-foreground shadow-md"
  return (
    <>
      <Canvas inert={false} onBackground={() => { if (card || part) set({ card: null, part: null }) }}><h1 className="sr-only">{idea!.name}</h1><World key={scene} room={roomFor(width - (width < 640 ? 24 : 80))} /></Canvas>

      <header>
        <div className={`${bar} left-3 max-w-[min(20rem,calc(100vw-6rem))] gap-2 px-3.5 font-semibold`}><Logo /><bdi className="truncate">{idea!.name}</bdi></div>
        <div className={`${bar} right-3 gap-1`}>
          <Zoom />
          <span className="flex items-center gap-2 px-1 text-muted-foreground"><Face name={me!.name} face={me!.face} /><span className="sr-only">{me!.name}</span><span className="pe-1 max-sm:sr-only">{me!.answers ? "Can answer" : "Can view"}</span></span>
        </div>
      </header>

      <section aria-label="Tools" className="absolute bottom-3 left-1/2 z-10 flex h-12 w-max max-w-(--room) -translate-x-1/2 items-center gap-1 rounded-xl border border-transparent p-2 text-sidebar-foreground [--room:calc(100vw-1.5rem)]">
        <div aria-hidden className="behind absolute -inset-px -z-10 rounded-xl border bg-sidebar shadow-md" />
        <div id="above" ref={above} className="pointer-events-none absolute inset-x-0 bottom-full flex flex-col items-center *:pointer-events-auto">
          {door === "away" ? <div ref={smooth} role="status" className="card-in mb-2 flex min-h-9 w-max max-w-(--room) items-center gap-2.5 rounded-xl border bg-popover px-3 py-1.5 shadow-md"><Flower fills={[0, 0, 0, 0, 0, 0]} working /><span className="shimmer">No answer yet, trying again</span></div>
            : writing && <Thought onSent={() => { set({ card: null }); setSent(true); setTimeout(() => setSent(false), 1600) }} />}
        </div>
        <Quiet value={writing}>
          <GoButton label="Go to the idea" />
          {me!.answers && <span ref={fades} className="flex items-center gap-1"><Separator orientation="vertical" className="mx-1 h-6 self-center!" />
            <Button variant={writing ? "secondary" : "default"} aria-expanded={writing} onClick={() => set({ card: writing ? null : "change" })}><Swap on={sent} from={<Speech />} to={<Check />} />{sent ? "Sent" : "Say what you think"}</Button></span>}
        </Quiet>
      </section>
      <Details key={v.id} />
    </>
  )
}

/** What a guest thinks of all of it, in their own words. */
function Thought({ onSent }: { onSent: () => void }) {
  const [text, keep] = useKept("thought", ""), [why, setWhy] = useState(""), [busy, setBusy] = useState(false), away = () => set({ card: null })
  const send = () => { setBusy(true); setWhy(""); void answer("", text.trim()).then(() => { keep(null); onSent() }, (e: Error) => { setWhy(e.message); setBusy(false) }) }
  return (
    <Card escape label="What do you think?" icon={<Speech />} title="What do you think?" onClose={away}>
      <Field label="What do you think?" hint="In your own words" value={text} busy={busy} onChange={keep} onSend={send} onAway={away} />
      <Wrong>{why}</Wrong>
    </Card>
  )
}
