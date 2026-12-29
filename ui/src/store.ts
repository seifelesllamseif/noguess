import { useState, useSyncExternalStore } from "react"
import { OVER, briefed, quiet, score, unplanned, version, type Around, type Idea, type Live, type Part, type Project, type Row, type Spot, type State, type Version, type Visit } from "@/idea"
import { ALL, COPY, NOW, PLAN, SUM, TRY, WORK, answers, asks, isAI, isAsk, isRun, todo, trying, type All, type Given, type Todo } from "@/next"
import { called, code, missing } from "@/words"
import { readPrefs, setPref } from "@/prefs"
import { tell } from "@/alerts"
import { play } from "@/sound"
import { onScreen } from "@/motion"
import type { Kept } from "@/ties"

/** The page of someone who was let in (src/share.rs): one idea, to look at or to say what they know of it. */
export const GUEST = location.pathname === "/idea"

/** What the AI can be at, in the words the page shows meanwhile, and what is there after it. */
const DOING = {
  read: ["Reading your idea", "Your idea is read"],
  say: ["Working it in", "A new version is ready"],
  ask: ["Finding the questions that matter", "Has questions for you"],
  answer: ["Weighing it up", "A new version is ready"],
  turn: ["Finding other ways", "Found other ways"],
  take: ["Turning that way", "A new version is ready"],
  look: ["Searching the web", "The web search is done"],
  use: ["Weighing it up", "A new version is ready"],
  hear: ["Working their answers in", "A new version is ready"],
  try: ["Finding what to try", "Found something to try"],
  places: ["Looking for who to ask", "Found who to ask"],
  tried: ["Working in what happened", "A new version is ready"],
  count: ["Counting it through", "The numbers are ready"],
  dig: ["Looking the numbers up", "Looked the numbers up"],
  brief: ["Writing the brief", "The brief is ready"],
  copy: ["Trying to copy it", "Tried to copy it"],
  now: ["Looking for what is new", "Looked for what is new"],
} as const
export type Work = keyof typeof DOING
export const doing = (what: Work) => DOING[what][0]
/** Those whose result is a version of its own. */
export const grows = (what?: Work) => what === "say" || what === "answer" || what === "take" || what === "use" || what === "hear" || what === "tried"
/** What the card shows after a work that has it to itself meanwhile: what came of it. */
const AFTER: Partial<Record<Work, string>> = { try: TRY, places: TRY, count: SUM, dig: SUM, brief: PLAN, copy: COPY, now: NOW }

export interface Job { what: Work; since: number; idea: { id: string; name: string }; v: number; /** Which direction. */ n?: number }
export type Card = "change" | "options"
export type Tab = "idea" | "compare" | "parts" | "next" | "ways" | "web" | "heard" | "words"
/** What a search found, by what it says to the idea. */
export type Kind = "against" | "answers" | "others" | "support"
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
  /** The question its card shows in place of the text, its score, or what the AI is at: one step after the other (next.ts). */
  step: string | null
  /** The ideas the AI goes on with by itself until each has its score, one after the other: since when, how long it read it and how many pages it found. */
  goes: Record<string, { since: number; read?: number; pages?: number } | undefined>
  /** What they answered, for each version, until it is worked in. */
  given: Record<string, All>
  /** The version where nothing goes on by itself until they say so: an older one, or one the AI failed at. */
  held: string | null
  /** What the dialog shows of the version the person is at. */
  tab: Tab | null
  /** The finds it opens at. */
  kind: Kind | null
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
  /** A PDF is being made, or was a moment ago. */
  pdf: "making" | "made" | null
  /** The idea they were at before they began a new one, which closes back to it. */
  last: string | null
  /** Counts how often they asked for the ways it could go that are there: the map goes to them. */
  turned: number
  /** Another one for each idea that is opened; one that is started goes on in the card it was written in. */
  scene: number
}
/** What a browser keeps for this page. A guest's may not let it. */
const kept = (where: "localStorage" | "sessionStorage", key: string) => { try { return window[where].getItem(key) } catch { return null } }
const keep = (where: "localStorage" | "sessionStorage", key: string, value: string | null) => { try { if (value === null) window[where].removeItem(key); else window[where].setItem(key, value) } catch { /* it is there until the page goes */ } }
const GIVEN = "noguess-given"

