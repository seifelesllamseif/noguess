import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/cn"
import { PARTS, fills, score, type Direction, type Part, type Version } from "@/idea"
import { Seconds } from "@/ask"
import { goHere, goTo, see, stay, viewport } from "@/canvas"
import { Flower, Petal } from "@/flower"
import { Go } from "@/go"
import { ChevronLeft, ChevronRight, Info, RefreshCw, Route, Scale, X } from "@/icons"
import { fades, leave, sized, still, whenSized, winds } from "@/motion"
import { ALL, TRY, WORK, asks } from "@/next"
import { Choice, SIZE, type Option } from "@/options"
import { Button } from "@/parts/button"
import { ACROSS, place, type Box } from "@/place.ts"
import { usePrefs } from "@/prefs"
import { Gathers, Middle, Scored } from "@/score"
import { play } from "@/sound"
import { GUEST, doing, go, grows, run, set, tie, tied, useNow, usePart, type Job } from "@/store"
import { ties, type Ends } from "@/ties"
import { Steps } from "@/timeline"
import { Tip } from "@/tip"
import { HIGH, KEYS, Names, Opened, SPOT, face, side, stepOf, type Room } from "@/version"

const SMALL = 256, MAKING = 320, BELOW = 44, GAP = 16
/** Under the one that others hang from, and between those at the side: with an even number of them, the wire to the next version goes through their middle. */
const FORK = 40, APART = 12
/** As long as a card takes to open: page.css has it too. */
const TIME = 480

/** The open card: its flower beside the words, or above them where there is no room for both. A `step` has more room than the text. A new idea is one bar in the middle, in a window this high: the flower above it asks, and takes the height that is left. */
export const roomFor = (free: number, step?: boolean, begins?: number): Room => {
  const narrow = free < 720, w = Math.min(free, narrow ? 448 : begins ? 600 : step ? 1000 : 880), most = narrow ? 252 : begins || w >= 900 ? 288 : 250
  return { w, stacked: narrow || !!begins, most: begins ? Math.max(150, Math.min(most, begins - 428)) : most }
}

const el = (key: string) => document.getElementById("n:" + key)!
const put = (key: string, { x, y, w, h }: Box) => Object.assign(el(key).style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" })

const box = (e: HTMLElement): Box => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })
/** Where the wire between two cards starts and ends now, on their way too. The string something hangs on under a card is none: it is drawn here. */
function ends(line: SVGPathElement): Ends | undefined {
  const a = box(el(line.dataset.from!)), b = box(el(line.dataset.to!))
  // From behind its card: it goes on to the edge where that is out of the way, and past what stands at its side before it turns.
  if (!line.dataset.down) return { a: [line.dataset.kind ? a.x + a.w : Math.max(a.x + a.w, b.x - ACROSS), a.y + a.h / 2], b: [b.x, b.y + b.h / 2], out: 1, into: 1, lead: a.x }
  const x = a.x + a.w / 2, y = a.y + a.h, to = b.x + b.w / 2
  line.setAttribute("d", `M${x} ${y}C${x} ${y + BELOW * 0.7} ${to} ${b.y - BELOW * 0.7} ${to} ${b.y}`)
}
/** Once its card is about where it goes: before that, a line would cross the others. */
const LINE = "animate-in fill-mode-backwards animation-delay-300 animation-duration-200 fade-in-0"
/** A line goes as its card does: it fades where it was. */
const lineOut = (line: SVGPathElement | null) => () => {
  const svg = line?.ownerSVGElement, copy = line?.cloneNode() as SVGPathElement | undefined
  if (!svg || !copy) return
  queueMicrotask(() => {
    if (!svg.isConnected) return
    delete copy.dataset.to
    copy.removeAttribute("class") // it came already
    svg.append(copy)
    copy.animate({ opacity: [1, 0] }, { duration: 150, fill: "forwards" }).onfinish = () => copy.remove()
  })
}

/** Under way: the card something will be in, with what the AI does for it. */
const Making = ({ job, size }: { job: Job; size: string }) => (
  <div data-size={size} ref={face} style={{ width: MAKING }}>
    <p className="flex items-start gap-2 py-2.5 ps-10 pe-3 text-sm leading-5"><span role="status" className="min-w-0 flex-1 text-pretty">{doing(job.what)}</span><Seconds since={job.since} /></p>
    <Steps what={job.what} className="px-2.5 pt-0.5 pb-3" />
  </div>
)

