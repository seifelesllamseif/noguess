import { cn } from "@/cn"
import { NO_CLAUDE, PARTS, fills, type Idea, type Version } from "@/idea"
import { Card, Field, Foot } from "@/ask"
import { Petal } from "@/flower"
import { Check, CircleAlert, PencilLine, Redo2, RefreshCw, Route, Undo2 } from "@/icons"
import { swaps } from "@/motion"
import { WORK, isAsk } from "@/next"
import { Choice, type Option } from "@/options"
import { Button, buttonLook } from "@/parts/button"
import { current, full, grows, leaveWrong, run, set, show, useKept, useNow } from "@/store"
import { play } from "@/sound"
import { Strip } from "@/timeline"
import { KEYS } from "@/version"

const away = () => { play("down"); set({ card: null }) }
/** What a card is for, and which version it is about: on one line however long that one's name is, cut off where the name ends and not where it begins. */
const head = (does: string, v: Version) => <span className="flex gap-1"><span className="shrink-0 tabular-nums">{does} {v.id}</span><bdi className="truncate">{v.title}</bdi></span>

/** One card at a time above the toolbar: what went wrong, what is being done, then what the person is at. */
export function Above({ options, back, forth }: { options: Option[]; back?: (() => void) | null; forth?: (() => void) | null }) {
  const { idea, job, card, step, part, wrong, news } = useNow(), v = current(idea)
  if (wrong) return (
    <Card label="It did not work" icon={<CircleAlert className="text-warning" />} title={<span className="block text-sm text-foreground select-text first-letter:uppercase">{wrong.why}</span>} onClose={leaveWrong}>
      {wrong.again && <Foot><span className="ms-auto" />
        {wrong.why === NO_CLAUDE && <a href="https://claude.com/claude-code" target="_blank" rel="noreferrer" className={cn(buttonLook({ variant: "secondary", size: "lg" }), "px-3.5")}>Get it</a>}
        <Button size="lg" onClick={wrong.again} className="px-3.5"><RefreshCw />Try again</Button>
      </Foot>}
    </Card>
  )
  // What will be a card on the map says there how far it is, where there is room to see it, and a question says what goes on beside it: here that would lie over its answers.
  if (job) return job.idea.id === idea?.id && (job.what === "read" || (step === WORK || isAsk(step)) && !part || job.v === v?.id && (grows(job.what) || job.what === "turn" && innerWidth >= 640)) ? null : <Strip job={job} elsewhere={job.idea.id !== idea?.id} />
  if (news) return <Card label="Done" icon={<Check className="text-success" />} title={<><bdi className="font-medium text-foreground">{news.name}</bdi> <span className="block">{news.what}</span></>} onClose={() => set({ news: null })}><Foot><Button size="lg" onClick={() => show(news.id)} className="ms-auto px-3.5">Show it</Button></Foot></Card>
  if (!card || !idea || !v) return null
  // In a small window what can be done with it is here.
  if (card === "options") return (
    <Card key="options" escape label="What you can do with it" title={head("Version", v)} onClose={away}
      more={<>{back && <Button variant="ghost" size="icon-sm" aria-label="Back to the version before" onClick={back}><Undo2 /></Button>}{forth && <Button variant="ghost" size="icon-sm" aria-label="On to the version after" onClick={forth}><Redo2 /></Button>}</>}>
      <div className="grid grid-cols-3 gap-1.5 p-1 max-[18rem]:grid-cols-2 max-[18rem]:overflow-y-auto">{options.map((o) => <Choice key={o.does} option={o} look="small" fills={fills(v.sheet)} />)}</div>
    </Card>
  )
  return <Change key={idea.id} idea={idea} v={v} />
}

/** What would you change: they press one of the parts, here or on the flower, and see on the card what stands there. Then the AI shows three other ways for it, or they say it themselves. What they wrote stays until it is worked in. */
function Change({ idea, v }: { idea: Idea; v: Version }) {
  const { part } = useNow(), [text, keep] = useKept("change-" + idea.id, ""), known = fills(v.sheet), about = part && PARTS[part]
  const send = async () => { if (await (about ? run("answer", { answers: [{ q: about, said: text.trim() }] }) : run("say", { said: text.trim() }))) keep(null) }
  return (
    <Card key="change" escape label="Change it" icon={<PencilLine />} title="What would you change?" onClose={away}>
      {v.sheet && <div role="group" aria-label="Which part" className="flex flex-wrap gap-1 p-1">{KEYS.map((key, i) => (
        <button key={key} type="button" aria-pressed={part === key} onClick={() => { play("pick", i + 1); set({ part: part === key ? null : key }) }} className="petal-pick"><Petal i={i} fill={known[i]} className="size-5" />{PARTS[key]}</button>
      ))}</div>}
      <Field label="In your own words" hint={about ? `${about}, in your own words` : "In your own words"} focus={matchMedia("(pointer: fine)").matches} value={text} onChange={keep} onSend={send} onAway={away} />
      {v.sheet && !full(v) && <Foot><Button variant="secondary" size="lg" onClick={() => void run("turn", part ? { part } : {})} className="group w-full justify-start gap-3 px-3"><Route /><span className="relative"><span key={part} ref={swaps} className="block">{part ? "Show me three other ways for it" : "Show me three other ways"}</span></span></Button></Foot>}
    </Card>
  )
}
