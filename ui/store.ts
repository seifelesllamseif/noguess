import { useState, useSyncExternalStore } from "react"
import type { Idea, Part, State, Version } from "@/lib/idea.ts"
import type { Row } from "@/lib/store.ts"
import { tell } from "@/ui/alerts"

/** What the AI can be at, in the words the page shows meanwhile, and what is there after it. */
const WORK = {
  read: ["Finding the guesses", "The guesses are marked"],
  say: ["Working it in", "A new version is ready"],
  ask: ["Finding the questions that matter", "Has questions for you"],
  answer: ["Working your answers in", "A new version is ready"],
  turn: ["Finding directions", "Found other directions"],
  take: ["Turning that way", "A new version is ready"],
  look: ["Searching the web", "The web search is done"],
  use: ["Working it in", "A new version is ready"],
} as const
export type Work = keyof typeof WORK
export const doing = (what: Work) => WORK[what][0]
/** Those whose result is a version of its own. */
export const grows = (what?: Work) => what === "say" || what === "answer" || what === "take" || what === "use"

export interface Job { what: Work; since: number; idea: { id: string; name: string }; v: number; /** Which direction. */ n?: number }
export type Card = "change" | "questions" | "found"
export type Tab = "idea" | "compare" | "parts" | "next" | "ways" | "web" | "words"
interface Now {
  rows: Row[] | null
  /** None while a new one is being written. */
  idea: Idea | null
  job: Job | null
  /** One at a time above the toolbar. */
  card: Card | null
  wrong: { why: string; again?: () => void } | null
  /** Done for an idea that is not on the screen. */
  news: { id: string; name: string; what: string } | null
  /** The part of the idea its card shows, in place of the text. */
  part: Part | null
  /** What the dialog shows of the version the person is at. */
  tab: Tab | null
  building: boolean
  /** Where the person came from as they went back, to go on to again. */
  ahead: number[]
  /** The version that was just made: what is new in it is marked for a moment. */
  fresh: number | null
  /** Another one for each idea that is opened; one that is started goes on in the card it was written in. */
  scene: number
}
let now: Now = { rows: null, idea: null, job: null, card: null, wrong: null, news: null, part: null, tab: null, building: false, ahead: [], fresh: null, scene: 0 }
const listeners = new Set<() => void>()
export const set = (next: Partial<Now>) => { now = { ...now, ...next }; listeners.forEach((l) => l()) }
export const useNow = () => useSyncExternalStore((l) => (listeners.add(l), () => { listeners.delete(l) }), () => now)
export const current = (idea = now.idea) => idea?.versions.find((v) => v.id === idea.current)

const GONE = "noguess does not answer. Is it still running in the terminal? What you wrote is kept."
async function call<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const said: { data: T; error?: string } = await fetch(path, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal })
    .then((r) => r.json()).catch((e) => { throw signal?.aborted ? e : new Error(GONE) })
  if (said.error) throw new Error(said.error)
  return said.data
}
/** Newest first as the page opens. From then on each keeps its place, and a new one comes in above. */
const refresh = () => call<Row[]>("/api/ideas").then((rows) => {
  const at = (r: Row) => now.rows?.findIndex((x) => x.id === r.id) ?? -1
  set({ rows: rows.toSorted((a, b) => at(a) - at(b)) })
}, () => {})

const LAST = "noguess-last"
const CLEAN = { card: null, wrong: null, part: null, tab: null, building: false, ahead: [], fresh: null }
function open(idea: Idea | null, scene = now.scene + 1) {
  set({ idea, scene, ...CLEAN, news: now.news?.id === idea?.id ? null : now.news })
  history.replaceState(null, "", idea ? "#" + idea.id : location.pathname)
  if (idea) localStorage.setItem(LAST, idea.id)
}
export const show = (id: string | null) => id ? call<Idea>("/api/ideas/" + id).then((idea) => open(idea), (e: Error) => set({ wrong: { why: e.message } })) : open(null)

