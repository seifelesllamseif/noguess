import * as CAT from "@/acts"
import { LOOKS, SPARKS, STAR, TAU, between, type Act, type Kind, type Stage } from "@/acts"
import * as DOT from "@/dots"
import { HANDS, type Shape } from "@/dots"
import { play } from "@/sound"
import "@/mascot.css"

/**
 * The mascot of nomiss and noguess: the dot of the question mark, come alive. He is a cat, black by day and white by night, and
 * cats are liquid: one outline that flows into whatever he turns into. Who would rather have him as a dot with a face and two
 * hands gets that (`looks`): he lives the same life then, and has plays of his own (dots.ts).
 * There is one of him on a page. He lives where the page has a home for him, and goes to the edge of what opens or of what he
 * shows (`data-edge`), to look over it. Where his home is out of sight he stands on the bar (`data-perch`): nothing is over him.
 * He does this and that by himself (acts.ts), looks at what the hand is at and at what is being written, shows what the AI does,
 * and is glad about every step, whatever the idea is: he is no judge of one. He can be petted, carried off and thrown.
 * All is drawn around 0, 0 with a radius of 1, and moves on springs, so that anything can follow anything else at any moment.
 * noguess and nomiss have this same file.
 */
export const NAME = "Nod"

export type Mood = "rest" | "oops" | keyof typeof CAT.DOES

const SVG = "http://www.w3.org/2000/svg", { hypot, abs, min, max, random, sin, cos } = Math
const f = (n: number) => +n.toFixed(3)
const svg = (tag: string) => document.createElementNS(SVG, tag) as SVGGElement

/** What goes to where it is told to, like on a spring: how tight, and how much it is held back. */
export class Spring {
  v = 0
  to: number
  constructor(public x: number, readonly tight = 190, readonly held = 21) { this.to = x }
  step(dt: number) { this.v += ((this.to - this.x) * this.tight - this.v * this.held) * dt; this.x += this.v * dt }
  get moves() { return abs(this.v) > 0.004 || abs(this.to - this.x) > 0.001 }
}

/** Every number of his, with its spring: at rest, how tight, how much it is held back. */
const NUMBERS = {
  x: [0, 200, 20], y: [0, 260, 20], tilt: [0, 170, 15], flat: [0, 420, 15], left: [0, 260, 27], top: [0, 260, 27],
  open: [1, 1500, 66], lid: [0, 420, 36], low: [0, 420, 32], sad: [0, 260, 26],
  fx: [0, 300, 25], fy: [0, 300, 25], face: [1, 300, 25], gap: [1, 300, 28], turn: [0, 200, 24], cat: [1, 420, 34],
  tx: [0, 300, 25], ty: [0, 300, 25], way: [0, 150, 13], curl: [0, 110, 10], tail: [0, 200, 20], wag: [0, 120, 20], hang: [0, 260, 27],
  // How much of the dot there is, and what only it has.
  dot: [0, 260, 27], smile: [0.45, 300, 26], wide: [0, 520, 34], round: [0, 420, 32], chew: [0, 700, 34], blush: [0, 90, 19],
} as const
type Key = keyof typeof NUMBERS
/** How wide the line around him is, in all, and how long a leg gets. Of how many points his outline is, and of how many pieces his tail. */
const RIM = 0.13, LEG = 0.72, POINTS = 96, JOINTS = 16

const leg = (is: string) => `<path data-${is}="leg"/>`.repeat(2), eye = `<path data-eye=""/>`, whiskers = `<path data-whiskers="" d="M0 0L.22-.04M-.02 .14L.2 .2"/>`, arm = `<g data-arm=""><path data-rim=""/><path data-skin=""/><circle/></g>`
const chew = `<circle data-chew="" r=".34"/>`, blush = `<ellipse data-blush="" rx=".2" ry=".13"/>`, hand = `<g data-hand=""><path data-rim=""/><path data-skin=""/></g>`
// The line around all of him first, then he himself: his tail grows out of him, with no line between.
const PARTS = `<clipPath id="mascot-ground"><path d="M-9-9H9V1.03H-9Z"/></clipPath><ellipse data-shade="" cy="1.08" rx="1" ry=".08"/><g data-layer="behind"/><g data-ground=""><g data-whole=""><path data-rim="body"/><path data-rim="tail"/>${leg("rim") + leg("skin")}<path data-skin="tail"/>${chew + chew}<path data-skin="body"/><g data-face="">${blush + blush + whiskers + whiskers + eye + eye}<g data-mouth=""><path/><path data-tongue=""/></g></g><g data-layer="worn"/>${arm + arm}</g></g><g data-layer="before"/><g data-hands="">${hand + hand}</g><g data-layer="top"/><circle data-touch="" r="1.35"/>`

/** The points of an outline, each as far from the next. */
const sampled = new Map<Kind, number[]>()
function points(kind: Kind) {
  let all = sampled.get(kind)
  if (!all) {
    const path = document.createElementNS(SVG, "path")
    path.setAttribute("d", LOOKS[kind][0])
    const long = path.getTotalLength()
    sampled.set(kind, all = Array.from({ length: POINTS }, (_, i) => path.getPointAtLength((i / POINTS) * long)).flatMap(({ x, y }) => [x, y]))
  }
  return all
}

/** A hand with its fingers up, about the middle of its palm. The thumb is on the left. */
const fingers = ([a, b, c, thumb, apart]: number[]) => ["M-.15-.06Q-.2 .24 0 .25Q.2 .24 .15-.06Z", ...[a, b, c].map((out, i) => { const lean = (i - 1) * (0.1 + 0.26 * apart), long = 0.06 + 0.36 * out; return `M${f((i - 1) * 0.155)}-.1l${f(sin(lean) * long)} ${f(-cos(lean) * long)}` }), `M-.13 .1l${f(-sin(1.02) * (0.07 + 0.27 * thumb))} ${f(-cos(1.02) * (0.07 + 0.27 * thumb))}`].join("")

/** After how long without anyone he falls asleep, and after how long he lies still. How often he blinks, and how often that is more: whoever reads is left to it. */
const TIRED = 8 * 60_000, STILL = 60_000, OFTEN = 2600, PLAYS = 0.05, GLANCES = 0.25
/** Away for longer than that is worth a wave; he says so once in a while only. */
const AWAY = 2000, AGAIN = 60_000
/** In pixels a second: how he falls, from when on he was thrown, and how fast he flies at most. */
const PULL = 2200, THROWN = 650, MOST = 3800
/** How fast he turns, in degrees a second, where he rolls along something. */
const rolls = (speed: number) => (speed / at.r) * (360 / TAU)

interface Spot { x: number; y: number; r: number }

