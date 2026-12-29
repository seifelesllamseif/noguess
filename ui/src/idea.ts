// What an idea is here: versions that grow out of each other. The score of one is counted from its lines, and nobody rates it. The engine has
// the same (src/idea.rs), and all that changes one happens there.

export const PARTS = {
  problem: "The problem",
  who: "Who it is for",
  what: "What it is",
  instead: "What they use today",
  why: "Why they would switch",
  risk: "What must be true",
  hard: "What is hard to copy",
} as const
export type Part = keyof typeof PARTS

/** Where a statement comes from: the person's own words, a page on the web that says it, or nobody yet. */
export type Basis = "said" | "found" | "guess"
export type Point = {
  part: Part; text: string; basis: Basis
  /** The words that show it: those of the page at `url`, or the person's own where there is none. An earlier noguess kept none. */
  quote?: string
  /** The page it comes from: a guess can come from one too. */
  url?: string
  /** The last day that page says it was written or changed: 2020-02-16. */
  date?: string
  /** The words of the version's `text` that say it, exactly as they stand there. */
  mark?: string
  /** Said by the map of its project, not by the person here, or what people really did: as they tried it out, or before their eyes. */
  from?: "map" | "try" | "seen"
  /** Said by someone they showed the idea to. */
  by?: string
  /** It speaks against the idea. */
  against?: true
  /** A guess of the night in which somebody copied it (`copy`), which the next one may take back. */
  night?: true
  /** It is new, and why now is the time for it, or why it is not: it happened, or was said, on its `date`. */
  now?: true
}
export type Sheet = { points: Point[]; next: string[] }

/** What the person said, and what they were asked when they said it. */
export type Word = {
  asked?: string; said: string
  /** Who, where that is someone they showed the idea to. */
  by?: string
  /** How much they set a number to: `asked` is what it is called. */
  counted?: true
  /** What came of a try: `asked` is what they did, `about` the line it was to settle. */
  tried?: true; about?: string; yes?: string; no?: string
}
export type Question = { q: string; options: string[]; /** What it is about, where that is one part. */ part?: Part; /** They answered it, or said that they do not know. */ done?: true }
/** `title` is the change in a few words, for wherever there is only room for a line. */
export type Direction = { title: string; change: string; text: string; cost: string; /** What it changes. */ parts?: Part[] }
/** What one page shows. Without a `quote`, the words it is seen by there, nobody found it on that page. */
export type Find = { text: string; url: string; quote?: string; /** The last day the page says it was written or changed. */ date?: string; name?: string; q?: string }
export type Research = {
  at: string; others: (Find & { name: string })[]; support: Find[]; against: Find[]; gap: string; answers: (Find & { q: string })[]
  /** How many searches the last run made, and how many tokens it took. */
  searches?: number; tokens?: number
  /** The country it is for, by its two letters, and what people there type into a search engine who have the problem. */
  land?: string; typed?: string[]
}

/** One number of a sum, between its two ends: 6 to 14 repairs on one Saturday. */
export type Count = {
  low: number; high: number; percent?: boolean
  /** How it goes on after the number. The same name is the same number, wherever it stands. */
  name: string
  basis: Basis; quote?: string; url?: string; date?: string
  /** The person set it: where both ends are the same they know it, else it is a guess of their own. */
  own?: true
  /** What that page says. */
  says?: string
  /** How they could find it out themselves. */
  how: string
}
/** The idea as a sum: lines of numbers that are multiplied, which come in or go out. What it comes to is worked out here (sum.ts), never by a model. */
export type Numbers = {
  title: string; unit: string; at: string; /** The version it was counted for: one that grew out of that takes it along as they set a number. */ v?: number; lines: { name: string; out?: boolean; of: Count[] }[]
  /** They were looked up on the web: it says the same a minute later. */
  looked?: true
  /** What is paid once before that begins, and the sign of that money. */
  once?: Count[]; money?: string
  /** All there are whom it is for, those of them it fits, and those who are there after a year. */
  people?: Count[]
}
/** The smallest real thing to do that shows whether a guess is right. What counts as yes and as no stands there before it begins. */
export type Try = {
  at: string; part: Part; /** The line it tests. */ about: string; do: string; days: number; costs: string; say: string; yes: string; no: string
  who: { name: string; why: string; url?: string }[]
  /** Real places were looked for. */
  looked?: true
  /** When they began: until then it is only proposed. */
  since?: string
  /** The others that were found with it. */
  more?: Try[]
}
/** Somebody gives the idea to an AI for one night: what they type, and what is there in the morning. What they lack is hard to copy, and a line of the sheet each: here is how long that takes, and what to do first for it. */
export type Copy = { at: string; prompt: string; morning: string[]; lacks: { text: string; takes: string; first: string }[] }
/** What a brief says, in this order. The engine calls it the same. */
export const BRIEF = { first: "The first version", in: "In it too", not: "Not in it", works: "It works when" } as const
/** One line of it: a guess until the person says it is right. `own`: in their own words, which stay. */
export type Plan = { of: keyof typeof BRIEF; text: string; basis: Basis; own?: true }

