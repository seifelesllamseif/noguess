import { useEffect, useRef, useState } from "react"
import { cn } from "cn"
import { STATES, fills } from "@/idea"
import { Flower, Logo } from "@/flower"
import { Help } from "@/help"
import { OF_STATE, PanelLeft, Plus, Search, Settings } from "@/icons"
import { comes, fades, grows, smooth, swaps } from "@/motion"
import { Button } from "@/parts/button"
import { Separator } from "@/parts/separator"
import { go, set, show, useNow } from "@/store"
import { MOD, Tip } from "@/tip"
import { Tree } from "@/tree"
import { Version } from "@/update"

const ROW = "relative flex min-h-8 w-full min-w-0 items-start gap-2 rounded-md px-2 py-1.5 text-start leading-5 outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset aria-[current]:bg-sidebar-accent aria-[current]:font-medium"
const NAME = "min-w-0 flex-1 text-left text-pretty wrap-anywhere"
const LIST = "flex min-h-0 flex-col gap-0.5 py-2", HEAD = "flex h-8 shrink-0 items-center justify-between ps-4 pe-2", SCROLLS = "goes-on relative grid min-h-0 auto-rows-max content-start gap-0.5 overflow-y-auto overscroll-contain px-2"
/** An idea that was just started. Its name comes later, and may need less room. */
const arrives = (el: HTMLElement | null) => { const gone = grows(el); comes(el); return gone }

export function Sidebar({ min, onToggle, onSearch, settings, onSettings }: { min: boolean; onToggle: () => void; onSearch: () => void; settings: boolean; onSettings: () => void }) {
  const { idea, fresh } = useNow(), label = min ? "Show the sidebar" : "Hide the sidebar", name = min && idea ? idea.name : "noguess"
  // On a phone it covers the map, which is what one wants to see next.
  const then = (go: () => void) => () => { go(); if (innerWidth < 640) onToggle() }
  return (
    <aside ref={smooth} data-floor aria-label="Ideas" className={cn("absolute top-3 left-3 z-10 flex flex-col overflow-hidden rounded-xl border bg-sidebar text-sidebar-foreground shadow-md", min ? "h-12 max-w-80" : "bottom-3 w-72 max-sm:right-3 max-sm:z-20 max-sm:w-auto")}>
      <header className={cn("flex h-12 shrink-0 items-center gap-1 border-b px-2", min && "border-transparent")}>
        {/* First, so that it stays under the pointer when the panel opens and closes. */}
        <Tip label={label} keys={[MOD, "B"]} side="bottom"><Button variant="ghost" size="icon" aria-label={label} aria-expanded={!min} onClick={onToggle} className="text-muted-foreground"><PanelLeft /></Button></Tip>
        {/* Open, its list says which idea this is. */}
        <Button variant="ghost" disabled={!min || !idea} onClick={() => set({ tab: "idea" })} aria-label={min && idea ? `${name}, read it` : name} className="min-w-0 shrink justify-start gap-2 px-2 font-semibold disabled:cursor-default disabled:opacity-100"><Logo />{/* On a phone the card below says it. */}<bdi key={name} ref={swaps} className={cn("truncate", min && idea && "max-sm:hidden")}>{name}</bdi></Button>
      </header>
      {!min && (
        <div ref={fades} className="flex min-h-0 flex-1 flex-col sm:w-71.5">
          {/* Each list scrolls by itself, so that many ideas do not push the versions of this one out of view. */}
          <div className="relative flex min-h-0 flex-1 flex-col">
            <Ideas then={then} onSearch={onSearch} />
            {idea && <div ref={fades} className="flex min-h-0 flex-1 animate-in flex-col animation-duration-300 fade-in-0">
              <Separator />
              <nav aria-label="Versions" className={LIST}>
                <div className={HEAD}>
                  <h2 className="font-medium">Versions</h2>
                  {idea.versions.length > 1 && <Button variant="ghost" size="sm" onClick={() => set({ tab: "compare" })} className="animate-in text-muted-foreground animation-duration-300 fade-in-0">Compare</Button>}
                </div>
                <div className={SCROLLS}><Tree key={idea.id} versions={idea.versions} current={idea.current} fresh={fresh} row={ROW} onPick={(id) => then(() => go(id))()} /></div>
              </nav>
            </div>}
          </div>
          <footer className="flex shrink-0 items-center gap-1 border-t p-2">
            <Button id="settings" variant="ghost" aria-expanded={settings} onClick={onSettings} className="flex-1 justify-start px-2 text-muted-foreground"><Settings />Settings</Button>
            <Version />
            <Help />
          </footer>
        </div>
      )}
    </aside>
  )
}

/** Every idea there is, and the way to a new one. */
function Ideas({ then, onSearch }: { then: (go: () => void) => () => void; onSearch: () => void }) {
  const { rows, idea } = useNow(), [had] = useState(() => new Set(rows?.map((r) => r.id))), list = useRef<HTMLDivElement>(null)
  // One that was just started comes into the list after it opened.
  const listed = rows?.some((r) => r.id === idea?.id)
  useEffect(() => { list.current!.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" }) }, [idea?.id, listed])
  return (
    // Without an idea it takes the room of the versions, once they have gone.
    <nav aria-label="Ideas" className={cn(LIST, "transition-[max-height] duration-300 ease-spring motion-reduce:transition-none", idea ? "max-h-[45%] shrink-0" : "max-h-full delay-100")}>
      <div className={HEAD}>
        <h2 className="font-medium">Ideas</h2>
        <Tip label="Search" keys={[MOD, "K"]} side="bottom"><Button variant="ghost" size="icon-sm" aria-label="Search" onClick={onSearch} className="text-muted-foreground"><Search /></Button></Tip>
      </div>
      <div ref={list} className={SCROLLS}>{rows?.map((r) => {
        const here = r.id === idea?.id, { name, state } = here ? idea : r, Sign = OF_STATE[state]
        return (
          <button key={r.id} ref={had.has(r.id) ? grows : arrives} type="button" aria-current={here ? "page" : undefined} onClick={then(() => void (here || show(r.id)))} className={ROW}>
            <Flower fills={here ? fills(idea.versions.find((v) => v.id === idea.current)?.sheet) : r.fills} /><bdi key={name} ref={swaps} className={NAME}>{name}</bdi><Sign className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span className="sr-only">{STATES[state]}</span>
          </button>
        )
      })}</div>
      <div className="shrink-0 px-2"><button type="button" aria-current={idea ? undefined : "page"} onClick={then(() => void (idea && show(null)))} className={cn(ROW, "text-muted-foreground hover:text-foreground aria-[current]:text-foreground")}><Plus className="mx-0.5 mt-0.5 size-4 shrink-0" /><span className={NAME}>New idea</span></button></div>
    </nav>
  )
}
