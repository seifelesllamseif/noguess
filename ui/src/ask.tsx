import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowUp, Check, ChevronLeft, X } from "lucide-react"
import { Button } from "@/parts/button"
import { cn } from "cn"
import { EASE, rolls, smooth, still, swaps } from "@/motion"
import { play } from "@/sound"
import { Swap } from "@/swap"
import { Tip } from "@/tip"

/** The one card above the toolbar: what the person wants to change, what they are asked, or what came of it. */
export function Card({ label, icon, title, at = 0, of = 1, escape, aside, onBack, onClose, children }: {
  label: string
  icon: React.ReactNode
  title: React.ReactNode
  /** Which question this is, of how many. */
  at?: number
  of?: number
  /** The person opened it: Escape closes it, and gives the focus back. */
  escape?: boolean
  /** Beside the one that closes it. */
  aside?: React.ReactNode
  onBack?: () => void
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
    <section ref={smooth} aria-label={label} aria-live="polite" className="card-in relative mb-2 flex overflow-clip max-h-[min(38rem,calc(100dvh-9rem))] w-[min(34rem,var(--room))] flex-col gap-1 rounded-2xl border bg-popover p-2 text-popover-foreground shadow-lg">
      <header className="flex min-h-8 shrink-0 items-center gap-3 ps-2 text-[13px] leading-5 text-muted-foreground">
        <span className="grid size-6 shrink-0 place-items-center [&_svg]:size-4">{icon}</span>
        <p className="min-w-0 flex-1 text-pretty wrap-anywhere">{title}</p>
        <span className="flex shrink-0 items-center gap-1">
          {onBack && <Button variant="ghost" size="icon-sm" aria-label="The question before" onClick={onBack} className="animate-in animation-duration-200 fade-in-0"><ChevronLeft /></Button>}
          {of > 1 && <span className={cn("tabular-nums", !onClose && "pe-2")}>{at + 1} of {of}</span>}
          {aside}
          {onClose && <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={onClose}><X /></Button>}
        </span>
      </header>
      {children}
    </section>
  )
}

/** Where on this computer a project is, typed: only where there is no window to choose it in. */
export const Typed = ({ value, onChange, focus }: { value: string; onChange: (value: string) => void; focus?: boolean }) => (
  <label className="grid gap-1.5"><span className="text-muted-foreground">Folder of the project</span>
    <input value={value} onChange={(e) => onChange(e.target.value)} autoFocus={focus} spellCheck={false} autoCapitalize="off" autoComplete="off" className="h-10 w-full min-w-0 rounded-lg border bg-transparent px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30" />
  </label>
)

/** The part of the card that scrolls, so that its header and its buttons stay in reach. One text takes the place of another in it, never over what is around it. */
export const Body = ({ of, dir, children }: { of: React.Key; dir?: string; children: React.ReactNode }) => (
  <div className="relative flex min-h-0 flex-col overflow-clip"><div key={of} ref={swaps} dir={dir} className="grid min-h-0 grid-cols-1 overflow-y-auto overscroll-contain">{children}</div></div>
)

export const Ask = ({ children }: { children: React.ReactNode }) => (
  <h2 className="px-2 pt-0.5 pb-2 text-[15px] leading-6 font-medium text-pretty">{children}</h2>
)

export const ROW = "group/row flex min-h-10 w-full items-start gap-3 rounded-lg p-2 text-start leading-6 transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:py-2.5"
const MARK = "grid size-6 shrink-0 place-items-center rounded-md border text-xs text-muted-foreground tabular-nums transition-colors group-aria-pressed/row:border-primary group-aria-pressed/row:bg-primary group-aria-pressed/row:text-primary-foreground [&_svg]:size-3.5"

