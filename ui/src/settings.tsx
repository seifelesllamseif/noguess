import { useState } from "react"
import { Popover, PopoverContent } from "@/parts/popover"
import { isBlocked, type News } from "@/alerts"
import { Mark } from "@/flower"
import { Button } from "@/parts/button"
import { setPref, usePrefs, type Prefs } from "@/prefs"
import { setTheme, useTheme, type Mode } from "@/theme"
import { Pill } from "@/pill"
import { NAME } from "@/mascot"
import { Cat, Dot, Plain } from "@/nod"
import { play } from "@/sound"
import { Tip } from "@/tip"
import { cn } from "@/cn"

/** The map as it looks in a theme. */
function Mini({ dark }: { dark?: boolean }) {
  const bg = dark ? "#0a0a0a" : "#f5f5f5", card = dark ? "#1c1c1c" : "#fff", edge = dark ? "#2e2e2e" : "#e5e5e5", ink = dark ? "#5a5a5a" : "#b4b4b4"
  return (
    <svg viewBox="0 0 120 60" preserveAspectRatio="xMidYMid slice" className="block h-full w-full" aria-hidden>
      <rect width="120" height="60" fill={bg} />
      <path d="M78 26C86 26 84 16 92 16M78 26C86 26 84 38 92 38" stroke={ink} fill="none" />
      <rect x="18" y="12" width="60" height="28" rx="4" fill={card} stroke={edge} />
      <g transform="translate(22 14.5) scale(0.48)" fill={ink}><Mark /></g>
      <path d="M53 21h16M53 26h18M53 31h11" stroke={edge} strokeWidth="2" />
      {[11, 33].map((y) => <rect key={y} x="92" y={y} width="34" height="10" rx="2.5" fill={card} stroke={edge} />)}
    </svg>
  )
}

function Tiles<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: [T, string, React.ReactNode][] }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-[repeat(auto-fit,minmax(2.25rem,1fr))] gap-3">
      {options.map(([v, name, pic]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className="group grid gap-2 text-start outline-none">
          <span className={cn("relative block aspect-[2/1] overflow-hidden rounded-lg ring-1 ring-border transition-shadow group-hover:ring-foreground/30 group-focus-visible:ring-3 group-focus-visible:ring-ring/50", value === v && "ring-2 ring-foreground group-hover:ring-foreground")}>
            {pic}
          </span>
          <span className={cn("text-sm text-muted-foreground transition-colors group-hover:text-foreground", value === v && "text-foreground")}>{name}</span>
        </button>
      ))}
    </div>
  )
}

/** One choice of a few, on a pill that slides; a choice with an icon shows only it, and says its name and keys on hover. */
export function Segmented<T extends string>({ label, value, onChange, options, className }: { label: string; value: T; onChange: (v: T) => void; options: [T, string, React.ComponentType?, string[]?][]; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("relative isolate inline-flex rounded-[1.125rem] bg-muted p-0.5", className)}>
      <Pill className="rounded-full bg-background shadow-sm dark:bg-input" />
      {options.map(([v, name, Icon, keys]) => {
        const button = (
          <button key={v} type="button" role="radio" aria-checked={value === v} aria-label={Icon && name} onClick={() => onChange(v)}
            className={cn("relative rounded-full text-sm whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50", Icon ? "grid size-8 place-items-center [&_svg]:size-4" : "min-w-6 px-3 py-1 max-sm:px-2.5 max-[22rem]:px-1.5", value === v && "text-foreground")}>
            {Icon ? <Icon /> : name}
          </button>
        )
        return Icon ? <Tip key={v} label={name} keys={keys}>{button}</Tip> : button
      })}
    </div>
  )
}

export function Switch({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)}
      className={cn("flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50", on ? "bg-foreground" : "bg-muted-foreground/30")}>
      <span className={cn("size-5 rounded-full bg-background shadow-sm transition-transform duration-300 ease-spring motion-reduce:transition-none", on && "translate-x-4")} />
    </button>
  )
}

const Line = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div className="flex min-h-10 flex-wrap items-center justify-between *:max-w-full *:flex-wrap gap-x-6 gap-y-1"><span>{name}</span>{children}</div>
)

/** Opens below the row before it, pushing the rest down, and closes the same way. */
export const Fold = ({ open, children }: { open: boolean; children: React.ReactNode }) => (
  <div inert={!open} className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-spring motion-reduce:transition-none", open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
    <div className="-mx-1 min-h-0 overflow-hidden px-1">{children}</div>
  </div>
)

