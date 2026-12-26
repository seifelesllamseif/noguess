/**
 * Cable ties. Wires that leave the same side of a card run side by side through a tie, and part behind it. A tie is dragged to
 * where it suits, and the wires come along; a line drawn across wires with Shift held ties those as well, and a double click
 * takes a tie off again. noguess and nomiss have this same file.
 */
export type P = [x: number, y: number]
export type Block = { x: number; y: number; w: number; h: number }
/** Where a wire starts and ends, and which way it goes there: 1 is to the right. From `lead` to its start it is straight. */
export type Ends = { a: P; b: P; out: 1 | -1; into: 1 | -1; lead?: number }
/** What is kept of a tie: how far it is from the start (0) or the end (1) of one of its wires, and the wires, where someone chose them. */
export type Kept = { x: number; y: number; by?: string; end?: 0 | 1; on?: string[]; off?: true }
/** A place a wire goes through, the way it goes there, how far it is from the middle of what holds it, and how far that is left behind. */
type Stop = { at: P; way: P; off?: number; late?: P }
type Wire = Ends & { el: SVGPathElement; side: string; key: string }
type Tie = { key: string; el: SVGGElement; wires: Wire[]; at: P; late: P; speed: P }

/** How far a tie is from its card, how much room is around it, and how far it can be left behind. */
const REACH = 32, ROOM = 10, SLACK = 24
const gap = (n: number) => Math.min(5, 40 / Math.max(1, n - 1))
const tall = (n: number) => (n - 1) * gap(n) + 13

