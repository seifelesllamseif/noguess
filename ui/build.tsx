import { useState } from "react"
import { Check } from "lucide-react"
import type { Idea, Version } from "@/lib/idea.ts"
import { Wrong } from "@/ui/ask"
import { Become } from "@/ui/film/become"
import { Copy } from "@/ui/icons"
import { grows, swaps } from "@/ui/motion"
import { Button } from "@/ui/parts/button"
import { Dialog, DialogContent, DialogTitle } from "@/ui/parts/dialog"
import { current, quick, set, useNow } from "@/ui/store"
import { Swap } from "@/ui/swap"
import { guesses } from "@/ui/version"

const slug = (name: string) => name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "my-idea"
/** As a shell takes it: what it could read as something else is quoted, but not the ~ at its start. */
const quoted = (path: string) => { const [, home, rest] = /^(~\/?)?(.*)$/.exec(path)!; return (home ?? "") + (/^[\w./-]*$/.test(rest) ? rest : `'${rest.replaceAll("'", "'\\''")}'`) }

/** Hands the version the person is at over to nomiss: where to, and then what to run there. */
export function Build() {
  const { building, idea } = useNow(), v = current(idea)
  return (
    <Dialog open={building && !!v} onOpenChange={(open) => !open && set({ building: false })}>
      <DialogContent aria-describedby={undefined} className="block rounded-2xl p-0 sm:max-w-md">{idea && v && <div ref={grows} className="overflow-clip"><Steps idea={idea} v={v} /></div>}</DialogContent>
    </Dialog>
  )
}

function Steps({ idea, v }: { idea: Idea; v: Version }) {
  const [folder, setFolder] = useState("~/" + slug(idea.name)), [why, setWhy] = useState(""), [at, setAt] = useState<"ask" | "busy" | "done">("ask"), [copied, setCopied] = useState(false)
  const open = guesses(v), to = folder.trim(), command = `cd ${quoted(to)} && nomiss init && nomiss serve`
  const hand = () => { setAt("busy"); setWhy(""); quick("hand", { folder: to }).then(() => setAt("done"), (e: Error) => { setWhy(e.message); setAt("ask") }) }
  if (at === "done") return (
    <div key="done" ref={swaps} className="grid gap-4 p-5 pt-0">
      <DialogTitle className="sr-only">Handed over to nomiss</DialogTitle>
      <Become />
      <p className="text-center text-[15px] leading-6 text-pretty wrap-anywhere">The map is in <span className="font-medium">{to.replace(/\/$/, "")}/map</span></p>
      <div className="flex items-center gap-2 rounded-lg bg-muted py-2 ps-3 pe-2">
        <code className="min-w-0 flex-1 text-[13px] leading-5 wrap-anywhere select-text">{command}</code>
        <Button variant="ghost" size="icon-sm" aria-label="Copy the command" onClick={() => void navigator.clipboard.writeText(command).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1400) }, () => {})}><Swap on={copied} from={<Copy />} to={<Check />} /></Button>
      </div>
    </div>
  )
  return (
    <form key="ask" ref={swaps} onSubmit={(e) => { e.preventDefault(); if (to && at === "ask") hand() }} className="grid gap-4 p-5">
      <DialogTitle className="pe-8 text-lg leading-7 font-semibold text-pretty">Build version {v.id} with nomiss</DialogTitle>
      <label className="grid gap-1.5"><span className="text-muted-foreground">Folder of the project</span>
        <input value={folder} onChange={(e) => setFolder(e.target.value)} spellCheck={false} autoCapitalize="off" autoComplete="off" className="h-10 w-full min-w-0 rounded-lg border bg-transparent px-3 text-[15px] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30" />
      </label>
      <div className="-mx-2 empty:hidden"><Wrong>{why}</Wrong></div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-muted-foreground">{open > 0 && `${open} ${open === 1 ? "guess goes" : "guesses go"} along, marked as ${open === 1 ? "one" : "guesses"}`}</span>
        <Button type="submit" size="lg" disabled={!to || at === "busy" || !v.sheet} className="px-4">Hand over</Button>
      </div>
    </form>
  )
}