/** Answers to pick from, by pointer or by the number they show. */
export function Choices({ list, picked, focus, onPick }: { list: string[]; picked?: string; focus?: boolean; onPick: (answer: string) => void }) {
  // One tap can start work: the second click of a double one, however slow (its `detail` is 2), or a key held down,
  // is no answer to what has just come up.
  const [since] = useState(() => performance.now())
  const pick = (answer: string) => { if (performance.now() - since < 300) return; play("pick", list.indexOf(answer)); onPick(answer) }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const choice = /^[1-9]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat ? list[Number(e.key) - 1] : undefined
      if (choice && !(e.target instanceof Element && e.target.closest("input, textarea")) && !document.querySelector("[role=dialog], [role=menu]")) pick(choice)
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  })
  return (
    <ul onKeyDown={(e) => { if (e.repeat && e.key === "Enter") e.preventDefault() }} className="grid grid-cols-1">
      {list.map((answer, i) => (
        <li key={answer}>
          <button type="button" autoFocus={focus && !i} aria-pressed={answer === picked} onClick={(e) => e.detail < 2 && pick(answer)} className={ROW}>
            <span aria-hidden className={MARK}><Swap on={answer === picked} from={i + 1} to={<Check />} /></span>
            <span dir="auto" className="min-w-0 wrap-anywhere first-letter:uppercase">{answer}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** The person's own words, in a bar that grows with them. Its arrow fills once there is something to send: Enter sends it, Shift and Enter begin a new line, Escape puts the field away. After Pin UI's Prompt Composer (THIRD-PARTY.md). */
export function Field({ label, hint = label, action = "Send", value, most = 4000, focus = true, busy, onChange, onSend, onAway }: {
  label: string; /** What it says while it is empty, where its name is above it already. */ hint?: string; action?: string; value: string; /** How many letters fit. */ most?: number; focus?: boolean; /** Something is under way: what is written waits. */ busy?: boolean; onChange: (text: string) => void; onSend: () => void; onAway?: () => void
}) {
  const field = useRef<HTMLTextAreaElement>(null), tall = useRef(0)
  // Another line comes in from below, and its lower edge stays where it is.
  useLayoutEffect(() => {
    const el = field.current!, was = tall.current
    if (!CSS.supports("field-sizing", "content")) { el.style.height = "auto"; el.style.height = el.scrollHeight + "px" }
    tall.current = el.closest("label")!.offsetHeight
    if (was && was !== tall.current && !still()) el.closest(".bar")!.animate({ height: [was + "px", tall.current + "px"] }, { duration: 180, easing: EASE })
  }, [value])
  return (
    <form data-hit className="relative p-1" onSubmit={(e) => { e.preventDefault(); if (value.trim() && !busy) onSend() }}>
      <div className="bar">
        <label className="relative min-w-0 flex-1 cursor-text py-3 ps-4 text-base leading-6 sm:text-[15px]">
          <textarea ref={field} aria-label={label} autoFocus={focus} rows={1} value={value} onChange={(e) => onChange(e.target.value)} maxLength={most} dir="auto" enterKeyHint="send" className="block field-sizing-content max-h-45 w-full resize-none overscroll-contain bg-transparent outline-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!e.repeat) e.currentTarget.form!.requestSubmit() }
              if (e.key === "Escape" && onAway) { e.stopPropagation(); onAway() }
            }} />
          <span key={hint} ref={swaps} aria-hidden className={cn("pointer-events-none absolute inset-x-0 bottom-3 truncate ps-4 text-muted-foreground", value && "opacity-0")}>{hint}</span>
        </label>
        <Tip label={action} keys={["↵"]} offset={6}><Button type="submit" size="icon" aria-label={action} disabled={!value.trim() || busy} className="m-2 rounded-full disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"><ArrowUp className="transition-[translate] duration-500 ease-swing group-enabled/button:-translate-y-px" /></Button></Tip>
      </div>
    </form>
  )
}

/** The card's last line: quiet ways out at the start, the one thing to do at the end. */
export const Foot = ({ children }: { children: React.ReactNode }) => <div className="flex shrink-0 flex-wrap items-center gap-2 p-1">{children}</div>

export const Wrong = ({ children }: { children: React.ReactNode }) => (children ? <p role="alert" className="px-2 py-1 text-destructive wrap-anywhere first-letter:uppercase">{children}</p> : null)

/** A number that counts. */
export const Rolling = ({ n }: { n: number }) => <span className="relative flex overflow-y-clip tabular-nums"><span key={n} ref={rolls} className="block">{n}</span></span>

/** How long something has been going on. */
export function Seconds({ since }: { since: number }) {
  const read = () => Math.max(0, Math.round((Date.now() - since) / 1000)), [s, set] = useState(read)
  useEffect(() => { const t = setInterval(() => set(read), 250); return () => clearInterval(t) }, [since])
  return <span aria-hidden className="flex shrink-0 text-xs leading-5 text-muted-foreground">{s >= 60 && <><Rolling n={Math.floor(s / 60)} />m&nbsp;</>}<Rolling n={s % 60} />s</span>
}
