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
export type Point = { part: Part; text: string; basis: Basis; url?: string };
export type Sheet = { points: Point[]; next: string[] };

/** What the person said, and what they were asked when they said it. */
export type Word = { asked?: string; said: string };
export type Question = { q: string; options: string[] };
export type Direction = { change: string; text: string; cost: string };
export type Find = { text: string; url: string };
export type Research = { at: string; others: (Find & { name: string })[]; support: Find[]; against: Find[]; gap: string; answers: (Find & { q: string })[] };

export type Version = {
  id: number;
  parent: number | null;
  at: string;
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

/** A question nobody could answer: kept for later, or to be looked up with the next research. */
export type Open = { q: string; how: "later" | "look up" };
export type Idea = { id: string; name: string; state: State; current: number; versions: Version[]; open: Open[] };

export const text = (x: unknown) => (typeof x === "string" ? x.trim() : "");
export const list = (x: unknown): any[] => (Array.isArray(x) ? x : []);
export const link = (x: unknown) => (/^https?:\/\/\S+$/i.test(text(x)) ? text(x) : "");

const plain = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function version(idea: Idea, id: number): Version {
  const found = idea.versions.find((v) => v.id === id);
  if (!found) throw new Error("That version is not there any more.");
  return found;
}

/** The line of the tree each version is on: the first to grow out of one goes on with its line, the others start their own. */
export function lanes(versions: Version[]): number[] {
  const line = new Map<number, number>(), grew = new Set<number>();
  let last = 0;
  return versions.map(({ id, parent }) => {
    const at = parent === null ? 0 : grew.has(parent) ? ++last : line.get(parent)!;
    if (parent !== null) grew.add(parent);
    line.set(id, at);
    return at;
  });
}

/** The research a version stands on: its own, or that of the nearest version it grew out of. */
export function research(idea: Idea, v: Version): Research | undefined {
  for (let at: Version | undefined = v; at; at = idea.versions.find((x) => x.id === at!.parent)) if (at.research) return at.research;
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
  const said = words.map((w) => ` ${plain(w.said)} `);
  const urls = new Set(found ? [...found.others, ...found.support, ...found.against, ...found.answers].map((f) => f.url) : []);
  const points = list(raw?.points).filter((p) => p?.part in PARTS && text(p.text)).map((p): Point => {
    const quote = plain(text(p.quote)), url = link(p.url);
    const base = { part: p.part as Part, text: text(p.text) };
    if (p.basis === "said" && quote.length > 3 && said.some((s) => s.includes(` ${quote} `))) return { ...base, basis: "said" };
    if (p.basis === "found" && urls.has(url)) return { ...base, basis: "found", url };
    return { ...base, basis: "guess" };
  });
  return { points, next: list(raw?.next).map(text).filter(Boolean).slice(0, 3) };
}

/** Adds a version that grew out of `parent`, and goes to it. */
export function grow(idea: Idea, parent: Version, made: Pick<Version, "change" | "text" | "words" | "sheet">, name: string): Idea {
  const id = Math.max(...idea.versions.map((v) => v.id)) + 1;
  idea.versions.push({ id, parent: parent.id, at: new Date().toISOString(), ...made });
  idea.current = id;
  if (name) idea.name = name;
  return idea;
}

export type Piece = { text: string; kind: "same" | "gone" | "new" };

/** The words that went and came between two texts. */
export function compare(from: string, to: string): Piece[] {
  const a = from.split(/(?<=\s)/), b = to.split(/(?<=\s)/);
  const long = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      long[i][j] = a[i].trim() === b[j].trim() ? long[i + 1][j + 1] + 1 : Math.max(long[i + 1][j], long[i][j + 1]);
  const out: Piece[] = [];
  const add = (word: string, kind: Piece["kind"]) => {
    const last = out.at(-1);
    if (last?.kind === kind) last.text += word; else if (word) out.push({ text: word, kind });
  };
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i].trim() === b[j].trim()) { add(b[j++], "same"); i++; }
    else if (j >= b.length || (i < a.length && long[i + 1][j] >= long[i][j + 1])) add(a[i++], "gone");
    else add(b[j++], "new");
  }
  return out;
}
