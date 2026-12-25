import { useEffect, useLayoutEffect, useRef } from "react"
import { FOUND, WORK, finds, some } from "@/next"
import { lives, mascot, type Mood } from "@/mascot"
import { current, useLive, useNow } from "@/store"

/** Where he lives, in a drawing: a unit of it is half as wide as he is. */
export function Home({ at }: { at?: string }) {
  const ref = useRef<SVGGElement>(null)
  useLayoutEffect(() => lives(ref.current!), [])
  return <g ref={ref} transform={at} />
}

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
