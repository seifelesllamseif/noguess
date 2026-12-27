// What the numbers of an idea come to. It is worked out here and nowhere else, from the numbers one sees: a model would say something that only looks right.
import type { Count, Numbers } from "./idea.ts"

type Row = Numbers["lines"][number]
/** What is taken for each number. */
type As = (n: Count) => number
const low: As = (n) => n.low, high: As = (n) => n.high, middle: As = (n) => (n.low + n.high) / 2

/** Its numbers, each once: the same name is the same number, wherever it stands. */
export const each = (sum: Numbers) => [...new Map([...sum.lines.flatMap((row) => row.of), ...sum.once ?? [], ...sum.people ?? []].map((n) => [n.name, n])).values()]
const times = (row: Row, as: As) => row.of.reduce((all, n) => all * as(n) / (n.percent ? 100 : 1), 1)
const total = (sum: Numbers, as: As) => sum.lines.reduce((all, row) => all + (row.out ? -1 : 1) * times(row, as), 0)
/** What one line comes to, from its least to its most. */
export const comes = (row: Row): [number, number] => [times(row, low), times(row, high)]

/** What all of it comes to, from the least it can be to the most. What only comes in is best at its high end, and what only goes out at its low one. For a number that does both, both are tried. */
export function range(sum: Numbers): [number, number] {
  const names = (out: boolean) => new Set(sum.lines.filter((row) => !!row.out === out).flatMap((row) => row.of.map((n) => n.name))), ins = names(false), outs = names(true)
  const both = [...ins].filter((name) => outs.has(name)), all: number[] = []
  for (let bits = 0; bits < 2 ** both.length; bits++) for (const best of [true, false]) all.push(total(sum, (n) => {
    const i = both.indexOf(n.name)
    return (i < 0 ? ins.has(n.name) === best : bits >> i & 1) ? n.high : n.low
  }))
  return [Math.min(...all), Math.max(...all)]
}

/** What is paid once before it begins, from the least to the most. */
export const starts = ({ once = [] }: Numbers) => [low, high].map((as) => once.reduce((all, n) => all + as(n), 0)) as [number, number]
/** In how many months that has come back, at best and at worst: none where it never does, or where nothing of the kind comes in. */
export function months(sum: Numbers): [number, number] | undefined {
  const [from, to] = starts(sum), [least, most] = range(sum), of = (cost: number, left: number) => left > 0 ? Math.max(1, Math.ceil(cost / left)) : Infinity
  return to && sum.unit === sum.money && most > 0 ? [of(from, most), of(to, least)] : undefined
}

/** What that is called. */
export const leaves = (sum: Numbers) => sum.lines.some((row) => row.out) ? "What is left" : "Altogether"

/** The number it hangs on most: from one of its ends to the other the whole changes more than it does for any other. None where all are known. */
export function most(sum: Numbers): Count | undefined {
  const far = (one: Count) => Math.abs(total(sum, (n) => n.name === one.name ? n.high : middle(n)) - total(sum, (n) => n.name === one.name ? n.low : middle(n)))
  return each(sum).filter((n) => far(n) > 0).sort((a, b) => far(b) - far(a))[0]
}

/** How much a number has to be for as much to come in as goes out, with the others in their middle, and whether that is the least or the most it may be. None where it cannot be that. */
export function even(sum: Numbers, { name, percent }: Count): [number, "from" | "up to"] | undefined {
  const at = (x: number) => total(sum, (n) => n.name === name ? x : middle(n)), more = at(1) - at(0), x = -at(0) / more
  return sum.lines.some((row) => row.out) && x > 0 && x <= (percent ? 100 : 1e12) ? [x, more > 0 ? "from" : "up to"] : undefined
}

/** The same sum with a number in it as someone wants it. Where both ends are the same, they know it. */
export function having(sum: Numbers, name: string, [low, high]: [number, number]): Numbers {
  const now = (of: Count[] = []) => of.map((n) => n.name === name ? { ...n, low, high, basis: low === high ? "said" as const : "guess" as const } : n)
  return { ...sum, lines: sum.lines.map((row) => ({ ...row, of: now(row.of) })), once: now(sum.once), people: now(sum.people) }
}

/** The next of 1, 2, 5, 10, 20, 50 and so on. */
const round = (n: number) => { const ten = 10 ** Math.floor(Math.log10(n)); return [1, 2, 5, 10].find((k) => k * ten >= n)! * ten }
/** How far the ends of a number can be pulled, and in what steps: whole ones where it is whole. */
export const reach = ({ low, high, percent }: Count) => { const top = percent ? 100 : round(high * 1.5); return { top, step: Math.max(low % 1 || high % 1 ? 0 : 1, round(top / 100)) } }

