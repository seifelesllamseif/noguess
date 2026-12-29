// What an idea needs next, one thing at a time: up to its score what only the person can say and what the AI finds out for them, then what fits that score.
import { leg, score, searched, type Idea, type Part, type Point, type Question, type Try, type Version } from "./idea.ts"

/** What someone answered to a question: in their own words, in those they picked, or that they do not know. */
export type Given = { said?: string; how?: "unsure" | "pick" }
export type All = Record<string, Given>
/** Whether going on from a question says that they do not know: nothing was answered to it as it came up, nor written since. What is picked now goes on by itself. */
export const unsaid = (was?: Given, is?: Given) => (!was || was.how === "unsure") && (!is?.said || is.how === "pick")
/** What is no question: what the AI is at, what is to be tried out, the numbers, the brief, what a copy of it lacks, what is new about it, and its score. */
export const WORK = "#work", TRY = "#try", SUM = "#sum", PLAN = "#plan", COPY = "#copy", NOW = "#now", ALL = "#all"
/** Whether a step is something they are asked. */
export const isAsk = (step?: string | null) => !!step && step[0] !== "#"

/** What they are asked about a version. What they answered once is not asked again, whichever version they go back to. */
export const asks = (v: Version): Question[] => (v.questions ?? []).filter((q) => !q.done)
/** What is to be worked in. Where they do not know, the AI takes the likeliest answer as a guess, and looks for it with the next search. */
export const answers = (v: Version, given: All) => asks(v).flatMap(({ q }): { q: string; said?: string; how?: string }[] => {
  const { said = "", how } = given[q] ?? {}
  return said.trim() ? [{ q, said: said.trim() }] : how === "unsure" ? [{ q, how: "suggest" }, { q, how: "look up" }] : []
})

/** The day of a try it is, from 1 on, and whether there is something to say of it: its days are over. */
export const dayOf = ({ since }: Try, now = Date.now()) => Math.max(1, Math.floor((now - Date.parse(since!)) / 864e5) + 1)
export const isOver = (it?: Try, now?: number) => !!it?.since && dayOf(it, now) > it.days
/** The try there is: one that is under way, or that is proposed for something this version still says. */
export const trying = ({ try: it }: Idea, v: Version) => it && (it.since || v.sheet?.points.some((p) => p.text === it.about)) ? it : undefined

/** The three ends there are: from which score on, what it says, and what to do then. Each of them is open at any time. */
export const ENDS = [
  { does: "turn", from: 0, to: 40, says: "Still shaky", name: "Other ways", short: "Other ways", range: "Under 40" },
  { does: "try", from: 40, to: 60, says: "Worth a real try", name: "Try it for real", short: "Try it", range: "40 to 59" },
  { does: "build", from: 60, to: 100, says: "Ready to build", name: "Build it", short: "Build it", range: "60 and up" },
] as const
/** The one that fits a score. */
export const fits = (n: number) => ENDS[n < 40 ? 0 : n < 60 ? 1 : 2]

/** What the AI does on the way to the score, and it goes on with by itself once somebody wants that. */
const WAYS = ["read", "look", "use", "work"] as const
export type Does = "answer" | "on" | "hear" | "shown" | "start" | "goes" | "tried" | "ways" | "build" | "turn" | "try" | (typeof WAYS)[number]
export type Todo = { does: Does; q?: string; /** How many questions are left. */ left?: number; /** The version it goes on to. */ v?: number; /** What it says, where that is not always the same. */ says?: string }
export const isRun = ({ does }: Todo) => (WAYS as readonly string[]).includes(does)
/** What takes the AI, which does one thing at a time. */
export const isAI = (to: Todo) => isRun(to) || to.does === "turn" || to.does === "try"

/**
 * What comes next. `given` is what they answered to this version, and `step` what they are at, which they are done with then. There is an end
 * to it: three questions, one search and one more version, then there is a score. All more is up to the person, and the same each time.
 */