let now: Now = { rows: null, idea: null, job: null, card: null, wrong: null, news: null, part: null, step: null, goes: {}, given: JSON.parse(kept("sessionStorage", GIVEN) ?? "{}") as Record<string, All>, held: null, tab: null, kind: null, building: null, from: null, share: null, me: null, door: null, called: "", ahead: [], fresh: null, pdf: null, last: null, turned: 0, scene: 0 }
const listeners = new Set<() => void>()
export const set = (next: Partial<Now>) => { now = { ...now, ...next }; listeners.forEach((l) => l()) }
/** An idea goes on by itself from here on, or does not any more. */
const way = (id: string, as?: Now["goes"][string]) => ({ goes: { ...now.goes, [id]: as } })
export const useNow = () => useSyncExternalStore((l) => (listeners.add(l), () => { listeners.delete(l) }), () => now)
export const current = (idea = now.idea) => idea?.versions.find((v) => v.id === idea.current)
const TIES = "noguess-ties-"
/** Where someone put the ties of the wires of this idea (ties.ts). */
export const tied = (): Record<string, Kept> => { try { return JSON.parse(localStorage.getItem(TIES + now.idea?.id)!) ?? {} } catch { return {} } }
export const tie = (key: string, as?: Kept) => localStorage.setItem(TIES + now.idea?.id, JSON.stringify({ ...tied(), [key]: as }))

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
const [, brought = null, from] = /^#k=([0-9a-f]{32})(?:&from=(.+))?$/.exec(location.hash) ?? []
let key = brought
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

const CLEAN = { card: null, wrong: null, part: null, step: null, held: null, tab: null, kind: null, building: null, from: null, share: null, ahead: [], fresh: null }
/** On an older version nothing goes on by itself: they are there to look, and the AI would take them away again. */
const holds = (idea: Idea | null, v = idea?.current) => idea && v !== idea.versions.at(-1)?.id ? at(v, idea) : null
function open(idea: Idea | null, scene = now.scene + 1) {
  set({ idea, scene, last: (idea ?? now.idea)?.id ?? now.last, ...CLEAN, held: holds(idea), news: now.news?.id === idea?.id ? null : now.news })
  // One that is on its way to its score shows how far that is.
  if (idea && now.goes[idea.id]) set({ step: unasked(current())?.q ?? WORK })
  history.replaceState(null, "", idea ? "#" + idea.id : location.pathname)
  void look()
}
export const show = (id: string | null) => id ? call<Idea>("/api/ideas/" + id).then((idea) => open(idea), (e: Error) => set({ wrong: { why: e.message } })) : open(null)

/** The idea the link names, else the last one looked at, else the newest. A guest has one, behind their link. */
export async function load() {
  if (GUEST) return visit()
  await refresh()
  // Anyone can make a link with a folder in it: only one with the key to this page brings it in.
  if (from && now.rows && key === brought) return take(decodeURIComponent(from)).catch(failed)
  // Which one is up to them, so without an idea in the address none is open.
  const id = location.hash.slice(1)
  if (now.rows?.some((r) => r.id === id)) await show(id)
}
addEventListener("hashchange", () => { if (GUEST || location.hash.startsWith("#k=")) return location.reload(); const id = location.hash.slice(1); if (id && id !== now.idea?.id) void show(id) })

export async function begin(said: string) {
  open(await call<Idea>("/api/ideas", { said }), now.scene)
  void refresh()
  scoring()
}

/** Starts one from a project: those with a nomiss map are found first. */
export const bringIn = () => call<Project[]>("/api/projects").then((from) => { if (now.idea) open(null); set({ from }) }, failed)
/** The idea behind a project, as its nomiss map says it. The map says what is a guess too, so no AI is asked. */
export async function take(folder: string) {
  const idea = await call<Idea>("/api/ideas", { folder })
  open(idea, idea.versions.length > 1 ? undefined : now.scene)
  void refresh()
}

/** Takes an idea away for good, and ends what the AI is at for it. */
export const forget = (id: string) => call<null>("/api/ideas/" + id, { do: "delete" }).then(() => {
  if (now.job?.idea.id === id) stopping?.abort()
  if (now.idea?.id === id) open(null)
  keep("localStorage", TIES + id, null)
  set({ rows: now.rows?.filter((r) => r.id !== id) ?? null, last: now.last === id ? null : now.last, news: now.news?.id === id ? null : now.news, ...way(id) })
}, failed)

