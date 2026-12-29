import { useEffect, useLayoutEffect, useRef } from "react"
import { LOOKS } from "@/acts"
import { finds } from "@/idea"
import { ALL, isAsk, some } from "@/next"
import { lives, mascot, type Mood } from "@/mascot"
import { usePrefs } from "@/prefs"
import { current, knows, learns, useLive, useNow } from "@/store"

/** Where he lives, in a drawing: a unit of it is half as wide as he is. He goes along where that is another place. */
export function Home({ at }: { at?: string }) {
  const ref = useRef<SVGGElement>(null), { mascot: kind } = usePrefs()
  useLayoutEffect(() => { if (kind !== "off") mascot.looks(kind) }, [kind])
  useLayoutEffect(() => lives(ref.current!), [])
  return <g ref={ref} style={{ transform: at }} className="lives" />
}

const oval = (x: number, y: number, wide: number, tall = wide) => `M${x - wide} ${y}a${wide} ${tall} 0 1 0 ${2 * wide} 0a${wide} ${tall} 0 1 0 ${-2 * wide} 0Z`
const Sign = ({ d, className }: { d: string; className?: string }) => <svg aria-hidden viewBox="-1.3 -1.2 2.6 2.6" className={className} fill="currentColor" fillRule="evenodd"><path d={d} /></svg>
/** What he can be, each as a sign. */
export const Cat = ({ className }: { className?: string }) => <Sign className={className} d={LOOKS.cat[0] + oval(-0.4, 0.22, 0.14, 0.22) + oval(0.4, 0.22, 0.14, 0.22)} />
export const Dot = () => <Sign d={oval(0, 0.1, 1) + oval(-0.38, -0.05, 0.15, 0.28) + oval(0.38, -0.05, 0.15, 0.28) + "M-.36 .46Q0 .98 .36 .46Q0 .66-.36 .46Z"} />
export const Plain = () => <Sign d={oval(0, 0.1, 0.55)} />

/** He does what the AI does, and is glad about all that comes of it. Apart from all else: what the AI does changes many times a second. */
export function Company() {
  const { idea, job, wrong, share, step, pdf } = useNow(), { searched, at, text, names } = useLive(), v = current(idea)
  const mood: Mood = wrong ? "oops" : pdf === "making" ? "write" : !job || job.idea.id !== idea?.id ? "rest"
    : at || text || names.length ? job.what === "read" ? "read" : "write"
    : !searched.length ? "think" : searched.every((s) => s.pages) ? "read" : "search"
  useEffect(() => mascot.be(mood), [mood])
  // One more version, or more to read for this one: whatever the idea is, that it goes on is good.
  const was = useRef({ idea: idea?.id, v: v?.id, versions: 0, web: v?.research })
  useEffect(() => {
    const had = was.current, now = { idea: idea?.id, v: v?.id, versions: idea?.versions.length ?? 0, web: v?.research }
    was.current = now
    if (had.idea !== now.idea || !had.versions) return
    // The score says for itself what is there.
    if (now.versions > had.versions) mascot.does("glad", step === ALL ? undefined : `Version ${v!.id} is here`)
    else if (now.v === had.v && now.web !== had.web && JSON.stringify(now.web) !== JSON.stringify(had.web)) { const n = finds(now.web).length; mascot.does(n ? "glad" : "oops", n ? `Found ${some(n, "thing")}` : "Nothing there") }
  }, [idea])
  // The first question of all is shown to them: from then on they know where to look.
  const asks = isAsk(step)
  useEffect(() => {
    if (!asks || knows("answer")) return
    // Once it is where it will be.
    const t = setTimeout(() => { learns("answer"); mascot.does("points", undefined, document.querySelector(".node [role=group] h2") ?? undefined) }, 500)
    return () => { clearTimeout(t); mascot.returns() }
  }, [asks])
  // Someone who was let in is there.
  const here = share?.people.filter((p) => p.here).map((p) => p.name).join("\n") ?? "", came = useRef<string | null>(null)
  useEffect(() => {
    const had = came.current
    came.current = here
    const one = had === null ? undefined : here.split("\n").find((name) => name && !had.split("\n").includes(name))
    if (one) mascot.does("hello", `${one} is here`)
  }, [here])
  return null
}
