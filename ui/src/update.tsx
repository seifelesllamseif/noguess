import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { Check } from "lucide-react"
import { cn } from "cn"
import { RefreshCw } from "@/icons"
import { Button } from "@/parts/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/parts/popover"
import { beside } from "@/settings"
import { play } from "@/sound"
import { newest, update, useNow, type Newest } from "@/store"
import { Tip } from "@/tip"

/** The version this page came with. */
const MINE = document.querySelector<HTMLMetaElement>("meta[name=version]")?.content
const HOLD = 1200, NOTCHES = 12, PATIENCE = 60000

/** What replaces the program waits for a press that is meant: it clicks as it fills, a notch at a time. */
function Hold({ children, disabled, onDone }: { children: string; disabled: boolean; onDone: () => void }) {
  const [held, setHeld] = useState(false), timer = useRef(0)
  const stop = (sound?: "go" | "down") => { if (timer.current && sound) play(sound); clearInterval(timer.current); timer.current = 0; setHeld(false) }
  const start = () => { let notch = 0; stop(); setHeld(true); play("tick"); timer.current = window.setInterval(() => { if (++notch < NOTCHES) play("tick", notch); else { stop("go"); onDone() } }, HOLD / NOTCHES) }
  useEffect(() => () => clearInterval(timer.current), [])
  const key = (e: KeyboardEvent, then: () => void) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) then() } }
  return (
    <Button disabled={disabled} aria-label={children} onPointerDown={(e) => e.button || start()} onPointerUp={() => stop("down")} onPointerLeave={() => stop("down")} onPointerCancel={() => stop("down")} onBlur={() => stop()}
      onKeyDown={(e) => key(e, start)} onKeyUp={(e) => key(e, () => stop("down"))} onContextMenu={(e) => e.preventDefault()} data-quiet className="relative touch-none overflow-clip select-none">
      <span aria-hidden style={held ? { transitionDuration: `${HOLD}ms` } : undefined} className={cn("absolute inset-0 origin-left bg-primary-foreground/25", held ? "scale-x-100 transition-transform ease-linear" : "scale-x-0 transition-transform duration-200")} />
      {/* As wide as the longer of the two. */}
      <span className="stacked relative grid *:col-start-1 *:row-start-1"><span className={cn(held && "invisible")}>{children}</span><span aria-hidden className={cn(!held && "invisible")}>Keep holding…</span></span>
    </Button>
  )
}

