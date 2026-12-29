import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { Button } from "@/parts/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/parts/popover"
import { cn } from "@/cn"
import { ArrowUp, Folder, X, type Icon } from "@/icons"
import { EASE, rolls, smooth, still, swaps } from "@/motion"
import { Tip } from "@/tip"

/** The one card above the toolbar: what the person wants to change, or what came of it. */
export function Card({ label, icon, title, more, escape, onClose, children }: {
  label: string
  icon?: React.ReactNode
  title: React.ReactNode
  /** Small buttons beside the one that closes it. */
  more?: React.ReactNode
  /** The person opened it: Escape closes it, and gives the focus back. */
  escape?: boolean
  onClose?: () => void
  children?: React.ReactNode
}) {
  const close = useRef(onClose), from = useRef(document.activeElement)
  close.current = onClose
  useEffect(() => {
    if (!escape) return
    const key = (e: KeyboardEvent) => {
      // A field goes away by itself, and leaves the card.
      if (e.key !== "Escape" || e.target instanceof Element && e.target.closest("textarea") || document.querySelector("[role=dialog], [role=menu]")) return
      e.stopImmediatePropagation()
      close.current?.()
      if (from.current instanceof HTMLElement) from.current.focus()
    }
    addEventListener("keydown", key, true)
    return () => removeEventListener("keydown", key, true)
  }, [escape])
  return (
    <section ref={smooth} data-edge="" aria-label={label} aria-live="polite" className="card-in relative mb-2 flex overflow-clip max-h-[min(38rem,calc(100dvh-9rem))] w-[min(34rem,var(--room))] flex-col gap-1 rounded-2xl border bg-popover p-2 text-popover-foreground shadow-lg">
      <header className="flex min-h-8 shrink-0 items-center gap-3 ps-2 text-[13px] leading-5 text-muted-foreground">
        {icon && <span className="grid size-6 shrink-0 place-items-center [&_svg]:size-4">{icon}</span>}
        <p className="min-w-0 flex-1 text-pretty wrap-anywhere">{title}</p>
        {more}
        {onClose && <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}><X /></Button>}
      </header>
      {children}
    </section>
  )
}

export const called = (folder: string) => folder.split(/[\\/]/).at(-1)!

/** The folder an idea is built in, which often has another name than the idea. */
export const Home = ({ folder, className }: { folder?: string | false | null; className?: string }) => folder && (
  <span className={cn("flex min-w-0 items-center gap-1 font-normal text-muted-foreground", className)}><Folder className="size-3.5 shrink-0" /><span className="sr-only">in the folder</span><bdi className="truncate">{called(folder)}</bdi></span>
)

/** Where on this computer a project is, typed: only where there is no window to choose it in. */
export const Typed = ({ value, onChange, focus }: { value: string; onChange: (value: string) => void; focus?: boolean }) => (
  <label className="grid gap-1.5"><span className="text-muted-foreground">Folder of the project</span>
    <input value={value} onChange={(e) => onChange(e.target.value)} autoFocus={focus} spellCheck={false} autoCapitalize="off" autoComplete="off" className="h-10 w-full min-w-0 rounded-lg border bg-transparent px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30" />
  </label>
)

export const ROW = "group/row flex min-h-10 w-full items-start gap-3 rounded-lg p-2 text-start leading-6 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:py-2.5"