const calm = matchMedia("(prefers-reduced-motion: reduce)"), pen = document.createElement("canvas").getContext("2d")!
const me = svg("g")
me.setAttribute("class", "mascot")
me.setAttribute("data-hit", "")
me.innerHTML = PARTS
const all = (q: string) => [...me.querySelectorAll<SVGElement>(`[data-${q}]`)], [whole] = all("whole"), [ground] = all("ground"), eyes = all("eye"), cheeks = all("whiskers"), [face] = all("face"), arms = all("arm"), [shade] = all("shade"), layers = all("layer"), blushes = all("blush"), chews = all("chew"), [mouth] = all("mouth"), hands = all("hand")
const bodies = me.querySelectorAll("[data-whole] > path:is([data-rim=body], [data-skin=body])"), tails = me.querySelectorAll("[data-whole] > path:is([data-rim=tail], [data-skin=tail])"), legs = me.querySelectorAll<SVGElement>("[data-whole] > path:is([data-rim=leg], [data-skin=leg])")
const s = Object.fromEntries(Object.entries(NUMBERS).map(([k, [x, tight, held]]) => [k, new Spring(x, tight, held)])) as Record<Key, Spring>
/** Each paw: where, how large, and where its arm begins. */
const reach = [0, 1].map(() => [430, 430, 300, 430, 430].map((tight) => new Spring(0, tight, 30)))
/** Each hand of the dot: where, how it is turned, its size, and its fingers. */
const grip = [-1.32, 1.32].map((x) => [new Spring(x, 430, 32), new Spring(0.64, 430, 32), new Spring(0, 700, 42), new Spring(1, 300, 24), ...HANDS.rest.map((n) => new Spring(n, 420, 34))])
/** His outline, x and y by turns. Not all of it is as quick: it flows. */
const flow = points("cat").map((x, i) => new Spring(x, 300 + 90 * cos(((i >> 1) / POINTS) * TAU * 3), 21))
/** How he is drawn out of shape by how fast he goes and by what he hits: twice the angle of it, so that flat one way is long the other way. */
const bent = [new Spring(0, 420, 13), new Spring(0, 420, 13)]
const springs = [...Object.values(s), ...reach.flat(), ...grip.flat(), ...bent, ...flow]

/** Over all of the page: where he is while he is out, and what he says. */
const over = document.createElement("div"), out = svg("svg"), stand = svg("g")
over.className = "over"
over.ariaHidden = "true"
out.append(stand)
over.append(out)

/** What he can do as who he is. */
let his: Pick<typeof CAT, "ACTS" | "DOES" | "REACTS"> = CAT
const isDot = () => his === DOT
let act: Act | undefined, kind: Kind = "cat", name = "", began = 0, was = -1, parts: SVGGElement[] = [], mood: Mood = "rest"
let now = 0, last = 0, frame = 0, timer = 0, shut = 0, high = 0, up = 0, stirred = performance.now(), reading = 0
/** What he shows somebody: he goes there as a mouse and clicks, for as long as he is `pointing`. */
let mark: Element | undefined, pointing = false
/** What he looks at on the screen, and until when that is more to him than anything else. */
let sees: { x: number; y: number; until: number } | undefined

const homes: SVGGElement[] = []
/** The home he is in or the edge he is at, or on his way to. */
let place: Element | undefined
/** At his place, on his way there, in somebody's hand, or in the air once that let him go, or where he fell to. */
let is: "there" | "goes" | "held" | "falls" | "lies" = "there"
/** Where he is on the screen while he is in no home, how fast he goes, how far he has turned over, and how fast he turns. */
const at = { x: 0, y: 0, r: 20, vx: 0, vy: 0, turn: 0, spin: 0 }
/** What he stands on, or falls to; and whether that is so near that the cat in a hand is not long. */
let base = Infinity, curls = false

/** For how long he has been at it. A frame's time may be from just before he began, and a mouse begins once it is there. */
const since = () => isMouse() && is === "goes" ? 0 : max(0, now - began) / 1000
const isMouse = () => name === "points"
/** The play's own view of him: what it sets is where the springs go. */
const stage = {
  goal: [0, -1.4, 1],
  is(what) {
    if (what !== kind) points(kind = what).forEach((to, i) => { flow[i].to = to })
    const [, [fx, fy, face, gap, cat], [tx, ty, way, curl, tail], paws] = LOOKS[what] as (typeof LOOKS)["cat"]
    Object.assign(this, { fx, fy, face, gap, cat, tx, ty, way, curl, tail })
    this.paws(0.3, 0.8, paws ? 0.9 : 0, 0.3, 0.6)
  },
  paw(i, x, y, size = 1, sx = i ? 0.42 : -0.42, sy = 0.5) { [x, y, size, sx, sy].forEach((n, k) => { reach[i][k].to = n }) },
  paws(x, y, size, sx = 0.42, sy) { this.paw(0, -x, y, size, -sx, sy); this.paw(1, x, y, size, sx, sy) },
  hand(i, x, y, a = 0, how: Shape = "rest", size = 1) { [x, y, a, size, ...HANDS[how]].forEach((n, k) => { grip[i][k].to = n }) },
  both(x, y, a = 0, how = "rest", size = 1) { this.hand(0, -x, y, -a, how, size); this.hand(1, x, y, a, how, size) },
  held(i, n, x = 0, y = 0, a = 0, size = 1) { const [hx, hy, turn] = grip[i].map((p) => p.x), r = (turn * TAU) / 360; this.put(n, hx + x * cos(r) - y * sin(r), hy + x * sin(r) + y * cos(r), turn + a, size) },
  at: (i) => [grip[i][0].x, grip[i][1].x],
  put(n, x, y, a = 0, size = 1, light = 1) { const el = parts[n]; if (!el) return; el.setAttribute("transform", `translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(${f(max(0, size))})`); el.style.opacity = light === 1 ? "" : String(light) },
  draw(n, d) { this.put(n, 0, 0); parts[n]?.querySelector("path")!.setAttribute("d", d) },
  now: (t) => was < t && t <= since(),
  flies(art, x, y, dx, dy, ms = 1000, size = 1, a = 0) {
    if (calm.matches || !me.isConnected) return
    const el = svg("g"), to = (much: number, k: number) => `translate(${f(x + dx * much)}px, ${f(y + dy * much)}px) rotate(${f(a * much)}deg) scale(${f(k)})`
    el.innerHTML = art
    layers[3].append(el)
    el.animate({ transform: [to(0, 0.2 * size), to(0.45, size), to(0.8, size), to(1, 0.75 * size)], opacity: [0, 1, 1, 0], offset: [0, 0.22, 0.65, 1] }, { duration: ms, easing: "cubic-bezier(0.2, 0.6, 0.4, 1)", fill: "both" }).onfinish = () => el.remove()
  },
  hop(speed) { if (!calm.matches && high === 0) { up = speed; high = 0.001 } },
} as Stage

/** Puts away what he has, and takes what the next play needs. */
function starts(what: string, next?: Act) {
  if (isMouse()) hush()
  for (const old of parts) {
    const own = old.parentElement!
    own.animate({ scale: [1, 0], opacity: [1, 0] }, { duration: calm.matches ? 0 : 150, easing: "ease-in", fill: "forwards" }).onfinish = () => own.remove()
  }
  act = next
  me.dataset.does = name = what
  began = now = performance.now()
  was = -1
  const box = svg("g")
  box.innerHTML = next?.art ?? ""
  parts = [...box.children] as SVGGElement[]
  for (const part of parts) {
    const own = svg("g")
    own.append(part)
    own.setAttribute("class", "thing")
    part.setAttribute("transform", "scale(0)") // until the play puts it somewhere
    layers["behind" in part.dataset ? 0 : "worn" in part.dataset ? 1 : "top" in part.dataset ? 3 : 2].append(own)
    own.animate({ opacity: [0, 1] }, { duration: calm.matches ? 0 : 140 })
  }
}
/** What goes on for as long as the AI is at it, or nothing. */
const goesOn = () => mood === "rest" || mood === "oops" ? starts("") : starts(mood, his.DOES[mood])
/** Whether what he does is only what the AI does. */
const isMood = () => act === his.DOES[mood as keyof typeof CAT.DOES]
/** How he is when nothing else is said. */
function rests() {
  for (const k in NUMBERS) (stage as unknown as Record<Key, number>)[k as Key] = NUMBERS[k as Key][0]
  if (!isDot()) return stage.is("cat")
  stage.is("dot")
  Object.assign(stage, { face: 1, gap: 1.03, fy: -0.06, dot: 1 })
  stage.both(1.32, 0.64, 160)
}