const WORDS = /\*\*(.+?)\*\*|`(.+?)`|\[(.+?)\]\((https:\/\/[^)\s]+)\)/g
/** The little Markdown the changelog has. */
function words(line: string): ReactNode[] {
  const all: ReactNode[] = []
  let at = 0
  for (const m of line.matchAll(WORDS)) {
    const [is, bold, code, name, to] = m
    all.push(line.slice(at, m.index), bold ? <b key={m.index} className="font-semibold text-foreground">{bold}</b> : code ? <code key={m.index} className="rounded bg-muted px-1 py-0.5 text-[0.9em]">{code}</code>
      : <a key={m.index} href={to} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">{name}</a>)
    at = m.index + is.length
  }
  return [...all, line.slice(at)]
}
const Says = ({ of }: { of: string }) => <ul className="grid gap-2 text-muted-foreground">{of.split(/^- /m).map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean).map((s) => <li key={s} className="text-pretty wrap-anywhere">{words(s)}</li>)}</ul>
const on = (date: string) => new Date(date + "T00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })

/** The version that runs. A press shows what each one changed, and brings the latest here. */
export function Version() {
  const { job } = useNow(), [is, setIs] = useState<Newest | null>(null), [at, setAt] = useState<"" | "looks" | "updates" | "starts" | "ready" | "gone">(""), [wrong, setWrong] = useState(""), head = useRef<HTMLParagraphElement>(null)
  const look = (fresh: boolean) => newest(fresh).then((found) => { setIs(found); setWrong("") }, (e: Error) => setWrong(e.message))
  useEffect(() => { if (MINE) void look(false) }, [])
  if (!MINE) return null
  const newer = is?.newer ? is.latest : "", busy = at === "looks" || at === "updates" || at === "starts"
  const again = () => { setAt("looks"); void look(true).finally(() => setAt("")) }
  const bring = async () => {
    setAt("updates")
    setWrong("")
    try { await update() } catch (e) { setWrong((e as Error).message); return setAt("") }
    setAt("starts")
    const since = Date.now()
    const wait = () => fetch("/").then((r) => r.text()).then((page) => /name="version" content="([^"]+)"/.exec(page)?.[1]).catch(() => MINE).then((runs) => {
      if (runs === MINE) return Date.now() - since > PATIENCE ? setAt("gone") : void setTimeout(wait, 500)
      // What they are writing would be gone with the page.
      if ([...document.querySelectorAll("textarea")].some((t) => t.value.trim())) setAt("ready"); else location.reload()
    })
    void wait()
  }
  const title = { looks: "Looking for a newer one…", updates: `Getting ${newer}…`, starts: `Starting ${newer}…`, ready: `${newer} runs now`, gone: "It did not start again", "": wrong && !is ? "Could not look for a newer one" : newer ? `noguess ${newer} is out` : is ? "This is the newest" : "noguess" }[at]
  return (
    <Popover onOpenChange={(open) => { if (open && !busy && at !== "ready") again() }}>
      <Tip label={newer ? `noguess ${newer} is out` : "What is new"}>
        <PopoverTrigger render={<Button variant="ghost" size="sm" aria-label={newer ? `Update to ${newer}` : `v${MINE}, what is new`} className={cn("px-2 text-xs tabular-nums", !newer && "text-muted-foreground")} />}>{newer ? `Update to ${newer}` : `v${MINE}`}</PopoverTrigger>
      </Tip>
      <PopoverContent {...beside()} initialFocus={head} aria-label="Version" className="flex max-h-[min(34rem,var(--available-height))] w-96 max-w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-xl p-0">
        <div className="flex shrink-0 items-baseline justify-between gap-3 px-4 pt-4 pb-3"><p ref={head} tabIndex={-1} aria-live="polite" className="font-semibold outline-none">{title}</p><span className="text-xs text-muted-foreground tabular-nums">{MINE}</span></div>
        {wrong && <p role="alert" className="px-4 pb-3 text-destructive wrap-anywhere">{wrong}</p>}
        {is?.why && <p className="px-4 pb-3 text-pretty text-muted-foreground">{is.why}</p>}
        {!!is?.releases.length && <div tabIndex={0} role="region" aria-label="What changed" className="goes-on grid min-h-0 gap-5 overflow-y-auto overscroll-contain px-4 pb-4 outline-none">
          {is.releases.map((r) => (
            <section key={r.version} className="grid gap-2">
              <h3 className="flex items-baseline gap-2"><span className="font-semibold tabular-nums">{r.version}</span>{r.date && <span className="text-xs text-muted-foreground">{on(r.date)}</span>}{r.version === MINE && <span className="flex items-center gap-1 self-center text-xs text-muted-foreground"><Check className="size-3.5" />This one</span>}</h3>
              <Says of={r.says} />
            </section>
          ))}
        </div>}
        <div className="flex shrink-0 justify-end gap-2 border-t p-3">
          <Button variant="outline" disabled={busy || at === "ready"} onClick={again}><RefreshCw className={cn(at === "looks" && "animate-spin motion-reduce:animate-none")} />Check now</Button>
          {at === "ready" ? <Button onClick={() => location.reload()}>Open it</Button> : newer && !is?.why && at !== "gone" && <Hold disabled={busy || !!job} onDone={() => void bring()}>Hold to update</Hold>}
        </div>
      </PopoverContent>
    </Popover>
  )
}
