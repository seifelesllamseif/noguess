// What an idea is here: versions that grow out of each other. Nothing in it is a score.

export const PARTS = {
  problem: "The problem",
  who: "Who it is for",
  what: "What it is",
  instead: "What they use today",
  why: "Why they would switch",
  risk: "What must be true",
} as const;
export type Part = keyof typeof PARTS;

/** Where a statement comes from: the person's own words, a page found on the web, or nobody yet. */
export type Basis = "said" | "found" | "guess";
export type Point = { part: Part; text: string; basis: Basis; url?: string; /** Said by the map of its project, not by the person here. */ from?: "map"; /** Said by someone they showed the idea to. */ by?: string };
export type Sheet = { points: Point[]; next: string[] };

/** What the person said, and what they were asked when they said it. */
export type Word = { asked?: string; said: string; /** Who, where that is someone they showed the idea to. */ by?: string };
export type Question = { q: string; options: string[] };
/** `title` is the change in a few words, for wherever there is only room for a line. */
export type Direction = { title: string; change: string; text: string; cost: string; /** What it changes. */ parts?: Part[] };
export type Find = { text: string; url: string };
export type Research = { at: string; others: (Find & { name: string })[]; support: Find[]; against: Find[]; gap: string; answers: (Find & { q: string })[] };

export type Version = {
  id: number;
  parent: number | null;
  at: string;
  title: string;
  change: string;
  text: string;
  words: Word[];
  sheet?: Sheet;
  questions?: Question[];
  directions?: Direction[];
  research?: Research;
};

export const STATES = { shaping: "Shaping", parked: "Parked", dropped: "Dropped", building: "Building" } as const;
export type State = keyof typeof STATES;

/** Said by the server, and answered on the page with where to get it. */
export const NO_CLAUDE = "Get Claude Code first";

/** A question nobody could answer: kept for later, or to be looked up with the next research. */
export type Open = { q: string; how: "later" | "look up" };
/** The project an idea is built in: the folder its nomiss map is in, and the version that map has. `fresh` until nomiss was opened on it. */
export type Home = { folder: string; v: number; fresh?: boolean };
/** What someone they showed the idea to says: about a guess or an open question, in its words, or about all of it. Where it says nothing, that guess is right to them. */
export type Heard = { by: string; face?: string; about: string; said: string; at: string };
export type Idea = {
  id: string; name: string; state: State; current: number; versions: Version[]; open: Open[]; map?: Home;
  /** What waits for the person to work it in: a guest changes nothing by it. */
  heard?: Heard[];
  /** The language it is written in, by its code. */
  lang?: string;
  /** The languages its exports speak, one or two; none leaves all as it is. Not there until the person was asked. */
  out?: string[];
  /** What was said in another language so far: each line as it is here, and as it is there. */
  told?: Record<string, Record<string, string>>;
};

export const text = (x: unknown) => (typeof x === "string" ? x.trim() : "");
export const list = (x: unknown): any[] => (Array.isArray(x) ? x : []);
export const link = (x: unknown) => (/^https?:\/\/\S+$/i.test(text(x)) ? text(x) : "");

const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function version(idea: Idea, id: number): Version {
  const found = idea.versions.find((v) => v.id === id);
  if (!found) throw new Error("That version is gone");
  return found;
}

/** How much of each part is known, from 0 to 1; null where nothing is said about it yet. In the order of PARTS. */
export const fills = (sheet?: Sheet) => (Object.keys(PARTS) as Part[]).map((part) => {
  const own = sheet?.points.filter((p) => p.part === part) ?? [];
  return own.length ? own.filter((p) => p.basis !== "guess").length / own.length : null;
});

/** What was asked when the answer came out of a project's map. */
export const MAPPED = "What does its nomiss map say?";
const RIGHT = "Is this right?";
/** Whether the person said so with a press, which they can take back: words of their own they cannot. */
export const confirmed = (v: Version, p: Point) => v.words.some((w) => w.asked === RIGHT && w.said === p.text);

/** The person says a guess is right, or that it is a guess after all. */
export function confirm(v: Version, n: number, text: string, right: boolean) {
  const point = v.sheet?.points[n];
  if (point?.text !== text || (right ? point.basis !== "guess" : !confirmed(v, point))) throw new Error("That line changed meanwhile");
  point.basis = right ? "said" : "guess";
  delete point.by;
  v.words = right ? [...v.words, { asked: RIGHT, said: text }] : v.words.filter((w) => w.asked !== RIGHT || w.said !== text);
}

/** The guesses others call right are known from them now, and what they said of those is done with. */
export function agree(idea: Idea, v: Version) {
  for (const { by, about } of idea.heard?.filter((h) => !h.said) ?? []) {
    const point = v.sheet?.points.find((p) => p.basis === "guess" && p.text === about);
    if (!point) continue;
    Object.assign(point, { basis: "said", by });
    v.words = [...v.words, { asked: RIGHT, said: about, by }];
  }
  idea.heard = idea.heard?.filter((h) => h.said);
}

/** The line of the tree each version is on: the first to grow out of one goes on with its line, the others start their own. */
export function lanes(versions: Pick<Version, "id" | "parent">[]): number[] {
  const line = new Map<number, number>(), grew = new Set<number>();
  let last = 0;
  return versions.map(({ id, parent }) => {
    const at = parent === null ? 0 : grew.has(parent) ? ++last : line.get(parent)!;
    if (parent !== null) grew.add(parent);
    line.set(id, at);
    return at;
  });
}