export type Version = {
  id: number
  parent: number | null
  at: string
  title: string
  change: string
  text: string
  words: Word[]
  sheet?: Sheet
  questions?: Question[]
  directions?: Direction[]
  research?: Research
  numbers?: Numbers
  copy?: Copy
  /** When somebody looked for what is new about it, and where one can look further. What they found are lines of the sheet. */
  now?: Pick<Research, "at" | "land" | "typed">
  /** What to build first, for whoever builds it. */
  brief?: Plan[]
  /** They changed a line of that since it was written. */
  ruled?: true
  /** Nothing more came to anybody's mind to ask them about it. */
  asked?: true
  /** Made from what a search found: its lines do not tell, all of it may be left out. */
  used?: boolean
  /** What all that Claude did for it so far took. */
  tokens?: number
}

export const STATES = { shaping: "Shaping", parked: "Parked", dropped: "Dropped", building: "Building" } as const
export type State = keyof typeof STATES

/** Said by the engine, and answered on the page with where to get it. */
export const NO_CLAUDE = "Get Claude Code first"
/** So too, where the same once more would bring nothing else. */
export const OVER = ["There is nothing left to ask", "No such place was found", "No page says anything of them"]

/** A question nobody could answer: kept for later, or to be looked up with the next research. `looked` once one did not find it. */
export type Open = { q: string; how: "later" | "look up"; looked?: boolean }
/** The project an idea is built in: the folder its nomiss map is in, and the version that map has. `fresh` until nomiss was opened on it, `off` once the person unlinked them. */
export type Home = { folder: string; v: number; fresh?: boolean; off?: boolean }
/** What someone they showed the idea to says: about a guess or an open question, in its words, or about all of it. Where it says nothing, that guess is right to them. */
export type Heard = { by: string; face?: string; about: string; said: string; at: string }
export type Idea = {
  id: string; name: string; state: State; current: number; versions: Version[]; open: Open[]; map?: Home
  /** What waits for the person to work it in: a guest changes nothing by it. */
  heard?: Heard[]
  /** One at a time. */
  try?: Try
  /** The language it is written in, by its code. */
  lang?: string
  /** The languages its exports speak, one or two; none leaves all as it is. Not there until the person was asked. */
  out?: string[]
  /** What was said in another language so far: each line as it is here, and as it is there. */
  told?: Record<string, Record<string, string>>
}

/** An idea in the sidebar: how much of each part is known, as `fills` says it, and its score. */
export type Row = Pick<Idea, "id" | "name" | "state"> & { fills: (number | null)[]; score: number | null; folder: string | null }
/** What the AI does right now: what it searched for, and what it wrote so far. */
export type Live = {
  searched: { words: string; pages: { name: string; url: string }[] | null }[]
  /** What is being written, or `pages` once it looks on those a search found. */
  at: string
  text: string
  /** What is asked, or which ways there are. */
  names: string[]
  /** The part it is at. */
  part?: Part
}
/** A folder with a nomiss map in it. */
export type Project = { folder: string; name: string }
/** Where an idea is built, or would be. */
export type Spot = { folder: string; there: boolean; /** To how many steps of its map the version they are at would add. */ adds?: number | null }
/** Someone who was let in. */
export type Person = { name: string; face?: string; answers: boolean; here: boolean }
export type Around = { people: Person[]; link: { answers: boolean; /** Nobody was given it yet. */ fresh: boolean } | null; /** It leads here. */ open: boolean; /** When it ends by itself, if it does. */ until: number | null; heard: Heard[] }
/** What a guest gets. */
export type Visit = { idea: Idea; me: Omit<Person, "here">; tag: string }

export function version(idea: Idea, id: number): Version {
  const found = idea.versions.find((v) => v.id === id)
  if (!found) throw new Error("That version is gone")
  return found
}

