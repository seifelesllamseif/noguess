import { useEffect, useRef, useState, type ReactNode } from "react"
import { ChevronDown, LoaderCircle } from "lucide-react"
import { cn } from "cn"
import { fills, since, version, type Home, type Idea, type Spot, type Version } from "@/idea"
import { Typed, Wrong } from "@/ask"
import { FirstPage, Making } from "@/export"
import { Become } from "@/film/become"
import { Nomiss, Petal } from "@/flower"
import { Download, FileDown, FileText, Folder } from "@/icons"
import { grows, swaps } from "@/motion"
import { Button } from "@/parts/button"
import { Dialog, DialogContent, DialogTitle } from "@/parts/dialog"
import { choose, current, install, openNomiss, quick, set, useNow } from "@/store"
import { guesses } from "@/version"

/** How many steps of its project's map a version changes. */
function changed(idea: Idea, v: Version, { v: had }: Home) {
  const was = version(idea, had), { fresh, gone } = since(was, v)
  return new Set([...fresh, ...gone].map((p) => p.part).concat(was.text === v.text ? [] : "what")).size
}

/** Where the version the person is at goes from here: into a map of nomiss, or out as a document. */
export function Build({ onPdf }: { onPdf: () => void }) {
  const { building, idea } = useNow(), v = current(idea), last = useRef(building)
  // What it showed stays while it closes.
  if (building) last.current = building
  return (
    <Dialog open={!!building && !!v} onOpenChange={(open) => !open && set({ building: null })}>
      <DialogContent aria-describedby={undefined} className="block max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl p-2 sm:max-w-2xl">{idea && v && last.current && <div ref={grows} className="relative overflow-clip"><Ways idea={idea} v={v} spot={last.current} onPdf={onPdf} /></div>}</DialogContent>
    </Dialog>
  )
}

const Turning = () => <LoaderCircle className="animate-spin motion-reduce:animate-none" />

/** The map it becomes: its six parts are the first steps there, and the way goes on from them. */
const ToMap = ({ known, busy }: { known: (number | null)[]; busy: boolean }) => (
  <svg viewBox="0 0 300 136" preserveAspectRatio="xMinYMid slice" fill="none" className="tomap size-full" data-busy={busy || undefined}>{[known, [null, null, null, null, null], [null, null, null, null, null, null]].map((steps, col) => (
    <g key={col} transform={`translate(${16 + col * 122} 14)`}>
      {col > 0 && <path d="M-24 17h15m-4-3.5 4 3.5-4 3.5" />}
      <rect className="whole" width="34" height="3" rx="1.5" /><rect className="done" width={col ? 0 : (34 * known.reduce<number>((sum, f) => sum + (f ?? 0), 0)) / known.length} height="3" rx="1.5" />
      {steps.map((fill, i) => <g key={i} className="stop" style={{ "--i": col * 5 + i } as React.CSSProperties}><rect x="0.5" y={9.5 + i * 19} width="90" height="15" rx="4" /><circle cx="9.5" cy={17 + i * 19} r="3" data-fill={fill ? "" : undefined} /><path className="line" d={`M18 ${17 + i * 19}h${[44, 30, 52, 37, 26, 46][(i + col * 2) % 6]}`} /></g>)}
    </g>
  ))}</svg>
)

/** One of the two: a picture of what it becomes, which takes the room that is left, and under it the way there. */
const Way = ({ name, icon, art, children }: { name: string; icon: ReactNode; art: ReactNode; children: ReactNode }) => (
  <section aria-label={name} className="group flex min-w-0 flex-col overflow-clip rounded-xl bg-muted/50">
    <h3 className="flex h-11 shrink-0 items-center gap-2 px-3.5 font-medium [&_svg]:size-4.5">{icon}{name}</h3>
    <div aria-hidden inert className="relative min-h-38 flex-1 overflow-clip *:absolute *:inset-0">{art}</div>
    {children}
  </section>
)

