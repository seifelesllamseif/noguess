import { useEffect, useState } from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/cn"
import { Ends, Home } from "@/ask"
import { STATES, fills } from "@/idea"
import { Flower, Logo } from "@/flower"
import { Help } from "@/help"
import { OF_STATE, PanelLeft, Plus, Search, Settings, Trash2 } from "@/icons"
import { comes, fades, grows, smooth, swaps, unfolds } from "@/motion"
import { Button } from "@/parts/button"
import { Separator } from "@/parts/separator"
import { Percent } from "@/proven"
import { Fold, isPhone } from "@/settings"
import { forget, go, set, show, useNow } from "@/store"
import { MOD, Tip } from "@/tip"
import { Tree } from "@/tree"
import { Version } from "@/update"

const ROW = "relative flex min-h-8 w-full min-w-0 items-start gap-2 rounded-md px-2 py-1.5 text-start leading-5 outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset aria-[current]:bg-sidebar-accent aria-[current]:font-medium"
const NAME = "min-w-0 flex-1 text-left text-pretty wrap-anywhere"
const LIST = "flex min-h-0 flex-col gap-0.5 py-2", HEAD = "flex h-8 shrink-0 items-center justify-between ps-4 pe-2", SCROLLS = "goes-on relative grid min-h-0 auto-rows-max content-start gap-0.5 overflow-y-auto overscroll-contain px-2"
/** An idea in the list: the name of one that was just started comes later, and may need less room. One that is deleted gives its room back. */
const stays = (el: HTMLElement | null) => { const grown = grows(el), gone = unfolds(el); return () => { grown?.(); gone?.() } }
const arrives = (el: HTMLElement | null) => { comes(el); return stays(el) }