/** What a line stands on: a page, someone else or what people really did shows it, or only the person says so. What is known and speaks against the idea is that before all. */
export const stands = (p: Point) => p.basis === "guess" ? "guess" : p.against ? "against" : weight(p) >= 1 ? "shown" : "said"
/** What a line weighs: nothing while it is a guess, half of one where only the person says so, one where a page or someone else does, and two where it is what people really did. */
const weight = (p: Point): number => p.basis === "guess" ? 0 : p.from === "try" || p.from === "seen" ? 2 : p.basis === "found" || p.by ? 1 : 0.5
/** How much of each part is known, from 0 to nearly 1; null where nothing is said about it yet. In the order of PARTS. The person's own word counts once, however often they say it, and so do a page, somebody else, and all that speaks against it, by its strongest line. */
export const fills = (sheet?: Sheet) => (Object.keys(PARTS) as Part[]).map((part) => {
  const own = sheet?.points.filter((p) => p.part === part) ?? [], each = new Map(own.filter((p) => !p.against && weight(p)).map((p) => [weight(p) < 1 ? "" : p.by ?? p.url ?? p.text, weight(p)]))
  const yes = [...each.values()].reduce((sum, w) => sum + w, 0)
  return own.length ? yes / (yes + Math.max(0, ...own.filter((p) => p.against).map(weight)) + 0.5) : null
})
/** From how much on a part counts as known. */
export const KNOWN = 0.6

/** What was asked when they went another way. */
const WAY = "Which direction?"
/** The versions since they last went another way, this one first: what was found before that was about another idea. */
export function leg(idea: Idea, v: Version): Version[] {
  const ways = (x: Version) => x.words.filter((w) => w.asked === WAY).length, all = roots(idea, v), end = all.findIndex((x) => ways(x) !== ways(v))
  return end < 0 ? all : all.slice(0, end)
}
/** What a search brought back, what speaks against the idea first. */
export const finds = (web?: Research): Find[] => web ? [...web.against, ...web.answers, ...web.others, ...web.support] : []
/** None of what a search found could be checked on its page, so none of it counts. */
export const blind = (web: Research) => finds(web).length > 0 && finds(web).every((f) => !f.quote)
/** What a search found is worked in here. An earlier noguess did not say so, but its lines do: those that are one of these finds. */
const worked = (web?: Research) => (v: Version) => v.used || v.sheet?.points.some((p) => p.basis === "found" && !p.now && finds(web).some((f) => f.url === p.url))
/** The version the web was searched for, for this one, and whether what was found there still waits to be worked in. */
export function searched(idea: Idea, v: Version) {
  const all = leg(idea, v), at = all.findIndex((x) => x.research), web = all[at]?.research
  return web && { v: all[at], waits: finds(web).length > 0 && !all.slice(0, at).some(worked(web)) }
}
/** The score of a version, from 0 to 100: how full its flower is. None until the web was searched for it, and what was found is worked in. What one more search found changes nothing until then. */
export function score(idea: Idea, v: Version): number | null {
  const web = searched(idea, v)
  return !v.sheet || !web || web.waits && !leg(idea, v).some(worked(web.v.research)) ? null : Math.round(100 * fills(v.sheet).reduce<number>((sum, fill) => sum + (fill ?? 0), 0) / Object.keys(PARTS).length)
}
/** The parts there is something to ask them about: they said nothing of it themselves, and had no question about it since they last went another way. So there is an end to it, and also where nothing more came to anybody's mind. */
export const quiet = (idea: Idea, v: Version) => (Object.keys(PARTS) as Part[]).filter((part) =>
  !v.asked && !v.sheet?.points.some((p) => p.part === part && p.basis === "said" && !p.by) && !leg(idea, v).some((x) => x.questions?.some((q) => q.done && q.part === part)))
/** Whether to ask for something once more can bring anything else: it was made for the idea as it was before they changed it, or on another day. */
export const stale = (idea: Idea, v: Version, of: Version, at: string, now = new Date()) => {
  const all = roots(idea, v)
  return new Date(at).toDateString() !== now.toDateString() || all.slice(0, all.indexOf(of)).some((x) => !x.used)
}

export const RIGHT = "Is this right?"
/** Whether the person said so with a press, which they can take back: words of their own they cannot. */
export const confirmed = (v: Version, p: Point) => v.words.some((w) => w.asked === RIGHT && w.said === p.text)

/** The line of the tree each version is on: the first to grow out of one goes on with its line, the others start their own. */
export function lanes(versions: Pick<Version, "id" | "parent">[]): number[] {
  const line = new Map<number, number>(), grew = new Set<number>()
  let last = 0
  return versions.map(({ id, parent }) => {
    const at = parent === null ? 0 : grew.has(parent) ? ++last : line.get(parent)!
    if (parent !== null) grew.add(parent)
    line.set(id, at)
    return at
  })
}

/** A version and those it grew out of, back to the first. */
export function roots(idea: Idea, v: Version): Version[] {
  const all: Version[] = []
  for (let at: Version | undefined = v; at; at = idea.versions.find((x) => x.id === at!.parent)) all.push(at)
  return all
}

