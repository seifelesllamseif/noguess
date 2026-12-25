import { useState, useSyncExternalStore } from "react"
import { version, type Around, type Idea, type Live, type Part, type Project, type Row, type Spot, type State, type Version, type Visit } from "@/idea"
import { called, code, missing } from "@/words"
import { tell } from "@/alerts"
import { play } from "@/sound"
import type { Kept } from "@/ties"

/** The page of someone who was let in (src/share.rs): one idea, to look at or to say what they know of it. */
export const GUEST = location.pathname === "/idea"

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
  hear: ["Working their answers in", "A new version is ready"],
} as const
export type Work = keyof typeof WORK
export const doing = (what: Work) => WORK[what][0]
/** Those whose result is a version of its own. */
export const grows = (what?: Work) => what === "say" || what === "answer" || what === "take" || what === "use" || what === "hear"

export interface Job { what: Work; since: number; idea: { id: string; name: string }; v: number; /** Which direction. */ n?: number }
export type Card = "change" | "questions" | "found"
export type Tab = "idea" | "compare" | "parts" | "next" | "ways" | "web" | "heard" | "words"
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
  /** Where the version the person is at goes, as the dialog that hands it over to nomiss begins. */
  building: Spot | null
  /** The new one is a project with a map: those there are. */
  from: Project[] | null
  /** Who else may see this idea, and is there now. */
  share: Around | null
  /** Who a guest is here. */
  me: Visit["me"] | null
  /** What a guest stands before: who they are is not known yet, their link does not work any more, or nobody answers. Or the person themselves, who came without the key or stopped it. */
  door: "name" | "over" | "away" | "key" | "stopped" | null
  /** What the idea they are invited to is called. */
  called: string
  /** Where the person came from as they went back, to go on to again. */
  ahead: number[]
  /** The version that was just made: what is new in it is marked for a moment. */
  fresh: number | null
  /** Another one for each idea that is opened; one that is started goes on in the card it was written in. */
  scene: number
}
let now: Now = { rows: null, idea: null, job: null, card: null, wrong: null, news: null, part: null, tab: null, building: null, from: null, share: null, me: null, door: null, called: "", ahead: [], fresh: null, scene: 0 }
const listeners = new Set<() => void>()
export const set = (next: Partial<Now>) => { now = { ...now, ...next }; listeners.forEach((l) => l()) }
export const useNow = () => useSyncExternalStore((l) => (listeners.add(l), () => { listeners.delete(l) }), () => now)
export const current = (idea = now.idea) => idea?.versions.find((v) => v.id === idea.current)
/** Where someone put the ties of the wires of this idea (ties.ts). */
export const tied = (): Record<string, Kept> => { try { return JSON.parse(localStorage.getItem(`noguess-ties-${now.idea?.id}`)!) ?? {} } catch { return {} } }
export const tie = (key: string, as?: Kept) => localStorage.setItem(`noguess-ties-${now.idea?.id}`, JSON.stringify({ ...tied(), [key]: as }))

// Apart from all else: it changes many times a second, and only what shows it is drawn again.
/** One search, and how long it took. */
export type Search = Live["searched"][number] & { since: number; took?: number }
const NONE = { searched: [] as Search[], at: "", text: "", names: [] as string[], part: undefined as Part | undefined }
let live = NONE, was = "", nth = 0
const seeing = new Set<() => void>()
const see = ({ searched, ...now }: Live) => {
  const at = performance.now()
  live = { ...NONE, ...now, searched: searched.map((s, i) => { const { since = at, took } = live.searched[i] ?? {}; return { ...s, since, took: took ?? (s.pages ? at - since : undefined) } }) }
  seeing.forEach((l) => l())
  const is = [live.searched.length, live.names.length, live.at].join()
  if (is !== was) play("step", nth++)
  was = is
}
const follow = (l: () => void) => { seeing.add(l); return () => { seeing.delete(l) } }
/** What the AI is doing right now: what it searched for, and what it wrote so far. */
export const useLive = () => useSyncExternalStore(follow, () => live)
/** The part of the idea it is at. */
export const usePart = (on = true) => useSyncExternalStore(follow, () => on ? live.part : undefined)