const NEW: Version = { id: 1, parent: null, at: "", title: "", change: "", text: "", words: [] }

/** The versions of an idea as they grew out of each other: the one the person is at is open, with what can be done with it (`tools`, where there is room) and the ways it could go on wires around it. */
export function World({ room, tools = [], wide = false }: { room: Room; tools?: Option[]; /** Those say in words what they do. */ wide?: boolean }) {
  const now = useNow(), { idea, job, part, card } = now, { mascot } = usePrefs()
  const world = useRef<HTMLDivElement>(null), wires = useRef<ReturnType<typeof ties>>(undefined)
  const [ground] = useState(() => (e: HTMLDivElement | null) => { world.current = e; return fades(e) })
  const [layer] = useState(() => (e: SVGGElement) => { wires.current = ties(e, { ends, cards: () => [...world.current!.querySelectorAll<HTMLElement>(":scope > .node, :scope > nav > .node")].map(box), moving: () => world.current!.getAnimations({ subtree: true }).some((a) => a instanceof CSSTransition && (a.effect as KeyframeEffect).target!.matches(".node")), kept: tied, keep: tie, play }); return wires.current.stop })
  const [tall, setTall] = useState<Record<string, number>>({})
  const [pointed, setPointed] = useState<number | null>(null), [about, setAbout] = useState<number[]>([])
  const [over, setOver] = useState<string[]>([]), turned = useRef<string>(undefined)

  const versions = idea?.versions ?? [NEW], at = idea?.current ?? 1, here = versions.find((v) => v.id === at)!
  const mine = job && job.idea.id === idea?.id ? job : null
  /** One thing at a time: the ways it could go are there again after it. */
  const step = idea && !part ? stepOf(now, here) : null
  // On the way to its score it stays on the card it began on.
  const making = mine && grows(mine.what) && step !== WORK ? Math.max(...versions.map((v) => v.id)) + 1 : 0
  const cards: { id: number; parent: number | null }[] = making ? [...versions, { id: making, parent: mine!.v }] : versions
  /** The part whose guesses it finds just now. */
  const reading = usePart(mine?.what === "read" && mine.v === at)
  // On a phone the toolbar says what is looked for, and a card does not need the room of what hangs under it.
  const phone = innerWidth < 640, turning = mine?.what === "turn" && mine.v === at, looking = turning && !phone
  // The newest three come first, and those before them have a page of their own. Where there is no room to turn to it they are all there, one under the other.
  const all = here.directions ?? [], [shelf, setShelf] = useState({ of: "", n: 0 }), whose = [at, all.length].join(), nth = shelf.of === whose ? shelf.n : 0
  const ways = turning || mine?.what === "take" || step && !phone ? [] : tools.length ? all.slice(nth * 3, nth * 3 + 3) : all
  const under = looking ? ["ways"] : ways.map((_, i) => `way${i}`)
  // Nor is there anything to do with it while the AI is at it. What gives other ways hangs under it, the rest is at its side.
  const can = !idea || step || mine ? [] : tools, does = (o: Option) => `${o.does}${at}`, beside = can.filter((o) => o.does !== "turn"), fork = can.find((o) => o.does === "turn")
  const look = wide ? "wide" : "small", size = SIZE[look], hook = ways.length ? { ...SIZE.slim, w: all.length > 3 ? 204 : SIZE.slim.w } : { ...size, far: BELOW }

  // Where everything stands.
  const across = room.stacked ? 1 : 3, broad = (room.w - (across - 1) * GAP) / across
  /** What it holds, and its border. */
  const high = (key: string, before = 40) => (tall[key] ?? before) + 2
  // Side by side they are as high as each other. One that is turned over needs the room its back does.
  const row = across === 1 ? 0 : Math.max(0, ...under.map(high)), highs = under.map((key, i) => Math.max(high(key), row, over.includes(ways[i]?.title) ? high(`back${i}`) : 0))
  const drop = fork ? hook.far + hook.h + (under.length ? FORK : 0) : under.length ? BELOW : 0
  const below = drop + (!under.length ? 0 : across === 1 ? highs.reduce((sum, h) => sum + h + GAP, -GAP) : Math.max(...highs))
  // The wire to the next version goes through the middle of what is at its side, or after the first two where ways hang under the card, and the others go on down from there: that way all of it is the least high.
  const next = size.h + APART, up = (under.length ? 2 : beside.length / 2) * next - APART / 2, past = beside.length * next - APART - up - high(`open${at}`, 360) / 2
  const placed = place(cards, (id) => id === at ? { w: room.w, h: high(`open${id}`, 360), below: Math.max(below, past), beside: beside.length && size.far + size.w } : { w: id === making ? MAKING : SMALL, h: high(String(id)) })
  const boxes = new Map([...placed].map(([id, b]) => [String(id), b])), mid = placed.get(at)!
  under.reduce((y, key, i) => {
    const w = looking ? MAKING : broad, h = highs[i]
    boxes.set(key, { x: mid.x + (looking ? (mid.w - w) / 2 : across === 1 ? 0 : i * (broad + GAP)), y, w, h })
    return across === 1 ? y + h + GAP : y
  }, mid.y + mid.h + drop)
  beside.forEach((o, i) => boxes.set(does(o), { x: mid.x + mid.w + size.far, y: mid.y + mid.h / 2 - up + i * next, w: size.w, h: size.h }))
  if (fork) boxes.set(does(fork), { x: mid.x + (mid.w - hook.w) / 2, y: mid.y + mid.h + hook.far, w: hook.w, h: hook.h })

  useLayoutEffect(() => {
    const read = () => setTall((had) => {
      const now = Object.fromEntries([...world.current!.querySelectorAll<HTMLElement>("[data-size]")].filter((e) => !e.closest(".leaving")).map((e) => [e.dataset.size!, e.offsetHeight]))
      return JSON.stringify(now) === JSON.stringify(had) ? had : now
    })
    read()
    return whenSized(read)
  })

  const was = useRef<Map<string, Box>>(new Map()), stood = useRef(at), seen = useRef(""), ready = Object.keys(tall).length > 0, sign = JSON.stringify([at, step, ways.map((way) => way.title), ...boxes]), called = useRef(now.turned)
  useLayoutEffect(() => {
    viewport.canvas = world.current!.closest("main")
    if (!ready) return
    const before = was.current, first = !before.size, from = before.get(String(at)) ?? mid, tag = boxes.get(turned.current!)
    for (const [key, to] of boxes) {
      // A direction swings down where it hangs (page.css). All else comes out from behind what it grew out of, or is the direction that was picked.
      if (!first && !before.has(key) && !/^way\d/.test(key)) {
        const parent = before.get(String(cards.find((c) => String(c.id) === key)?.parent))
        put(key, key === "ways" || fork && key === does(fork) ? { ...to, y: from.y + from.h - to.h }
          : beside.some((o) => key === does(o)) ? { ...to, x: from.x + from.w - to.w, y: from.y + (from.h - to.h) / 2 }
          : before.get(`way${(mine?.n ?? 0) - nth * 3}`) ?? (parent ? { ...to, x: parent.x + parent.w - to.w, y: parent.y + (parent.h - to.h) / 2 } : to))
        void el(key).offsetWidth
      }
      put(key, to)
    }
    was.current = boxes
    void world.current!.offsetWidth
    world.current!.dataset.set = ""
    if (stood.current !== at) delete world.current!.dataset.first
    // What hangs under a card that is still opening waits for it.
    if (stood.current !== at || !before.has("way0")) world.current!.style.setProperty("--late", first || stood.current !== at ? "0.3s" : "0.08s")
    viewport.world = world.current
    viewport.all = [...boxes.values()]
    const hang = [...under, ...can.map(does)].map((key) => boxes.get(key)!)
    // What is being made is where it will open. While they change it, what hangs under it is not what they are at.
    viewport.here = making && mine!.v === at ? [boxes.get(String(making))!] : phone ? [mid] : [mid, ...(card ? beside.map((o) => boxes.get(does(o))!) : hang)]
    viewport.before = boxes.get(String(here.parent))
    // Another version, one more on its way, another thing to do: it comes to the middle, wherever the map was moved to.
    const about = [at, making, step].join("\n"), other = seen.current !== about
    if (phone && ways.length && (called.current !== now.turned || !before.has("way0") && !first && stood.current === at)) goTo(hang.slice(0, 3)) // what was found is below what one sees
    else if (called.current !== now.turned && ways.length) {
      goHere()
      // They were there already: they stir.
      for (const [i, key] of under.entries()) { see(boxes.get(key)!); if (before.has(key) && !still()) el(key).querySelector(".turn")!.animate({ rotate: ["x 0deg", "x -24deg", "x 0deg"], offset: [0, 0.2, 1], easing: ["ease-out", getComputedStyle(world.current!).getPropertyValue("--ease-swing")] }, { duration: 1000, delay: i * 70 }) }
    }
    else if (other || phone && before.has("way0") && !ways.length) { goHere(!first, !first); if (first) void world.current!.offsetWidth } // where it begins is not a move
    else if (tag && over.length) see(tag) // turned back, the view goes back too
    else stay()
    seen.current = about
    called.current = now.turned
    stood.current = at
    turned.current = undefined
    wires.current!.draw()
  }, [sign, ready, over, card, now.turned])

  // What had the focus was the small card, which is open now.
  useEffect(() => { if (document.activeElement?.matches("[data-small]") && document.activeElement.closest(`[id='n:${at}']`)) el(String(at)).focus({ preventScroll: true }) }, [at])

  const pick = (p: Part) => { play("pick", KEYS.indexOf(p) + 1); set({ part: part === p ? null : p }) }, point = (i: number | null) => { if (i !== null) play("pluck", i); setPointed(i) }, question = asks(here).find(({ q }) => q === step), asked = step === TRY ? idea!.try!.part : question?.part, shown = part ?? asked, lit = shown ? [KEYS.indexOf(shown)] : about.length ? about : reading ? [KEYS.indexOf(reading)] : []
  // In the middle beside a long text: it stays where it is on the screen when the text does not.
  const small = room.stacked && !!step && step !== ALL, much = idea && !GUEST ? score(idea, here) : null, out = much === null || small ? 0 : 3, spot = SPOT(room, small, out), down = room.stacked ? 0 : Math.max(0, ((tall[`open${at}`] ?? HIGH) - HIGH) / 2)
  return (
    <div ref={ground} data-first="" className="world absolute top-0 left-0 size-px origin-top-left">
      <svg aria-hidden className="pointer-events-none absolute top-0 left-0 size-px overflow-visible fill-none stroke-muted-foreground/45 stroke-[1.5]">
        {cards.map(({ id, parent }) => parent !== null && <path key={id} ref={lineOut} data-from={parent} data-to={id} strokeDasharray={id === making ? "5 5" : undefined} className={cn(LINE, id === making && "runs")} />)}
        {beside.map((o) => <path key={does(o)} ref={lineOut} data-from={at} data-to={does(o)} data-kind="can" strokeDasharray="5 5" />)}
        {fork && <path key={does(fork)} ref={lineOut} data-from={at} data-to={does(fork)} data-down strokeDasharray="5 5" />}
        {under.map((key, i) => <path key={key} ref={lineOut} data-from={fork ? does(fork) : at} data-to={key} data-down strokeDasharray="5 5" style={{ "--i": i } as React.CSSProperties} className={looking ? "runs" : "string"} />)}
        <g ref={layer} />
      </svg>
      {cards.map(({ id }) => {
        const v = versions.find((v) => v.id === id), open = id === at
        const sheet = v ? v.sheet : versions.find((v) => v.id === mine!.v)?.sheet
        return (
          <div key={id} id={`n:${id}`} data-needs={open || undefined} data-making={!v || undefined} data-edge={v ? undefined : ""} data-before={id === here.parent || undefined} tabIndex={open ? -1 : undefined} role={open ? "group" : undefined} aria-label={open && idea ? `Version ${id}, ${v!.title}` : undefined}
            className={cn("node absolute overflow-clip border bg-card text-card-foreground outline-none has-[[data-small]:focus-visible]:border-ring has-[[data-small]:focus-visible]:ring-3 has-[[data-small]:focus-visible]:ring-ring/50",
              open ? "z-2 rounded-2xl shadow-xl" : v ? "z-1 rounded-lg shadow-xs hover:border-ring hover:shadow-md data-hover:border-ring" : cn("rounded-lg border-dashed", mine!.what === "take" ? "z-3" : "z-0"))}>
            {v ? (
              <button type="button" data-hit data-small data-size={id} ref={sized} inert={open} onClick={() => go(id)}
                className={cn("flex w-64 items-start gap-1.5 py-2.5 ps-10 pe-3 text-start text-sm leading-5 outline-none transition-opacity duration-200", open ? "opacity-0" : "delay-150")}>
                <span className="text-muted-foreground tabular-nums"><span className="sr-only">Version </span>{id}</span><span dir={side(v.title)} className="along min-w-0 flex-1 text-pretty wrap-anywhere">{v.title}</span>{idea && !GUEST && <Scored n={score(idea, v)} />}
              </button>
            ) : <Making job={mine!} size={String(id)} />}
            <div className="bloom pointer-events-none absolute top-0 left-0 origin-top-left" style={{ width: spot.size, height: spot.size, transform: open ? `translate(${spot.x}px, ${spot.y + down}px)` : `translate(12px, 10px) scale(${20 / spot.size})` }}>
              <Flower className="size-full [&_.petal]:pointer-events-auto" fills={fills(sheet)} open={open} late={open && stood.current !== at} working={!v || mine?.what === "read" && mine.v === id} lit={open ? lit : undefined} out={open ? out : 0} onPick={open && sheet ? (i) => pick(KEYS[i]) : undefined} onPoint={open && sheet ? point : undefined} alive={open && mascot !== "off"} />
              {open && !small && idea && step !== WORK && <Names key={question?.q} v={v!} room={room} lit={lit} pointed={pointed} out={out} only={!!question && !part} onPick={v!.sheet && pick} />}
              {open && (out ? <Middle idea={idea!} v={v!} n={much!} /> : step === WORK && (mine || !job) && <Gathers />)}
            </div>
            {open && <Opened v={v!} room={room} spot={spot} step={step} job={mine} pointed={pointed} onPoint={point} onPick={pick} />}
          </div>
        )
      })}
      {/* Drawn out from behind the card, each at the end of its wire. */}
      <nav aria-label="What you can do with it" className="contents">{can.map((o) => {
        const slim = o === fork && !!ways.length
        return <Kit key={does(o)} id={does(o)} down={o === fork}>{slim && all.length > 3 ? <Shelf n={nth} of={all.length} more={o} onTurn={(n) => setShelf({ of: whose, n })} /> : <Choice option={o} look={slim ? "slim" : look} fills={fills(here.sheet)} />}</Kit>
      })}</nav>
      {looking && (
        <div id="n:ways" ref={fades} className="node absolute z-0 overflow-clip rounded-lg border border-dashed bg-card">
          <Flower className="absolute top-2.5 left-3" fills={fills(here.sheet)} working />
          <Making job={mine} size="ways" />
        </div>
      )}
      {ways.map((way, i) => (
        <Way key={way.title} way={way} i={i} n={nth * 3 + i} width={broad} busy={!!job} known={fills(here.sheet)} over={over.includes(way.title)} onPoint={(on) => setAbout(on && way.parts?.map((p) => KEYS.indexOf(p)) || [])}
          onTurn={() => { turned.current = `way${i}`; setOver((all) => all.includes(way.title) ? all.filter((t) => t !== way.title) : [...all, way.title]) }} />
      ))}
    </div>
  )
}

