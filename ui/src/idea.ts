// What an idea is here: versions that grow out of each other. How much of one is proven is counted, and nobody rates it. The engine has the
// same (src/idea.rs), and all that changes one happens there.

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
  /** Said by the map of its project, not by the person here, or shown by what they tried out. */
  from?: "map" | "try"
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
  /** What came of a try: `asked` is what they did, `about` the guess it was to settle. */
  tried?: true; about?: string; yes?: string; no?: string
}
export type Question = { q: string; options: string[] }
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
  title: string; unit: string; at: string; lines: { name: string; out?: boolean; of: Count[] }[]
  /** What is paid once before that begins, and the sign of that money. */
  once?: Count[]; money?: string
  /** All there are whom it is for, those of them it fits, and those who are there after a year. */
  people?: Count[]
}
/** The smallest real thing to do that shows whether a guess is right. What counts as yes and as no stands there before it begins. */
export type Try = {
  at: string; part: Part; /** The guess. */ about: string; do: string; days: number; costs: string; say: string; yes: string; no: string
  who: { name: string; why: string; url?: string }[]
  /** When they began: until then it is only proposed. */
  since?: string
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
  /** Made from what a search found: its lines do not tell, all of it may be left out. */
  used?: boolean
  /** What all that Claude did for it so far took. */
  tokens?: number
}

export const STATES = { shaping: "Shaping", parked: "Parked", dropped: "Dropped", building: "Building" } as const
export type State = keyof typeof STATES

/** Said by the engine, and answered on the page with where to get it. */
export const NO_CLAUDE = "Get Claude Code first"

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

/** An idea in the sidebar: how much of each part is known, as `fills` says it, and how much of all that is said is proven. */
export type Row = Pick<Idea, "id" | "name" | "state"> & { fills: (number | null)[]; proven: number | null; folder: string | null }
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

/** How much of each part is known, from 0 to 1; null where nothing is said about it yet. In the order of PARTS. */
export const fills = (sheet?: Sheet) => (Object.keys(PARTS) as Part[]).map((part) => {
  const own = sheet?.points.filter((p) => p.part === part) ?? []
  return own.length ? own.filter((p) => p.basis !== "guess").length / own.length : null
})

/** What a line counts: one that a page, someone else or a try shows is whole, what the person says themselves half, and a guess nothing, as is a part without a line. What is known and speaks against the idea takes away. */
export const COUNTS = { shown: 1, said: 0.5, guess: 0, none: 0, against: -1 }
export const stands = (p: Point): keyof typeof COUNTS => p.basis === "guess" ? "guess" : p.against ? "against" : p.basis === "found" || p.by || p.from === "try" ? "shown" : "said"
/** What there is to a version, line by line, and how much of it is proven, in percent. */
export function proven(sheet: Sheet) {
  const all = [...sheet.points.map(stands), ...fills(sheet).flatMap((f) => f === null ? "none" as const : [])], sum = Math.max(0, all.reduce((sum, is) => sum + COUNTS[is], 0))
  return { all, sum, percent: Math.round((100 * sum) / all.length) }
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

/** The research a version stands on: its own, or that of the nearest version it grew out of. */
export const research = (idea: Idea, v: Version): Research | undefined => roots(idea, v).find((x) => x.research)?.research

/** Its numbers, in the same way, and the version they were counted for. */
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

/** What a search found that no line of a version stands on, what speaks against the idea first. Before anything was worked in, nothing is left out. */
export function left(web: Research, v: Version): Find[] {
  const on = v.sheet?.points.filter((p) => p.url) ?? []
  if (v.research === web && !on.length) return []
  return [...web.against, ...web.answers, ...web.others, ...web.support].filter((f) => !on.some((p) => p.url === f.url && p.quote === f.quote))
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