function Ways({ idea, v, spot, onPdf }: { idea: Idea; v: Version; spot: Spot; onPdf: () => void }) {
  // What it was as this opened: handing it over makes it the project of this idea.
  const [was, setWas] = useState(idea.map?.off ? undefined : idea.map), [{ folder, there }, setTo] = useState(spot), [types, setTypes] = useState(false), { pdf } = useNow()
  const [at, setAt] = useState<"ask" | "choosing" | "busy" | "done">("ask"), [why, setWhy] = useState(""), gone = useRef(new AbortController())
  // The folder window closes with this one.
  useEffect(() => { gone.current = new AbortController(); return () => gone.current.abort() }, [])
  const open = guesses(v), name = folder.split(/[\\/]/).at(-1)!, inside = folder.slice(0, -name.length - 1) || "~"
  const own = !!was && was.folder === folder, home = own && there, [steps] = useState(() => was ? changed(idea, v, was) : 0), has = at === "done" || home && !steps
  const failed = (e: Error) => { if (!gone.current.signal.aborted) { setWhy(e.message); setAt("ask") } }
  const pick = () => {
    setAt("choosing"); setWhy("")
    choose(gone.current.signal, idea.id).then((got) => { if (!got) { setTypes(true); setTo({ folder, there: true }) } else if (got.folder) setTo(got); setAt("ask") }, failed)
  }
  const hand = () => { setAt("busy"); setWhy(""); quick("hand", { folder: folder.trim() }).then(() => setAt("done"), failed) }
  // Where it was stays picked: handing it over there again takes this back.
  const unlink = <Button type="button" variant="ghost" size="sm" disabled={at !== "ask"} onClick={() => { setAt("busy"); setWhy(""); quick("unlink").then(() => { setWas(undefined); setAt("ask") }, failed) }} className="text-muted-foreground">Unlink</Button>
  const project = <>
    <span className="grid size-6 shrink-0 place-items-center text-muted-foreground"><Folder className="size-4.5" /></span>
    <span className="relative min-w-0 flex-1"><span key={folder} ref={swaps} className="grid grid-cols-1">
      <bdi className="truncate font-medium">{name}</bdi><span className="truncate text-[13px] leading-5 text-muted-foreground">{there || at === "done" ? "In " : own ? "Gone from " : "New folder in "}<bdi>{inside}</bdi></span>
    </span></span>
  </>, row = "flex min-h-14 w-full items-center gap-2.5 rounded-lg border bg-popover py-2 ps-2.5 text-start"
  return (
    <div className="grid grid-cols-1 gap-2">
      <DialogTitle className="flex min-h-9 items-center justify-between gap-3 ps-2.5 pe-10 text-lg leading-7 font-semibold whitespace-nowrap max-[374px]:text-base">
        {has ? `Version ${v.id} is in its map` : was ? `Hand version ${v.id} back` : `Build version ${v.id}`}
        {open > 0 && <span className="flex items-center gap-1.5 text-[13px] font-normal text-muted-foreground max-[374px]:sr-only"><Petal fill={0} className="size-3.5 text-foreground" />{`${open} ${open === 1 ? "guess" : "guesses"}`}</span>}
      </DialogTitle>
      <div className="grid gap-2 sm:grid-cols-2">
        <Way name="With nomiss" icon={<Nomiss />} art={<div key={String(at === "done")} ref={swaps}>{at === "done" ? <Become /> : <ToMap known={fills(v.sheet)} busy={at === "busy"} />}</div>}>
          <form onSubmit={(e) => { e.preventDefault(); if (folder.trim() && at === "ask") hand() }} className="grid grid-cols-1 gap-2 p-2">
            {types && at !== "done" ? <Typed focus value={folder} onChange={(to) => setTo({ folder: to, there: true })} />
              : has || home ? <div className={cn(row, "pe-2")}>{project}{at !== "done" && unlink}</div>
              : <button type="button" disabled={at !== "ask"} onClick={pick} className={cn(row, "group/row pe-3 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 enabled:hover:border-ring/60")}>
                {project}
                <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors group-hover/row:text-foreground [&_svg]:size-4">{at === "choosing" && <Turning />}<span className="max-[374px]:sr-only">Choose…</span>{at !== "choosing" && <ChevronDown className="min-[375px]:hidden" />}</span>
              </button>}
            {has ? <Open says={at !== "done" ? "" : was ? "Now a task there" : "Its map is there"} /> : <Last says={own && !there ? unlink : was && steps > 0 && `Adds to ${steps} ${steps === 1 ? "step" : "steps"}`}>
              <Button type="submit" size="lg" disabled={!folder.trim() || at !== "ask" || own && !there} className="px-4">{at === "busy" && <Turning />}Hand over</Button>
            </Last>}
          </form>
        </Way>
        <Way name="As a PDF" icon={<FileText />} art={<div className="flex justify-center pt-2 transition-[translate] [--k:0.34] duration-300 ease-spring group-hover:-translate-y-1.5 motion-reduce:transition-none"><FirstPage idea={idea} v={v} /></div>}>
          <div className="grid p-2"><Last><Button type="button" size="lg" disabled={pdf === "making"} onClick={onPdf} className="px-4"><Making icon={<FileDown />} />Download</Button></Last></div>
        </Way>
      </div>
      <Wrong>{why}</Wrong>
    </div>
  )
}
const Last = ({ says, children }: { says?: ReactNode; children: ReactNode }) => <div className="flex min-h-9 items-center justify-between gap-3"><span className="min-w-0 truncate ps-1 text-[13px] text-muted-foreground">{says}</span>{children}</div>

/** Opens nomiss on the project of this idea, in a tab of its own. Where there is no nomiss yet, it puts it here first. */
function Open({ says }: { says: string }) {
  const [at, setAt] = useState<"open" | "opening" | "missing" | "coming">("open"), [why, setWhy] = useState(""), needs = at === "missing" || at === "coming"
  const go = () => {
    setWhy("")
    setAt(needs ? "coming" : "opening")
    // A browser opens a page only right after a press, and that one was for something else.
    void (needs ? install().then(() => setAt("open")) : openNomiss().then((there) => there ? set({ building: null }) : setAt("missing"))).catch((e: Error) => { setWhy(e.message); setAt(needs ? "missing" : "open") })
  }
  return <>
    <Last says={needs ? "Not installed yet" : <span className="max-[374px]:sr-only">{says}</span>}>
      <Button type="button" size="lg" disabled={at === "opening" || at === "coming"} onClick={go} className="px-4">{at === "opening" || at === "coming" ? <Turning /> : needs ? <Download /> : <Nomiss />}{at === "coming" ? "Installing it" : needs ? "Install it" : "Open in nomiss"}</Button>
    </Last>
    <Wrong>{why}</Wrong>
  </>
}