/** A wire from stop to stop, as the points of its curves: level at each, and beside the others where it goes up or down too. */
export function bend(stops: Stop[]): P[] {
  const line = [stops[0].at]
  for (let i = 1; i < stops.length; i++) {
    const { at: [x, y], way: [dx, dy], off = 0, late: [lx, ly] = [0, 0] } = stops[i - 1], { at: [u, v], way: [du, dv], off: next = 0, late: [lu, lv] = [0, 0] } = stops[i]
    // How far it goes on before it turns: half the way, or as much as a drop, or a way back, needs to be round.
    const ahead = (u - x) * dx, far = Math.max(Math.abs(ahead) / 2, Math.min(60, Math.hypot(u - x, v - y) * 0.35, ahead > 0 ? Math.max(24, ahead * 0.8) : 24 - ahead / 2))
    const side = -(off || next) * dx * Math.max(-1, Math.min(1, (v - y) / 40))
    line.push([x + dx * far + side + lx, y + dy * far + ly], [u - du * far + side + lu, v - dv * far + lv], [u, v])
  }
  return line
}
/** Which way a wire turns once it is out of its tie: side by side in this order, none crosses another. */
export const turn = ({ a, b, out }: Ends) => Math.atan2(b[1] - a[1], (b[0] - a[0]) * out - REACH)
/** Where the line from `p` to `q` first meets a wire. */
export function meets(wire: P[], [px, py]: P, [qx, qy]: P): P | undefined {
  for (let i = 1; i < wire.length; i++) {
    const [ax, ay] = wire[i - 1], [bx, by] = wire[i], all = (bx - ax) * (qy - py) - (by - ay) * (qx - px)
    const t = ((px - ax) * (qy - py) - (py - ay) * (qx - px)) / all, u = ((px - ax) * (by - ay) - (py - ay) * (bx - ax)) / all
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return [ax + t * (bx - ax), ay + t * (by - ay)]
  }
}
/** The nearest place that is clear of the cards, for what reaches `up` above and below its middle. */
export function clear(at: P, up: number, cards: Block[]): P {
  const on = ([x, y]: P) => cards.find((c) => x > c.x - ROOM && x < c.x + c.w + ROOM && y > c.y - up && y < c.y + c.h + up)
  const card = on(at), [x, y] = at, far = ([u, v]: P) => Math.abs(u - x) + Math.abs(v - y)
  if (!card) return at
  const ways = ([[card.x - ROOM, y], [card.x + card.w + ROOM, y], [x, card.y - up], [x, card.y + card.h + up]] as P[]).sort((a, b) => far(a) - far(b))
  return ways.find((w) => !on(w)) ?? ways[0]
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches
/** From 0 to 1 on a spring: a little past it, and back. */
const SPRING = 600, spring = (ms: number) => 1 - Math.exp(-0.0108 * ms) * (Math.cos(0.0144 * ms) + 0.75 * Math.sin(0.0144 * ms))
/** A wire as it is drawn now, in steps of the same length. */
const steps = (line: SVGPathElement, lead: number) => { const long = line.getTotalLength() - lead; return Array.from({ length: 41 }, (_, i): P => { const { x, y } = line.getPointAtLength(lead + (long * i) / 40); return [x, y] }) }
const make = <K extends keyof SVGElementTagNameMap>(name: K, is: string, on: Element) => { const el = document.createElementNS("http://www.w3.org/2000/svg", name); el.setAttribute("class", is); on.append(el); return el }

/** Ties the wires beside `layer`: every path there with where it is from and to, and of which kind where not all of one side belong together. */
export function ties(layer: SVGGElement, { ends, cards, moving, kept, keep, play }: {
  /** Nothing for a line that is no wire. */
  ends: (line: SVGPathElement) => Ends | undefined
  /** What a tie cannot lie under. */
  cards: () => Block[]
  /** Whether those are on their way still. The browser knows: by the clock a busy computer has not even begun to move them when they should be there. */
  moving?: () => boolean
  kept: () => Record<string, Kept>
  keep: (tie: string, as?: Kept) => void
  /** How it sounds: the line across so many wires, and a tie that goes on or comes off (sound.ts). */
  play: (what: "pluck" | "tie" | "untie", n?: number) => void
}) {
  const svg = layer.ownerSVGElement!, canvas = svg.closest("main")!, live = new Map<string, Tie>()
  /** How each wire was held a moment ago, and the shape it had when that changed: it goes on from there. */
  const drawn = new Map<string, Wire & { held: string; since: number; from?: P[] }>()
  let hand: { tie: Tie; as: Kept; x: number; y: number; top: boolean; order: number } | undefined, moved = false
  let line: { from: P; wires: (Wire & { steps: P[] })[]; met: (Wire & { at: P })[]; els?: [SVGPathElement, HTMLElement]; press: P } | undefined
  let held = -1, frame = 0, last = 0 // `held`: which finger has hold of it, one at a time

  const wires = () => [...svg.querySelectorAll<SVGPathElement>("[data-to]")].flatMap((el): Wire[] => {
    const at = ends(el), { from, to, kind = from } = el.dataset
    return at ? [{ ...at, el, side: kind + (at.out > 0 ? ">" : "<"), key: `${from}>${to}` }] : []
  })
  const light = (some: Wire[] = []) => svg.querySelectorAll("[data-to]").forEach((el) => el.toggleAttribute("data-lit", some.some((w) => w.el === el)))
  /** From the nearest end of its wires: where that goes, it goes too. */
  const from = ([x, y]: P, ws: Wire[]): Kept => ws.flatMap((w) => [w.a, w.b].map(([u, v], i) => ({ x: x - u, y: y - v, by: w.key, end: i as 0 | 1 }))).reduce((a, b) => (Math.hypot(a.x, a.y) <= Math.hypot(b.x, b.y) ? a : b))

  /** All as it is now. Says whether something still moves. */
  function look(now: number) {
    const calm = still(), time = Math.max(0, Math.min(50, now - last)), all = wires(), saved = kept(), there = new Map<string, Wire[]>()
    let moves = false
    last = now
    for (const w of all) there.set(w.side, [...(there.get(w.side) ?? []), w])
    for (const [key, ws] of there) if (ws.length < 2 || saved[key]?.off) there.delete(key)
    for (const [key, { on }] of Object.entries(saved)) { const ws = on?.flatMap((on) => all.filter((w) => w.key === on)); if (ws?.length) there.set(key, ws) }
    for (const [key, { el }] of live) if (!there.has(key)) {
      live.delete(key)
      el.classList.add("off")
      el.animate({ opacity: [1, 0] }, { duration: 160, fill: "forwards" }).onfinish = () => el.remove()
    }

    const stand = there.size ? cards() : []
    for (const [key, ws] of there) {
      if (ws.every((w) => w.side === ws[0].side)) ws.sort((a, b) => turn(a) - turn(b))
      const as = hand?.tie.key === key ? hand.as : saved[key], by = ws.find((w) => w.key === as?.by), [x, y] = by ? [by.a, by.b][as!.end!] : ws[0].a
      const at = clear(by ? [x + as!.x, y + as!.y] : [x + REACH * ws[0].out, y], tall(ws.length) / 2 + 4, stand), had = live.get(key)
      const tie: Tie = had ?? { key, el: make("g", "tie", layer), wires: ws, at, late: [0, 0], speed: [0, 0] }
      if (!had) { live.set(key, tie); tie.el.dataset.tie = key; make("rect", "near", tie.el); make("rect", "band", tie.el) }
      for (const i of [0, 1] as const) {
        // Its wires come after it, go too far and swing back.
        let late = Math.max(-SLACK, Math.min(SLACK, tie.late[i] + tie.at[i] - at[i])), speed = tie.speed[i]
        for (let t = 0; t < time; t += 4) { speed -= (late * 300 + speed * 13) * 0.004; late += speed * 0.004 }
        const rests = calm || Math.abs(late) < 0.05 && Math.abs(speed) < 2
        tie.late[i] = rests ? 0 : late
        tie.speed[i] = rests ? 0 : speed
        moves ||= !rests
      }
      Object.assign(tie, { wires: ws, at })
      tie.el.setAttribute("transform", `translate(${at}) rotate(${(lean(tie) * 180) / Math.PI})`)
      tie.el.style.setProperty("--tall", `${tall(ws.length)}px`)
    }

    for (const w of all) {
      // As they come from its start; the one that is held keeps its place among them until it is let go.
      const order = (tie: Tie) => (hand?.tie === tie ? hand.order : Math.hypot(tie.at[0] - w.a[0], tie.at[1] - w.a[1]))
      const by = [...live.values()].filter((tie) => tie.wires.includes(w)).sort((a, b) => order(a) - order(b)), at = (tie: Tie) => tie.wires.indexOf(w)
      const curve = bend([{ at: w.a, way: [w.out, 0] }, ...by.map((tie): Stop => {
        const n = tie.wires.length, off = (at(tie) - (n - 1) / 2) * gap(n), a = lean(tie), slack = 1 - at(tie) / n / 2
        return { at: [tie.at[0] - Math.sin(a) * off, tie.at[1] + Math.cos(a) * off], way: [w.out * Math.cos(a), w.out * Math.sin(a)], off, late: [tie.late[0] * slack, tie.late[1] * slack] }
      }), { at: w.b, way: [w.into, 0] }])
      const held = by.map((tie) => `${tie.key} ${at(tie)}/${tie.wires.length}`).join(), had = drawn.get(w.key), same = had?.el === w.el ? had : undefined, lead = (d: Wire) => Math.abs(d.a[0] - (d.lead ?? d.a[0]))
      const is = { ...w, held, since: same?.since ?? 0, from: same?.from }
      if (same && same.held !== held && !calm) Object.assign(is, { from: steps(w.el, lead(same)).map(([x, y], i): P => [x - same.a[0] + ((same.a[0] - same.b[0]) * i) / 40, y - same.a[1] + ((same.a[1] - same.b[1]) * i) / 40]), since: now })
      drawn.set(w.key, is)
      const start = `M${w.lead ?? w.a[0]} ${w.a[1]}H${w.a[0]}`
      w.el.setAttribute("d", `${start}C${curve.slice(1).join(" ")}`)
      if (!is.from) continue
      if (now - is.since > SPRING) { delete is.from; continue }
      // Held in another way than a moment ago: from the shape it had, which stays with its ends, to the one it gets.
      const k = spring(now - is.since), was = is.from
      moves = true
      w.el.setAttribute("d", `${start}L${steps(w.el, lead(w)).map(([x, y], i) => [0, 1].map((c) => { const to = [x, y][c], old = was[i][c] + w.a[c] + ((w.b[c] - w.a[c]) * i) / 40; return old + (to - old) * k })).join(" ")}`)
    }
    for (const [key, { el }] of drawn) if (!el.isConnected) drawn.delete(key)
    return moves
  }
  /** What holds it is ahead: the other end hangs back. */
  const lean = (tie: Tie) => tie.late[0] * (hand?.tie === tie && hand.top ? -0.014 : 0.014)
  const step = (now: number) => { frame = look(now) || moving?.() ? requestAnimationFrame(step) : 0 }
  /** Draws them now, and for as long as the cards move. */
  const draw = () => { cancelAnimationFrame(frame); step(performance.now()) }

  const where = (e: MouseEvent): P => { const { left, top, width } = svg.getBoundingClientRect(); return [(e.clientX - left) / width, (e.clientY - top) / width] }
  // Not by its target: that is the canvas while something is dragged, and still is for the click after it.
  const under = (e: MouseEvent) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest(".tie:not(.off)"); return [...live.values()].find((tie) => tie.el === el) }
  const shift = (e: KeyboardEvent | PointerEvent) => canvas.toggleAttribute("data-tying", !!line?.els || e.shiftKey && !!svg.querySelector("[data-to]") && !(e.target instanceof Element && e.target.closest("input, textarea")))
  const down = (e: PointerEvent) => {
    if (e.isPrimary) up(e) // a new hand: what was held before is let go
    if (hand || line) return e.stopPropagation()
    const tie = under(e), at = where(e), all = wires()
    if (e.button || !tie && (!e.shiftKey || !all.length || (e.target as Element).closest("input, textarea"))) return
    e.stopPropagation() // it does not move the map
    held = e.pointerId
    moved = false
    if (!tie) return void (line = { from: at, press: [e.clientX, e.clientY], met: [], wires: all.map((w) => ({ ...w, steps: steps(w.el, Math.abs(w.a[0] - (w.lead ?? w.a[0]))) })) })
    canvas.setPointerCapture(e.pointerId)
    canvas.toggleAttribute("data-grabbing", true)
    const { wires: [{ a }], at: [x, y] } = tie
    hand = { tie, as: from(tie.at, tie.wires), x: x - at[0], y: y - at[1], top: at[1] < y, order: Math.hypot(x - a[0], y - a[1]) }
    tie.el.setAttribute("data-held", "")
  }
  const move = (e: PointerEvent) => {
    shift(e)
    if (e.pointerId !== held) return
    if (!e.buttons) return up(e)
    const [x, y] = where(e)
    if (hand) {
      moved = true
      hand.as = { ...kept()[hand.tie.key], ...from([x + hand.x, y + hand.y], hand.tie.wires) }
      draw()
    } else if (line) {
      if (!line.els) {
        if (Math.abs(e.clientX - line.press[0]) + Math.abs(e.clientY - line.press[1]) <= 3) return
        canvas.setPointerCapture(e.pointerId) // not before: what is only pressed gets its own click
        line.els = [make("path", "tying", layer), canvas.appendChild(document.createElement("span"))]
        line.els[1].className = "tying-says pointer-events-none absolute top-0 left-0 animate-in rounded-md bg-foreground px-2 py-1 text-xs whitespace-nowrap text-background animation-duration-150 fade-in-0"
      }
      const had = line.met.length, [path, says] = line.els
      line.met = line.wires.flatMap((w) => { const at = meets(w.steps, line!.from, [x, y]); return at ? [{ ...w, at }] : [] })
      light(line.met)
      const n = line.met.length
      if (n !== had) play("pluck", n)
      path.setAttribute("d", `M${line.from}L${x},${y}`)
      // How many, beside the hand and over whatever lies there.
      says.textContent = `${n} ${n === 1 ? "wire" : "wires"}`
      says.style.translate = `${Math.min(e.clientX + 14, innerWidth - 80)}px ${e.clientY - 34}px`
    }
  }
  const up = (e: PointerEvent) => {
    if (hand) {
      const { tie, as } = hand
      hand = undefined
      tie.el.removeAttribute("data-held")
      canvas.toggleAttribute("data-grabbing", false)
      if (moved) keep(tie.key, { ...as, x: Math.round(as.x), y: Math.round(as.y) })
      draw()
    } else if (line) {
      const { els, met } = line, mid = (i: 0 | 1) => met.reduce((sum, w) => sum + w.at[i], 0) / met.length
      line = undefined
      shift(e)
      light()
      els?.forEach((el) => { el.animate({ opacity: [1, 0] }, { duration: 160, fill: "forwards" }).onfinish = () => el.remove() })
      if (!met.length || e.type !== "pointerup") return
      play("tie")
      keep(`tie ${Date.now().toString(36)}`, { ...from([Math.round(mid(0)), Math.round(mid(1))], met), on: met.sort((a, b) => a.at[1] - b.at[1]).map((w) => w.key) })
      draw()
    }
  }
  const off = (e: MouseEvent) => {
    const tie = under(e)
    if (!tie) return
    e.stopPropagation()
    play("untie")
    keep(tie.key, kept()[tie.key]?.on ? undefined : { x: 0, y: 0, off: true })
    light()
    draw()
  }

  const gone = new AbortController(), first = { capture: true, signal: gone.signal }
  canvas.addEventListener("pointerdown", down, first)
  canvas.addEventListener("pointermove", move, first)
  for (const name of ["pointerup", "pointercancel"] as const) canvas.addEventListener(name, (e) => { if (e.pointerId === held) up(e) }, first)
  canvas.addEventListener("dblclick", off, first)
  canvas.addEventListener("pointerover", (e) => { if (!hand && !line) light(under(e)?.wires) }, first)
  addEventListener("keydown", shift, first)
  addEventListener("keyup", shift, first)
  return { draw, stop: () => { gone.abort(); cancelAnimationFrame(frame); line?.els?.[1].remove() } }
}
