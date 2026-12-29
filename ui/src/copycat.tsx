import { useLayoutEffect, useRef, useState } from "react"
import { LOOKS } from "@/acts"
import { cn } from "@/cn"
import { copied, stale, type Idea, type Point, type Version } from "@/idea"
import { Seconds } from "@/ask"
import { CopyIt } from "@/details"
import { Flower } from "@/flower"
import { Check, RefreshCw, Route } from "@/icons"
import { EASE, still, swaps } from "@/motion"
import { Cat } from "@/nod"
import { Button } from "@/parts/button"
import { play } from "@/sound"
import { Head } from "@/step"
import { doing, full, run, set, useLive, useNow, type Job } from "@/store"
import { Tip } from "@/tip"
import { Points, said, side } from "@/version"

/** What somebody lacks who copies the idea in one night: what is known, or guessed, to be hard to copy. */
export const lacks = (v: Version) => { const n = said(v).filter((p) => p.part === "hard" && !p.against).length; return n ? `${["", "one", "two", "three", "four", "five"][n] ?? n} thing${n > 1 ? "s" : ""}` : "nothing" }

const STARS = [[104, 20], [131, 50], [152, 9], [186, 36], [214, 66], [240, 16], [262, 48], [312, 58]], EMPTY = Array<null>(7).fill(null)

/** Somebody copies the idea in one night, with one prompt (`job` is that night). In the morning one sees what a copy lacks: without that it has nothing to stand on. The moon shows that night again. */
export function Copycat({ idea, v, job }: { idea: Idea; v: Version; job: Job | null }) {
  const { job: busy } = useNow(), { text, names } = useLive(), of = copied(idea, v), had = of?.copy, night = !!job, [again, setAgain] = useState(false), dark = night || again
  const here = useRef<HTMLDivElement>(null), was = useRef({ night, nights: 0, woke: false })
  // The scene is the same one from the night into its morning, and another one for each night.
  if (was.current.night !== night) { was.current = { night, nights: was.current.nights + +night, woke: true }; if (night && again) setAgain(false) }
  if (dark) was.current.woke = true
  useLayoutEffect(() => { if (!night && was.current.woke && !still()) here.current!.lastElementChild!.animate({ opacity: [0, 1], translate: ["0 8px", "0 0"] }, { duration: 500, delay: 800, easing: EASE, fill: "backwards" }) }, [night])
  const prompt = night ? text : had!.prompt, morning = night ? names : had!.morning
  const more = ({ text }: Point) => { const it = had!.lacks.find((x) => x.text === text); return it && <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-[13px] leading-5 wrap-anywhere [&>dt]:text-muted-foreground">{it.takes && <><dt>Takes</dt><dd dir="auto">{it.takes}</dd></>}{it.first && <><dt>First</dt><dd dir="auto">{it.first}</dd></>}</dl> }
  return (
    <div ref={here} role="group" aria-label="Copycat" aria-live={night ? "off" : "polite"} data-day={!dark || undefined} data-woke={was.current.woke || undefined} className="copycat numbers">
      <Head sign={night ? <Flower working /> : <Cat />} name={night ? <span role="status" className="shimmer text-sm">{doing("copy")}</span> : of === v ? "Copycat" : `Copycat of version ${of!.id}`}>
        {night ? <Seconds since={job.since} /> : stale(idea, v, of!, had!.at) && <Tip label="Try it again" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="Try it again" disabled={!!busy} onClick={() => void run("copy")}><RefreshCw /></Button></Tip>}
      </Head>
      <div className={cn("night", night ? "min-h-72" : "min-h-0") /* room for all that comes, before it is there */}>
        <div inert={!dark} className="typed">
          <div key={was.current.nights} ref={swaps}>
            <h2>One prompt{!night && <CopyIt text={prompt} size="icon-sm" />}</h2>
            <p dir={side(prompt)}>{prompt}{night && <i aria-hidden />}</p>
            {morning.length > 0 && <><h2 className="word">By morning</h2><ul>{morning.map((it, i) => <li key={i} className="word"><Check aria-hidden /><bdi>{it}</bdi></li>)}</ul></>}
          </div>
        </div>
        <div className="yard">
          <svg aria-hidden viewBox="0 0 330 92">
            <g className="stars">{STARS.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i % 3 ? 0.8 : 1.3} style={{ "--i": i } as React.CSSProperties} />)}</g>
            <path className="ground" d="M0 85H330" />
            <g className="thief" transform="translate(58 60) scale(25)"><path className="tail" d="M.95 .8C1.6 .85 1.85 .45 1.6 .05" /><path d={LOOKS.cat[0]} />
              <g className="eyes"><path d="M-.62 .2a.2 .24 0 1 0 .4 0a.2 .24 0 1 0 -.4 0M.22 .2a.2 .24 0 1 0 .4 0a.2 .24 0 1 0 -.4 0" /><path d="M-.45 .2a.05 .19 0 1 0 .1 0a.05 .19 0 1 0 -.1 0M.35 .2a.05 .19 0 1 0 .1 0a.05 .19 0 1 0 -.1 0" /></g>
              <path className="lids" d="M-.6 .22q.18 .16 .36 0M.24 .22q.18 .16 .36 0" /></g>
          </svg>
          {!night && <Flower open fills={EMPTY} className={lacks(v) === "nothing" ? "copy" : "copy falls"} />}
          <Tip label={again ? "The morning after" : "That night"} offset={6}><button type="button" data-hit aria-expanded={dark} aria-label="That night" disabled={night} onClick={() => { play(again ? "up" : "down"); setAgain(!again) }} className="moon"><svg aria-hidden viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" /></svg></button></Tip>
        </div>
      </div>
      {!night && <div ref={swaps}>
        <h2 key={lacks(v)} ref={swaps} className="plain mt-3 mb-2.5">A copy lacks {lacks(v)}</h2>
        <Points v={v} part="hard" more={more} asks="What can they not copy?" />
        {!full(v) && <Button variant="outline" size="sm" data-hit disabled={!!busy} onClick={() => { set({ step: null }); void run("turn", { part: "hard" }) }} className="mt-3.5 h-auto min-h-7 max-w-full whitespace-normal"><Route />Make it harder to copy</Button>}
      </div>}
    </div>
  )
}