/** Until when what he lives in may still come nearer or go away. */
let carried = 0
const carries = () => { if (is === "there" && isHome(place)) { carried = performance.now() + 500; wake() } }
/** Says to every spring where to go now. */
function aim() {
  if (act && since() > act.long) { if (name === "dizzy") starts("sulk", his.REACTS.sulk); else if (pointing) returns(); else goesOn() }
  const sets = stage as unknown as Record<Key, number>, t = since()
  rests()
  // A look is short of its edge however far away the thing is.
  if (sees && now < sees.until) {
    const here = spot(), dx = sees.x - here.x, dy = sees.y - here.y, far = hypot(dx, dy) || 1, much = far / (far + 90)
    stage.left = (dx / far) * much
    stage.top = (dy / far) * much
  }
  if (act && !(low() && isMood())) act.run(t, stage)
  else if (low()) {
    // Only his eyes are above it, and his fingers.
    if (isDot()) stage.both(0.86, 0.96, 0, "fist", 0.92); else stage.paws(0.8, 0.3, 1, 0.8, 0.5)
    stage.y = 0.62
    stage.top += 0.35
  }
  was = t
  for (const k in NUMBERS) s[k as Key].to = sets[k as Key]
  if (is === "held") {
    // Down where he has no room to be long he is not, and stays so until there is enough of it.
    if (curls = !isDot() && base - at.y < at.r * (curls ? 2.1 : 1.7)) { stage.is("cat"); for (const k in NUMBERS) s[k as Key].to = sets[k as Key] }
    s.hang.to = isDot() ? 0 : -1
    // Quick hands make him lean, and he is upright as they stop: he does not swing on.
    s.tilt.to = max(-12, min(12, at.vx * 0.01))
    s.tilt.v *= 0.8
  }
  if (is !== "goes" || isMouse()) { /* Nothing gets ready, and nothing flies. */ }
  else if (trip.ducks) { s.y.to = 2.6; for (const hand of grip) hand[3].to = 0 }
  else if (now < trip.at) s.flat.to = 0.26 // he crouches before he jumps
  // In the air his paws are ahead of him, and his hands.
  else for (const [x, y] of [...reach, ...grip]) { x.to += max(-0.7, min(0.7, at.vx * 0.001)); y.to += max(-0.7, min(0.3, at.vy * 0.001)) - 0.2 }
  // The short way round.
  const over = Math.round((s.tilt.x - s.tilt.to) / 360) * 360
  s.tilt.x -= over
  if (now < shut) s.open.to = 0.06
}

function step(dt: number) {
  for (const spring of springs) spring.step(dt)
  // Up in the air he falls, and lands on his feet.
  if (high > 0 || up > 0) {
    up -= 34 * dt
    high += up * dt
    if (high <= 0) { high = 0; s.flat.v += min(9, -up * 0.75); up = up < -3 ? -up * 0.3 : 0 }
  }
}

/** How flat he is pressed. */
const flattened = () => s.flat.x - min(0.12, abs(up) * 0.011)