/** A version and those it grew out of, back to the first. */
export function roots(idea: Idea, v: Version): Version[] {
  const all: Version[] = [];
  for (let at: Version | undefined = v; at; at = idea.versions.find((x) => x.id === at!.parent)) all.push(at);
  return all;
}

/** The research a version stands on: its own, or that of the nearest version it grew out of. */
export const research = (idea: Idea, v: Version): Research | undefined => roots(idea, v).find((x) => x.research)?.research;

/** What one version says that another does not: what is new in it, what was a guess and is known now, and what is gone. */
export function since(was: Version, now: Version) {
  const before = was.sheet?.points ?? [], after = now.sheet?.points ?? [];
  const same = (p: Point, all: Point[]) => all.find((x) => x.part === p.part && x.text === p.text);
  return {
    fresh: after.filter((p) => { const had = same(p, before); return !had || (p.basis === "guess" && had.basis !== "guess"); }),
    sure: after.filter((p) => p.basis !== "guess" && same(p, before)?.basis === "guess"),
    gone: before.filter((p) => !same(p, after)),
  };
}

/** A new search adds to what was found before: what stands on an earlier link must keep it. */
export function add(before: Research | undefined, now: Research): Research {
  if (!before) return now;
  const both = <T extends Find>(a: T[], b: T[]) => [...b, ...a.filter((x) => !b.some((y) => y.url === x.url && y.text === x.text))];
  return { at: now.at, others: both(before.others, now.others), support: both(before.support, now.support), against: both(before.against, now.against),
    gap: now.gap || before.gap, answers: both(before.answers, now.answers) };
}

/** A model says where each point comes from; this checks it. A point counts as said only when its quote is in the
 *  person's own words, and as found only when its link is one the research brought back. Everything else is a guess. */
export function settle(raw: any, words: Word[], found?: Research): Sheet {
  const said = words.map((w) => ({ says: ` ${plain(w.said)} `, of: w.by ? { by: w.by } : w.asked === MAPPED ? { from: "map" as const } : {} }));
  const urls = new Set(found ? [...found.others, ...found.support, ...found.against, ...found.answers].map((f) => f.url) : []);
  const points = list(raw?.points).filter((p) => Object.hasOwn(PARTS, p?.part) && text(p.text)).map((p): Point => {
    const quote = plain(text(p.quote)), url = link(p.url);
    const base = { part: p.part as Part, text: text(p.text) };
    // Their own words first: only what they did not say themselves is said by someone else, or by the map.
    const theirs = p.basis === "said" && quote.length > 3 ? said.filter((s) => s.says.includes(` ${quote} `)).map((s) => s.of) : [];
    if (theirs.length) return { ...base, basis: "said", ...(theirs.find((of) => !("by" in of) && !("from" in of)) ?? theirs.find((of) => "by" in of) ?? theirs[0]) };
    if (p.basis === "found" && urls.has(url)) return { ...base, basis: "found", url };
    return { ...base, basis: "guess" };
  });
  return { points, next: list(raw?.next).map(text).filter(Boolean).slice(0, 3) };
}

/** What the news does not touch stays as it was, word for word and with its source: a model says only what is new, what that takes
 *  the place of, and what is gone. */
export function rework(before: Point[], raw: any, words: Word[], found?: Research): Sheet {
  const all: (Point | null)[] = [...before];
  for (const n of list(raw?.gone)) if (before[n - 1]) all[n - 1] = null;
  for (const p of list(raw?.points)) {
    const [point] = settle({ points: [p] }, words, found).points;
    if (!point) continue;
    const named = !!before[p.replaces - 1], at = named ? p.replaces - 1 : all.findIndex((x) => x?.part === point.part && plain(x.text) === plain(point.text));
    if (at < 0) all.push(point);
    else if (named || point.basis !== "guess") all[at] = point; // one that is only said again is no less known
  }
  return { points: all.filter((p) => p !== null), next: settle(raw, words).next };
}

export type Made = Pick<Version, "title" | "change" | "text" | "words" | "sheet">;

/** Adds a version that grew out of `parent`, and goes to it. */
export function grow(idea: Idea, parent: Version, made: Made, name: string): Idea {
  const id = Math.max(...idea.versions.map((v) => v.id)) + 1;
  idea.versions.push({ id, parent: parent.id, at: new Date().toISOString(), ...made });
  idea.current = id;
  if (name) idea.name = name;
  return idea;
}

export type Piece = { text: string; kind: "same" | "gone" | "new" };

/** The words that went and came between two texts. Another capital or comma is no other word. */
export function compare(from: string, to: string): Piece[] {
  const a = from.split(/(?<=\s)/), b = to.split(/(?<=\s)/), letters = (w: string) => plain(w).replaceAll(" ", "") || w.trim();
  const was = a.map(letters), is = b.map(letters);
  const long = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      long[i][j] = was[i] === is[j] ? long[i + 1][j + 1] + 1 : Math.max(long[i + 1][j], long[i][j + 1]);
  const out: Piece[] = [];
  const add = (word: string, kind: Piece["kind"]) => {
    const last = out.at(-1);
    if (!word) return;
    // A text's last word has no space after it: what is gone brings the one that keeps two words apart.
    if (last && !/\s$/.test(last.text)) { if (kind === "gone") word = " " + word; else last.text += " "; }
    if (last?.kind === kind) last.text += word; else out.push({ text: word, kind });
  };
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && was[i] === is[j]) { add(b[j++], "same"); i++; }
    else if (j >= b.length || (i < a.length && long[i + 1][j] >= long[i][j + 1])) add(a[i++], "gone");
    else add(b[j++], "new");
  }
  return out;
}