/** The research a version stands on: its own, or that of the nearest version it grew out of, up to where they went another way. */
export const research = (idea: Idea, v: Version) => searched(idea, v)?.v.research

/** Its numbers, or those of the nearest version it grew out of, and the version they were counted for. */
export const counted = (idea: Idea, v: Version) => roots(idea, v).find((x) => x.numbers)

/** What put lines of its own into a version is not in one that was made before that was over. */
const had = (idea: Idea, v: Version, what: "copy" | "now") => { const of = roots(idea, v).find((x) => x[what]); return of && (of === v || of[what]!.at <= v.at) ? of : undefined }
/** How far somebody got who copied it, in the same way. */
export const copied = (idea: Idea, v: Version) => had(idea, v, "copy")
/** Whether somebody looked for what is new about it, in the same way. */
export const looked = (idea: Idea, v: Version) => had(idea, v, "now")
/** What is new about it, the newest first: after a year it is not. */
export const signs = (v: Version, now = Date.now()) => (v.sheet?.points ?? []).filter((p) => p.now && now - Date.parse(p.date!) < 366 * 864e5).sort((a, b) => b.date!.localeCompare(a.date!))

/** Its brief, in the same way. */
export const briefed = (idea: Idea, v: Version) => roots(idea, v).find((x) => x.brief?.length)
/** Whether one is to be written before it is built: in a project that is under way without one, it is not. */
export const unplanned = (idea: Idea, v: Version) => !briefed(idea, v) && (!idea.map || !!idea.map.off)

/** What a search found that no line of a version stands on. Before anything was worked in, nothing is left out. */
export function left(web: Research, v: Version): Find[] {
  const on = v.sheet?.points.filter((p) => p.url) ?? []
  if (v.research === web && !on.length) return []
  return finds(web).filter((f) => !on.some((p) => p.url === f.url && p.quote === f.quote))
}

/** How old a page is, as short as it can be said: Feb 2020. */
export const aged = (date: string) => new Date(date).toLocaleDateString("en", { month: "short", year: "numeric", timeZone: "UTC" })
/** The address of a page at the words of it: a browser goes to them and marks them. Where it does not find them the page just opens. */
export function there(url: string, quote = "") {
  const words = quote.split(/…|\.{3}/).sort((a, b) => b.length - a.length)[0].split(/\s+/).filter(Boolean)
  const says = (from: number, to?: number) => encodeURIComponent(words.slice(from, to).join(" ").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")).replaceAll("-", "%2D")
  return words.length ? `${url}${url.includes("#") ? "" : "#"}:~:text=${words.length > 10 ? `${says(0, 5)},${says(-5)}` : says(0)}` : url
}
/** 940, 184k or 1.2M tokens. */
export const tokens = (n: number) => `${n < 1e3 ? n : n < 999_500 ? `${Math.round(n / 1e3)}k` : `${(n / 1e6).toFixed(1)}M`} tokens`

/** What one version says that another does not: what is new in it, what was a guess and is known now, and what is gone. */
export function since(was: Version, now: Version) {
  const before = was.sheet?.points ?? [], after = now.sheet?.points ?? []
  const same = (p: Point, all: Point[]) => all.find((x) => x.part === p.part && x.text === p.text)
  return {
    fresh: after.filter((p) => { const had = same(p, before); return !had || (p.basis === "guess" && had.basis !== "guess") }),
    sure: after.filter((p) => p.basis !== "guess" && same(p, before)?.basis === "guess"),
    gone: before.filter((p) => !same(p, after)),
  }
}

export type Piece = { text: string; kind: "same" | "gone" | "new" }

/** The words that went and came between two texts. Another capital or comma is no other word. */
export function compare(from: string, to: string): Piece[] {
  const a = from.split(/(?<=\s)/), b = to.split(/(?<=\s)/), letters = (w: string) => w.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "") || w.trim()
  const was = a.map(letters), is = b.map(letters)
  const long = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      long[i][j] = was[i] === is[j] ? long[i + 1][j + 1] + 1 : Math.max(long[i + 1][j], long[i][j + 1])
  const out: Piece[] = []
  const add = (word: string, kind: Piece["kind"]) => {
    const last = out.at(-1)
    if (!word) return
    // A text's last word has no space after it: what is gone brings the one that keeps two words apart.
    if (last && !/\s$/.test(last.text)) { if (kind === "gone") word = " " + word; else last.text += " " }
    if (last?.kind === kind) last.text += word; else out.push({ text: word, kind })
  }
  let i = 0, j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && was[i] === is[j]) { add(b[j++], "same"); i++ }
    else if (j >= b.length || (i < a.length && long[i + 1][j] >= long[i][j + 1])) add(a[i++], "gone")
    else add(b[j++], "new")
  }
  return out
}