export function todo(idea: Idea, v: Version, given: All, step?: string | null): Todo {
  if (!v.sheet) return { does: "read" }
  const it = trying(idea, v), n = score(idea, v), all = asks(v), web = searched(idea, v)
  if (step === TRY && it && !it.since) return { does: "start" }
  if (step === PLAN) return { does: "build" }
  // Before there is a score they are asked first, and from then on only where they want that.
  const left = all.filter(({ q }) => q !== step && !given[q]), from = all.findIndex(({ q }) => q === step), next = left.find((q) => all.indexOf(q) > from) ?? left[0]
  if (next && (n === null || isAsk(step))) return { does: "answer", q: next.q, left: left.length }
  if (!web) return { does: "look" }
  // It is worked in already, in what grew out of this one.
  const on = web.waits && idea.versions.findLast((x) => x.used && x !== v && x.at >= web.v.research!.at && leg(idea, x).includes(v))
  if (on && !answers(v, given).length) return { does: "on", v: on.id, says: `On to ${on.id}` }
  if (web.waits) return { does: "use", says: n === null ? undefined : "Work it in" }
  if (answers(v, given).length) return { does: "work" }
  if (idea.heard?.length) return { does: "hear" }
  if (isOver(it) || it?.since && step === TRY) return { does: "tried" }
  const { does } = fits(n!)
  return does === "turn" && v.directions?.length ? { does: "ways" } : does !== "try" || !it ? { does } : it.since ? { does: "goes", says: `Day ${dayOf(it)} of ${it.days}` } : { does: "shown" }
}

/** Which of the three ends that is, where it is one. */
export const endOf = ({ does }: Todo) => does === "ways" ? "turn" : does === "shown" || does === "goes" ? "try" : ENDS.find((end) => end.does === does)?.does

/** So many of them. */
export const some = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : what.endsWith("s") ? "es" : "s"}`
const SAYS: Partial<Record<Does, string>> = { read: "Score it", look: "Score it", use: "Score it", work: "Work it in", hear: "See what they said", start: "I’ll try it", tried: "What happened?", turn: "Other ways", ways: "Other ways", try: "Try it for real", shown: "Try it for real", build: "Build it" }
/** What Next says it does. */
export const says = ({ does, left = 0, says }: Todo, step?: string | null, open = false) => open ? "I don’t know" : says ?? SAYS[does] ?? (isAsk(step) ? "Next" : `Answer ${some(left, "question")}`)

export type Mark = { from: number; to: number; part: Part }
/** Letters and numbers only, in small letters: how two words are the same. */
const bare = (word: string) => word.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")
const LITTLE = new Set("with they their them this that these those have has had from like some what when where which while who will would could should can gets get got are was were for and but the not than then there your you our his her she its into about over out also more most very just been being does did any all one only each".split(" "))
/** Says little by itself, as "with" does; "landline" and "78" say much. */
const weak = (word: string) => !/\p{N}/u.test(word) && (word.length < 3 || LITTLE.has(word)), weighs = (word: string) => weak(word) ? 0.1 : word.length > 5 || /\p{N}/u.test(word) ? 2 : 1
/**
 * The words of a text that a person should see first: for each point the ones the AI gave with it, else the longest run of words the
 * text has in common with it. None twice, in the order of the text.
 */
export function marks(text: string, points: Point[]): Mark[] {
  const words = [...text.matchAll(/\S+/g)].map((m) => ({ at: m.index, end: m.index + m[0].length, is: bare(m[0]) })).filter((w) => w.is), found: (Mark & { much: number })[] = []
  for (const { part, text: says, mark } of points) {
    const own = (mark ?? says).split(/\s+/).map(bare).filter(Boolean)
    let best = { much: 0, from: 0, to: 0 }
    for (let i = 0; i < words.length; i++) for (let j = 0; j < own.length; j++) {
      let n = 0, much = 0
      // Over the end of a sentence nothing belongs together.
      while (n < 9 && i + n < words.length && words[i + n].is === own[j + n]) { much += weighs(own[j + n++]); if (/[.!?؟:]\s*$/.test(text.slice(words[i + n - 1].at, words[i + n - 1].end))) break }
      if (much > best.much) best = { much, from: i, to: i + n - 1 }
    }
    let { from, to } = best
    // A run neither begins nor ends with a word that says little.
    while (from < to && weak(words[from].is)) from++
    while (to > from && weak(words[to].is)) to--
    if (mark ? best.much : words.slice(from, to + 1).filter((w) => !weak(w.is)).length > 1) found.push({ from: words[from].at, to: words[from].at + text.slice(words[from].at, words[to].end).replace(/[\p{P}]+$/u, "").length, part, much: best.much })
  }
  // Where two say the same words, the one that says more has them.
  const kept: typeof found = []
  for (const m of found.toSorted((a, b) => b.much - a.much)) if (!kept.some((k) => m.from < k.to && k.from < m.to)) kept.push(m)
  return kept.sort((a, b) => a.from - b.from).map(({ from, to, part }) => ({ from, to, part }))
}