/** One thing to do, which is wound back behind the card it is about once there is something else to do. */
function Kit({ id, down, children }: { id: string; down: boolean; children: React.ReactNode }) {
  const [ref] = useState(() => down ? winds(0, 80) : winds(160, 0))
  return <div id={`n:${id}`} ref={ref} className="node absolute z-0">{children}</div>
}

/** The ways there are, three of them at a time, and three others for as long as there is an end to them. */
const Shelf = ({ n, of, more, onTurn }: { n: number; of: number; more: Option; onTurn: (n: number) => void }) => {
  const turn = (to: number, label: string, Sign: typeof ChevronLeft) => <Tip label={label} offset={6}><Button variant="ghost" size="icon-sm" data-hit aria-label={label} disabled={to < 0 || to * 3 >= of} onClick={() => { play(to > n ? "up" : "down"); onTurn(to) }} className="rounded-full text-muted-foreground"><Sign /></Button></Tip>
  return (
    <div className="flex size-full items-center justify-between rounded-full border border-dashed bg-card px-0.5 text-[13px] text-card-foreground">
      {turn(n - 1, "The newer three", ChevronLeft)}
      {more.off ? <span className="font-medium tabular-nums">{n * 3 + 1} to {Math.min(of, n * 3 + 3)} of {of}</span> : <Button variant="ghost" size="sm" data-hit onClick={more.run} className="rounded-full px-2.5"><RefreshCw className="text-muted-foreground" />{more.line}</Button>}
      {turn(n + 1, "The three before", ChevronRight)}
    </div>
  )
}