const KEY = "noguess-key"
// The link noguess prints ends in it, and in the folder of a project where it was started for one. The browser keeps the key, so from then on
// the address alone is enough.
const [, given = null, from] = /^#k=([0-9a-f]{32})(?:&from=(.+))?$/.exec(location.hash) ?? []
let key = given
if (key) history.replaceState(null, "", location.pathname)

const GONE = "noguess is not running"
/** The last line of an answer is what came of it. Those ahead of that say how far it is. */
async function call<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  let said: { data: T; error?: string } | undefined, rest = "", refused = false
  const had = localStorage.getItem(KEY)
  key ??= had
  try {
    const { body: answer, status } = await fetch(path, { headers: { Authorization: `Bearer ${key}` }, ...(body && { method: "POST", body: JSON.stringify(body), signal }) })
    refused = status === 401
    const lines = answer!.pipeThrough(new TextDecoderStream()).getReader()
    for (let over = false; !over;) {
      const { done, value } = await lines.read()
      over = done
      const all = (rest + (value ?? "")).split("\n")
      rest = done ? "" : all.pop()!
      for (const line of all) if (line) { const next = JSON.parse(line); if (next.live) see(next.live); else said = next }
    }
  } catch (e) { throw signal?.aborted ? e : new Error(GONE) }
  // Anyone can make a link with a key in it: only one that opens something takes the place of the one that is kept.
  if (!refused) localStorage.setItem(KEY, key!)
  else if (had && had !== key) { key = had; return call(path, body, signal) }
  else set({ door: "key" })
  if (!said) throw new Error(GONE)
  if (said.error) throw new Error(said.error)
  return said.data
}
/** Newest first as the page opens. From then on each keeps its place, and a new one comes in above. */
const refresh = () => call<Row[]>("/api/ideas").then((rows) => {
  const at = (r: Row) => now.rows?.findIndex((x) => x.id === r.id) ?? -1
  set({ rows: rows.toSorted((a, b) => at(a) - at(b)) })
}, () => {})

const LAST = "noguess-last"
const CLEAN = { card: null, wrong: null, part: null, tab: null, building: null, from: null, share: null, ahead: [], fresh: null }
function open(idea: Idea | null, scene = now.scene + 1) {
  set({ idea, scene, ...CLEAN, news: now.news?.id === idea?.id ? null : now.news })
  history.replaceState(null, "", idea ? "#" + idea.id : location.pathname)
  if (idea) localStorage.setItem(LAST, idea.id)
  void look()
}
export const show = (id: string | null) => id ? call<Idea>("/api/ideas/" + id).then((idea) => open(idea), (e: Error) => set({ wrong: { why: e.message } })) : open(null)

/** The idea the link names, else the last one looked at, else the newest. A guest has one, behind their link. */
export async function load() {
  if (GUEST) return visit()
  await refresh()
  // Anyone can make a link with a folder in it: only one with the key to this page brings it in.
  if (from && now.rows && key === given) return take(decodeURIComponent(from)).catch(failed)
  const has = (id: string | null) => now.rows?.find((r) => r.id === id)?.id
  const id = has(location.hash.slice(1)) ?? has(localStorage.getItem(LAST)) ?? now.rows?.[0]?.id
  if (id) await show(id)
}
addEventListener("hashchange", () => { if (GUEST || location.hash.startsWith("#k=")) return location.reload(); const id = location.hash.slice(1); if (id && id !== now.idea?.id) void show(id) })

export async function begin(said: string) {
  open(await call<Idea>("/api/ideas", { said }), now.scene)
  void refresh()
  void run("read")
}

/** Starts one from a project: those with a nomiss map are found first. */
export const bringIn = () => call<Project[]>("/api/projects").then((from) => { if (now.idea) open(null); set({ from }) }, failed)
/** The idea behind a project, as its nomiss map says it. The map says what is a guess too, so no AI is asked. */
export async function take(folder: string) {
  const idea = await call<Idea>("/api/ideas", { folder })
  open(idea, idea.versions.length > 1 ? undefined : now.scene)
  void refresh()
}

/** Ends noguess itself: someone else may have started it, where no terminal shows it. */
export const end = () => call("/api/stop", {}).then(() => set({ door: "stopped" }), failed)