function draw() {
  const { x, y, tilt, left, top, open, low: glad, lid, sad, fx, fy, gap, cat, hang, dot } = s, size = max(0.05, s.face.x)
  // As he lands he gets as much wider as he gets lower, with his foot where it is; in the air it is the other way round.
  const thin = flattened(), up01 = max(0, 1 - high * 0.35)
  const [long, way] = shape()
  // Longer and turned both about the same point, which so stays where it is: by the neck that is where the hand has him.
  whole.setAttribute("transform", `translate(${f(x.x)} ${f(y.x - high + thin + hang.x)}) rotate(${f(way)}) scale(${f(long)} ${f(1 / long)}) rotate(${f(tilt.x + at.turn - way)}) translate(0 ${f(-hang.x)}) scale(${f(1 + thin * 0.8)} ${f(1 - thin)})`)
  // Only what goes down behind an edge ends there.
  if (y.x > 0.2) ground.setAttribute("clip-path", "url(#mascot-ground)"); else ground.removeAttribute("clip-path")
  if (me.parentNode === stand) shows(); else if (place) fits()
  shade.setAttribute("transform", `translate(${f(x.x)} 0) scale(${f(y.x > 0.5 || isMouse() || is === "held" || is === "falls" || is === "goes" ? 0 : max(0.3, up01))} 1)`)
  // Through the middle between two points and the next two: no corner is sharp.
  let line = ""
  for (let i = 0; i < flow.length; i += 2) { const n = (i + 2) % flow.length, px = flow[i].x, py = flow[i + 1].x; line += `${i ? "Q" : `M${f((flow.at(-2)!.x + px) / 2)} ${f((flow.at(-1)!.x + py) / 2)}Q`}${f(px)} ${f(py)} ${f((px + flow[n].x) / 2)} ${f((py + flow[n + 1].x) / 2)}` }
  for (const body of bodies) body.setAttribute("d", line + "Z")
  // His tail, piece by piece, and a wave that runs along it.
  let tx = s.tx.x, ty = s.ty.x, tail = `M${f(tx)} ${f(ty)}`
  if (s.tail.x > 0.05) for (let i = 0; i < JOINTS; i++) {
    const a = ((s.way.x + (s.curl.x * i) / JOINTS + s.wag.x * sin(now * 0.009 - i * 0.31) * (0.3 + i * 0.075)) * TAU) / 360
    tail += `L${f(tx += (cos(a) * s.tail.x) / JOINTS)} ${f(ty += (sin(a) * s.tail.x) / JOINTS)}`
  }
  for (const part of tails) part.setAttribute("d", tail)
  face.style.display = size > 0.1 ? "" : "none"
  face.setAttribute("transform", `translate(${f(fx.x)} ${f(fy.x)}) rotate(${f(s.turn.x)}) scale(${f(size)})`)
  // Two eyes, and whiskers beside them: all he thinks is in where they are and what shape they have. The dot's are larger, on a ball that turns.
  const far = left.x * (0.28 + 0.12 * dot.x), down = top.x * (0.17 + 0.13 * dot.x), whisk = max(0, cat.x), soft = max(glad.x, lid.x, 0), big = open.x > 1 ? 1 + (open.x - 1) * 1.4 : 1
  eyes.forEach((eye, i) => {
    const side = i ? 1 : -1, half = f((0.1 * big + 0.05 * soft) * (1 + 0.6 * dot.x) * (1 - max(0, side * left.x) * (0.2 + 0.2 * dot.x))), tall = 0.215 * (1 + 0.8 * dot.x) * max(0.12, big > 1 ? big : open.x)
    // Over the top and back below. Where both bend the same way it is an arc: glad, or asleep.
    const over = f(tall * (1 - 1.45 * lid.x)), under = f(tall * (1 - 1.45 * glad.x))
    eye.setAttribute("transform", `translate(${f(far + side * 0.38 * gap.x)} ${f(down + (glad.x - lid.x) * 0.05)}) rotate(${f(-side * (8 * (1 - dot.x) + 30 * sad.x) * (1 - soft))})`)
    eye.setAttribute("d", `M${-half} 0C${-half} ${-over} ${half} ${-over} ${half} 0C${half} ${under} ${-half} ${under} ${-half} 0Z`)
    cheeks[i].setAttribute("transform", `translate(${f(far * 0.85 + side * 0.66)} ${f(0.1 + down * 0.8)}) scale(${f(side * whisk)} ${f(whisk)})`)
  })
  // A cat has short legs. One before him is a line on him, open where it begins; one that goes out beside him is behind him, and he and it are one shape.
  arms.forEach((arm, i) => {
    const [x, y, much, sx, sy] = reach[i].map((p) => p.x), size = max(0, much), far = hypot(x - sx, y - sy), k = min(1, (LEG * size) / (far || 1)), px = sx + (x - sx) * k, py = sy + (y - sy) * k, beside = abs(px) > 0.98
    const [rim, skin, end] = arm.children as unknown as SVGElement[], d = `M${f(sx)} ${f(sy)}L${f(px)} ${f(py)}`, wide = (beside ? 0.48 : 0.38) * size
    arm.style.display = size < 0.05 || beside ? "none" : ""
    arm.style.opacity = String(f(min(1, max(0, size * 2.5 - 1.25)))) // a paw he draws in is not a ring on him
    for (const part of [legs[i], legs[i + 2]]) part.style.display = size < 0.05 || !beside ? "none" : ""
    for (const [path, w] of [[beside ? legs[i] : rim, wide + RIM], [beside ? legs[i + 2] : skin, wide]] as const) { path.setAttribute("d", d); path.style.strokeWidth = String(f(w)) }
    end.setAttribute("cx", String(f(sx))); end.setAttribute("cy", String(f(sy))); end.setAttribute("r", String(f(0.31 * size)))
  })
  // The dot's red cheeks, what he has in them, and his mouth: a line that is bent, a hole that opens below it, or a small round one.
  const turn = left.x * 0.5, full = max(0, s.chew.x), agape = max(0, s.wide.x), o = max(0, min(1, s.round.x)), red = max(0, s.blush.x) * dot.x
  for (const [i, side] of [-1, 1].entries()) {
    const a = turn + side * 0.72
    blushes[i].setAttribute("transform", `translate(${f(sin(a) * 0.95)} ${f(0.36 + down * 0.9)}) scale(${f(max(0.15, cos(a) * 1.3))} 1)`)
    blushes[i].style.opacity = String(f(red))
    chews[i].style.display = full * dot.x < 0.02 ? "none" : ""
    chews[i].setAttribute("transform", `translate(${f(side * (0.5 + 0.24 * full))} ${f(0.3 + 0.08 * full)})`)
  }
  mouth.style.display = dot.x < 0.05 ? "none" : ""
  if (dot.x > 0.05) {
    const half = between(0.21 + 0.13 * agape, 0.115, o) * (1 - 0.3 * full), bend = 0.17 * s.smile.x, corner = f(half * between(1 / 3, 1, o)), lip = f(between(bend * (1 - agape) - 0.02 * agape, -0.19, o)), deep = f(between(bend + 0.34 * agape, 0.19, o))
    mouth.setAttribute("transform", `translate(${f(sin(turn) * 0.9)} ${f(0.4 + down * 0.9 - min(0, s.smile.x) * 0.1 - 0.05 * agape + 0.05 * o)}) scale(${f(cos(turn) * dot.x)} ${f(dot.x)})`)
    mouth.firstElementChild!.setAttribute("d", `M${f(-half)} 0C${-corner} ${lip} ${corner} ${lip} ${f(half)} 0C${corner} ${deep} ${-corner} ${deep} ${f(-half)} 0Z`)
    // The tongue lies on the lower edge.
    mouth.lastElementChild!.setAttribute("d", agape > 0.2 ? `M${f(-half * 0.5)} ${f(deep * 0.56)}Q0 ${f(deep * 0.94)} ${f(half * 0.5)} ${f(deep * 0.56)}Q0 ${f(deep * 0.25)} ${f(-half * 0.5)} ${f(deep * 0.56)}Z` : "")
  }
  hands.forEach((hand, i) => {
    const [hx, hy, a, much, ...how] = grip[i], k = max(0, much.x * dot.x * min(1, size))
    hand.style.display = k < 0.05 ? "none" : ""
    if (k < 0.05) return
    hand.setAttribute("transform", `rotate(${f(at.turn)}) translate(${f(hx.x + x.x * 0.6)} ${f(hy.x - high * 0.8)}) rotate(${f(a.x)}) scale(${f(i ? k : -k)} ${f(k)})`)
    for (const path of hand.children) path.setAttribute("d", fingers(how.map((p) => p.x)))
  })
}

