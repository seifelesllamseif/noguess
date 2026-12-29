import { useLayoutEffect, useRef, useState } from "react"
import { aged, fills, looked, signs, stale, stands, type Idea, type Point, type Version } from "@/idea"
import { Trends } from "@/details"
import { Flower } from "@/flower"
import { Clock, RefreshCw, Route } from "@/icons"
import { still, swaps } from "@/motion"
import { some } from "@/next"
import { Button } from "@/parts/button"
import { Sign } from "@/score"
import { play } from "@/sound"
import { Head } from "@/step"
import { full, run, set, useNow } from "@/store"
import { Tip } from "@/tip"
import { Line, said } from "@/version"

/** What a sign does to the water. A guess swims on it, and does nothing until somebody says that it is right. */
const lifts = (p: Point) => p.basis === "guess" ? 0 : p.against ? -1 : 1
/** How much of what is new speaks for the idea, how much against it, and that in a few words. */
export function tells(v: Version) {
  const all = signs(v), yes = all.filter((p) => lifts(p) > 0).length, no = all.filter((p) => lifts(p) < 0).length
  return { yes, no, line: !all.length ? "Nothing new yet" : [yes && `${yes} for`, no && `${no} against`].filter(Boolean).join(", ") || `${all.length} to check` }
}

/** The sea as it is drawn: how wide and high it is, where its year begins and ends, how high the water stands without a sign, and in how many pieces it moves. */
const W = 330, H = 104, FROM = 18, TO = 256, IDEA = 300, LEVEL = 36, PIECES = 55, YEAR = 365 * 864e5
/** Where each sign falls in, by its day, the oldest first: as far from each other as a finger needs. */
function places(dates: number[]) {
  const gap = Math.min(30, (TO - FROM) / Math.max(1, dates.length - 1)), x = dates.map((date) => TO - Math.min(1, Math.max(0, (Date.now() - date) / YEAR)) * (TO - FROM))
  for (let i = x.length; i--;) x[i] = Math.min(x[i], (x[i + 1] ?? TO + gap) - gap)
  return x.map((_, i) => x[i] = Math.max(x[i], (x[i - 1] ?? FROM - gap) + gap))
}

/** The water: from where a sign falls in on it stands higher, or lower, and rings go out from there, until all lies still. */
function flows(el: HTMLElement) {
  const at = Array<number>(PIECES + 1).fill(LEVEL), pace = at.map(() => 0), fell: { y: number; pace: number; in?: boolean }[] = [], near = (x: number) => Math.round((x / W) * PIECES)
  let all: { x: number; up: number }[] = [], time = 0, last = 0, rest = 0, frame = 0
  /** A sixtieth of a second. Says whether anything still moves. */
  const step = () => {
    let level = LEVEL, next = 0, moves = false
    time++
    all.forEach(({ x }, i) => {
      const it = fell[i] ??= { y: H + 12, pace: 0 }
      if (it.in) return
      moves = true
      if (time > i * 11) it.y -= it.pace += 0.3
      if (it.y <= at[near(x)]) { it.in = true; pace[near(x)] -= 4 }
    })
    for (let i = 0; i <= PIECES; i++) {
      for (; next < all.length && near(all[next].x) <= i; next++) if (fell[next].in) level += all[next].up
      pace[i] = (pace[i] + (level - at[i]) * 0.012 + ((at[i - 1] ?? at[i]) + (at[i + 1] ?? at[i]) - 2 * at[i]) * 0.24) * 0.955
    }
    for (let i = 0; i <= PIECES; i++) { at[i] += pace[i]; moves ||= Math.abs(pace[i]) > 0.008 }
    return moves
  }
  const draw = () => {
    const y = (i: number) => H - at[i], x = (i: number) => (i * W) / PIECES
    el.querySelector(".water > path")!.setAttribute("d", `M-3 ${H + 3}V${y(0)}H0${at.slice(1).map((_, i) => `Q${x(i)} ${y(i)} ${(x(i) + x(i + 1)) / 2} ${(y(i) + y(i + 1)) / 2}`).join("")}H${W + 3}V${H + 3}Z`)
    el.querySelectorAll("button").forEach((e, i) => e.style.setProperty("--y", `${H - (fell[i]?.in ? at[near(all[i].x)] : fell[i]?.y ?? H + 12)}`))
    el.querySelector<SVGElement>(".flower")!.style.setProperty("--y", `${y(near(IDEA))}`)
  }
  const tick = (now: number) => {
    let moves = true
    for (rest = Math.min(64, rest + now - last), last = now; rest >= 16; rest -= 16) moves = step()
    draw()
    frame = moves ? requestAnimationFrame(tick) : 0
  }
  const go = () => { if (still()) while (step()); draw(); if (!still() && !frame) { last = performance.now(); frame = requestAnimationFrame(tick) } }
  return { set: (now: typeof all) => { all = now; go() }, touch: (i: number) => { pace[near(all[i].x)] -= 3; go() }, stop: () => cancelAnimationFrame(frame) }
}