const HEARD: [News, string][] = [["done", "Done"], ["asks", "Asks you"], ["failed", "Error"]]
/** What can be heard here, and how the page says to someone who looks elsewhere that something is done, waits for an answer or failed. */
function Heard() {
  const { hand, alerts, sounds } = usePrefs(), [, asked] = useState(0), hears = (news: News) => play(news, 0, true)
  const pick = (v: Prefs["alerts"]) => {
    setPref("alerts", v)
    if (v === "sound" || v === "both") hears("done")
    if ((v === "notification" || v === "both") && "Notification" in window) void Notification.requestPermission().then(() => asked((n) => n + 1))
  }
  return <>
    <Line name="Sounds"><Switch label="Sounds" on={hand} onChange={(on) => { setPref("hand", on); play(on ? "on" : "off", 0, true) }} /></Line>
    <Line name="Alerts"><Segmented label="Alerts" value={alerts} onChange={pick} options={[["none", "None"], ["notification", "Notification"], ["sound", "Sound"], ["both", "Both"]]} /></Line>
    <Fold open={isBlocked()}><p role="alert" className="pb-2 text-sm text-warning">Blocked in your browser’s settings</p></Fold>
    <Fold open={hand || alerts === "sound" || alerts === "both"}>
      <Line name="Kind"><Segmented label="Kind" value={sounds} onChange={(v) => { setPref("sounds", v); hears("done") }} options={[["classic", "Classic"], ["soft", "Soft"], ["retro", "Retro"], ["wood", "Wood"]]} /></Line>
      <Line name="Listen"><span className="flex gap-1">{HEARD.map(([news, name]) => <Button key={news} variant="outline" size="sm" onClick={() => hears(news)}>{name}</Button>)}</span></Line>
    </Fold>
  </>
}

/** By the size of the text, as the styles have it: who reads twice as large has a phone's layout on a small laptop. */
export const isPhone = () => matchMedia("(width < 40rem)").matches
const aside = () => document.querySelector("aside") ?? undefined
/** The sidebar, and on a phone its last row. Looked up each time: a window gets narrow and a phone is turned with a panel open. The panel goes along while the sidebar grows. */
const sidebar = { get contextElement() { return aside() }, getBoundingClientRect: () => ((isPhone() && document.querySelector("aside footer")) || aside())?.getBoundingClientRect() ?? new DOMRect() }
/** Beside the open sidebar and above the toolbar, so that both stay in view. A phone has no room there: above its last row. */
export const beside = () => ({ side: isPhone() ? "top" : "right", align: "end", sideOffset: 8, alignOffset: isPhone() ? 0 : 56, anchor: sidebar }) as const

/** What gets the focus as the panel closes: its button, unless the person is in something else by then. */
const back = () => { const at = document.activeElement; return !at || at === document.body || at.closest("[aria-label=Settings]") ? document.getElementById("settings") : false }

/** Beside the map and not over it, so what is picked shows at once where it counts. */
export function SettingsPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const prefs = usePrefs()
  const mode = useTheme()
  const pref = <K extends keyof Prefs>(k: K) => (v: Prefs[K]) => setPref(k, v)
  return (
    // The button that opened it closes it by itself.
    <Popover open={open} onOpenChange={(o, { event }) => !o && !(event.target as Element | null)?.closest?.("#settings") && onClose()}>
      <PopoverContent {...beside()} data-edge="" aria-label="Settings" finalFocus={back} className="w-96 gap-4 rounded-xl p-4">
        <Tiles<Mode> label="Theme" value={mode} onChange={(m) => setTheme(m)} options={[
          ["light", "Light", <Mini key="l" />], ["dark", "Dark", <Mini key="d" dark />],
          ["system", "System", <span key="s" className="absolute inset-0 grid grid-cols-2"><Mini /><Mini dark /></span>],
        ]} />
        <div className="grid grid-cols-1">
          <Line name="Corners"><Segmented label="Corners" value={prefs.corners} onChange={pref("corners")} options={[["round", "Round"], ["sharp", "Sharp"]]} /></Line>
          <Line name="Background"><Segmented label="Background" value={prefs.background} onChange={pref("background")} options={[["dots", "Dots"], ["noise", "Grain"], ["none", "Plain"]]} /></Line>
          <Line name={NAME}><Segmented label={NAME} value={prefs.mascot} onChange={pref("mascot")} options={[["cat", "Cat", Cat], ["dot", "Dot with a face", Dot], ["off", "Plain dot", Plain]]} /></Line>
          <Line name="Highlighter"><Switch label="Highlighter" on={prefs.marks} onChange={pref("marks")} /></Line>
          <Line name="Glass"><Switch label="Glass" on={prefs.glass} onChange={pref("glass")} /></Line>
          <Fold open={prefs.glass}><Line name="Opacity"><input type="range" aria-label="Opacity" min={30} max={90} step={5} value={prefs.solid} onChange={(e) => setPref("solid", +e.target.value)} style={{ "--p": (prefs.solid - 30) / 60 } as React.CSSProperties} className="range w-40" /></Line></Fold>
          <Heard />
        </div>
      </PopoverContent>
    </Popover>
  )
}