// Where he is.
const small = () => innerWidth < 640, isHome = (e?: Element) => e instanceof SVGElement
const PANELS = "[data-floor], [role=dialog], [role=menu]"
/** Which of these lies over that place, under the words of a button too, him and what it is in itself left out. On an edge he would lie on it: his head counts there. */
function covers(e: Element, what: string) {
  const { x, y, r } = spotOf(e), at = (y: number) => document.elementsFromPoint(x, max(1, y)).find((o) => !me.contains(o) && (o.contains(e) || o.closest(what)))?.closest(what)
  return [at(y), isHome(e) ? undefined : at(y - 0.7 * r)].find((o) => o && !o.contains(e))
}
/** Whether one would see him there: it is on the screen, at the upper end of which there is room for his eyes at least, and no panel is over it. A window and Settings (`data-edge`) are before them all. */
function isSeen(e: Element) {
  const { x, y, r } = spotOf(e)
  return e.checkVisibility() && x > r && x < innerWidth - r && y > (isHome(e) ? r : -0.3 * r) && y < innerHeight - r && (e.matches("[role=dialog][data-edge]") || !covers(e, "[data-floor]"))
}
/** At home he may be under what opened. What he says would be over it, so he says nothing then. */
const isUnder = () => is === "there" && isHome(place) && !!covers(place!, PANELS)
/** The edge he can look over: that of what opened last, itself or, with `data-edge="in"`, the first thing in it. */
const edge = () => [...document.querySelectorAll("[data-edge]")].map((e) => e.getAttribute("data-edge") === "in" ? [...e.children].find((c) => !c.matches(".leaving") && c.getBoundingClientRect().height > 8) : e).findLast((e) => e && !e.closest("[data-closed], .leaving") && isSeen(e))
/** What he points at, as long as one sees it and nothing opened before it. Else the edge of what is open, the last home there is, or the one that is not whole without him (`data-needs`). */
function belongs() {
  const seen = homes.filter(isSeen), opened = [...document.querySelectorAll("[role=dialog], [role=menu]")]
  pointing &&= isSeen(mark!) && !opened.some((e) => !e.contains(mark!))
  if (!homes.length) return
  const to = (pointing ? mark : undefined) ?? edge() ?? seen.findLast((h) => h.closest("[data-needs]")) ?? seen.at(-1) ?? [...document.querySelectorAll("[data-perch]")].find(isSeen) ?? homes.at(-1)!
  // What opened over that place lifts him onto its edge: he lies on nothing one reads or presses. Where a bar is in the way there he is at home, in the page, and lies under it.
  const { x, y, r } = spotOf(to), k = 0.7 * r
  const over = opened.findLast((e) => { const b = e.getBoundingClientRect(); return !e.contains(to) && !e.closest("[data-closed]") && x + k > b.left && x - k < b.right && y + k > b.top && y - k < b.bottom })
  return !over ? to : isSeen(over) ? over : isHome(to) ? to : seen.at(-1) ?? homes.at(-1)
}
/** Where that is on the screen, and how large he is there: a home has a circle in it that nobody sees. He is as large everywhere, or as small as his home. */
function spotOf(e: Element): Spot {
  const b = (isHome(e) ? e.firstElementChild! : e).getBoundingClientRect(), r = small() ? 17 : 20
  // The tip of a mouse is at the end of the words: it hangs below them, and covers none.
  if (e === mark) { const words = document.createRange(); words.selectNodeContents(e); const end = [...words.getClientRects()].at(-1) ?? b; return { x: end.right - 1, y: end.bottom - 3, r } }
  return isHome(e) ? { x: b.x + b.width / 2, y: b.y + b.height / 2, r: min(r, b.width / 2) } : { x: max(2 * r, min(innerWidth - 2 * r, b.right - (b.width < 200 ? b.width / 2 : max(48, min(84, b.width * 0.14))))), y: b.top - r, r }
}
const spot = (): Spot => is === "there" && place ? spotOf(place) : at
/** Whether above what he is at there is no room for all of him. */
const low = () => is === "there" && !isHome(place) && at.y < at.r * 2.4
/** How long he is, for how wide, and which way. */
const shape = () => { const [a, b] = bent.map((p) => p.x); return [Math.exp(min(0.42, hypot(a, b))), (Math.atan2(b, a) / 2) * (360 / TAU)] }
/** Flat against something, he touches it still. */
function shows() {
  const [long, way] = shape(), a = (way * TAU) / 360, r = at.r, near = (gap: number) => is === "held" || is === "falls" ? max(0, 1 - max(0, gap) / (r * 0.6)) * r : 0
  const wide = 1 - hypot(long * cos(a), sin(a) / long), tall = 1 - hypot(long * sin(a), cos(a) / long)
  let px = at.x + wide * (near(innerWidth - r - at.x) - near(at.x - r)), py = at.y + tall * (near(base - at.y) - near(at.y - r))
  // Whatever shape he has, a wall is a wall: none of him is behind it. His tail may be.
  if (is === "held" || is === "falls") {
    const [left, right, top, low] = ends()
    px += max(0, -px - left * r) - max(0, px + right * r - innerWidth)
    py += max(0, -py - top * r) - max(0, py + low * r - base - r)
  }
  stand.setAttribute("transform", `translate(${f(px)} ${f(py)}) scale(${f(r)})`)
}
/** How far his outline goes to each side as it is drawn: that is what `whole` does to it. */
function ends() {
  const [long, way] = shape(), thin = flattened(), hang = s.hang.x, turn = ((s.tilt.x + at.turn - way) * TAU) / 360, w = (way * TAU) / 360, all = [0, 0, 0, 0]
  for (let i = 0; i < flow.length; i += 2) {
    const x = flow[i].x * (1 + thin * 0.8), y = flow[i + 1].x * (1 - thin) - hang, a = (x * cos(turn) - y * sin(turn)) * long, b = (x * sin(turn) + y * cos(turn)) / long
    const px = s.x.x + a * cos(w) - b * sin(w), py = s.y.x - high + thin + hang + a * sin(w) + b * cos(w)
    all[0] = min(all[0], px); all[1] = max(all[1], px); all[2] = min(all[2], py); all[3] = max(all[3], py)
  }
  return all.map((n) => n + Math.sign(n) * RIM / 2)
}
/** At home he is no larger than anywhere else, however near that is. */
function fits() {
  const b = place!.firstElementChild!.getBoundingClientRect(), k = min(1, spotOf(place!).r / (b.width / 2 || 1))
  me.setAttribute("transform", `scale(${f(k)})`)
}
/** Out of where he lives, he is over the page at the same place. */
function getsOut() {
  if (is === "there" && place?.isConnected) Object.assign(at, spotOf(place), { turn: 0 })
  Object.assign(at, { vx: 0, vy: 0, spin: 0 })
  me.removeAttribute("transform")
  stand.append(me)
  shows()
}

let trip = { x: 0, y: 0, r: 0, at: 0, long: 1, ducks: false }, back = 0
/** To where he belongs now, in one jump, rolling over if it is far. To a far edge, or from there, he ducks and is up again behind it: what is read there he does not cross. */
function goes() {
  const to = belongs()
  if (is === "held" || is === "falls") return
  if (!to) return vanishes()
  if (to === place && is !== "lies" && me.isConnected) return isUnder() ? hush() : undefined
  if (!me.isConnected) return enters(to)
  getsOut()
  clearTimeout(back)
  const { x, y } = spotOf(to), far = hypot(x - at.x, y - at.y), ducks = !isMouse() && is === "there" && far > 240 && !(isHome(to) && isHome(place))
  if (ducks) {
    // What he has only just begun he does there.
    if (act && !isMood() && performance.now() - began < 400) soon = [name, bubble?.textContent ?? undefined]
    hush()
    starts("")
  }
  place = to
  is = "goes"
  trip = { ...at, at: performance.now() + (calm.matches || ducks ? 0 : isMouse() ? 180 : 90), long: calm.matches ? 1 : ducks ? 210 : min(850, 380 + far / 2.4), ducks }
  wake()
}
/** Nobody wants him here any more: off he goes, and his shape gets small and is gone. */
function vanishes() {
  place = undefined
  is = "there"
  if (!me.isConnected) return
  const shape = me.cloneNode(true) as SVGGElement
  hush()
  me.replaceWith(shape)
  shape.animate({ scale: [1, 1.12, 0] }, { duration: calm.matches ? 0 : 260, easing: "ease-in", fill: "forwards" }).onfinish = () => shape.remove()
}
/** He drops in from a little above. */
function enters(to: Element) {
  place = to
  arrives()
  // As he is, and not on his way to that.
  aim()
  for (const spring of springs) { spring.x = spring.to; spring.v = 0 }
  draw()
  if (!calm.matches) { high = 3.2; up = 0.01 }
  blink(380)
  wake()
}
function arrives() {
  is = "there"
  Object.assign(at, spotOf(place!), { vx: 0, vy: 0, turn: 0, spin: 0 })
  for (const p of bent) p.to = 0
  if (isHome(place)) { place!.append(me); fits() }
  else { me.removeAttribute("transform"); stand.append(me); shows(); sized.disconnect(); sized.observe(place!) }
  // There a mouse clicks; anywhere else he is himself again.
  if (isMouse()) { if (pointing) began = now = performance.now(); else goesOn() }
  const next = soon
  soon = undefined
  if (next) does(...next)
}
/** An edge moves as what it is of grows. */
const sized = new ResizeObserver(() => wake())
/** The bars and panels (`data-floor`) and what stands on the toolbar: to him they are solid. */
const bars = () => [...document.querySelectorAll("[data-floor], #above > *")].map((e) => e.getBoundingClientRect()).filter((b) => b.width)
/** How far he can go to the left, up, to the right and down: to the ends of the window, or to one of them. */
function room() {
  const { x, y, r } = at, all = bars(), beside = all.filter((b) => b.top < y + r - 10 && b.bottom > y - r + 10), across = all.filter((b) => b.left < x && b.right > x)
  return [
    max(0, ...beside.map((b) => b.right).filter((end) => end < x)) + r, max(0, ...across.map((b) => b.bottom).filter((end) => end < y)) + r,
    min(innerWidth, ...beside.map((b) => b.left).filter((end) => end > x)) - r, min(innerHeight - 10, ...across.map((b) => b.top).filter((end) => end > y)) - r,
  ]
}
const near = () => { const to = belongs(), h = to && spotOf(to); return !h || hypot(h.x - at.x, h.y - at.y) < 90 }

