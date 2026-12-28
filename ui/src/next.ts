// What an idea needs next, one thing at a time: first what only the person can say, then what the AI can find out for them.
import { PARTS, RIGHT, copied, fills, research, roots, type Idea, type Part, type Point, type Research, type Try, type Version } from "./idea.ts"

/** What someone answered: that a guess is right, what is true in their own words or in those they picked, that they do not know, or that they skip it. */
export type Given = { said?: string; how?: "right" | "unsure" | "skip" | "pick" }
export type All = Record<string, Given>
/** Whether going on from there skips it: nothing was answered to it as it came up, nor written since. What is picked now goes on by itself. */
export const skips = (was?: Given, is?: Given) => (!was || was.how === "skip") && (!is?.said || is.how === "pick")
/** One thing the person is asked: a guess, by its place in the sheet, or a question of the AI. The engine knows it by its `q`. */
export type Ask = { q: string; options: string[]; point?: Point; n?: number }
/** What is no question: what was found, that the AI has asked already, what it is at, what is to be tried out, the numbers, the brief, what a copy of it lacks, what is new about it, and how much of all is proven. */
export const FOUND = "#found", ASKED = "#asked", WORK = "#work", TRY = "#try", SUM = "#sum", PLAN = "#plan", COPY = "#copy", NOW = "#now", ALL = "#all"
/** Whether a step is something they are asked. */
export const isAsk = (step?: string | null) => !!step && ![FOUND, WORK, TRY, SUM, PLAN, COPY, NOW, ALL].includes(step)

const ORDER = Object.keys(PARTS) as Part[]
/** All there is to say about a version, around the flower. A guess that was called right stays among them: nothing is counted anew half way. */
export const asks = (v: Version, given: All): Ask[] => [
  ...(v.sheet?.points ?? []).map((point, n) => ({ q: `${RIGHT} ${point.text}`, options: [], point, n }))
    .filter(({ q, point }) => point.basis === "guess" || given[q]?.how === "right").sort((a, b) => ORDER.indexOf(a.point.part) - ORDER.indexOf(b.point.part)),
  ...(v.questions ?? []),
]

/** What is to be worked in. For a question they do not know the answer to, the AI takes the likeliest one as a guess, and looks for it with the next search. */
export const answers = (v: Version, given: All) => asks(v, given).flatMap(({ q, point }): { q: string; said?: string; how?: string }[] => {
  const { said = "", how } = given[q] ?? {}
  return said.trim() ? [{ q, said: said.trim() }] : how !== "unsure" ? [] : [...(point ? [] : [{ q, how: "suggest" }]), { q, how: "look up" }]
})

/** The day of a try it is, from 1 on, and whether there is something to say of it: its days are over. */
export const dayOf = ({ since }: Try, now = Date.now()) => Math.max(1, Math.floor((now - Date.parse(since!)) / 864e5) + 1)
export const isOver = (it?: Try, now?: number) => !!it?.since && dayOf(it, now) > it.days

export type Does = "answer" | "found" | "hear" | "shown" | "start" | "tried" | "build" | /** The AI's. */ "work" | "read" | "ask" | "look" | "use" | "copy" | "try"
export type Todo = { does: Does; q?: string; /** How many guesses, or questions, are left. */ left?: number }

/** How many things a search brought back. */
export const finds = (web?: Research) => web ? web.others.length + web.support.length + web.against.length + web.answers.length : 0
/** The version whose finds are not worked in yet: neither did the person see them, nor was what grew out of it made from them. An earlier noguess did not say so, but its lines do: those that are new are from another search. */
export function news(idea: Idea, v: Version, of: (v: number) => All): Version | undefined {
  const before = roots(idea, v), at = before.findIndex((x) => x.research), web = before[at]
  return web && finds(web.research) && !of(web.id)[FOUND] && !before.slice(0, at).some((x) => x.used || x.sheet?.points.some((p) => p.basis === "found" && !p.now)) ? web : undefined
}

/**
 * What comes next. `of` is what they answered to a version, and `step` what they are at, which they are done with then. With `auto`
 * what was found is worked in without asking. It ends: the AI asks twice and searches twice at most, copies the idea once to see what a copy
 * lacks, then it finds one thing to try for what nobody can know from here, and all more is up to the person.
 */
export function todo(idea: Idea, v: Version, of: (v: number) => All, step?: string | null, auto = false): Todo {
  if (!v.sheet) return { does: "read" }
  const it = idea.try
  if (step === TRY && it && !it.since) return { does: "start" }
  if (step === PLAN) return { does: "build" }
  const web = news(idea, v, of)
  if (web && step === FOUND) return { does: "use" } // what they answered so far goes along
  const given = of(v.id), all = asks(v, given), left = all.filter(({ q, point }) => q !== step && !given[q] && !(it?.since && point?.text === it.about)), // what they try out right now shows itself
    from = all.findIndex(({ q }) => q === step)
  const next = left.find((a) => all.indexOf(a) > from) ?? left[0]
  if (next) return { does: "answer", q: next.q, left: left.filter((a) => !a.point === !next.point).length }
  if (answers(v, given).length) return { does: "work" }
  if (idea.heard?.length) return { does: "hear" }
  // What they put off once does not come up by itself again, in no version after it either.
  const before = roots(idea, v), off = before.some((x) => of(x.id)[TRY])
  if (isOver(it) && step !== TRY && !off) return { does: "tried" }
  if (web) return { does: auto ? "use" : "found" }
  const asked = before.filter((x) => x.questions).length + +(ASKED in given && !v.questions), lacks = fills(v.sheet).some((f) => f !== 1)
  if (lacks && !asked) return { does: "ask" }
  if (!research(idea, v) || before.filter((x) => x.research).length < 2 && idea.open.some((o) => o.how === "look up" && !o.looked)) return { does: "look" }
  if (lacks && asked < 2) return { does: "ask" }
  if (!copied(idea, v) && (!idea.map || idea.map.off)) return { does: "copy" }
  if (off || !v.sheet.points.some((p) => p.basis === "guess")) return { does: "build" }
  return { does: it ? it.since ? "build" : "shown" : v.words.some((w) => w.tried) ? "build" : "try" }
}
/** What the AI does by itself, with nobody there. */
export const isAI = (does: Does) => !["answer", "found", "hear", "shown", "start", "tried", "build"].includes(does)

/** So many of them. */
export const some = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : what.endsWith("s") ? "es" : "s"}`
/** What Next says it does. */
export const says = ({ does, q, left = 0 }: Todo, step?: string | null, skip = false) => skip ? "Skip" : ({
  answer: step ? "Next" : q?.startsWith(RIGHT) ? `Check ${some(left, "guess")}` : `Answer ${some(left, "question")}`,
  found: "See what it found", hear: "See what they said", shown: "See what to try", start: "I’ll try it", tried: "What happened?", build: "Build it", try: "Find what to try", work: "Work it in", use: "Work it in", read: "Find the guesses", ask: "Ask me", look: "Search the web", copy: "Can it be copied?",
})[does]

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