/** The person's own words, in a bar that grows with them. Its arrow fills once there is something to send: Enter sends it, Shift and Enter begin a new line, Escape puts the field away. After Pin UI's Prompt Composer (THIRD-PARTY.md). */
export function Field({ label, hint = label, action = "Send", says, value, most = 4000, focus = true, busy, onChange, onSend, onAway }: {
  label: string; /** What it says while it is empty, where its name is above it already. */ hint?: string; action?: string; /** Its button says that in words, and not with an arrow. */ says?: boolean; value: string; /** How many letters fit. */ most?: number; focus?: boolean; /** Something is under way: what is written waits. */ busy?: boolean; onChange: (text: string) => void; onSend: () => void; onAway?: () => void
}) {
  const field = useRef<HTMLTextAreaElement>(null), tall = useRef(0)
  // Another line comes in from below, and its lower edge stays where it is.
  useLayoutEffect(() => {
    const el = field.current!, was = tall.current
    if (!CSS.supports("field-sizing", "content")) { el.style.height = "auto"; el.style.height = el.scrollHeight + "px" }
    tall.current = el.closest("label")!.offsetHeight
    if (was && was !== tall.current && !still()) el.closest(".bar")!.animate({ height: [was + "px", tall.current + "px"] }, { duration: 180, easing: EASE })
  }, [value])
  // One that waits in a fold is there before it is asked for.
  useLayoutEffect(() => { if (focus) field.current!.focus({ preventScroll: true }) }, [focus])
  return (
    <form data-hit dir="ltr" className="relative p-1" onSubmit={(e) => { e.preventDefault(); if (value.trim() && !busy) onSend(); else if (!busy) field.current!.focus() }}>
      <div className="bar">
        <label className="relative min-w-0 flex-1 cursor-text py-3 ps-4 text-base leading-6 max-sm:ps-3 sm:text-[15px]">
          <textarea ref={field} aria-label={label} rows={1} value={value} onChange={(e) => onChange(e.target.value)} maxLength={most} dir="auto" enterKeyHint="send" className="block field-sizing-content max-h-45 w-full resize-none overscroll-contain bg-transparent outline-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (!e.repeat) e.currentTarget.form!.requestSubmit() }
              if (e.key === "Escape" && onAway) { e.stopPropagation(); onAway() }
            }} />
          <span key={hint} ref={swaps} aria-hidden className={cn("pointer-events-none absolute inset-x-0 bottom-3 truncate ps-4 text-muted-foreground max-sm:ps-3", value && "opacity-0")}>{hint}</span>
        </label>
        {says ? <Button type="submit" disabled={busy} className="m-2 h-8 rounded-[0.625rem] px-3.5 text-[15px] font-semibold max-sm:px-3">{action}</Button>
          : <Tip label={action} keys={["↵"]} offset={6}><Button type="submit" size="icon" aria-label={action} disabled={!value.trim() || busy} className="m-2 rounded-full disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"><ArrowUp className="transition-[translate] duration-500 ease-swing group-enabled/button:-translate-y-px" /></Button></Tip>}
      </div>
    </form>
  )
}

/** The card's last line: quiet ways out at the start, the one thing to do at the end. */
export const Foot = ({ children }: { children: React.ReactNode }) => <div className="flex shrink-0 flex-wrap items-center gap-2 p-1">{children}</div>

/** The button for what has no way back. It asks once more beside what it stands in, with the focus on what changes nothing, and what is sure happens once that is gone. */
export function Ends({ name, tip = name, offset, icon: Icon, ask, lines, does, onSure, className, ...at }: {
  name: string; tip?: string; /** Of the tip. */ offset?: number; icon: Icon; ask: React.ReactNode; /** What goes along with it, and what does not. */ lines: (string | false | null | undefined)[]; does: string; onSure: () => void; className?: string
} & Pick<React.ComponentProps<typeof PopoverContent>, "side" | "align" | "sideOffset">) {
  const [open, setOpen] = useState(false), sure = useRef(false), button = useRef<HTMLButtonElement>(null)
  return (
    <Popover open={open} onOpenChange={setOpen} onOpenChangeComplete={(open) => { if (!open && sure.current) { sure.current = false; onSure() } }}>
      <Tip label={tip} side="bottom" offset={offset}><PopoverTrigger ref={button} render={<Button variant="ghost" size="icon" aria-label={name} className={cn("text-muted-foreground", className)} />}><Icon /></PopoverTrigger></Tip>
      <PopoverContent {...at} anchor={() => button.current!.parentElement} aria-label={name} className="w-60 gap-3 rounded-xl p-4">
        <p className="font-medium text-pretty wrap-anywhere">{ask}</p>
        <div className="text-muted-foreground">{lines.map((line) => line && <p key={line}>{line}</p>)}</div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="secondary" size="sm" onClick={() => { sure.current = true; setOpen(false) }} className="bg-destructive/10 text-destructive hover:bg-destructive/15">{does}</Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

export const Wrong = ({ children }: { children: React.ReactNode }) => (children ? <p role="alert" className="px-2 py-1 text-destructive wrap-anywhere first-letter:uppercase">{children}</p> : null)

/** Whether what came up is there to see for a moment already. A press before that is no answer to it: it was on its way, or the second one of two. */
export function useSeen() {
  const since = useRef(Infinity)
  useEffect(() => { const t = requestAnimationFrame(() => { since.current = performance.now() }); return () => cancelAnimationFrame(t) }, [])
  return () => performance.now() - since.current > 250
}

/** A number that counts. */
export const Rolling = ({ n }: { n: number }) => <span className="relative flex overflow-y-clip tabular-nums"><span key={n} ref={rolls} className="block">{n}</span></span>

/** How long something has been going on. */
export function Seconds({ since, className }: { since: number; className?: string }) {
  const read = () => Math.max(0, Math.round((Date.now() - since) / 1000)), [s, set] = useState(read)
  useEffect(() => { const t = setInterval(() => set(read), 250); return () => clearInterval(t) }, [since])
  return <span aria-hidden className={cn("flex shrink-0 text-xs leading-5 text-muted-foreground", className)}>{s >= 60 && <><Rolling n={Math.floor(s / 60)} />m&nbsp;</>}<Rolling n={s % 60} />s</span>
}
