import { useRef, useState } from "react"
import { Check, ChevronLeft, X } from "lucide-react"
import { roots, type Idea, type Try } from "@/idea"
import { Field } from "@/ask"
import { CopyIt } from "@/details"
import { Petal } from "@/flower"
import { Notice, PencilLine } from "@/icons"
import { swaps } from "@/motion"
import { TRY, dayOf, isOver, some } from "@/next"
import { Button } from "@/parts/button"
import { play } from "@/sound"
import { Answers, BIG, Head } from "@/step"
import { current, failed, give, quick, run, set, useLine, useNow } from "@/store"
import { Tip } from "@/tip"
import { InPlace, KEYS, side } from "@/version"

/** The smallest thing to do in the real world that shows whether a guess is right: one that is proposed, the one that is under way, and what came of it. */
export function Trying({ idea }: { idea: Idea }) {
  const it = idea.try!, [text] = useLine(`tried ${it.do}`, ""), [says, setSays] = useState(isOver(it) || !!text), at = !it.since ? it.do : says ? "says" : "goes"
  return <div key={at} ref={swaps} role="group" aria-label="Try it" aria-live="polite" dir={side(it.do)}>{!it.since ? <Proposed it={it} /> : says ? <Happened it={it} onBack={() => setSays(false)} /> : <UnderWay it={it} onSays={() => setSays(true)} />}</div>
}

/** What counts as yes and as no is theirs to put right, until it begins. */
function Proposed({ it }: { it: Try }) {
  const { idea, job } = useNow(), [yes, keepYes] = useLine(`yes ${it.do}`, it.yes), [no, keepNo] = useLine(`no ${it.do}`, it.no)
  // What stands there as they begin is what counts, sent or not.
  const as = (says: string, text: string) => document.querySelector<HTMLTextAreaElement>(`[aria-label="${says}"]`)?.value.trim() || text
  // From then on it asks what happened, also where one was put off in a version before.
  const start = () => { play("go"); roots(idea!, current(idea)!).forEach((x) => give({ [TRY]: undefined }, x.id)); void quick("start", { it: it.at, yes: as("Right if", yes), no: as("Wrong if", no) }).catch(failed) }
  return <>
    <Head sign={<Notice />} name={<>{some(it.days, "day")}{it.costs && <>, <bdi>{it.costs}</bdi></>}</>} />
    <h2 className={BIG}>{it.do}</h2>
    <p className="mb-3 flex items-start gap-2 leading-6"><Petal i={KEYS.indexOf(it.part)} fill={0} className="mt-1" /><span className="sr-only">The guess: </span><span className="min-w-0 flex-1 text-pretty wrap-anywhere">{it.about}</span></p>
    <Counts says="Right if" sign={<Check className="text-success" />} text={yes} onChange={keepYes} />
    <Counts says="Wrong if" sign={<X className="text-destructive" />} text={no} onChange={keepNo} />
    <div className="mt-3"><Answers yes all={[
      { says: "I’ll try it", does: start, keys: "Space" }, { says: "Another one", does: () => void run("try"), off: !!job },
      { says: "Not now", aside: true, does: () => { play("tap"); give({ [TRY]: { how: "skip" } }); set({ step: null }) } },
    ]} /></div>
  </>
}

function Counts({ says, sign, text, onChange }: { says: string; sign: React.ReactNode; text: string; onChange: (text: string) => void }) {
  const [on, setOn] = useState(false)
  return (
    <div dir="ltr" className="flex min-h-8 items-start gap-2 py-1 text-[15px] leading-6">
      <span className="flex h-6 w-22 shrink-0 items-center gap-1.5 text-[13px] text-muted-foreground [&_svg]:size-4">{sign}{says}</span>
      <div className="min-w-0 flex-1"><InPlace text={text} plain={text} on={on} label={says} busy={false} onSend={async (said) => { onChange(said); setOn(false); return true }} onAway={() => setOn(false)} /></div>
      {!on && <Button variant="ghost" size="icon-sm" data-hit aria-label={`${says}: change it`} onClick={() => setOn(true)} className="-my-0.5 text-muted-foreground"><PencilLine /></Button>}
    </div>
  )
}

