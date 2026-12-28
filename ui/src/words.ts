// An export speaks the languages the person picks. What it says around the idea is the same for every idea, so a language
// is asked for that once; what it says of the idea is asked for as it changes.
import { briefed, counted, research, roots, type Idea, type Version } from "./idea.ts"
import { each } from "./sum.ts"

/** What stands around an idea in an export, and how Arabic says it. */
const ARABIC = {
  "The problem": "المشكلة",
  "Who it is for": "لمن هي",
  "What it is": "ما هي",
  "What they use today": "ماذا يستخدمون اليوم",
  "Why they would switch": "لماذا قد ينتقلون إليها",
  "What must be true": "ما يجب أن يكون صحيحًا",
  "What is hard to copy": "ما يصعب نسخه",
  "Known": "معروف",
  "A guess": "تخمين",
  "Partly known": "معروف جزئيًا",
  "Nothing said yet": "لم يُذكر شيء بعد",
  "Found on the web": "من الويب",
  "New": "جديد",
  "Gone": "أُزيل",
  "still guesses": "ما زالت تخمينات",
  "What is known and what is a guess": "ما هو معروف وما هو تخمين",
  "What changed": "ما الذي تغيّر",
  "The idea": "الفكرة",
  "The brief": "الموجز",
  "The first version": "النسخة الأولى",
  "In it too": "وفيها أيضًا",
  "Not in it": "ليس فيها",
  "It works when": "تنجح عندما",
  "Still to find out": "ما بقي أن نعرفه",
  "What the web says": "ما يقوله الويب",
  "not checked": "لم يُتحقق منه",
  "What was asked": "ما سُئل عنه",
  "There already": "الموجود بالفعل",
  "What nobody seems to do yet": "ما لا يبدو أن أحدًا يفعله بعد",
  "For it": "ما يؤيدها",
  "Against it": "ما يعارضها",
  "What was tried": "ما جُرّب",
  "Right if": "صحيح إذا",
  "Wrong if": "خطأ إذا",
  "The numbers": "الأرقام",
  "1 to 2": "1 إلى 2",
  "What is left": "ما يتبقى",
  "Altogether": "المجموع",
  "About 5": "حوالي 5",
  "50 ways it can go, all as likely": "50 احتمالًا، كلها متساوية",
  "Something is left 7 of 10 times": "يتبقى شيء في 7 من كل 10 مرات",
  "Something is left every time": "يتبقى شيء في كل مرة",
  "Nothing is left any time": "لا يتبقى شيء في أي مرة",
  "To start": "تكلفة البداية",
  "Earned back in a year 7 of 10 times": "تعود التكلفة خلال سنة في 7 من كل 10 مرات",
  "Earned back in a year every time": "تعود التكلفة خلال سنة في كل مرة",
  "Not earned back in a year": "لا تعود التكلفة خلال سنة",
  "month 1": "الشهر 1",
  "later": "لاحقًا",
  "Months to earn it back": "أشهر حتى تعود تكلفتها",
  "1 or more": "1 أو أكثر",
  "The market": "السوق",
  "1 in 90 of them is yours after a year": "1 من كل 90 منهم معك بعد سنة",
  "Other directions": "اتجاهات أخرى",
  "How it got here": "كيف وصلت إلى هنا",
  "version": "النسخة",
  "First thought": "الفكرة الأولى",
  "From its map": "من خريطتها",
}
export type Label = keyof typeof ARABIC
export type Words = Record<string, string>

const NAMES = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" })
/** What a language is called, by its code; nothing where it is no code. */
export const called = (code: string) => { try { return NAMES.of(code); } catch { return undefined; } }
const by = new Map<string, string>()
/** A language by whatever a person calls it, in English or in itself: fr for French and for français. The model knows the rest of them. */
export function code(name: string) {
  if (called(name)) return Intl.getCanonicalLocales(name)[0]
  const az = [..."abcdefghijklmnopqrstuvwxyz"], two = az.flatMap((a) => az.map((b) => a + b))
  // Looked for where someone wrote a name, which is seldom: it takes a moment.
  if (!by.size) for (const c of [...two, ...two.flatMap((x) => az.map((z) => x + z))]) {
    const name = called(c)
    if (name) for (const n of [name, new Intl.DisplayNames([c], { type: "language" }).of(c)!]) if (!by.has(n.toLowerCase())) by.set(n.toLowerCase(), c)
  }
  return by.get(name.toLowerCase()) ?? name
}
/** The language of someone's words, wherever they live: ar for ar-EG. */
export function spoken(code: unknown) {
  if (typeof code !== "string" || !called(code)) return undefined
  const { language, script } = new Intl.Locale(code)
  return script ? `${language}-${script}` : language
}
/** The language an idea is written in. One that was read before that was asked for shows it by its letters. */
export const own = (idea: Idea) => idea.lang ?? (/^\P{L}*\p{Script=Arabic}/u.test(idea.versions[0].text) ? "ar" : "en")

export const LABELS = Object.keys(ARABIC)

const words = (idea: Idea, lang: string): Words => ({ ...(lang === "ar" && ARABIC), ...idea.told?.[lang] })
/** How a language says the lines of an export. What was never said in it stays as it is. */
export function into(idea: Idea, lang?: string): (line: string) => string {
  const had = lang ? words(idea, lang) : {}
  // Between letters that are read from the right, the sign of a price would jump to its other side: £14.99 is held together.
  return (line) => { const said = Object.hasOwn(had, line) ? had[line] : line; return /[\u0590-\u08ff]/.test(said) ? said.replace(/\p{Sc}\d+(?:[.,]\d+)*/gu, "\u2066$&\u2069") : said }
}

/** What an export of a version has to say that was never said in a language: what its picture and its cover show of it, and the
 *  rest. With `base` it only says what changed between the two. */
export function missing(idea: Idea, lang: string, v: Version, base?: Version | null): { seen: string[]; rest: string[] } {
  const had = words(idea, lang), web = research(idea, v), of = (x?: Version | null) => (x ? [x.text, x.title, ...(x.sheet?.points ?? []).map((p) => p.text)] : [])
  const lack = (all: string[]) => [...new Set(all)].filter((line) => /\p{L}/u.test(line) && !Object.hasOwn(had, line)), sum = counted(idea, v)?.numbers
  const seen = lack([...(lang === "en" ? [] : LABELS), ...(lang === own(idea) ? [] : [idea.name, ...of(v), ...of(base)].filter((line) => !LABELS.includes(line)))])
  const rest = lang === own(idea) || base ? [] : [
    ...roots(idea, v).map((x) => x.title), ...(briefed(idea, v)?.brief ?? []).map((it) => it.text), ...v.words.filter((w) => w.tried).flatMap((w) => [w.asked!, w.said, w.yes!, w.no!]), ...(sum ? [sum.title, sum.unit, sum.money ?? "", ...sum.lines.map((row) => row.name), ...each(sum).map((n) => n.name)] : []),
    ...(idea.try?.since ? [idea.try.do] : []), ...(v.sheet?.next ?? []), ...idea.open.map((o) => o.q), ...(v.directions ?? []).flatMap((d) => [d.title, d.text, d.cost]),
    ...(web ? [...[...web.answers, ...web.against].flatMap((f) => f.q ?? []), ...[...web.answers, ...web.others, ...web.support, ...web.against].map((f) => f.text), web.gap] : []),
  ].filter((line) => !LABELS.includes(line))
  return { seen, rest: lack(rest).filter((line) => !seen.includes(line)) }
}