let stopping: AbortController | null = null
export const stop = () => stopping?.abort()
const leaving = (e: BeforeUnloadEvent) => e.preventDefault()

/** Has the AI do something with the version the person is at, one thing at a time. Says whether it worked. */
export async function run(what: Work, more: { n?: number } & Record<string, unknown> = {}, on = now.idea, v = on?.current): Promise<boolean> {
  if (!on || !v || now.job) return false
  const mine = stopping = new AbortController(), again = () => void run(what, more, on, v)
  was = "", nth = 0
  see(NONE)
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

/** An idea as it came back, unless that was overtaken: by a new version, or by the next click. */
const took = (idea: Idea) => { if (now.idea?.id === idea.id && idea.versions.length >= now.idea.versions.length) set({ idea: { ...idea, current: now.idea.current } }) }
/** What needs no AI, and can happen while it works. */
export async function quick(what: "go" | "state" | "confirm" | "close" | "hand" | "hear" | "unhear" | "unlink", more: Record<string, unknown> = {}, v = now.idea!.current): Promise<void> {
  took(await call<Idea>(`/api/ideas/${now.idea!.id}`, { do: what, v, ...more }))
  void refresh()
}
/** Has the exports of a version speak these languages, or the next part of what they have to say in them. */
export async function translate(v: number, out: string[], compared?: number, signal?: AbortSignal): Promise<Idea> {
  const on = now.idea!, base = compared ? version(on, compared) : null
  // What was never said in one: what one sees first, and the rest.
  const to = [...new Set(out.map(code))].map((lang) => ({ lang, name: called(lang), ...missing(on, lang, version(on, v), base) }))
  const idea = await call<Idea>(`/api/ideas/${on.id}`, { do: "translate", v, out: to }, signal)
  took(idea)
  return idea
}
export function failed(e: Error) { set({ wrong: { why: e.message } }) }

/** Hands the version the person is at over to nomiss: where to is known before it is asked. */
export const build = () => { const on = now.idea; if (on) call<Spot>("/api/projects?id=" + on.id).then((building) => { if (now.idea?.id === on.id) set({ building }) }, failed) }
/** The folder they pick in the computer's own window, with where this idea would be in it: an empty one when they close it, null where there is no such window. */
export const choose = (signal: AbortSignal, id?: string) => call<Spot | null>("/api/projects", { do: "choose", id }, signal)
export const install = () => call<void>("/api/projects", { do: "install" })
/** Opens nomiss on the project of this idea, in a tab of its own. Says whether there is a nomiss. */
export async function openNomiss(): Promise<boolean> {
  // A browser lets a page open one at the press itself: where to comes a moment later.
  const tab = window.open("", "_blank")
  if (!tab) throw new Error("Allow pop-ups for this page first")
  tab.opener = null
  tab.document.title = "nomiss"
  tab.document.documentElement.style.colorScheme = getComputedStyle(document.documentElement).colorScheme
  try {
    const at = await call<{ url: string } | null>("/api/projects", { do: "open", id: now.idea!.id })
    if (at) tab.location.replace(at.url); else tab.close()
    return !!at
  } catch (e) { tab.close(); throw e }
}

const AGAIN = 3000
let next: ReturnType<typeof setTimeout> | undefined
/** Who may see this idea and what they said of it: as it opens, and from then on for as long as someone is let in. */
export async function look(): Promise<void> {
  clearTimeout(next)
  const on = now.idea, had = now.share
  if (GUEST || !on) return
  const share = await call<Around>("/api/share?id=" + on.id).catch(() => null)
  // What came back is as old as the question.
  if (now.idea !== on || now.share !== had) return now.idea?.id === on.id ? look() : undefined
  if (share && JSON.stringify(share) !== JSON.stringify(had)) {
    const news = had && share.heard.filter((h) => !on.heard?.some((x) => x.by === h.by && x.at === h.at))
    set({ share, ...(JSON.stringify(share.heard) !== JSON.stringify(on.heard ?? []) && { idea: { ...on, heard: share.heard } }) })
    if (news?.length) tell("asks", on.name, `${[...new Set(news.map((h) => h.by))].join(", ")} said something about it`)
  }
  clearTimeout(next)
  if (share?.link) next = setTimeout(() => void look(), AGAIN)
}
const sharing = <T = null>(what: "invite" | "allow" | "remove", more: object) => call<T>("/api/share", { id: now.idea!.id, do: what, ...more }).finally(look)
/** The link to this idea, for whoever has it: they say themselves who they are. */
export const invite = (answers: boolean) => sharing<string>("invite", { answers })
/** What someone may do from now on. Without a name, whoever has the link, and so with `remove`. */
export const allow = (answers: boolean, name?: string) => sharing("allow", { answers, name })
export const remove = (name?: string) => sharing("remove", { name })
/** Takes in what the others said: which guesses are right is known at once, and their words are worked in like an answer. */
export const hear = () => now.idea?.heard?.some((h) => h.said) ? run("hear") : quick("hear").then(() => set({ tab: null }), failed)

/** What a browser keeps for this page. A guest's may not let it. */
const kept = (where: "localStorage" | "sessionStorage", key: string) => { try { return window[where].getItem(key) } catch { return null } }
const keep = (where: "localStorage" | "sessionStorage", key: string, value: string | null) => { try { if (value === null) window[where].removeItem(key); else window[where].setItem(key, value) } catch { /* it is there until the page goes */ } }

const link = /[#?&]i=([0-9a-f]{32})\b/.exec(location.href)?.[1] ?? "", MINE = "noguess-in-" + link
/** A guest's own, once they said who they are. */
let own = GUEST ? kept("localStorage", MINE) : null, tag = ""
const mine = (token: string | null) => { own = token; keep("localStorage", MINE, token) }
/** A guest at the door of src/share.rs: what they ask for, or say. */
async function knock<T>(path: string, body?: object): Promise<T | undefined> {
  const r = await fetch(path, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${own ?? link}` }, body: body && JSON.stringify(body) }).catch(() => null)
  // A way in that is shut answers with a page of its own.
  const said = r?.status === 204 ? {} : await r?.json().catch(() => null)
  if (!r || !said) { set({ door: "away" }); return }
  if (r.status === 403 && own) { mine(null); return knock(path, body) }
  if (r.status === 403) { set({ door: "over", idea: null }); return }
  if (r.status === 401) { document.title = said.name; set({ door: "name", called: said.name }); return }
  if (said.error) throw new Error(said.error)
  if (now.door === "away" && now.idea) set({ door: null })
  return said.data
}
function seen(visit?: Visit) {
  if (!visit) return
  const { idea, me } = visit, moved = now.idea?.current !== idea.current
  // A new version waits for the words they are writing: it would take the line away from under them.
  if (now.idea && moved && [...document.querySelectorAll("textarea")].some((t) => t.value.trim())) return
  tag = visit.tag
  document.title = idea.name
  set({ idea, me, door: null, ...(moved && { scene: now.scene + 1, part: null, card: null }) })
}
/** The idea as it is now, and again after a while, for as long as the page is looked at. */
export async function visit(): Promise<void> {
  clearTimeout(next)
  if (!document.hidden) await knock<Visit>("/data?tag=" + tag).then(seen, () => {})
  if (now.door !== "name" && now.door !== "over") next = setTimeout(() => void visit(), AGAIN)
}
if (GUEST) document.addEventListener("visibilitychange", () => { if (!document.hidden) void visit() })
/** A guest says who they are, and is let in. */
export async function enter(name: string, face?: string): Promise<void> {
  const got = await knock<{ token: string }>("/join", { name, face })
  if (got) { mine(got.token); await visit() }
}
/** What a guest says about a line of the idea, or about all of it. Nothing said is a yes to a guess. */
export const answer = (about: string, said = "") => knock<Visit>("/answer", { about, said }).then(seen)
export const takeBack = (at: string) => knock<Visit>("/answer", { drop: at }).then(seen)

export function go(id: number, ahead: number[] = []) {
  if (!now.idea || id === now.idea.current) return
  play(id > now.idea.current ? "up" : "down")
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
  const [value, setValue] = useState<T>(() => { try { return JSON.parse(kept("sessionStorage", key)!) ?? first } catch { return first } })
  return [value, (next: T | null) => { keep("sessionStorage", key, next === null ? null : JSON.stringify(next)); setValue(next ?? first) }] as const
}
