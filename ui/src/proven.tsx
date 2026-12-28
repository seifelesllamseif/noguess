import { useState } from "react"
import { cn } from "@/cn"
import { COUNTS, PARTS, fills, proven, stands, type Part, type Sheet } from "@/idea"
import { Rolling } from "@/ask"
import { Scale } from "@/icons"
import { ALL, some } from "@/next"
import { Fold } from "@/settings"
import { play } from "@/sound"
import { Head } from "@/step"
import { set, useNow } from "@/store"
import { Tip } from "@/tip"
import { KEYS, side } from "@/version"

type Kind = keyof typeof COUNTS
/** 4½ is how one counts by hand. */
const halves = (n: number) => `${n}`.replace(/\b0?\.5/, "½")

/** How much of a version is proven, where there is only room for a number. */
export const Percent = ({ n }: { n?: number | null }) => n == null ? null : <span className="shrink-0 text-xs leading-5 font-normal text-muted-foreground tabular-nums">{n}%<span className="sr-only"> proven</span></span>

/** The same in the middle of the flower it is counted from: the number, and near a hand the seeds it is made of, one for each line. They ripen from the bottom up, as many as are proven. Pressed, it says how. */
export function Middle({ sheet }: { sheet: Sheet }) {
  const { all, sum, percent } = proven(sheet), on = useNow().step === ALL, n = all.length, size = Math.min(0.25, 0.64 / Math.sqrt(n))
  const at = all.map((_, i) => { const out = (1 - size) * Math.sqrt((i + 0.5) / n), turn = i * Math.PI * (3 - Math.sqrt(5)); return [out * Math.cos(turn), out * Math.sin(turn)] }).sort((a, b) => b[1] - a[1])
  return (
    <Tip label={sum ? `${halves(sum)} of ${n} lines proven so far` : "Every idea starts at 0%"} offset={4}>
      <button type="button" data-hit aria-label={`${percent}% proven`} aria-pressed={on} onClick={() => { play(on ? "down" : "up"); set({ step: on ? null : ALL, part: null, card: null }) }} className="middle animate-in fill-mode-backwards animation-delay-100 animation-duration-300 fade-in-0">
        <b><Rolling n={percent} />%</b><span aria-hidden>proven</span>
        {/* Once it is another number they show themselves. */}
        <svg key={`${sum} ${n}`} viewBox="-1 -1 2 2" aria-hidden><circle r="1.2" />{at.map(([x, y], i) => <g key={i} style={{ "--x": `${x}px`, "--y": `${y}px`, "--i": i } as React.CSSProperties}><circle r={size} opacity="0.22" />{sum > i && <circle r={size * Math.sqrt(Math.min(1, sum - i))} />}</g>)}</svg>
      </button>
    </Tip>
  )
}

const KINDS: Record<Kind, string> = { shown: "A page, others or a try", said: "Your own word", against: "Speaks against it", guess: "A guess", none: "Nothing said yet" }
/** What lies in the two pans, and what is too light for either. */
const LIES = { for: ["shown", "said"], against: ["against"], light: ["guess", "none"] } satisfies Record<string, Kind[]>
type Lies = keyof typeof LIES

/** A line as a seed: full where someone else says it, half where it is only their own word, and a ring while nothing holds it. */
const Seed = ({ is }: { is: Kind }) => <><circle r={is === "shown" ? 0.86 : 0.72} className={is} />{is === "said" && <path d="M-.72 0a.72 .72 0 0 0 1.44 0Z" />}</>
export const Sign = ({ is }: { is: Kind }) => <svg viewBox="-1 -1 2 2" aria-hidden className="lines size-3.5 shrink-0"><Seed is={is} /></svg>

const ARM = 118, DROP = 88
/** One pan on its strings. Each seed in it lies in a gap of the row below. */
function Pan({ kinds, weight, name, right }: { kinds: Kind[]; weight: number; name: string; right?: boolean }) {
  const size = 13 * Math.min(1, Math.sqrt(21 / kinds.length)), wide = Math.max(2, Math.ceil(Math.sqrt(kinds.length * 2))), rows: Kind[][] = []
  for (let i = 0; i < kinds.length; i += rows.at(-1)!.length) rows.push(kinds.slice(i, i + Math.max(1, wide - rows.length)))
  return (
    <g className="pan" style={{ "--at": right ? 1 : -1 } as React.CSSProperties}>
      <path className="string" d={`M-52 ${DROP}L0 0L52 ${DROP}`} />
      {rows.flatMap((row, up) => row.map((is, i) => <g key={`${up} ${i}`} style={{ "--i": up * 3 + i } as React.CSSProperties}><g transform={`translate(${(i - (row.length - 1) / 2) * size} ${DROP - (0.5 + up * 0.87) * size - 1}) scale(${size / 2})`}><Seed is={is} /></g></g>))}
      <path d={`M-60 ${DROP}H60C52 ${DROP + 22} 28 ${DROP + 30} 0 ${DROP + 30}S-52 ${DROP + 22} -60 ${DROP}Z`} />
      <text y={DROP + 20}>{halves(weight)}</text>
      <text y={DROP + 50}>{name}</text>
    </g>
  )
}