const EXACT = new Intl.NumberFormat("en", { maximumFractionDigits: 2 }), MILLIONS = new Intl.NumberFormat("en", { maximumFractionDigits: 2, notation: "compact" }), ROUGH = new Intl.NumberFormat("en", { maximumSignificantDigits: 3 }), LARGE = new Intl.NumberFormat("en", { maximumSignificantDigits: 3, notation: "compact" })
/** `to` is how a language says 1 to 2. Where that is read from the right, each of them is held together: a minus or the sign of money would jump to its other side. */
const both = (low: string, high: string, to = "", end = "") => {
  const own = (n: string) => /[\u0590-\u08ff]/.test(to) ? `\u2066${n}\u2069` : n
  return low === high ? own(high + end) : (/1\D+2/.test(to) ? to : "1 to 2").replace(/[12]/g, (n) => own(n === "1" ? low : high + end))
}
/** 3.5M is easier to read than 3,500,000, where nothing is lost by it, and 0.004 is not nothing. */
const exact = (n: number) => (n < 1 ? ROUGH : n < 1e6 || n >= 1e12 || n % (n < 1e9 ? 1e4 : 1e7) ? EXACT : MILLIONS).format(n)
/** How much one number is: 6 to 14, or 25%. Beside a small one the other is written out: 3 to 8M is 3 million to whoever reads it. */
export const much = ({ low, high, percent }: Pick<Count, "low" | "high" | "percent">, to?: string) => both(exact(low), low && low < 1e3 && high >= 1e6 ? EXACT.format(high) : exact(high), to, percent ? "%" : "")
/** In how many months what it takes to start has come back: 2 to 14, or 2 or more, as a language says it. */
export const back = ([best, worst]: [number, number], to?: string, more = "1 or more") => worst > 120 ? more.replace("1", exact(best)) : much({ low: best, high: worst }, to)
/** What was worked out, to three digits, and in whole ones from ten on: it is known no better than that. */
export const about = (n: number) => { const is = Math.abs(n); return is < 10 ? ROUGH.format(is) : (is < 1e6 ? ROUGH : LARGE).format(Math.round(is)) }
/** The same from its least to its most. The sign of money stands before it, any other word after. */
export function comesTo([low, high]: [number, number], unit: string, to?: string): string {
  const money = /^\p{L}{0,3}\p{Sc}$/u.test(unit), of = (n: number) => { const is = about(n); return (n < 0 && is !== "0" ? "\u2212" : "") + (money ? unit : "") + is }
  return both(of(low), of(high), to) + (money || !unit ? "" : ` ${unit}`)
}

/** How many times as much a word makes of the number before it: `has` in src/idea.rs knows the same ones. */
const many = (word: string) => /^(k|thousand|tsd|tausend|mil(le)?|ألف|آلاف)$/i.test(word) ? 1e3 : /^(mn?|mio|millions?|millionen|millones|مليون|ملايين)$/i.test(word) ? 1e6 : /^(bn?|mrd|billions?|milliarden|milliards|مليار)$/i.test(word) ? 1e9 : 1
/** What someone writes for how much it is: 6 to 14, 6-14, or 9. Three digits behind a sign or a space are thousands, wherever they write it 1,200 or 1.200 or 1 200, but for those of 0.125. */
export function read(said: string, percent?: boolean): [number, number] | undefined {
  const plain = said.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) & 15)).replace(/(?<![\d.,])(?!0\D)\d{1,3}(?:[.,'’\u066c\s]\d{3})+(?!\d)/g, (n) => n.replace(/\D/g, "")).replace(/(\d)[,\u066b](?=\d)/g, "$1.")
  const all = [...plain.matchAll(/(\d+(?:\.\d+)*)\s*(\p{L}*)/gu)].map(([, n, word]) => ({ n: +n, by: many(word) })), [one, two = one] = all
  if (!one || all.length > 2) return undefined
  // 5 to 10 thousand: both of them are.
  if (one.by === 1 && one.n < two.n) one.by = two.by
  const ends = [one, two].map(({ n, by }) => +(n * by).toPrecision(12)), low = Math.min(...ends), high = Math.max(...ends)
  return high > 0 && high <= (percent ? 100 : 1e12) ? [low, high] : undefined
}
