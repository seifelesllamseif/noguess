import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react"
import { CornerDownLeft } from "lucide-react"
import { cn } from "@/cn"
import { STATES, fills } from "@/idea"
import { Home, called } from "@/ask"
import { Flower } from "@/flower"
import { OF_STATE, Search, type Icon } from "@/icons"
import { Dialog, DialogContent, DialogTitle } from "@/parts/dialog"
import { Kbd, KbdGroup } from "@/parts/kbd"
import { go, show, useNow } from "@/store"

export interface Action { label: string; icon: Icon; keys?: string; shortcut?: string[]; run: () => void }
type Group = "Do" | "Versions" | "Ideas" | "Actions"
interface Row extends Partial<Omit<Action, "label" | "run">> { label: string; group: Group; lead?: ReactNode; folder?: string | null; hint?: ReactNode; score?: number; run: () => void }

const COLS = 3, HOME = 5

function scoreOf({ label, keys = "" }: Row, query: string): number {
  const l = label.toLocaleLowerCase(), more = keys.toLocaleLowerCase()
  let total = 0
  for (const w of query.toLocaleLowerCase().split(/\s+/)) {
    const s = l.startsWith(w) ? 4 : ` ${l}`.includes(` ${w}`) ? 3 : l.includes(w) ? 2 : more.includes(w) ? 1 : 0
    if (!s) return 0
    total += s
  }
  return total
}