/** How that is counted: nobody rates an idea, its lines do. What is for it and what is against it lie on scales, and each opens on its lines. */
export function Counted({ sheet }: { sheet: Sheet }) {
  const { all, sum, percent } = proven(sheet), known = fills(sheet), [open, setOpen] = useState<Lies>()
  const lines: { is: Kind; part: Part; text?: string }[] = [...sheet.points.map((p) => ({ is: stands(p), part: p.part, text: p.text })), ...KEYS.filter((_, i) => known[i] === null).map((part) => ({ is: "none" as const, part }))]
  const of = (at: Lies) => lines.filter(({ is }) => (LIES[at] as Kind[]).includes(is)), weighs = (at: Lies) => Math.abs(of(at).reduce((sum, { is }) => sum + COUNTS[is], 0)), light = of("light")
  const kinds = (at: Lies) => of(at).map(({ is }) => is).sort((a, b) => LIES[at].indexOf(a as never) - LIES[at].indexOf(b as never)), pro = weighs("for"), con = weighs("against")
  const turn = (at: Lies) => { play(open === at ? "down" : "up"); setOpen(open === at ? undefined : at) }
  const list = (at: Lies) => <Fold open={open === at}>{(LIES[at] as Kind[]).map((is) => { const own = lines.filter((line) => line.is === is); return own.length > 0 && (
    <div key={is} className="pt-3 text-[13px] leading-5">
      <p className="flex gap-2 text-muted-foreground"><span className="min-w-0 flex-1">{KINDS[is]}</span>{halves(COUNTS[is]).replace("-", "\u2212")} each</p>
      <ul>{own.map(({ part, text }, i) => <li key={i}><button type="button" data-hit onClick={() => { play("pick", KEYS.indexOf(part) + 1); set({ part }) }} className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-2 rounded-lg px-2 py-1 text-start transition-colors outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"><span className="mt-0.75"><Sign is={is} /></span><span dir={side(text ?? "")} className="along line-clamp-2 min-w-0 flex-1 wrap-anywhere">{text ?? PARTS[part]}</span></button></li>)}</ul>
    </div>
  ) })}</Fold>
  return (
    <div role="group" aria-label="How much is proven" aria-live="polite">
      <Head sign={<Scale />} name="How much is proven" />
      <h2 className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5"><span className="flex text-[32px] leading-10 font-semibold tracking-tight tabular-nums"><Rolling n={percent} />%</span><span className="text-sm text-muted-foreground tabular-nums">{halves(sum)} of {some(all.length, "line")}</span></h2>
      <p className="text-[13px] leading-5 text-pretty text-muted-foreground">How sure your idea is, not how good.</p>
      <div className="scales mt-4" data-open={open} style={{ "--tilt": `${((pro - con) / Math.max(pro, con, 1)) * 12}deg` } as React.CSSProperties}>
        <svg viewBox="0 -12 390 208" aria-hidden className="lines">
          <path className="stand" d="M195 14V194M169 194.5H221" />
          <path className="stand beam" d={`M${195 - ARM} 14H${195 + ARM}`} />
          <circle className="hinge" cx="195" cy="14" r="5.5" />
          <Pan kinds={kinds("for")} weight={pro} name="For it" /><Pan kinds={kinds("against")} weight={con} name="Against it" right />
        </svg>
        {/* All of its side is its button. */}
        {(["for", "against"] as const).map((at) => <button key={at} type="button" data-pan={at} aria-label={`${at === "for" ? "For it" : "Against it"}: ${halves(weighs(at))}`} aria-expanded={open === at} disabled={!of(at).length} onClick={() => turn(at)} />)}
      </div>
      {list("for")}{list("against")}
      {light.length > 0 && <>
        <button type="button" data-hit aria-expanded={open === "light"} onClick={() => turn("light")} className="mt-4 flex w-full items-center gap-2.5 rounded-xl bg-muted px-3 py-2 text-start text-[13px] leading-5 font-medium transition-[background-color] outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50">
          <span aria-hidden className="flex h-3.5 min-w-0 flex-wrap overflow-hidden before:h-full">{kinds("light").slice(0, 6).map((is, i) => <Sign key={i} is={is} />)}</span><span className="shrink-0">{some(light.length, "line")} weigh{light.length === 1 && "s"} nothing yet</span>
        </button>
        {list("light")}
      </>}
    </div>
  )
}