/** He is flat against what he hits, `x`, `y` the way to it, for as long as a ball would be, shuts his eyes, and sees stars if it was hard. */
function hits(x: number, y: number, speed: number) {
  if (speed < 160) return
  const hard = min(1, speed / 2400) * 13
  bent[0].v -= (x * x - y * y) * hard
  bent[1].v -= 2 * x * y * hard
  play("tick", min(12, Math.round(speed / 220)))
  if (speed > 700) shut = now + 150
  if (speed > 1500) for (const k of [-1, 0, 1]) stage.flies(STAR, x, y, -x * 1.1 + y * k * 1.2, -y * 1.1 + x * k * 1.2 - 0.3, 520, 1, k * 90)
}
/** In somebody's hand he is where the hand is, as far as the window goes: nothing soft is between the two. Only where it has the cat goes to his neck. */
function follow(dt: number) {
  const k = Math.exp(-dt * 22), { x, y, r } = at, right = innerWidth - r, to = [hold.x + hold.dx, hold.y + hold.dy]
  base = innerHeight - r
  at.x = max(r, min(right, to[0]))
  at.y = max(r, min(base, to[1]))
  if (at.x === right && x < right) hits(1, 0, at.vx)
  if (at.x === r && x > r) hits(-1, 0, -at.vx)
  if (at.y === base && y < base) hits(0, 1, at.vy)
  if (at.y === r && y > r) hits(0, -1, -at.vy)
  if (!isDot()) { hold.dx *= k; hold.dy = between(r * 0.9, hold.dy, k) }
  // How fast that is, over a few frames: a hand is not heard of in each.
  at.vx = between((at.x - x) / dt, at.vx, k)
  at.vy = between((at.y - y) / dt, at.vy, k)
  // Pressed against it further, he is flatter.
  bent[0].to -= min(0.3, (max(0, to[0] - right) + max(0, r - to[0])) / r / 9) - min(0.3, (max(0, to[1] - base) + max(0, r - to[1])) / r / 9)
}
/** Let go he is a ball: what he hits turns him, and on the ground he rolls until he is on his feet. */
function falls(dt: number) {
  // Off a corner he slides, he does not jump.
  const { r } = at, [left, top, right, down] = room(), out = (deep: number, v: number) => min(deep, (abs(v) + 400) * dt)
  base = down
  at.vy += PULL * dt
  at.x += at.vx * dt
  at.y += at.vy * dt
  at.turn += at.spin * dt
  const lies = at.y >= base && at.vy < 170
  for (const [wall, x] of [[right, 1], [left, -1]]) if ((at.x - wall) * x > 0) {
    at.x -= x * out((at.x - wall) * x, at.vx)
    if (at.vx * x < 90) { at.vx = 0; continue }
    hits(x, 0, at.vx * x)
    at.vx *= -0.66
    at.spin = lies ? rolls(at.vx) : between(at.spin, -x * rolls(at.vy), 0.6)
  }
  if (at.y < top) { hits(0, -1, -at.vy); at.y += out(top - at.y, at.vy); at.vy *= -0.55; at.spin = between(at.spin, -rolls(at.vx), 0.6) }
  if (at.y < base) return
  at.y -= out(at.y - base, at.vy)
  if (!lies) {
    hits(0, 1, at.vy)
    at.vy *= -0.52
    at.vx *= 0.88
    at.spin = between(at.spin, rolls(at.vx), 0.7)
    return
  }
  // His weight is below: he rolls back and forth, less each time.
  const off = ((at.turn % 360) + 540) % 360 - 180
  at.vy = 0
  at.spin += (-90 * sin((off * TAU) / 360) * (360 / TAU) - at.spin * (abs(at.spin) < 600 ? 7 : 1.6)) * dt
  at.vx = at.x >= right && at.spin > 0 || at.x <= left && at.spin < 0 ? 0 : at.spin * r * (TAU / 360)
  if (abs(off) < 2 && abs(at.spin) < 24) lands()
}
/** Out on the page he follows the edge he is at, is on his way, or is in a hand or in the air. */
function moves(dt: number) {
  // That is gone, or a panel that has grown up to the end of the window since: no strip of him is left there.
  if ((is === "there" || is === "goes") && (!place!.isConnected || place!.role === "dialog" && !isSeen(place!))) return goes()
  if (is === "there") Object.assign(at, spotOf(place!))
  if (is === "goes") {
    const k = max(0, (now - trip.at) / trip.long), end = spotOf(place!), far = end.x - trip.x, { x, y } = at
    // What he put away on the way he takes up again, also when he turned back halfway.
    if (k >= 1) { if (!act) goesOn(); if (!trip.ducks && !isMouse()) s.flat.v += 7; arrives(); return }
    if (trip.ducks) return
    // A hand moves a mouse: slow, fast and slow, and never quite straight.
    if (isMouse()) {
      const m = k * k * (3 - 2 * k), bow = 0.07 * sin(m * Math.PI), wide = end.x - trip.x, tall = end.y - trip.y
      return void Object.assign(at, { x: trip.x + wide * m - tall * bow, y: trip.y + tall * m + wide * bow, r: between(trip.r, end.r, m) })
    }
    at.x = between(trip.x, end.x, k)
    at.y = between(trip.y, end.y, k) - (46 + abs(far) * 0.12) * 4 * k * (1 - k)
    at.r = between(trip.r, end.r, k)
    // Head first up, and head first down.
    at.turn = Math.sign(far) * min(34, abs(far) * 0.12) * (2 * k - 1) * sin(k * Math.PI)
    at.vx = (at.x - x) / dt
    at.vy = (at.y - y) / dt
  }
  // The faster he flies, the longer.
  const fast = hypot(at.vx, at.vy), much = is !== "falls" && is !== "goes" || !fast ? 0 : min(0.2, fast / 9000) / fast ** 2
  bent[0].to = (at.vx ** 2 - at.vy ** 2) * much
  bent[1].to = 2 * at.vx * at.vy * much
  if (is === "held") follow(dt)
  // In short steps, or he would be through a bar between two frames.
  if (is === "falls") for (let n = Math.ceil((fast * dt) / 6) || 1, i = n; i-- && is === "falls";) falls(dt / n)
}
/** Whether he is over what one reads or presses. */
const inTheWay = () => document.elementsFromPoint(at.x, at.y).some((e) => e.closest(PANELS))
/** He lies there for a moment, for longer if he sees stars, unless he is in the way there, and goes back to where he belongs. */
function lands() {
  is = "lies"
  at.turn = at.vx = at.vy = at.spin = 0
  hardly &&= !inTheWay()
  if (hardly) does("dizzy"); else goesOn()
  clearTimeout(back)
  back = window.setTimeout(goes, hardly ? 2600 : inTheWay() ? 0 : 900)
  hardly = false
}
/** Whether he was thrown, and not only let go. */
let hardly = false

