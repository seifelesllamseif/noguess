import type { Numbers } from "@/idea"
import { backs, comesTo, costs, heap, leaves, lefts, plain, range, sign, type Says } from "@/sum"
import { side } from "@/version"

// The numbers of an idea as seeds: one for each of fifty ways it can go, or for some of the people there are. The card has these pictures
// (numbers.tsx), and so has the page that is printed (export.tsx): they are as wide as there is room, and what stands below them is text.
// A solid one is what the line above them counts, a ring is what it does not.

/** As they are here: in no other language. */
export const HERE: Says = { t: (label) => label, say: (line) => line }

const ACROSS = 30
const Seed = ({ i, x, y, r = 0.43, as }: { i: number; x: number; y: number; r?: number; as?: string | false }) => <circle r={as === "not" ? r - 0.07 : r} className={as || undefined} style={{ transform: `translate(${x}px, ${7 - y}px)`, "--i": i } as React.CSSProperties} />
const Ground = ({ label, children }: { label: string; children: React.ReactNode }) => <svg viewBox={`0 0 ${ACROSS} 7.1`} role="img" aria-label={label} className="seeds">{children}</svg>

/** Whole, or not there at all: how many letters it takes, of how much there is (in hundredths of what is around it). */
const fits = (...of: [number, number][]) => ({ overflow: "hidden", maxWidth: `calc(min(${of.map(([wide, letters]) => `${wide}cqi - ${letters}ch`).join()}) * 999)` })
/** What is left, from the least it can be to the most. */
export function Heap({ sum, on = HERE }: { sum: Numbers; on?: Says }) {
  const ends = range(sum), { wall, seeds } = heap(lefts(sum), ends, ACROSS), loses = costs(sum), zero = wall > 0 && wall < ACROSS, at = (100 * wall) / ACROSS
  const to = on.t("1 to 2"), dir = side(to), unit = on.say(sum.unit), money = sign(unit), [least, none, most] = [ends[0], 0, ends[1]].map((n) => comesTo([n, n], money, to)), half = none.length / 2 + 1
  return (
    <figure dir="ltr">
      <Ground label={`${on.t(leaves(sum))}: ${comesTo(ends, unit, to)}`}>
        <path d={`M0 7.05H${ACROSS}`} />
        {zero && <path d={`M${wall} 7.05v0.6`} />}
        {seeds.map(([x, y], i) => <Seed key={i} i={i} x={x + 0.5} y={y + 0.5} as={loses && x < wall && "not"} />)}
      </Ground>
      {/* What it can come to at the two ends counts most, then the zero under its line, and then the word for it. */}
      <figcaption aria-hidden className="relative flex justify-between">
        <bdi dir={dir}>{least}</bdi>
        {zero && <bdi dir={dir} className="absolute -translate-x-1/2" style={{ left: `${at}%`, ...fits([at, least.length + half], [100 - at, most.length + half]) }}>{none}</bdi>}
        <bdi dir={dir} className="flex whitespace-pre">{most}{unit !== money && <span style={fits([zero ? 100 - at : 100, (zero ? half : least.length + 1) + most.length + unit.length + 1])}> {unit}</span>}</bdi>
      </figcaption>
    </figure>
  )
}

const MONTHS = [1, 3, 6, 12, 24, Infinity], WIDE = ACROSS / MONTHS.length
/** In which month what it takes to start has come back. */
export function Boxes({ sum, on = HERE }: { sum: Numbers; on?: Says }) {
  const all = backs(sum).map((n) => MONTHS.findIndex((end) => n <= end)), full = Math.max(...MONTHS.map((_, box) => all.filter((at) => at === box).length))
  // As large as the fullest box has room for.
  const side = [4, 5, 6].find((n) => Math.ceil(full / n) * (4 / n) <= 7) ?? 7, d = 4 / side
  return (
    <figure dir="ltr">
      <Ground label={plain.start(sum, on)}>
        {MONTHS.map((_, box) => <path key={box} d={`M${box * WIDE + 0.25} 5.2V7.05h${WIDE - 0.5}V5.2`} />)}
        {all.map((box, i) => { const at = all.slice(0, i).filter((b) => b === box).length; return <Seed key={i} i={i} r={0.43 * d} x={box * WIDE + 0.5 + ((at % side) + 0.5) * d} y={(Math.floor(at / side) + 0.5) * d + 0.1} as={MONTHS[box] > 12 && "not"} /> })}
      </Ground>
      <figcaption aria-hidden className="grid grid-cols-6 text-center">{MONTHS.map((n, i) => <span key={n}>{n === Infinity ? on.t("later") : i ? n : on.t("month 1")}</span>)}</figcaption>
    </figure>
  )
}

/** One place in the middle and half circles around it, from there outwards. */
const PLACES = [[0, 0], ...[1, 2, 3, 4, 5, 6, 7].flatMap((row) => { const n = Math.round(Math.PI * row); return Array.from({ length: n + 1 }, (_, i) => Math.PI * (i / n - 0.5)).sort((a, b) => Math.abs(a) - Math.abs(b)).map((turn) => [Math.sin(turn) * row * 0.92, Math.cos(turn) * row * 0.92]) })]
const OF = ["all", "near", "yours"]
/** What they are called where one asks for money. */
export const SIZES = ["TAM", "SAM", "SOM"]
/** All the people there are, those in reach, and in their middle those who are there after a year. */
export function Crowd({ sum, on = HERE }: { sum: Numbers; on?: Says }) {
  const [all, near, yours] = sum.people!.map((n) => n.low + n.high), of = (n: number) => (PLACES.length * n) / all, mine = Math.max(1, Math.round(of(yours)))
  return (
    <figure dir="ltr">
      <Ground label={plain.market(sum, on)}>
        <path d={`M0 7.05H${ACROSS}`} />
        {/* Fewer than one of these are drawn smaller than one. */}
        {PLACES.map(([x, y], i) => { const is = i < mine ? 2 : i < of(near) ? 1 : 0; return <Seed key={i} i={i / 3} x={ACROSS / 2 + x} y={y + 0.5} r={is < 2 ? 0.4 : 0.43 * Math.min(1, Math.max(0.5, Math.sqrt(of(yours))))} as={OF[is]} /> })}
      </Ground>
    </figure>
  )
}
/** Which of them a line is about. */
export const Which = ({ i }: { i: number }) => <svg viewBox="-1 -1 2 2" aria-hidden className="which seeds"><circle r="0.9" className={OF[i]} /></svg>