/** Ends noguess itself, with what the AI is at: someone else may have started it, where no terminal shows it. */
export const end = () => { if (now.job) stop(); stopping?.abort(); return call("/api/stop", {}).then(() => { set({ door: "stopped" }); wakes() }, failed) }
/** Once it runs again the page goes on where it was. It is not gone at once: a PDF comes to its end first. */
const wakes = (gone = false) => void setTimeout(() => fetch("/").then(() => gone ? location.reload() : wakes(), () => wakes(true)), 1000)

export type Release = { version: string; date: string | null; says: string }
/** The latest version there is, what each one changed, and why no press can bring it here, where that is so. */
export type Newest = { latest: string; newer: boolean; why: string | null; releases: Release[] }
export const newest = (fresh = false) => call<Newest>("/api/update" + (fresh ? "?fresh=1" : ""))
/** Puts the latest in the place of the noguess that runs, which goes on as that one a moment later. Without an answer it has begun
 *  already: another page had asked for it too. */
export const update = () => call<null>("/api/update", {}).catch((e: Error) => { if (e.message !== GONE) throw e })

let stopping: AbortController | null = null
/** What goes on by itself does not begin again right after that. An idea that waits for another one does so no more, and that one goes on. */
export const stop = () => {
  const { idea, job, goes } = now, waits = !!idea && !!goes[idea.id] && !!job && job.idea.id !== idea.id
  setPref("auto", false)
  set(way(waits ? idea.id : job?.idea.id ?? idea!.id))
  if (!waits) stopping?.abort()
}
const leaving = (e: BeforeUnloadEvent) => e.preventDefault()

/** Has the AI do something with the version the person is at, one thing at a time. Says whether it worked. */
export async function run(what: Work, more: { n?: number; answers?: ReturnType<typeof answers> } & Record<string, unknown> = {}, on = now.idea, v = on?.current): Promise<boolean> {
  if (!on || !v || now.job) return false
  const goes = now.goes[on.id], here = now.idea?.id === on.id, since = Date.now(), again = () => { if (goes) set({ ...way(on.id, { ...goes, since: Date.now() }), step: WORK }); void run(what, more, on, v) }
  const mine = stopping = new AbortController(), from = here && [TRY, SUM, PLAN, COPY, NOW, ALL].find((it) => it === now.step) || null
  // What they answered goes along with whatever makes a new version: it would stay behind with this one.
  const own = more.answers ?? [], told = grows(what) ? answers(version(on, v), given({ ...now, idea: on }, v)).filter(({ q }) => !own.some((a) => a.q === q)) : []
  was = "", nth = 0
  see(NONE)
  // What it asks or looks for has the card to itself, where the person is at nothing else. So has all that leads to the score.
  set({ job: { what, since, idea: on, v, n: more.n }, wrong: null, news: null, ...(here && { card: null, tab: null, ...(grows(what) ? { part: null, step: goes && now.step === WORK ? WORK : null } : (what === "ask" || AFTER[what]) && (!now.step || from) && !now.part && { step: WORK }) }) })
  addEventListener("beforeunload", leaving) // a page that goes away takes the work with it
  try {
    const idea = await call<Idea>(`/api/ideas/${on.id}`, { do: what, v, ...more, ...(told.length && { answers: [...told, ...own] }) }, mine.signal)
    const is = version(idea, idea.current), to = todo(idea, is, given({ ...now, idea })), ends = !isRun(to) && to.does !== "answer", n = score(idea, is), asked = unasked(is, idea), going = goes && now.goes[on.id]
    // How far it is on its way to the score, which opens as it is there.
    const next = going && !ends ? { ...going, ...(what === "read" && { read: Date.now() - since }), ...(what === "look" && { pages: live.searched.reduce((n, s) => n + (s.pages?.length ?? 0), 0) }) } : undefined, shows = n !== null && (going || what === "tried" || what === "hear") && ends ? ALL : null
    if (going) set(way(on.id, next))
    // Where they look at another idea meanwhile it goes on all the same.
    const away = now.idea?.id !== on.id, goesOn = away && !!next && isRun(to)
    comes()
    if (!away) set({ job: null, idea, ...(grows(what) ? idea.current !== v ? { part: null, step: shows ?? (next && now.step === WORK ? WORK : null), ahead: [], fresh: idea.current } : { step: shows } : now.step === WORK && { step: what === "ask" || asked && next ? asked!.q : next ? WORK : shows ?? AFTER[what] ?? null }) })
    else set({ job: null, ...(!goesOn && { news: { id: on.id, name: idea.name, what: shows ? `Score ${n} of 100` : to.does === "answer" ? "Has questions for you" : DOING[what][1] } }) })
    // On the way there only what is up to them is worth a sound.
    if (asked && (what === "ask" || what === "read")) tell("asks", idea.name, "Has questions for you"); else if (!next) tell("done", idea.name, shows ? `Score ${n} of 100` : DOING[what][1])
    if (goesOn) void run(work(to), {}, idea)
    void refresh()
    return true
  } catch (e) {
    // Back to where they were, with what they wrote there.
    set({ job: null, ...(goes && way(on.id)), ...(now.idea?.id === on.id && (now.step === WORK || from && !now.step && !now.card && !now.part) && { step: from }), ...(!mine.signal.aborted && { wrong: { why: (e as Error).message, ...(!OVER.includes((e as Error).message) && { again }) } }) })
    if (!mine.signal.aborted) { tell("failed", on.name, (e as Error).message); void anew(on.id) }
    return false
  } finally { removeEventListener("beforeunload", leaving) }
}

