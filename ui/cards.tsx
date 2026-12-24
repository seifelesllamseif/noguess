import { useRef, useState } from "react"
import { Check, ChevronRight } from "lucide-react"
import { cn } from "cn"
import { fills, research, type Idea, type Version } from "@/lib/idea.ts"
import { Ask, Body, Card, Choices, Field, Foot, ROW, Seconds } from "@/ui/ask"
import { Flower } from "@/ui/flower"
import { CircleAlert, CircleHelp, Globe, PencilLine, RefreshCw } from "@/ui/icons"
import { smooth } from "@/ui/motion"
import { Button } from "@/ui/parts/button"
import { current, doing, grows, run, set, show, useKept, useNow, type Job } from "@/ui/store"
import { Tip } from "@/ui/tip"
import { side } from "@/ui/version"

const away = () => set({ card: null })

/** One card at a time above the toolbar: what went wrong, what is being done, then what the person is at. */
export function Above() {
  const { idea, job, card, wrong, news } = useNow(), v = current(idea)
  if (wrong) return <Card label="It did not work" icon={<CircleAlert className="text-warning" />} title={<span className="block text-sm text-foreground select-text first-letter:uppercase">{wrong.why}</span>} onClose={() => set({ wrong: null })}>{wrong.again && <Foot><Button size="lg" onClick={wrong.again} className="ms-auto px-3.5"><RefreshCw />Try again</Button></Foot>}</Card>
  // What will be a card on the map says there how far it is, where there is room to see it.
  if (job) return job.idea.id === idea?.id && (job.what === "read" || innerWidth >= 640 && (grows(job.what) || job.what === "turn" && job.v === v?.id)) ? null : <Strip job={job} elsewhere={job.idea.id !== idea?.id} />
  if (news) return <Card label="Done" icon={<Check className="text-success" />} title={<><bdi className="font-medium text-foreground">{news.name}</bdi> <span className="block">{news.what}</span></>} onClose={() => set({ news: null })}><Foot><Button size="lg" onClick={() => show(news.id)} className="ms-auto px-3.5">Show it</Button></Foot></Card>
  if (!idea || !v) return null
  if (card === "change") return <Change key={idea.id} idea={idea} v={v} />
  if (card === "questions" && v.questions?.length) return <Questions key={idea.id + v.id + v.questions[0].q} idea={idea} v={v} questions={v.questions} />
  return card === "found" ? <Found idea={idea} v={v} /> : null
}

/** On the toolbar while something is looked for whose place is not on the map, or out of view there. */
function Strip({ job, elsewhere }: { job: Job; elsewhere: boolean }) {
  return (
    <div ref={smooth} role="status" className="card-in mb-2 flex min-h-9 w-max max-w-(--room) items-center gap-2.5 self-center overflow-clip rounded-xl border bg-popover px-3 py-1.5 text-sm shadow-md">
      <Flower fills={fills()} working />
      <span className="shimmer min-w-0 truncate">{doing(job.what)}{elsewhere && `, for ${job.idea.name}`}</span><Seconds since={job.since} />
    </div>
  )
}

/** The person says what they would change. What they wrote stays until it is worked in. */
function Change({ idea, v }: { idea: Idea; v: Version }) {
  const [text, keep] = useKept("change-" + idea.id, "")
  const send = async () => { if (await run("say", { said: text.trim() })) keep(null) }
  return (
    <Card escape label="Change it" icon={<PencilLine />} title={<>Change <span className="tabular-nums">{v.id}</span> <bdi>{v.title}</bdi></>} onClose={away}>
      <Field label="What would you change?" value={text} onChange={keep} onSend={send} onAway={away} />
    </Card>
  )
}

const UNSURE = { suggest: "Suggest one", "look up": "Look it up", later: "Keep it for later" } as const
type How = keyof typeof UNSURE
interface Given { said?: string; how?: How }