const asleep = () => name === "sleep"
const busy = () => is !== "there" && is !== "lies" || (asleep() ? now - began < STILL : !!act || high > 0 || up > 0 || now < shut + 50 || now < quiet || now < carried || springs.some((x) => x.moves))
function tick(t: number) {
  const dt = min(0.05, max(0.001, (t - last) / 1000))
  last = now = t
  if (stand.contains(me)) moves(dt)
  aim()
  if (calm.matches) for (const spring of springs) { spring.x = spring.to; spring.v = 0 } else for (let i = 0; i < 4; i++) step(dt / 4)
  draw()
  if (now < quiet) follows()
  // Nothing runs on for one that is at rest: he is woken for the next thing.
  frame = busy() && !(calm.matches && is === "there" && now >= quiet) ? requestAnimationFrame(tick) : 0
  if (!frame) later()
}
function wake() {
  if (frame || !me.isConnected) return
  clearTimeout(timer)
  last = performance.now()
  frame = requestAnimationFrame(tick)
}

/** The last few things he did, which he does not do again so soon. */
const lately: string[] = [], one = <T,>(of: T[]) => of[Math.floor(random() * of.length)]
/** Now and then he blinks and looks around, or does something. */
function later() {
  if (calm.matches || asleep()) return
  timer = window.setTimeout(() => {
    now = performance.now()
    if (document.hidden) return later()
    if (is === "lies" && at.y < room()[3] - 3) is = "falls" // what he stood on is gone
    if (is === "there") goes() // so may be the sight of him: the page was moved
    const quietly = now - stirred
    if (!act && mood === "rest" && now > reading + 4000 && !low()) {
      if (quietly > TIRED) starts("sleep", his.REACTS.sleep)
      else if (random() < PLAYS) {
        const next = one(Object.keys(his.ACTS).filter((k) => !lately.includes(k))), words = his.ACTS[next].says
        lately.push(next)
        if (lately.length > 7) lately.shift()
        starts(next, his.ACTS[next])
        if (words && random() < 0.3) setTimeout(() => { if (name === next) says(one(words)) }, 1100)
      } else if (quietly > 4000 && random() < GLANCES) { const { x, y } = spot(), a = random() * TAU; sees = { x: x + cos(a) * 300, y: y - 80 + sin(a) * 200, until: now + 900 + random() * 900 } }
    }
    blink()
    s.curl.v += (random() - 0.5) * 1400
    wake()
  }, OFTEN * (0.7 + 0.6 * random()))
}
const blink = (ms = 75) => { if (!calm.matches) shut = performance.now() + ms }