/** What was answered to a version of the idea on the screen: a version, as that is kept. */
const at = (v = now.idea?.current, idea = now.idea) => `${idea?.id} ${v}`
const NOTHING: All = {}
export const given = (of = now, v?: number): All => of.given[at(v ?? of.idea?.current, of.idea)] ?? NOTHING
/** Keeps what the person answered; with nothing in its place it is open again. */
export function give(more: Record<string, Given | undefined>, v?: number) {
  const all = { ...now.given, [at(v)]: { ...given(now, v), ...more } as All }
  keep("sessionStorage", GIVEN, JSON.stringify(all))
  set({ given: all })
}
/** What the AI does for a step that takes it. */
export const work = ({ does }: Todo) => (does === "work" ? "answer" : does) as Work
/** What comes next for the version they are at. */
export const next = (of = now): Todo | null => { const v = current(of.idea); return of.idea && v ? todo(of.idea, v, given(of), of.step) : null }
/** The AI is at it, and does one thing at a time. What it makes a new version of takes no more answers. */
export const waits = (to: Todo, { job, idea } = now) => !!job && (isAI(to) || (to.does === "build" || grows(job.what)) && job.idea.id === idea?.id || to.does === "build" && unplanned(idea!, current(idea)!))
/** From here on it goes on by itself, up to the score: Next in forward.tsx does it. What is on the way there already goes on. */
export const scoring = () => { if (now.idea) set({ ...way(now.idea.id, now.goes[now.idea.id] ?? { since: Date.now() }), card: null, part: null, tab: null, wrong: null, news: null, held: null, step: unasked(current())?.q ?? WORK }) }
/** Looks on the web once more, and weighs up what it finds. */
export const search = () => { scoring(); void run("look") }
/** The pages of that search alone, where none could be checked. */
export const recheck = () => { scoring(); void run("look", { again: true }) }
/** On to that: what only they can say opens on the card, all else the AI does. `itself`: nobody pressed anything, so what they closed stays closed. */
export function forward(itself = false) {
  const { idea, step } = now, v = current()
  // What is open and has no answer: they do not know.
  if (isAsk(step) && !given()[step!]) give({ [step!]: { how: "unsure" } })
  const to = next()
  if (!idea || !v || !to) return
  // The last of the questions is answered, and the search still goes on.
  if (waits(to)) return isAsk(step) ? set({ step: now.job!.idea.id === idea.id ? WORK : null }) : undefined
  if (to.does === "build") return void toBuild()
  if (to.does === "turn" || to.does === "ways") return ways()
  if (to.does === "on") return go(to.v!)
  if (to.does === "answer" && !isAsk(step)) return scoring()
  if (isRun(to)) {
    // What they closed on the way stays closed.
    const shut = itself && !step && !!now.goes[idea.id]
    scoring()
    set({ step: shut ? null : WORK })
    return void run(work(to))
  }
  if (to.does === "try" || to.does === "shown") return tries()
  set({ card: null, part: null, wrong: null, news: null, held: null, ...(to.does === "hear" ? { step: null, tab: "heard" } : { step: to.q ?? TRY }) })
}
/** There are as many other ways as one can choose from. */
export const full = (v: Version) => (v.directions?.length ?? 0) >= 9
/** Three other ways it could go: those there are, else the AI finds them. */
export function ways() {
  const had = !!current()?.directions?.length
  set({ card: null, part: null, wrong: null, step: null, tab: null, ...(had && { turned: now.turned + 1 }) })
  if (!had) void run("turn")
}
/** Something to try out in the real world: the one there is, else the AI finds one. */
export function tries() { const v = current(); if (now.idea && v && trying(now.idea, v)) set({ step: TRY, card: null, part: null, wrong: null }); else void run("try") }
/** What Nod shows somebody, once in their life here: not what they found by themselves, nor anything to who has been here before. */
type Way = "next" | "answer"
const KNOWN = "noguess-known", known = () => kept("localStorage", KNOWN) ?? ((now.rows?.length ?? 0) > 1 ? "next answer" : "")
export const knows = (way: Way) => known().includes(way)
export const learns = (way: Way) => { if (!knows(way)) keep("localStorage", KNOWN, `${known()} ${way}`) }
let came = -1000
/** What opens now does so by itself. */
const comes = () => { came = Infinity; onScreen(() => { came = performance.now() }) }
/** What is open came by itself a moment ago: whoever presses Space as they answered means what was there before. */
export const justCame = () => performance.now() - came < 900
/** They answered what is open: on to the next question, and up to the score after the last. */
export const onward = () => { comes(); forward() }
/** Nobody is there to answer: what is open is not known, and it goes on without them. */
export const away = () => { give(Object.fromEntries(asks(current()!).filter(({ q }) => !given()[q]).map(({ q }) => [q, { how: "unsure" as const }]))); scoring() }
/** Closes the step. What goes on by itself goes on. */
export const leaveStep = () => { play("down"); set({ step: null }) }
/** Closes what went wrong. What the AI failed at would fail once more: it does not begin again by itself. */
export const leaveWrong = () => set({ wrong: null, ...(now.wrong?.again && { held: at() }) })
/** Put away: nothing goes on there by itself. */
export const isAway = (idea: Idea | null) => idea?.state === "parked" || idea?.state === "dropped"
/** Whether it goes on by itself where the person is: they are at nothing else, and it did not fail here. */
export const goesOn = ({ card, part, tab, building, wrong, held, step, idea, goes } = now) => (!isAway(idea) || !!goes[idea!.id]) && !card && !part && !tab && !building && !wrong && (!step || step === WORK || isAsk(step)) && held !== at(idea?.current, idea)
/** The AI is at the idea on the screen, or about to go on with it by itself: it is not handed over meanwhile, nor put away. */
export const atWork = (of = now) => of.job ? of.job.idea.id === of.idea?.id : (readPrefs().auto || !!of.idea && !!of.goes[of.idea.id]) && goesOn(of) && isRun(next(of) ?? { does: "build" })
/** The question of a version to go to: the first without an answer. */
const unasked = (v?: Version, idea = now.idea) => v && asks(v).find(({ q }) => !given({ ...now, idea }, v.id)[q])
/** The questions there are for them, or has the AI ask about what they said nothing of. Where nothing is left, their own words. */
export function ask() {
  const v = current(), one = v && (unasked(v) ?? asks(v)[0])
  // Before there is one they lead to the score.
  if (!v?.sheet || one && score(now.idea!, v) === null) return scoring()
  if (one) set({ card: null, part: null, wrong: null, step: one.q }); else if (!quiet(now.idea!, v).length) set({ tab: "words", card: null }); else void run("ask")
}

