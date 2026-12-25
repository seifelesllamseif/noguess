import { Check } from "lucide-react"
import { cn } from "cn"
import { NO_CLAUDE, type Idea, type Version } from "@/idea"
import { Card, Field, Foot } from "@/ask"
import { CircleAlert, PencilLine, RefreshCw } from "@/icons"
import { WORK } from "@/next"
import { Button, buttonVariants } from "@/parts/button"
import { current, grows, run, set, show, useKept, useNow } from "@/store"
import { play } from "@/sound"
import { Strip } from "@/timeline"

const away = () => { play("down"); set({ card: null }) }
/** What a card is for, and which version it is about: on one line however long that one's name is, cut off where the name ends and not where it begins. */
const head = (does: string, v: Version) => <span className="flex gap-1"><span className="shrink-0 tabular-nums">{does} {v.id}</span><bdi className="truncate">{v.title}</bdi></span>

/** One card at a time above the toolbar: what went wrong, what is being done, then what the person is at. */
export function Above() {
  const { idea, job, card, step, part, wrong, news } = useNow(), v = current(idea)
  if (wrong) return (
    <Card label="It did not work" icon={<CircleAlert className="text-warning" />} title={<span className="block text-sm text-foreground select-text first-letter:uppercase">{wrong.why}</span>} onClose={() => set({ wrong: null })}>
      {wrong.again && <Foot><span className="ms-auto" />
        {wrong.why === NO_CLAUDE && <a href="https://claude.com/claude-code" target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "px-3.5")}>Get it</a>}
        <Button size="lg" onClick={wrong.again} className="px-3.5"><RefreshCw />Try again</Button>
      </Foot>}
    </Card>
  )
  // What will be a card on the map says there how far it is, where there is room to see it.
  if (job) return job.idea.id === idea?.id && (job.what === "read" || step === WORK && !part || job.v === v?.id && (grows(job.what) || job.what === "turn" && innerWidth >= 640)) ? null : <Strip job={job} elsewhere={job.idea.id !== idea?.id} />
  if (news) return <Card label="Done" icon={<Check className="text-success" />} title={<><bdi className="font-medium text-foreground">{news.name}</bdi> <span className="block">{news.what}</span></>} onClose={() => set({ news: null })}><Foot><Button size="lg" onClick={() => show(news.id)} className="ms-auto px-3.5">Show it</Button></Foot></Card>
  return card && idea && v ? <Change key={idea.id} idea={idea} v={v} /> : null
}

/** The person says what they would change. What they wrote stays until it is worked in. */
function Change({ idea, v }: { idea: Idea; v: Version }) {
  const [text, keep] = useKept("change-" + idea.id, "")
  const send = async () => { if (await run("say", { said: text.trim() })) keep(null) }
  return (
    <Card escape label="Change it" icon={<PencilLine />} title={head("Change", v)} onClose={away}>
      <Field label="What would you change?" value={text} onChange={keep} onSend={send} onAway={away} />
    </Card>
  )
}