let bubble: HTMLElement | undefined, quiet = 0
/** Beside his head, on the side that has more room; beside a mouse, and on its left only where there is none. */
function follows() {
  if (!bubble) return
  const { x, y, r } = spot(), { offsetWidth: wide, offsetHeight: tall } = bubble.firstElementChild as HTMLElement, left = isMouse() ? x + 0.7 * r + wide > innerWidth - 8 : x > innerWidth / 2
  if (isMouse()) {
    bubble.dataset.side = left ? "left" : "right"
    bubble.style.translate = `${f(x + (left ? -0.15 : 0.7) * r)}px ${f(min(innerHeight - tall - 2, y + 0.4 * r))}px`
    return
  }
  bubble.dataset.side = left ? "left" : "right"
  bubble.style.translate = `${f(x + (left ? -0.95 : 0.95) * r)}px ${f(max(34, y - 0.7 * r))}px`
}
let hushed = 0
/** What he said is taken back into him. */
function hush() {
  const el = bubble
  clearTimeout(hushed)
  bubble = undefined
  quiet = 0
  if (el) el.firstElementChild!.animate({ opacity: [1, 0], ...(!calm.matches && { scale: [1, 0.6] }) }, { duration: 160, easing: "ease-in", fill: "forwards" }).onfinish = () => el.remove()
}
/** A mouse has his name on it, with what he says after that, for as long as it is one. */
function says(words = "", ms = 1300 + words.length * 60) {
  if (!me.isConnected || isUnder()) return
  hush()
  const el = bubble = document.createElement("div"), inside = document.createElement("span")
  el.className = "says"
  if (isMouse()) { el.dataset.mouse = ""; inside.append(Object.assign(document.createElement("b"), { textContent: NAME })) }
  if (words) inside.append(words)
  el.append(inside)
  over.append(el)
  quiet = isMouse() ? Infinity : performance.now() + ms
  follows()
  if (!calm.matches) inside.animate({ scale: [0, 1] }, { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" })
  if (!isMouse()) hushed = window.setTimeout(hush, ms)
  wake()
}

type Asked = [what: string, words?: string, at?: Element]
/** What he would have done while nobody looked, and what he does once he has arrived. */
let missed: Asked | undefined, soon: Asked | undefined
/** Any of what he can do, what he says with it, and what he does it to. */
function does(...asked: Asked) {
  const [what, words, at] = asked, next = { ...his.ACTS, ...his.DOES, ...his.REACTS }[what]
  if (!next || !me.isConnected) return
  if (document.hidden) { missed = asked; return }
  if (is === "goes") { soon = asked; return }
  if (what === "points") {
    mark = at
    if (!at || is === "held" || is === "falls" || !isSeen(at)) return
    pointing = true
    starts(what, next)
    says(words)
    return goes()
  }
  // He is himself again before he does anything else.
  if (pointing) { soon = asked; return returns() }
  if (at) { const b = at.getBoundingClientRect(), { x, y, r } = spot(); stage.goal = [(b.x + b.width / 2 - x) / r, (b.y - y) / r, b.width / 2 / r] }
  if (is !== "held") starts(what, next)
  if (words) says(words)
  wake()
}
/** He has shown it, or need not any more: back to where he was. */
function returns() {
  if (!pointing) return
  pointing = false
  goes()
}
function hello(words?: string) {
  greeted = performance.now()
  does("hello", words)
  // Two notes, the way one calls out to somebody.
  play("pluck", 3)
  setTimeout(() => play("pluck", 2), 170)
}

const stir = () => {
  const slept = asleep()
  stirred = performance.now()
  if (slept) does("yawn")
}
/** Someone writes: he looks at the last letter, and nods along. */
const reads = ({ target: field }: Event) => {
  if (!(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) || !field.checkVisibility()) return
  const box = field.getBoundingClientRect(), words = field.value.slice(0, field.selectionStart ?? undefined).split("\n").at(-1)!
  pen.font = getComputedStyle(field).font
  const wide = pen.measureText(words).width
  reading = performance.now() + 1600
  s.flat.v += 0.8
  if (/[.!?]\s?$/.test(words)) blink()
  sees = { x: box.x + wide % (box.width || 1), y: wide > box.width ? box.bottom : box.y + 10, until: reading }
  wake()
}

/** Where the hand is, where it was pressed, and how far from it he is. */
const hold = { x: 0, y: 0, id: -1, sx: 0, sy: 0, dx: 0, dy: 0 }
const PETS = ["giggle", "five", "kiss", "glad", "peek"]
let pokes = 0, strokes = 0, way = 0, stroked = 0
/** A poke is answered, each time in another way, with a note: eight of them are a scale. Where he holds up a paw it is hit. */
function poked() {
  const what = PETS[pokes % PETS.length]
  if (name === "five") {
    const [x, y] = isDot() ? grip[1] : reach[0], side = Math.sign(x.x)
    play("five")
    SPARKS(stage, x.x, y.x - 0.2)
    does("glad", "Yes")
    // It gives way, and he with it.
    x.v -= side * 16
    s.tilt.v -= side * 260
    return
  }
  play("pluck", pokes++ % 8)
  if (asleep()) stir()
  else does(what, what === "five" ? "High five" : undefined)
}
const presses = (e: PointerEvent) => {
  if (e.button || !e.isPrimary) return
  Object.assign(hold, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, id: e.pointerId })
  // He changes his place in the page as he is taken: what is always there hears where the hand goes.
  over.setPointerCapture(e.pointerId)
}
const pulls = (e: PointerEvent) => {
  if (e.pointerId !== hold.id) return
  hold.x = e.clientX
  hold.y = e.clientY
  if (is === "held" || hypot(hold.x - hold.sx, hold.y - hold.sy) < 6) return
  getsOut()
  is = "held"
  Object.assign(hold, { dx: at.x - hold.sx, dy: at.y - hold.sy })
  clearTimeout(back)
  over.dataset.held = ""
  play("up")
  starts("held", his.REACTS.held)
  wake()
}
const lets = (e: PointerEvent) => {
  if (e.pointerId !== hold.id) return
  hold.id = -1
  if (is !== "held") { if (e.type === "pointerup") poked(); return }
  delete over.dataset.held
  const speed = hypot(at.vx, at.vy), k = min(1, MOST / (speed || 1))
  at.vx *= k
  at.vy *= k
  at.spin = rolls(at.vx) * 0.3
  hardly = speed > THROWN
  is = "falls"
  starts("falls", his.REACTS.falls)
  if (calm.matches || !hardly && (near() || inTheWay())) { is = "lies"; goesOn(); goes() }
  wake()
}
/** Stroked, with nothing pressed: there and back again over his head. */
const strokedBy = (e: PointerEvent) => {
  if (e.pointerType === "touch" || abs(e.movementX) < 2 || hold.id >= 0) return
  const to = Math.sign(e.movementX), t = performance.now()
  if (t - stroked > 700) strokes = 0
  if (to !== way) strokes++
  way = to
  stroked = t
  if (strokes > 3 && name !== "giggle") { strokes = 0; play("pluck", 6); does("giggle") }
}

let left = 0, greeted = 0
const leaves = () => { left ||= performance.now() }
const comes = () => {
  if (document.hidden || !left) return
  const long = performance.now() - left, words = missed
  left = 0
  missed = undefined
  stirred = performance.now()
  if (long > AWAY && me.isConnected) {
    hello(performance.now() - greeted > AGAIN ? "Welcome back" : undefined)
    if (words) setTimeout(() => does(...words), 2000)
  } else if (words) does(...words)
}

/** He is on the page for the first time, and says who he is. */
function first() {
  document.body.append(over)
  // Something opened or closed: he sees to it a moment later, once it is where it will be.
  let due = 0
  const moved = () => { due ||= window.setTimeout(() => { due = 0; if (is !== "lies" || edge()) goes() }, 60) }
  new MutationObserver((all) => { if (all.some(({ target }) => !me.contains(target) && !over.contains(target))) moved() })
    .observe(document.body, { childList: true, subtree: true, attributeFilter: ["data-open", "data-closed", "data-edge"] })
  addEventListener("pointermove", (e) => {
    stir()
    // What is being written is more to him than a hand that passes.
    if (performance.now() > reading) { sees = { x: e.clientX, y: e.clientY, until: performance.now() + 4000 }; wake() }
  })
  addEventListener("input", reads, true)
  addEventListener("wheel", carries, { passive: true, capture: true })
  addEventListener("transitionrun", (e) => { if (e.propertyName === "transform" && (e.target as Element).contains(me)) carries() })
  addEventListener("keydown", stir, true)
  document.addEventListener("visibilitychange", () => document.hidden ? leaves() : comes())
  addEventListener("blur", leaves)
  addEventListener("focus", comes)
  addEventListener("resize", () => { if (is === "lies") is = "falls"; moved(); wake() })
  addEventListener("mascot", (e) => does(...(e as CustomEvent<Asked>).detail))
  // What is done to him nobody else hears of: a press on him closes no dialog and moves no map, and what has the focus keeps it.
  for (const what of ["pointerdown", "mousedown", "touchstart", "click"]) addEventListener(what, (e) => {
    if (!over.contains(e.target as Node) && !me.contains(e.target as Node)) return
    e.stopImmediatePropagation()
    if (what !== "touchstart") e.preventDefault()
    if (what === "pointerdown") presses(e as PointerEvent)
  }, true)
  me.addEventListener("pointermove", strokedBy)
  over.addEventListener("pointermove", pulls)
  over.addEventListener("pointerup", lets)
  over.addEventListener("pointercancel", lets)
  const greets = () => {
    // What he is at he finishes first, or is on his way to do; what the AI is at may take long.
    if (act && !isMood() || soon) return void setTimeout(greets, 200)
    let met: string | null = "met", today: string | null = met
    try { met = localStorage.getItem("mascot"); today = sessionStorage.getItem("mascot"); localStorage.setItem("mascot", "met"); sessionStorage.setItem("mascot", "met") } catch { /* No room to remember it: he says who he is again. */ }
    const hour = new Date().getHours()
    hello(!met ? `Hi, I'm ${NAME}` : today ? undefined : hour < 5 ? "Still up?" : hour < 12 ? "Good morning" : hour < 18 ? "Hello" : "Good evening")
  }
  if (document.hidden) document.addEventListener("visibilitychange", greets, { once: true }); else setTimeout(greets, 700)
}

/** He lives in this drawing from now on, a unit of it half as wide as he is, until what comes back is called. */
export function lives(home: SVGGElement) {
  const probe = svg("circle")
  probe.setAttribute("r", "1")
  probe.setAttribute("visibility", "hidden")
  home.prepend(probe)
  homes.push(home)
  if (!over.isConnected) first()
  goes()
  return () => {
    homes.splice(homes.indexOf(home), 1)
    // It is about to be taken off the page, and he with it: he is out of it before.
    if (place === home) { if (is === "there") { getsOut(); is = "goes" } place = undefined }
    probe.remove()
    queueMicrotask(goes)
  }
}
export const mascot = {
  /** The cat, or the dot with a face and hands. On the page already, he turns into it, and says hello. */
  looks(kind: "cat" | "dot") {
    const next = kind === "dot" ? DOT : CAT
    if (his === next) return
    his = next
    me.dataset.looks = kind
    if (!me.isConnected) return
    goesOn()
    stage.hop(5)
    does("hello")
  },
  /** What the AI does just now, or that something went wrong. */
  be(next: Mood) {
    if (next === mood) return
    mood = next
    // What he is glad about he finishes; only sleep would never end by itself.
    if (next === "oops") does("oops", "Oops"); else if (is !== "held" && !(name in his.REACTS && name !== "sleep")) goesOn()
    wake()
  },
  does, says, returns,
}