/** What the AI asks, one at a time. What is picked is worked in after the last, or before when the person wants that. */
function Questions({ idea, v, questions }: { idea: Idea; v: Version; questions: { q: string; options: string[] }[] }) {
  const [given, keep] = useKept<Record<string, Given>>(`answers-${idea.id}-${v.id}`, {})
  const [at, setAt] = useState(() => Math.max(0, questions.findIndex(({ q }) => !given[q]))), [writing, setWriting] = useState(false), [unsure, setUnsure] = useState(false)
  const moved = useRef(false), going = useRef(false)
  const { q, options } = questions[at], mine = given[q] ?? {}, last = at === questions.length - 1
  const own = mine.said !== undefined && !options.includes(mine.said) ? mine.said : null
  const answered = (all: Record<string, Given>) => questions.map(({ q }) => ({ q, ...all[q] })).filter((a) => a.said?.trim() || a.how)
  const step = (to: number) => { moved.current = true; setWriting(false); setUnsure(false); setAt(to) }
  const send = async (all: Record<string, Given>) => { if (await run("answer", { answers: answered(all) })) keep(null) }
  const put = (answer: Given) => { const all = { ...given, [q]: answer }; keep(all); return all }
  const settle = (answer: Given) => { const all = put(answer); if (last) void send(all); else step(at + 1) }
  // Long enough to see what was picked.
  const pick = (answer: Given) => { if (going.current) return; going.current = true; put(answer); setTimeout(() => { going.current = false; settle(answer) }, 180) }
  const ready = answered(given).length, field = writing || own !== null
  return (
    <Card escape label="Questions" icon={<CircleHelp />} title={<>About <span className="tabular-nums">{v.id}</span> <bdi>{v.title}</bdi></>} at={at} of={questions.length} onBack={at ? () => step(at - 1) : undefined} onClose={away}
      aside={<Tip label="Ask me something else"><Button variant="ghost" size="icon-sm" aria-label="Ask me something else" onClick={() => void run("ask")}><RefreshCw /></Button></Tip>}>
      <Body of={at} dir={side(q)}>
        <Ask>{q}</Ask>
        <Choices list={options} picked={mine.said} focus={moved.current && options.length > 0} onPick={(said) => pick({ said })} />
        {field ? <Field label="In your own words" action={last ? "Send" : "Next"} value={own ?? ""} onChange={(said) => put({ said })} onSend={() => settle({ said: own! })} onAway={() => { put({}); setWriting(false) }} />
          : <button type="button" onClick={() => setWriting(true)} className={ROW}><span className="grid size-6 shrink-0 place-items-center text-muted-foreground"><PencilLine className="size-4" /></span>Something else</button>}
        <button type="button" aria-expanded={unsure || !!mine.how} onClick={() => setUnsure(!unsure)} className={ROW}><span className="grid size-6 shrink-0 place-items-center text-muted-foreground"><CircleHelp className="size-4" /></span><span className="flex-1">I don’t know</span><ChevronRight className={cn("mt-1 size-4 text-muted-foreground transition-[rotate] duration-200 ease-spring motion-reduce:transition-none rtl:-scale-x-100", (unsure || mine.how) && "rotate-90 rtl:-rotate-90")} /></button>
        <div inert={!unsure && !mine.how} className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-spring motion-reduce:transition-none", unsure || mine.how ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0")}>
          <div className="flex min-h-0 flex-wrap gap-x-2 overflow-hidden ps-11 pe-2 max-sm:gap-x-1.5 max-sm:ps-2">
            {(Object.keys(UNSURE) as How[]).map((how) => <Button key={how} variant={mine.how === how ? "default" : "outline"} size="sm" aria-pressed={mine.how === how} onClick={() => pick({ how })} className="my-1.5">{UNSURE[how]}</Button>)}
          </div>
        </div>
      </Body>
      {!last && !field && <Foot>
        {ready > 0 && <Button variant="secondary" size="lg" onClick={() => void send(given)} className="animate-in animation-duration-200 fade-in-0">Work in {ready} now</Button>}
        <Button variant="ghost" size="lg" onClick={() => step(at + 1)} className="ms-auto text-muted-foreground">Skip</Button>
      </Foot>}
    </Card>
  )
}

/** What a search brought back. */
function Found({ idea, v }: { idea: Idea; v: Version }) {
  const web = research(idea, v), n = web ? web.others.length + web.support.length + web.against.length + web.answers.length : 0
  return (
    <Card escape label="Found on the web" icon={<Globe />} title={<span className="text-sm text-foreground">{n ? `${n} found on the web` : "Nothing found on the web"}</span>} onClose={away}>
      {n > 0 && <Foot>
        <Button variant="secondary" size="lg" onClick={() => set({ card: null, tab: "web" })} className="ms-auto">Read them</Button>
        <Button size="lg" onClick={() => void run("use")} className="px-3.5">Work it in</Button>
      </Foot>}
    </Card>
  )
}