/** An idea as it came back, unless that was overtaken: by a new version, or by the next click. */
const took = (idea: Idea) => { if (now.idea?.id === idea.id && idea.versions.length >= now.idea.versions.length) set({ idea: { ...idea, current: now.idea.current } }) }
/** Refused, it may be that another page changed what this one shows: it shows the idea as it is then. */
const anew = (id: string) => call<Idea>("/api/ideas/" + id).then(took, () => {})
// What another page did with it meanwhile is here as one comes back to this one: a question that was answered there is none any more.
addEventListener("focus", () => { if (now.idea && !now.job && !GUEST) void anew(now.idea.id).then(() => { if (isAsk(now.step) && !asks(current()!).some(({ q }) => q === now.step)) set({ step: null }) }) })
let before: Promise<unknown> = Promise.resolve()
/** What needs no AI, and can happen while it works. One after the other: what comes back last is how it is then. */
export function quick(what: "go" | "state" | "confirm" | "close" | "hand" | "hear" | "unhear" | "unlink" | "start" | "drop" | "number" | "line", more: Record<string, unknown> = {}, v = now.idea!.current): Promise<void> {
  const { id } = now.idea!, mine = before.then(() => call<Idea>(`/api/ideas/${id}`, { do: what, v, ...more })).then((idea) => { took(idea); void refresh() })
  before = mine.catch(() => anew(id))
  return mine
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
/** A page as a PDF, by a browser of this computer that makes one without a window: null where there is none that can. */
export const drawn = (html: string) => fetch("/api/pdf", { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: JSON.stringify({ html }) }).then((r) => r.ok ? r.blob() : null).catch(() => null)
export function failed(e: Error) { set({ wrong: { why: e.message } }) }

/** On to building it, by way of its brief: the one there is, or one that is written now. Where none came of that, and in a project that is under way without one, it goes on without. */
export async function toBuild() {
  const { idea, step } = now, v = current()
  if (!idea || !v) return
  const has = briefed(idea, v)
  set({ card: null })
  if (step === PLAN || !has && !unplanned(idea, v)) return build()
  set({ part: null, wrong: null, news: null, step: has ? PLAN : null })
  if (!has && !await run("brief") && now.idea?.id === idea.id) return build()
}
/** Hands the version the person is at over to nomiss: where to is known before it is asked. */
export const build = async () => { const on = now.idea; if (on) await call<Spot>("/api/projects?id=" + on.id).then((building) => { if (now.idea?.id === on.id) set({ building }) }, failed) }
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
let soon: ReturnType<typeof setTimeout> | undefined
/** Who may see this idea and what they said of it: as it opens, and from then on for as long as someone is let in. */
export async function look(): Promise<void> {
  clearTimeout(soon)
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
  clearTimeout(soon)
  if (share?.link) soon = setTimeout(() => void look(), AGAIN)
}
const sharing = <T = null>(what: "invite" | "allow" | "remove", more: object) => call<T>("/api/share", { id: now.idea!.id, do: what, ...more }).finally(look)
/** The link to this idea, for whoever has it: they say themselves who they are. */
export const invite = (answers: boolean) => sharing<string>("invite", { answers })
/** What someone may do from now on. Without a name, whoever has the link, and so with `remove`. */
export const allow = (answers: boolean, name?: string) => sharing("allow", { answers, name })
export const remove = (name?: string) => sharing("remove", { name })
/** Takes in what the others said: which guesses are right is known at once, and their words are worked in like an answer. */
export const hear = () => now.idea?.heard?.some((h) => h.said) ? run("hear") : quick("hear").then(() => set({ tab: null }), failed)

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
  set({ idea, me, door: null, ...(moved && { scene: now.scene + 1, part: null, card: null, step: null }) })
}
/** The idea as it is now, and again after a while, for as long as the page is looked at. */
export async function visit(): Promise<void> {
  clearTimeout(soon)
  if (!document.hidden) await knock<Visit>("/data?tag=" + tag).then(seen, () => {})
  if (now.door !== "name" && now.door !== "over") soon = setTimeout(() => void visit(), AGAIN)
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
  set({ idea: { ...now.idea, current: id }, card: null, part: null, step: null, held: holds(now.idea, id), ahead, fresh: null })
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
/** The same for what they write about one line of the idea on the screen: another idea can have the same line. */
export const useLine = <T,>(line: string, first: T) => useKept(`line-${now.idea!.id} ${line}`, first)