/** A tag goes as all does that hangs there. The one that was taken comes off its string: it is the face of the card it becomes until that is on its way. */
const off = (el: HTMLElement | null) => {
  const gone = fades(el)
  return () => {
    if (!el?.querySelector("[data-went]")) return gone?.()
    const face = el.querySelector<HTMLElement>(".side:not([inert])")!, { offsetWidth: w, offsetHeight: h } = el
    face.style.setProperty("--pull", "1")
    queueMicrotask(() => {
      const card = document.querySelector<HTMLElement>("[data-making]")
      if (!card) return
      for (const own of card.children) own.animate({ opacity: [0, 1] }, { duration: 200, delay: 220, fill: "backwards" })
      leave(face, card, { left: "-1px", top: "-1px", width: w + "px", height: h + "px" }, 0, 1, 240)
      if (!still()) card.animate({ rotate: ["-3deg", "0deg"], transformOrigin: ["top", "top"] }, { duration: TIME, easing: getComputedStyle(card).getPropertyValue("--ease-swing") })
    })
  }
}

/** A version that could be, on a tag: what would change and what it would cost. On its back is the whole idea as it would be then. */
function Way({ way, i, n, width, busy, known, over, onTurn, onPoint }: { way: Direction; i: number; /** Which of all there are. */ n: number; width: number; busy: boolean; known: (number | null)[]; over: boolean; onTurn: () => void; onPoint: (on: boolean) => void }) {
  useEffect(() => () => onPoint(false), [])
  const face = (name: string, away: boolean, sign: React.ReactNode, children: React.ReactNode) => (
    <div inert={away} dir={side(way.text)} className="side overflow-clip rounded-xl border border-dashed bg-card transition-[border-color,box-shadow] duration-200 group-hover/way:border-ring group-hover/way:shadow-md">
      <div data-size={name + i} ref={sized} style={{ width }} className="grid gap-2 p-4 pb-15">
        <p className="flex items-start gap-2 pe-7 text-sm leading-5 font-medium"><Route className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span dir={side(way.title)} className="along min-w-0 flex-1 text-pretty">{way.title}</span></p>
        {children}
      </div>
      <span aria-hidden className="absolute end-4 top-4 text-muted-foreground transition-colors group-hover/way:text-foreground [&_svg]:size-4.5">{sign}</span>
      <Go says="Go this way" room={width - 34} disabled={busy} onGo={() => run("take", { n, title: way.title })} className="absolute bottom-4 left-4" />
    </div>
  )
  return (
    <div id={`n:way${i}`} ref={off} onPointerEnter={(e) => onPoint(e.pointerType !== "touch")} onPointerLeave={() => onPoint(false)} style={{ "--i": i } as React.CSSProperties} className="node way group/way absolute z-0">
      <button type="button" data-hit aria-expanded={over} aria-label={`More about ${way.title}`} onClick={onTurn} className="absolute inset-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50" />
      <div className="turn" data-over={over || undefined}>
        {face("way", over, <Info />, <>
          <p dir={side(way.change)} className="text-[13px] leading-5 text-pretty text-muted-foreground">{way.change}</p>
          <p className="flex items-start gap-2 text-[13px] leading-5"><Scale className="mt-0.5 size-4 shrink-0 text-muted-foreground" /><span className="sr-only">What it costs: </span><span dir={side(way.cost)} className="along min-w-0 flex-1 text-pretty">{way.cost}</span></p>
        </>)}
        {face("back", !over, <X />, <>
          <p dir={side(way.text)} className="text-[13px] leading-5 text-pretty">{way.text}</p>
          {!!way.parts?.length && <div className="grid gap-1 pt-1 text-[13px] leading-5"><p className="text-muted-foreground">Changes</p><ul className="grid gap-1">{way.parts.map((p) => <li key={p} className="flex items-center gap-2"><Petal i={KEYS.indexOf(p)} fill={known[KEYS.indexOf(p)]} />{PARTS[p]}</li>)}</ul></div>}
        </>)}
      </div>
    </div>
  )
}