/** The idea the link names, else the last one looked at, else the newest. */
export async function load() {
  await refresh()
  const has = (id: string | null) => now.rows?.find((r) => r.id === id)?.id
  const id = has(location.hash.slice(1)) ?? has(localStorage.getItem(LAST)) ?? now.rows?.[0]?.id
  if (id) await show(id)
}
addEventListener("hashchange", () => { const id = location.hash.slice(1); if (id && id !== now.idea?.id) void show(id) })

export async function begin(said: string) {
  open(await call<Idea>("/api/ideas", { said }), now.scene)
  void refresh()
  void run("read")
}

let stopping: AbortController | null = null
export const stop = () => stopping?.abort()
const leaving = (e: BeforeUnloadEvent) => e.preventDefault()

/** Has the AI do something with the version the person is at, one thing at a time. Says whether it worked. */
export async function run(what: Work, more: { n?: number } & Record<string, unknown> = {}, on = now.idea, v = on?.current): Promise<boolean> {
  if (!on || !v || now.job) return false
  const mine = stopping = new AbortController(), again = () => void run(what, more, on, v)
  set({ job: { what, since: Date.now(), idea: on, v, n: more.n }, card: null, wrong: null, news: null, tab: null })
  addEventListener("beforeunload", leaving) // a page that goes away takes the work with it
  try {
    const idea = await call<Idea>(`/api/ideas/${on.id}`, { do: what, v, ...more }, mine.signal)
    if (now.idea?.id === on.id) set({ job: null, idea, card: what === "ask" ? "questions" : what === "look" ? "found" : null, ...(grows(what) && { part: null, ahead: [], fresh: idea.current }) })
    else set({ job: null, news: { id: on.id, name: idea.name, what: WORK[what][1] } })
    tell(what === "ask" ? "asks" : "done", idea.name, WORK[what][1])
    void refresh()
    return true
  } catch (e) {
    set({ job: null, ...(!mine.signal.aborted && { wrong: { why: (e as Error).message, again } }) })
    if (!mine.signal.aborted) tell("failed", on.name, (e as Error).message)
    return false
  } finally { removeEventListener("beforeunload", leaving) }
}

/** What needs no AI, and can happen while it works. */
export async function quick(what: "go" | "state" | "confirm" | "close" | "hand", more: Record<string, unknown> = {}, v = now.idea!.current): Promise<void> {
  const on = now.idea!, idea = await call<Idea>(`/api/ideas/${on.id}`, { do: what, v, ...more })
  // An answer that was overtaken: by a new version, or by the next click.
  if (now.idea?.id === on.id && idea.versions.length >= now.idea.versions.length) set({ idea: { ...idea, current: now.idea.current } })
  void refresh()
}
const failed = (e: Error) => set({ wrong: { why: e.message } })

export function go(id: number, ahead: number[] = []) {
  if (!now.idea || id === now.idea.current) return
  set({ idea: { ...now.idea, current: id }, card: null, part: null, ahead, fresh: null })
  void quick("go", {}, id).catch(failed)
}
export const setState = (state: State) => void quick("state", { state }).catch(failed)

/** The version this one grew out of, and the one to go on to. */
export function around({ idea, ahead }: Now): { back?: Version; on?: Version } {
  const v = current(idea), find = (id?: number | null) => idea?.versions.find((x) => x.id === id)
  return { back: find(v?.parent), on: find(ahead.at(-1)) ?? idea?.versions.findLast((x) => x.parent === v?.id) }
}
export const back = () => { const to = around(now).back; if (to) go(to.id, [...now.ahead, now.idea!.current]) }
export const forth = () => { const to = around(now).on; if (to) go(to.id, now.ahead.slice(0, -1)) }

/** What someone writes or picks lives through a reload, and is theirs until it was used. */
export function useKept<T>(name: string, first: T) {
  const key = "noguess-" + name
  const [kept, setKept] = useState<T>(() => { try { return JSON.parse(sessionStorage.getItem(key)!) ?? first } catch { return first } })
  return [kept, (next: T | null) => { if (next === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, JSON.stringify(next)); setKept(next ?? first) }] as const
}