/** Finds an idea, a version or anything the page can do, and goes there or does it. */
export function Palette({ open, onClose, tiles, actions }: { open: boolean; onClose: () => void; tiles: Action[]; actions: Action[] }) {
  const { idea, rows: ideas } = useNow()
  const [query, setQuery] = useState(""), [active, setActive] = useState(0), term = query.trim()
  const list = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (open) { setQuery(""); setActive(0) } }, [open])
  useEffect(() => setActive(0), [query])
  useEffect(() => { list.current?.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: "nearest" }) }, [active])

  const shown = useRef<{ group: Group; items: { row: Row; idx: number }[] }[]>([])
  const groups = useMemo(() => {
    // What it showed stays while it closes.
    if (!open) return shown.current
    const all: [Group, Row[]][] = [
      ["Do", tiles.map((a) => ({ ...a, group: "Do" }))],
      ["Versions", (idea?.versions.length ?? 0) < 2 ? [] : idea!.versions.map((v): Row => ({ group: "Versions", label: v.title, keys: `${v.id} ${v.change}`, hint: v.id, lead: <Flower fills={fills(v.sheet)} />, run: () => go(v.id) })).reverse()],
      ["Ideas", (ideas ?? []).filter((r) => r.id !== idea?.id).map((r): Row => {
        const Sign = OF_STATE[r.state]
        return { group: "Ideas", label: r.name, keys: `${STATES[r.state]} ${called(r.folder ?? "")}`, folder: r.folder, hint: <><Sign className="size-4" />{STATES[r.state]}</>, lead: <Flower fills={r.fills} />, run: () => void show(r.id) }
      })],
      ["Actions", actions.map((a) => ({ ...a, group: "Actions" }))],
    ]
    const found = !term ? all.map(([g, rows]) => [g, g === "Do" ? rows : rows.slice(0, HOME)] as const)
      : all.map(([g, rows]) => [g, rows.map((r) => ({ ...r, score: scoreOf(r, term) })).filter((r) => r.score).sort((a, b) => b.score - a.score)] as const)
        .sort(([, a], [, b]) => (b[0]?.score ?? 0) - (a[0]?.score ?? 0))
    let idx = 0
    return (shown.current = found.filter(([, rows]) => rows.length).map(([group, rows]) => ({ group, items: rows.map((row) => ({ row: row as Row, idx: idx++ })) })))
  }, [open, term, idea, ideas, tiles, actions])

  const rows = groups.flatMap((g) => g.items), run = (row?: Row) => { if (row) { onClose(); row.run() } }
  const boxes = groups.find((g) => g.group === "Do")?.items ?? [], first = boxes[0]?.idx ?? -1, last = boxes.at(-1)?.idx ?? -1
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    const inside = first >= 0 && active >= first && active <= last, starts = groups.map((g) => g.items[0].idx), at = starts.findLastIndex((s) => s <= active)
    const to = (i: number) => { e.preventDefault(); setActive((i + rows.length) % rows.length) }
    if (e.key === "Enter") { e.preventDefault(); return run(rows[active]?.row) }
    if (!rows.length) return
    if (e.key === "ArrowDown") to(inside ? (active + COLS <= last ? active + COLS : last + 1) : active + 1)
    else if (e.key === "ArrowUp") to(inside ? (active - COLS >= first ? active - COLS : first - 1) : active - 1)
    else if (inside && !term && (e.key === "ArrowRight" || e.key === "ArrowLeft")) to(Math.min(last, Math.max(first, active + (e.key === "ArrowRight" ? 1 : -1))))
    else if (e.key === "Tab") to(starts[(at + (e.shiftKey ? -1 : 1) + starts.length) % starts.length])
  }
  const option = (idx: number) => ({ id: `palette-${idx}`, role: "option", "aria-selected": idx === active, type: "button", "data-row": idx, tabIndex: -1, onMouseMove: () => setActive(idx) }) as const

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent initialFocus={input} showCloseButton={false} aria-describedby={undefined} className="top-[10vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogTitle className="sr-only">Search and run</DialogTitle>
        <div className="flex items-center gap-2.5 border-b px-4">
          <Search className="size-4.5 shrink-0 text-muted-foreground" />
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={keys} dir="auto"
            role="combobox" aria-expanded aria-controls="palette-list" aria-activedescendant={rows[active] ? `palette-${active}` : undefined} aria-label="Search and run" placeholder="Search, or do something…"
            className="h-14 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
        </div>
        <div ref={list} id="palette-list" role={rows.length ? "listbox" : "status"} aria-label="Results" className="max-h-[min(72vh,41rem)] overflow-y-auto p-2">
          {!rows.length ? <p className="px-4 py-10 text-center text-muted-foreground">Nothing found.</p> : groups.map(({ group, items }) => (
            <div key={group} role="group" aria-label={group} className="pb-2 last:pb-0">
              <p className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">{group}</p>
              {group === "Do" ? (
                <div className="grid grid-cols-2 gap-1 px-0.5 sm:grid-cols-3">
                  {items.map(({ row, idx }) => row.icon && (
                    <button key={idx} {...option(idx)} onClick={() => run(row)}
                      className={cn("flex h-16 flex-col items-start justify-between rounded-lg border px-3 py-2.5 text-start text-[13px] font-medium transition-colors", idx === active ? "border-ring/60 bg-accent" : "bg-muted/40 text-foreground/80")}>
                      <row.icon className={cn("size-4.5", idx !== active && "text-muted-foreground")} />{row.label}
                    </button>
                  ))}
                </div>
              ) : items.map(({ row, idx }) => (
                <button key={idx} {...option(idx)} onClick={() => run(row)} className={cn("flex min-h-9 w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-start transition-colors", idx === active ? "bg-accent" : "text-foreground/85")}>
                  <span className={cn("grid size-6 shrink-0 place-items-center", row.icon && idx !== active && "text-muted-foreground")}>{row.lead ?? (row.icon && <row.icon className="size-4.5" />)}</span>
                  <span className="min-w-0 flex-1 text-left text-pretty"><bdi>{row.label}</bdi><Home folder={row.folder} className="text-xs" /></span>
                  {row.hint !== undefined && <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground tabular-nums">{row.hint}</span>}
                  {row.shortcut && <KbdGroup>{row.shortcut.map((k) => <Kbd key={k}>{k}</Kbd>)}</KbdGroup>}
                  <CornerDownLeft aria-hidden className={cn("size-3.5 shrink-0 text-muted-foreground max-sm:hidden", idx !== active && "invisible")} />
                </button>
              ))}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
