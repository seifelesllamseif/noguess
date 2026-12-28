import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { Check } from "lucide-react"
import { cn } from "@/cn"
import { Search } from "@/icons"

/** The words of it as someone types them: without capitals and accents. */
const words = (said: string) => said.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[\s()]+/).filter(Boolean)
/** What is written in two ways is two to pick from, and what has two codes is one. */
const WAYS: Record<string, string[]> = { pt: ["pt-BR", "pt-PT"], zh: ["zh-Hans", "zh-Hant"], no: [] }
/** With where it is spoken behind it, so that all kinds of one stand together. */
const called = (code: string, lang: string) => new Intl.DisplayNames([lang], { type: "language", languageDisplay: "standard", fallback: "none" }).of(code)
/** All that this browser can write, by what its own people call it and by what we do, in the order of ours. */
function every() {
  const az = [..."abcdefghijklmnopqrstuvwxyz"], can = Intl.DisplayNames.supportedLocalesOf(az.flatMap((a) => az.map((b) => a + b)))
  return [...new Set(can.flatMap((code) => WAYS[code] ?? code))].flatMap((code) => { const own = called(code, code), name = called(code, "en"); return own && name ? [{ code, own, name }] : [] }).sort((a, b) => a.name.localeCompare(b.name, "en"))
}

/** Which language: each by its own name with ours under it, found by either. What nobody here knows goes by what they typed, before what is only partly that. */
export function Languages({ picked, onPick }: { picked: string[]; onPick: (lang: string) => void }) {
  const all = useMemo(every, []), [text, setText] = useState(""), typed = text.trim(), terms = words(text), list = useRef<HTMLDivElement>(null)
  const by = (how: "every" | "some") => all.filter((one) => Object.values(one).some((said) => terms[how]((term) => words(said).some((word) => word.startsWith(term)))))
  const found = by("every"), rows = found.length ? found : [{ code: typed, own: typed, name: "" }, ...by("some")], [active, setActive] = useState(() => Math.max(0, all.findIndex(({ code }) => picked.includes(code))))
  const show = (i: number) => { setActive(i); list.current!.children[i]?.scrollIntoView({ block: "nearest" }) }
  // By touch the field waits for a tap, or the keyboard would cover the list.
  const types = matchMedia("(pointer: fine)").matches
  useEffect(() => {
    const around = list.current!.closest<HTMLElement>("[role=dialog]")
    show(active); if (!types) list.current!.focus()
    // Who was in it is in the window still: Safari and Firefox leave them nowhere.
    return () => { if (document.activeElement === document.body) around?.focus() }
  }, [])
  const keys = (e: KeyboardEvent) => {
    const across = getComputedStyle(list.current!).gridTemplateColumns.split(" ").length
    const step = { ArrowDown: across, ArrowUp: -across, ...(!text && { ArrowRight: 1, ArrowLeft: -1 }) }[e.key]
    if (e.key === "Enter") { e.preventDefault(); onPick(rows[active].code) }
    else if (step) { e.preventDefault(); if (rows[active + step]) show(active + step) }
  }
  return (
    <div onKeyDown={keys} className="flex h-full flex-col">
      <label className="flex shrink-0 cursor-text items-center gap-2.5 border-b px-4">
        <Search className="size-4.5 shrink-0 text-muted-foreground" />
        <input value={text} maxLength={60} onChange={(e) => { setText(e.target.value); show(0) }} autoFocus={types} dir="auto" autoComplete="off" spellCheck={false}
          role="combobox" aria-expanded aria-controls="languages" aria-activedescendant={`language-${active}`} aria-label="Which language?" placeholder="Which language?" className="h-12 w-full min-w-0 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground" />
      </label>
      <div ref={list} id="languages" role="listbox" tabIndex={-1} aria-label="Languages" className="grid min-h-0 flex-1 auto-rows-min grid-cols-1 content-start gap-0.5 overflow-y-auto overscroll-contain p-2 outline-none min-[24rem]:grid-cols-2 sm:grid-cols-3">
        {rows.map(({ code, own, name }, i) => (
          <button key={code} id={`language-${i}`} type="button" role="option" aria-selected={i === active} tabIndex={-1} onPointerMove={() => setActive(i)} onClick={() => onPick(code)} className={cn("flex min-h-13 min-w-0 items-center gap-2 rounded-lg px-3 py-1.5 text-start transition-colors", i === active && "bg-accent")}>
            <span className="grid min-w-0 flex-1"><bdi lang={code} className="text-left text-[15px] leading-6 font-medium wrap-anywhere text-foreground first-letter:uppercase">{own}</bdi>{name && name.toLowerCase() !== own.toLowerCase() && <span className="truncate text-xs leading-4 text-muted-foreground">{name}</span>}</span>
            {picked.includes(code) && <Check className="size-4 shrink-0 text-foreground" />}
          </button>
        ))}
      </div>
    </div>
  )
}
