import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ArrowDown, ArrowUp, Check, X } from "lucide-react"
import { BRIEF, briefed, type Idea, type Plan, type Version } from "@/idea"
import { Petal } from "@/flower"
import { Crate } from "@/icons"
import { EASE, pops, still } from "@/motion"
import { Button } from "@/parts/button"
import { play } from "@/sound"
import { Answers, Head } from "@/step"
import { build, failed, quick, run, useNow } from "@/store"
import { Tip } from "@/tip"
import { Own, side } from "@/version"

/** What to build first, for whoever builds it: a box with the first version in it, what stays out of that, and how one sees that it works. Each line is a guess until its petal is pressed. The box is shut as it goes on its way. */
export function Brief({ idea, v }: { idea: Idea; v: Version }) {
  const { job, building } = useNow(), of = briefed(idea, v)!, all = of.brief!, some = (of: Plan["of"]) => all.filter((it) => it.of === of), [first] = some("first"), [works] = some("works"), not = some("not")
  const here = useRef<HTMLDivElement>(null), stood = useRef(new Map<string, [number, number]>()), going = useRef(0), [shut, setShut] = useState(false)
  // A line goes from where it stood to where it stands: into the box, out of it, or closer to the others.
  useLayoutEffect(() => {
    const was = stood.current
    stood.current = new Map([...here.current!.querySelectorAll<HTMLElement>("[data-line]")].map((el) => {
      const { offsetLeft: x, offsetTop: y } = el, from = was.get(el.dataset.line!)
      if (from && (from[0] !== x || from[1] !== y) && !still()) el.animate({ translate: [`${from[0] - x}px ${from[1] - y}px`, "0 0"] }, { duration: 380, easing: EASE })
      return [el.dataset.line!, [x, y]]
    }))
  }, [all])
  useEffect(() => () => clearTimeout(going.current), [])
  const go = () => {
    if (going.current) return
    play("go")
    setShut(true)
    going.current = window.setTimeout(() => void build().finally(() => { going.current = 0; setShut(false) }), still() ? 0 : 360)
  }
  const say = (line: Plan, more: object) => quick("line", { text: line.text, ...more }, v.id)
  /** One the person can put into it, or leave out. */
  const thing = (line: Plan) => {
    const out = line.of === "not", says = out ? "Put it in" : "Leave it out"
    return (
      <li key={line.text} data-line={line.text} className="piece">
        <Sure line={line} say={say} /><bdi dir={side(line.text)} className="min-w-0 py-0.5 text-pretty wrap-anywhere first-letter:uppercase">{line.text}</bdi>
        <Tip label={says} offset={6}><Button variant="ghost" size="icon-sm" data-hit data-quiet aria-label={`${says}: ${line.text}`} onClick={() => { play(out ? "down" : "up"); void say(line, { of: out ? "in" : "not" }).catch(failed) }} className="text-muted-foreground">{out ? <ArrowUp /> : <ArrowDown />}</Button></Tip>
      </li>
    )
  }
  const own = (line: Plan) => <div className="flex items-start gap-2"><Sure line={line} say={say} /><Own label={BRIEF[line.of]} text={line.text} onSay={(said) => say(line, { said })} /></div>
  return (
    <div ref={here} role="group" aria-label="The brief" aria-live="polite" dir={side((first ?? works).text)} className="relative">
      <Head sign={<Crate />} name={of === v ? "The brief" : `The brief of version ${of.id}`} />
      <div className="crate" data-shut={shut || !!building || undefined}>
        <span aria-hidden className="flaps"><i /><i /></span>
        <h2>{BRIEF.first}</h2>
        <div className="grid gap-1.5 p-2.5">
          {first && <div className="font-medium">{own(first)}</div>}
          {some("in").length > 0 && <ul aria-label={BRIEF.in} className="flex flex-wrap gap-1.5">{some("in").map(thing)}</ul>}
        </div>
      </div>
      {not.length > 0 && <><Name sign={<X />}>{BRIEF.not}</Name><ul className="flex flex-wrap gap-1.5">{not.map(thing)}</ul></>}
      {works && <><Name sign={<Check className="text-success" />}>{BRIEF.works}</Name>{own(works)}</>}
      <div className="mt-3"><Answers yes all={[{ says: "Build it", does: go, keys: "Space" }, { says: "Write it again", does: () => void run("brief"), off: !!job }]} /></div>
    </div>
  )
}

const Name = ({ sign, children }: { sign: React.ReactNode; children: React.ReactNode }) => <h2 className="mt-4 mb-2 flex items-center gap-1.5 text-[13px] leading-5 text-muted-foreground [&_svg]:size-4">{sign}{children}</h2>

/** The petal of a line. It fills as they say that this is right, and is empty again once they take that back. Words of their own they cannot. */
function Sure({ line, say }: { line: Plan; say: (line: Plan, more: object) => Promise<void> }) {
  const here = useRef<HTMLButtonElement>(null), right = line.basis === "said"
  if (line.own) return <span className="sure"><Petal fill={1} /><span className="sr-only">Your words: </span></span>
  const press = () => { if (!right) { play("right"); pops(here.current!.firstElementChild!, here.current!) } void say(line, { on: !right }).catch(failed) }
  return <Tip label={right ? "Take it back" : "That’s right"} offset={6}><button ref={here} type="button" data-hit aria-pressed={right} aria-label={`That’s right: ${line.text}`} onClick={press} className="sure"><Petal fill={right ? 1 : 0} /></button></Tip>
}