export function Sidebar({ min, onToggle, onSearch, settings, onSettings }: { min: boolean; onToggle: () => void; onSearch: () => void; settings: boolean; onSettings: () => void }) {
  const { idea, fresh, rows } = useNow(), label = min ? "Show the sidebar" : "Hide the sidebar", many = !idea && rows?.length, name = min && idea ? idea.name : min && many ? `${many} ${many > 1 ? "ideas" : "idea"}` : "noguess"
  // On a phone it covers the map, which is what one wants to see next.
  const then = (go: () => void) => () => { go(); if (isPhone()) onToggle() }
  return (
    <aside ref={smooth} data-floor aria-label="Ideas" className={cn("absolute top-3 left-3 z-10 flex flex-col overflow-hidden rounded-xl border bg-sidebar text-sidebar-foreground shadow-md", min ? "h-12 max-w-80 sm:max-w-[min(20rem,calc(100vw-27rem))]" : "bottom-3 w-72 max-md:z-20 max-sm:right-3 max-sm:w-auto")}>
      <header className={cn("flex h-12 shrink-0 items-center gap-1 border-b px-2", min && "border-transparent")}>
        {/* First, so that it stays under the pointer when the panel opens and closes. */}
        <Tip label={label} keys={[MOD, "B"]} side="bottom"><Button variant="ghost" size="icon" aria-label={label} aria-expanded={!min} onClick={onToggle} className="text-muted-foreground"><PanelLeft /></Button></Tip>
        {/* Open, its list says which idea this is, or which there are. */}
        <Button variant="ghost" disabled={!min || !idea && !many} onClick={idea ? () => set({ tab: "idea" }) : onToggle} aria-label={min && idea ? `${name}, read it` : min && many ? `${name}, show them` : name} className="min-w-0 shrink justify-start gap-2 px-2 font-semibold disabled:cursor-default disabled:opacity-100"><Logo />{/* On a phone the card below says it. */}<bdi key={name} ref={swaps} className={cn("truncate", min && idea && "max-sm:hidden")}>{name}</bdi></Button>
        {!min && <span ref={fades} className="ms-auto flex items-center gap-1">
          <Tip label="Search" keys={[MOD, "K"]} side="bottom"><Button variant="ghost" size="icon" aria-label="Search" onClick={onSearch} className="text-muted-foreground"><Search /></Button></Tip>
          <Tip label="New idea" side="bottom"><Button variant="ghost" size="icon" aria-label="New idea" disabled={!idea} onClick={then(() => void show(null))} className="text-muted-foreground"><Plus /></Button></Tip>
        </span>}
      </header>
      {!min && (
        <div ref={fades} className="flex min-h-0 flex-1 flex-col sm:w-71.5">
          <div className="relative flex min-h-0 flex-1 flex-col">
            <Ideas then={then} />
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

const ENTRY = "entry relative rounded-md hover:bg-sidebar-accent has-data-popup-open:bg-sidebar-accent"
/** Takes an idea away, from its row. */
function Bin({ id, name, folder, inner }: { id: string; name: string; folder?: string | false | null; /** The arrow of the row is at its right. */ inner?: boolean }) {
  const { job, share, idea } = useNow(), phone = isPhone()
  return <Ends name={`Delete ${name}`} tip="Delete" offset={6} icon={Trash2} side={phone ? "bottom" : "right"} align={phone ? "end" : "start"} sideOffset={phone ? 4 : 16}
    className={cn("bin absolute top-0.5 end-0.5 size-7 hover:bg-transparent hover:text-destructive aria-expanded:bg-transparent aria-expanded:text-destructive dark:hover:bg-transparent", inner && "end-7")}
    ask={<>Delete <bdi>{name}</bdi>?</>} lines={["It cannot be brought back.", folder && "Its project stays as it is.", job?.idea.id === id && "The AI stops too.", idea?.id === id && share?.open && "The link you shared ends."]} does="Delete" onSure={() => void forget(id)} />
}

/** The idea one is at, which opens the list of the others below it: who works on one is not shown the rest. Without an idea all of them are there. */
function Ideas({ then }: { then: (go: () => void) => () => void }) {
  const { rows, idea } = useNow(), [had] = useState(() => new Set(rows?.map((r) => r.id))), [all, setAll] = useState(false), others = rows?.filter((r) => r.id !== idea?.id) ?? [], more = all && others.length > 0
  // Another one was opened: that is all one wanted from the list.
  useEffect(() => setAll(false), [idea?.id])
  const list = (
    <div className={cn(SCROLLS, idea && "max-h-[40dvh] pb-2")}>{others.map(({ id, name, state, fills, proven, folder }) => {
      const Sign = OF_STATE[state]
      return (
        <div key={id} ref={had.has(id) ? stays : arrives} className={ENTRY}>
          <button type="button" onClick={then(() => void show(id))} className={ROW}>
            <Flower fills={fills} /><span className={NAME}><bdi key={name} ref={swaps} className="block">{name}</bdi><Home folder={folder} className="text-xs" /></span><Percent n={proven} /><Sign className="state mt-0.5 size-4 shrink-0 text-muted-foreground" /><span className="sr-only">{STATES[state]}</span>
          </button>
          <Bin id={id} name={name} folder={folder} />
        </div>
      )
    })}</div>
  )
  const folder = !idea?.map?.off && idea?.map?.folder
  if (!idea) return (
    <nav key="all" ref={swaps} aria-label="Ideas" className={LIST}><div className={HEAD}><h2 className="font-medium">Ideas</h2></div>{list}</nav>
  )
  return (
    <nav key="one" ref={swaps} aria-label="Ideas" className="shrink-0 pt-2">
      <div className="px-2 pb-2">
        <div className={ENTRY}>
          <button type="button" aria-expanded={more} disabled={!others.length} onClick={() => setAll(!all)} className={cn(ROW, "font-medium enabled:aria-expanded:bg-sidebar-accent disabled:hover:bg-transparent")}>
            <Flower fills={fills(idea.versions.find((v) => v.id === idea.current)?.sheet)} /><span className={cn(NAME, "pe-7")}><bdi key={idea.name} ref={swaps} className="block">{idea.name}</bdi><Home folder={folder} className="text-xs" /></span>
            {others.length > 0 && <><span className="sr-only">, the other ideas</span><ChevronDown className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-300 ease-spring motion-reduce:transition-none", more && "rotate-180")} /></>}
          </button>
          <Bin id={idea.id} name={idea.name} folder={folder} inner={others.length > 0} />
        </div>
      </div>
      <Fold open={more}>{list}</Fold>
    </nav>
  )
}