/** As many strips as a sheet has room for: past that, each is a few days. */
const STRIPS = 14
/** The words to go there with, on a sheet that loses a strip each day, and who to go to. */
function UnderWay({ it, onSays }: { it: Try; onSays: () => void }) {
  const { job } = useNow(), strips = Math.min(it.days, STRIPS), gone = Math.floor(((dayOf(it) - 1) * strips) / it.days)
  return <>
    <Head sign={<Notice />} name={isOver(it) ? "Its days are over" : `Day ${dayOf(it)} of ${it.days}`} />
    <h2 className={BIG}>{it.do}</h2>
    {it.say && <div className="notice"><div className="flex items-start gap-1 py-2.5 ps-4 pe-2"><p dir={side(it.say)} className="min-w-0 flex-1 py-1 text-pretty whitespace-pre-line wrap-anywhere">{it.say}</p><CopyIt text={it.say} size="icon-sm" /></div>
      <div aria-hidden className="strips">{Array.from({ length: strips }, (_, i) => <i key={i} data-gone={i < gone || undefined} style={{ "--i": i } as React.CSSProperties} />)}</div></div>}
    {it.who.length > 0 && <ul aria-label="Who to ask" className="my-3 grid gap-1.5">{it.who.map(({ name, why, url }) => <li key={name} className="text-pretty wrap-anywhere">
      {url ? <a href={url} target="_blank" rel="noreferrer" data-hit className="rounded-sm font-medium underline decoration-border underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/50">{name}</a> : <span className="font-medium">{name}</span>} <span className="text-muted-foreground">{why}</span>
    </li>)}</ul>}
    <Answers all={[{ says: "What happened?", does: () => { play("up"); onSays() } }, { says: it.who.some((w) => w.url) ? "Find others" : "Find real places", does: () => void run("places", { it: it.at }), off: !!job }]} />
  </>
}

/** Their own yes and no first: they stood there before anyone knew which it would be. */
function Happened({ it, onBack }: { it: Try; onBack: () => void }) {
  const { job } = useNow(), [text, keep] = useLine(`tried ${it.do}`, ""), [writes, setWrites] = useState(!!text), here = useRef<HTMLDivElement>(null), off = !!job
  const tell = (said: string) => void run("tried", { it: it.at, said }).then((went) => went && keep(null))
  return <div ref={here}>
    <Head sign={<Notice />} name={isOver(it) ? "Its days are over" : `Day ${dayOf(it)} of ${it.days}`}>
      <Tip label="What it was" offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label="What it was" onClick={() => { play("down"); onBack() }}><ChevronLeft className="rtl:-scale-x-100" /></Button></Tip>
    </Head>
    <p className="mt-2 text-pretty text-muted-foreground wrap-anywhere">{it.do}</p>
    <h2 dir="ltr" className={BIG}>What happened?</h2>
    <Answers all={[
      { says: it.yes, does: () => tell(it.yes), off }, { says: it.no, does: () => tell(it.no), off },
      { says: "Something else", on: !!text.trim(), open: writes, does: () => setWrites(!writes), opens: <div className="pb-1"><Field label="In your own words" action="Send" focus={writes} value={text} busy={off} onAway={() => { setWrites(false); here.current!.querySelector<HTMLElement>("[aria-expanded]")!.focus({ preventScroll: true }) }} onChange={keep} onSend={() => tell(text.trim())} /></div> },
      { says: "I did not do it", aside: true, does: () => { play("tap"); give({ [TRY]: { how: "skip" } }); void quick("drop", { it: it.at }).catch(failed) } },
    ]} />
  </div>
}
