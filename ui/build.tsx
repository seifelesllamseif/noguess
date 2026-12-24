import { useEffect, useRef, useState } from "react"
import { ChevronDown, LoaderCircle } from "lucide-react"
import { since, version, type Home, type Idea, type Version } from "@/lib/idea.ts"
import type { Spot } from "@/lib/handover.ts"
import { Typed, Wrong } from "@/ui/ask"
import { Become } from "@/ui/film/become"
import { Nomiss, Petal } from "@/ui/flower"
import { Download, Folder } from "@/ui/icons"
import { fades, grows, swaps } from "@/ui/motion"
import { Button } from "@/ui/parts/button"
import { Dialog, DialogContent, DialogTitle } from "@/ui/parts/dialog"
import { choose, current, install, openNomiss, quick, set, useNow } from "@/ui/store"
import { guesses } from "@/ui/version"

/** How many steps of its project's map a version changes. */
function changed(idea: Idea, v: Version, { v: had }: Home) {
  const was = version(idea, had), { fresh, gone } = since(was, v)
  return new Set([...fresh, ...gone].map((p) => p.part).concat(was.text === v.text ? [] : "what")).size
}

/** Hands the version the person is at over to nomiss, and goes there. */
export function Build() {
  const { building, idea } = useNow(), v = current(idea), last = useRef(building)
  // What it showed stays while it closes.
  if (building) last.current = building
  return (
    <Dialog open={!!building && !!v} onOpenChange={(open) => !open && set({ building: null })}>
      <DialogContent aria-describedby={undefined} className="block rounded-2xl p-0 sm:max-w-md">{idea && v && last.current && <div ref={grows} className="relative overflow-clip rounded-2xl"><Steps idea={idea} v={v} spot={last.current} /></div>}</DialogContent>
    </Dialog>
  )
}

const Turning = () => <LoaderCircle className="animate-spin motion-reduce:animate-none" />

function Steps({ idea, v, spot }: { idea: Idea; v: Version; spot: Spot }) {
  // What it was as this opened: handing it over makes it the project of this idea.
  const [was] = useState(idea.map), [{ folder, there }, setTo] = useState(spot), [types, setTypes] = useState(false)
  const [at, setAt] = useState<"ask" | "choosing" | "busy" | "done">("ask"), [why, setWhy] = useState(""), gone = useRef(new AbortController())
  // The folder window closes with this one.
  useEffect(() => { gone.current = new AbortController(); return () => gone.current.abort() }, [])
  const open = guesses(v), name = folder.split(/[\\/]/).at(-1)!, inside = folder.slice(0, -name.length - 1) || "~"
  const home = !!was && was.folder === folder && there, [steps] = useState(() => was ? changed(idea, v, was) : 0)
  const failed = (e: Error) => { if (!gone.current.signal.aborted) { setWhy(e.message); setAt("ask") } }
  const pick = () => {
    setAt("choosing"); setWhy("")
    choose(gone.current.signal, idea.id).then((got) => { if (!got) { setTypes(true); setTo({ folder, there: true }) } else if (got.folder) setTo(got); setAt("ask") }, failed)
  }
  const hand = () => { setAt("busy"); setWhy(""); quick("hand", { folder: folder.trim() }).then(() => setAt("done"), failed) }
  if (at === "done") return (
    <div key="done" ref={swaps} className="grid gap-5 p-5 pt-0">
      <DialogTitle className="sr-only">Handed over to nomiss</DialogTitle>
      <Become />
      <p className="flex justify-center gap-1 text-[15px] leading-6 whitespace-nowrap">{was ? "Now a task in" : "Its map is in"}<bdi className="truncate font-medium">{name}</bdi></p>
      <Open className="mx-auto" />
    </div>
  )
  return (
    <form key="ask" ref={swaps} onSubmit={(e) => { e.preventDefault(); if (folder.trim() && at === "ask") hand() }} className="grid gap-4 p-5">
      <DialogTitle className="pe-8 text-lg leading-7 font-semibold whitespace-nowrap max-[374px]:text-base">{!was ? `Build version ${v.id} with nomiss` : home && !steps ? `Version ${v.id} is in its map` : `Hand version ${v.id} back`}</DialogTitle>
      {types ? <Typed focus value={folder} onChange={(to) => setTo({ folder: to, there: true })} />
        : <button type="button" disabled={home || at !== "ask"} onClick={pick} className="group flex items-center gap-3 rounded-xl border bg-muted/50 py-2.5 ps-3 pe-3.5 text-start outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 enabled:hover:bg-muted">
          <span className="grid size-6 shrink-0 place-items-center">{was ? <Nomiss /> : <Folder className="size-4.5" />}</span>
          <span className="relative min-w-0 flex-1"><span key={folder} ref={swaps} className="grid grid-cols-1">
            <bdi className="truncate font-medium">{name}</bdi><span className="truncate text-[13px] leading-5 text-muted-foreground">{there ? "In " : was?.folder === folder ? "Gone from " : "New folder in "}<bdi>{inside}</bdi></span>
          </span></span>
          {!home && <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground transition-colors group-hover:text-foreground [&_svg]:size-4">{at === "choosing" && <Turning />}<span className="max-[374px]:sr-only">Choose…</span>{at !== "choosing" && <ChevronDown className="min-[375px]:hidden" />}</span>}
        </button>}
      <div className="-mx-2 empty:hidden"><Wrong>{why}</Wrong></div>
      {home && !steps ? <Open className="ms-auto" /> : (
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 whitespace-nowrap text-muted-foreground">{was ? steps > 0 && `Adds to ${steps} ${steps === 1 ? "step" : "steps"}` : open > 0 && <><Petal fill={0} className="size-3.5 text-foreground" />{`With ${open} ${open === 1 ? "guess" : "guesses"}`}</>}</span>
          <Button type="submit" size="lg" disabled={!folder.trim() || at !== "ask" || !there && was?.folder === folder} className="px-4">{at === "busy" && <Turning />}Hand over</Button>
        </div>
      )}
    </form>
  )
}

/** Opens nomiss on the project of this idea, in a tab of its own. Where there is no nomiss yet, it puts it here first. */
function Open({ className }: { className: string }) {
  const [at, setAt] = useState<"open" | "opening" | "missing" | "coming">("open"), [why, setWhy] = useState(""), needs = at === "missing" || at === "coming"
  const go = () => {
    setWhy("")
    setAt(needs ? "coming" : "opening")
    // A browser opens a page only right after a press, and that one was for something else.
    void (needs ? install().then(() => setAt("open")) : openNomiss().then((there) => there ? set({ building: null }) : setAt("missing"))).catch((e: Error) => { setWhy(e.message); setAt(needs ? "missing" : "open") })
  }
  return (
    <div className="grid gap-3">
      {needs && <p ref={fades} className="text-center text-muted-foreground">nomiss is not on this computer yet</p>}
      <Wrong>{why}</Wrong>
      <Button type="button" size="lg" disabled={at === "opening" || at === "coming"} onClick={go} className={`w-fit px-4 ${needs ? "mx-auto" : className}`}>{at === "opening" || at === "coming" ? <Turning /> : needs ? <Download /> : <Nomiss />}{at === "coming" ? "Installing it" : needs ? "Install it" : "Open in nomiss"}</Button>
    </div>
  )
}
