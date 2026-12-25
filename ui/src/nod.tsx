import { useEffect, useLayoutEffect, useRef } from "react"
import { LOOKS } from "@/acts"
import { FOUND, WORK, finds, some } from "@/next"
import { lives, mascot, type Mood } from "@/mascot"
import { usePrefs } from "@/prefs"
import { current, useLive, useNow } from "@/store"

/** Where he lives, in a drawing: a unit of it is half as wide as he is. */
export function Home({ at }: { at?: string }) {
  const ref = useRef<SVGGElement>(null), { mascot: kind } = usePrefs()
  useLayoutEffect(() => { if (kind !== "off") mascot.looks(kind) }, [kind])
  useLayoutEffect(() => lives(ref.current!), [])
  return <g ref={ref} transform={at} />
}

const oval = (x: number, y: number, wide: number, tall = wide) => `M${x - wide} ${y}a${wide} ${tall} 0 1 0 ${2 * wide} 0a${wide} ${tall} 0 1 0 ${-2 * wide} 0Z`
const Sign = ({ d }: { d: string }) => <svg aria-hidden viewBox="-1.3 -1.2 2.6 2.6" fill="currentColor" fillRule="evenodd"><path d={d} /></svg>
/** What he can be, each as a sign. */
export const Cat = () => <Sign d={LOOKS.cat[0] + oval(-0.4, 0.22, 0.14, 0.22) + oval(0.4, 0.22, 0.14, 0.22)} />
export const Dot = () => <Sign d={oval(0, 0.1, 1) + oval(-0.38, -0.05, 0.15, 0.28) + oval(0.38, -0.05, 0.15, 0.28) + "M-.36 .46Q0 .98 .36 .46Q0 .66-.36 .46Z"} />
export const Plain = () => <Sign d={oval(0, 0.1, 0.55)} />

/** He does what the AI does, and is glad about all that comes of it. Apart from all else: what the AI does changes many times a second. */
export function Company() {
  const { idea, job, wrong, share, step } = useNow(), { searched, at, text, names } = useLive(), v = current(idea)
  const mood: Mood = wrong ? "oops" : !job || job.idea.id !== idea?.id ? "rest"
    : at || text || names.length ? job.what === "read" ? "read" : "write"
    : !searched.length ? "think" : searched.every((s) => s.pages) ? "read" : "search"
  useEffect(() => mascot.be(mood), [mood])
  // One more version, more to answer or to read: whatever the idea is, that it goes on is good.
  const was = useRef({ idea: idea?.id, versions: 0, asked: v?.questions, web: v?.research })
  useEffect(() => {
    const had = was.current, now = { idea: idea?.id, versions: idea?.versions.length ?? 0, asked: v?.questions, web: v?.research }
    was.current = now
    if (had.idea !== now.idea || !had.versions) return
    if (now.versions > had.versions) mascot.does("glad", `Version ${v!.id} is here`)
    else if (now.web !== had.web && JSON.stringify(now.web) !== JSON.stringify(had.web)) mascot.does(finds(now.web) ? "glad" : "oops", finds(now.web) ? `Found ${some(finds(now.web), "thing")}` : "Nothing there")
  }, [idea])
  // The first of those to answer is shown to them: from then on they know where to look.
  const asks = !!step && step !== FOUND && step !== WORK
  useEffect(() => {
    if (!asks) return
    // Once it is where it will be.
    const t = setTimeout(() => mascot.does("points", undefined, document.querySelector(".node [role=group] h2") ?? undefined), 500)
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