/** The last year as a sea, with a seed for each thing that is new: it lifts the idea, which swims where the year ends, or lets it down. */
function Sea({ v, at, onPick }: { v: Version; at?: Point; onPick: (p: Point) => void }) {
  const here = useRef<HTMLDivElement>(null), sea = useRef<ReturnType<typeof flows>>(undefined), all = signs(v).reverse(), x = places(all.map((p) => Date.parse(p.date!)))
  let sum = 0, most = 1, least = 1
  for (const p of all) { sum += lifts(p); most = Math.max(most, sum); least = Math.max(least, -sum) }
  const one = Math.min(14, 32 / most, 14 / least), falls = JSON.stringify(all.map((p, i) => ({ x: x[i], up: lifts(p) * one })))
  useLayoutEffect(() => { sea.current = flows(here.current!); return sea.current.stop }, [])
  useLayoutEffect(() => sea.current!.set(JSON.parse(falls)), [falls])
  return (
    <div ref={here} className="sea">
      <Flower fills={fills(v.sheet)} />
      {all.map((p, i) => <Tip key={p.text} label={aged(p.date!)} offset={2}><button type="button" data-hit aria-label={p.text} aria-pressed={p === at} onClick={() => { play("pick", i); sea.current!.touch(i); onPick(p) }} style={{ "--x": x[i] } as React.CSSProperties}><Sign is={stands(p)} /></button></Tip>)}
      <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="water"><path /></svg>
      <p>A year ago</p><p>Now</p>
    </div>
  )
}

/** Why now: what is new about the idea in the last year, one thing at a time, and the ways it could go along with that. */
export function Lately({ idea, v }: { idea: Idea; v: Version }) {
  const { job } = useNow(), all = signs(v), [picked, pick] = useState<string>(), at = all.find((p) => p.text === picked) ?? all[0], { yes, no } = tells(v), of = looked(idea, v)!
  const says = yes || no ? `${some(yes || no, "new thing")} ${yes ? "for" : "against"} it${yes && no ? `, ${no} against` : ""}` : all.length ? `${some(all.length, "new thing")} to check` : "Nothing new speaks for it yet"
  return (
    <div role="group" aria-label="Why now" aria-live="polite" className="numbers">
      <Head sign={<Clock />} name="Why now">{stale(idea, v, of, of.now!.at) && <Tip label="Look again" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="Look again" disabled={!!job} onClick={() => void run("now")}><RefreshCw /></Button></Tip>}</Head>
      <Sea v={v} at={at} onPick={(p) => pick(p.text)} />
      <h2 key={says} ref={swaps} className="plain mt-3 mb-2">{says}</h2>
      {at && <div className="panes">{all.map((p) => <ul key={p.text} inert={p !== at}><Line v={v} point={p} n={said(v).indexOf(p)} /></ul>)}</div>}
      <div className="mt-3.5 flex flex-wrap items-center gap-2 [&>a:first-child]:-ms-2.5">
        {at && !full(v) && <Button variant="outline" size="sm" data-hit disabled={!!job} onClick={() => { set({ step: null }); void run("turn", { part: "now" }) }}><Route />Follow what is new</Button>}
        <Trends {...of.now} size="sm" />
      </div>
    </div>
  )
}
