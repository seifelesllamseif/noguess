import { useEffect, useRef, useState } from "react"
import type { Person } from "@/idea"
import { Check, ChevronDown } from "lucide-react"
import { cn } from "cn"
import { Wrong } from "@/ask"
import { Face } from "@/avatar"
import { Bloom, breathing } from "@/bloom"
import { Globe, Invite, Link, Trash2 } from "@/icons"
import { fades, swaps, unfolds } from "@/motion"
import { Button } from "@/parts/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/parts/popover"
import { allow, invite, remove, useNow } from "@/store"
import { Swap } from "@/swap"
import { Tip } from "@/tip"

// Who else may see this idea: whoever has its link. They say themselves who they are, on the invitation it opens (door.tsx).

/** What someone may do. It opens below whom it is about, in the panel: nothing covers who has access. */
function Choices({ name, answers, onChange, onRemove }: { name: string; answers: boolean; onChange: (answers: boolean) => void; onRemove: () => void }) {
  const row = "flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-[13px] whitespace-nowrap outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
  return (
    <div ref={unfolds} role="group" aria-label={`What ${name} may do`} className="my-1 flex gap-1 rounded-lg bg-muted/60 p-1">
      {([true, false] as const).map((may) => <button key={String(may)} type="button" aria-pressed={answers === may} onClick={() => onChange(may)} className={cn(row, answers !== may && "text-muted-foreground")}>{answers === may && <Check className="size-3.5 shrink-0" />}{may ? "Can answer" : "Can view"}</button>)}
      <button type="button" onClick={onRemove} className={cn(row, "text-destructive")}><Trash2 className="size-3.5! shrink-0" />Remove</button>
    </div>
  )
}

/** In the bar: who is here from elsewhere, and the way to let someone in. */
export function Share({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const here = useNow().share?.people.filter((p) => p.here) ?? []
  return (
    <Popover open={open} onOpenChange={onOpen}>
      {here.length > 0 && <span ref={fades} className="flex -space-x-1.5 px-1 max-sm:hidden">{here.slice(0, 3).map((p) => <Tip key={p.name} label={`${p.name} is here`} side="bottom"><span className="lands rounded-full ring-2 ring-sidebar"><Face name={p.name} face={p.face} /></span></Tip>)}</span>}
      <PopoverTrigger render={<Button variant="secondary" aria-label="Share" className="ms-1 max-sm:ms-0 max-sm:w-8 max-sm:bg-transparent max-sm:px-0" />}><Invite /><span className="max-sm:sr-only">Share</span></PopoverTrigger>
      <PopoverContent side="bottom" align="end" sideOffset={8} anchor={() => document.querySelector("main ~ header")} aria-label="Share" className="max-h-(--available-height) w-[21rem] max-w-[calc(100vw-1.5rem)] gap-0 overflow-y-auto overscroll-contain rounded-xl p-2"><Invitation /></PopoverContent>
    </Popover>
  )
}

/** The links of this page's time, by idea, so that one can be copied the moment it is asked for. */
const links = new Map<string, string>()
/** Those that are being made, which takes up to two minutes and goes on when the panel closes. */
const making = new Map<string, Promise<string>>()

/** The invitation as one gives it: a press copies its link, and its flower is open for as long as that lets someone in. Below it, who that is. */
function Invitation() {
  const { idea, share } = useNow(), { people = [], link = null, open = false, until } = share ?? {}, id = idea!.id
  const [at, setAt] = useState<"coming" | "copied" | null>(null), [long, setLong] = useState(false), [why, setWhy] = useState(""), there = useRef(false)
  /** Whose rights are open below them. Whoever has the link has no name. */
  const [choosing, setChoosing] = useState<string | null>(null)
  const failed = (e: Error) => { setAt(null); setWhy(e.message) }
  const copy = async () => {
    if (at === "coming") return
    setWhy("")
    const late = setTimeout(() => setLong(true), 4000)
    try {
      if (making.has(id) || !link || link.fresh || !open || !links.has(id)) {
        setAt("coming")
        making.set(id, making.get(id) ?? invite(link?.answers ?? true).finally(() => making.delete(id)))
        links.set(id, await making.get(id)!)
      }
    } catch (e) { return failed(e as Error) } finally { clearTimeout(late); setLong(false) }
    // They closed the panel, and may have copied something else since.
    if (!there.current) return
    // Safari copies only right after a press: the next one finds the link here.
    await navigator.clipboard.writeText(links.get(id)!).then(() => { setAt("copied"); setTimeout(() => setAt(null), 1500) }, () => failed(new Error("Press it once more to copy")))
  }
  useEffect(() => { there.current = true; if (making.has(id)) void copy(); return () => { there.current = false } }, [])
  const all: Person[] = link ? [{ name: "", answers: link.answers, here: false }, ...people] : []
  const line = long ? "About two minutes" : link && until ? `Until ${new Date(until).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : idea!.name
  const says = at === "coming" ? "Making the link" : at === "copied" ? "Copied" : link && (link.fresh || !open) ? "Copy new link" : "Copy link"
  return (
    <div ref={unfolds} className="[--behind:var(--card)]">
      <button type="button" onClick={() => void copy()} className="tag ticket dark w-full bg-background text-start text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring">
        <Bloom name={idea!.name} size={60} want={() => at === "coming" ? breathing() : link && open ? 1 : 0} />
        <span className="grid min-w-0 flex-1 grid-cols-1">
          <bdi key={line} ref={swaps} className="max-w-full justify-self-start truncate text-[13px] leading-5 text-muted-foreground">{line}</bdi>
          <span key={says} ref={swaps} className={cn("w-fit text-[17px] leading-6 font-semibold tracking-tight whitespace-nowrap", at === "coming" && "shimmer")}>{says}</span>
        </span>
        <Swap on={at === "copied"} from={<Link className="size-5!" />} to={<Check className="size-5" />} />
      </button>
      <p role="status" className="sr-only">{at === "copied" && "Copied"}</p>
      {why && <div ref={unfolds}><Wrong>{why}</Wrong></div>}
      {all.length > 0 && (
        <ul ref={unfolds} aria-label="Who has access" className="mt-1.5">
          {all.map(({ name, face, answers, here }) => {
            const who = name || "Anyone with the link", may = answers ? "Can answer" : "Can view", chosen = choosing === name
            return (
              <li key={name} ref={unfolds}>
                <div className="flex h-10 items-center gap-1.5 ps-1">
                  {name ? <Face name={name} face={face} /> : <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted"><Globe className="size-3.5!" /></span>}
                  <span className="flex min-w-0 flex-1 items-baseline gap-2"><bdi className="truncate max-[374px]:text-[13px]">{who}</bdi>{here && <span className="text-xs text-muted-foreground">Here</span>}</span>
                  <Button type="button" variant="ghost" size="sm" aria-expanded={chosen} aria-label={`${who}: ${may}`} onClick={() => setChoosing(chosen ? null : name)} className="shrink-0 gap-1 px-2 font-normal text-muted-foreground">{may}<ChevronDown className={cn("transition-[rotate] duration-200 ease-spring motion-reduce:transition-none", chosen && "rotate-180")} /></Button>
                </div>
                {chosen && <Choices name={who} answers={answers} onChange={(may) => { setChoosing(null); void allow(may, name).catch(failed) }} onRemove={() => { setChoosing(null); void remove(name).catch(failed) }} />}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
