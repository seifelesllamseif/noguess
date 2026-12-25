import { ACTS, DOES, HANDS, REACTS, type Act, type Shape, type Stage } from "@/acts"
import { play } from "@/sound"
import "@/mascot.css"

/**
 * The mascot of nomiss and noguess: the dot of the question mark, come alive. A face and two hands that are tied to nothing.
 * There is one of him on a page. He lives where the page has a home for him, and goes to the edge of what opens or of what he
 * shows (`data-edge`), to look over it. Where his home is out of sight he stands on the bar (`data-perch`): nothing is over him. He does this and that by himself (acts.ts), looks at what the hand is at and at what is being written, shows
 * what the AI does, and is glad about every step, whatever the idea is: he is no judge of one. He can be petted, carried off
 * and thrown.
 * All is drawn around 0, 0 with a radius of 1, and moves on springs, so that anything can follow anything else at any moment.
 * noguess and nomiss have this same file.
 */
export const NAME = "Nod"

export type Mood = "rest" | "oops" | keyof typeof DOES

const TAU = Math.PI * 2, SVG = "http://www.w3.org/2000/svg", { hypot, abs, min, max, random, sin, cos } = Math
const f = (n: number) => +n.toFixed(3), between = (a: number, b: number, much: number) => a + (b - a) * much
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
  open: [1, 1500, 66], lid: [0, 420, 36], low: [0, 420, 32], sad: [0, 260, 26], smile: [0.45, 300, 26], wide: [0, 520, 34], round: [0, 420, 32], chew: [0, 700, 34], blush: [0, 90, 19],
} as const
type Key = keyof typeof NUMBERS
/** The right hand at rest: where, how it is turned, and its size. */
const HAND = [1.32, 0.64, 160, 1], TIGHT = [[430, 32], [430, 32], [700, 42], [300, 24]]

const eye = `<g data-eye=""><path/></g>`, blush = `<ellipse data-blush="" rx=".2" ry=".13"/>`, hand = `<g data-hand=""><path data-rim=""/><path data-skin=""/></g>`
const PARTS = `<clipPath id="mascot-ground"><path d="M-9-9H9V1.03H-9Z"/></clipPath><ellipse data-shade="" cy="1.06" rx=".78" ry=".1"/><g data-layer="behind"/><g clip-path="url(#mascot-ground)"><g data-whole=""><circle data-chew="" r=".34"/><circle data-chew="" r=".34"/><circle data-skin="" r="1"/>${blush + blush + eye + eye}<g data-mouth=""><path/><path data-tongue=""/></g><g data-layer="worn"/></g></g><g data-layer="before"/>${hand + hand}<g data-layer="top"/><circle data-touch="" r="1.25"/>`

/** A hand with its fingers up, about the middle of its palm. The thumb is on the left. */
const fingers = ([a, b, c, thumb, apart]: number[]) => ["M-.15-.06Q-.2 .24 0 .25Q.2 .24 .15-.06Z", ...[a, b, c].map((out, i) => { const lean = (i - 1) * (0.1 + 0.26 * apart), long = 0.06 + 0.36 * out; return `M${f((i - 1) * 0.155)}-.1l${f(sin(lean) * long)} ${f(-cos(lean) * long)}` }), `M-.13 .1l${f(-sin(1.02) * (0.07 + 0.27 * thumb))} ${f(-cos(1.02) * (0.07 + 0.27 * thumb))}`].join("")

/** After how long without anyone he falls asleep, and after how long he lies still. How often he thinks of something to do. */
const TIRED = 8 * 60_000, STILL = 60_000, OFTEN = 2600
/** Away for longer than that is worth a wave; he says so once in a while only. */
const AWAY = 2000, AGAIN = 60_000
/** In pixels a second: how he falls, from when on he was thrown, and how fast he flies at most. */
const PULL = 2200, THROWN = 650, MOST = 3800

interface Spot { x: number; y: number; r: number }

const calm = matchMedia("(prefers-reduced-motion: reduce)"), pen = document.createElement("canvas").getContext("2d")!
const me = svg("g")
me.setAttribute("class", "mascot")
me.setAttribute("data-hit", "")
me.innerHTML = PARTS
const all = (q: string) => [...me.querySelectorAll<SVGElement>(`[data-${q}]`)], [whole] = all("whole"), eyes = all("eye"), blushes = all("blush"), chews = all("chew"), [mouth] = all("mouth"), hands = all("hand"), [shade] = all("shade"), layers = all("layer")
const s = Object.fromEntries(Object.entries(NUMBERS).map(([k, [x, tight, held]]) => [k, new Spring(x, tight, held)])) as Record<Key, Spring>
const reach = [-1, 1].map((k) => [...HAND.map((x, i) => new Spring(i === 0 || i === 2 ? x * k : x, TIGHT[i][0], TIGHT[i][1])), ...HANDS.rest.map((x) => new Spring(x, 420, 34))])
const springs = [...Object.values(s), ...reach.flat()]

/** Over all of the page: where he is while he is out, and what he says. */
const over = document.createElement("div"), out = svg("svg"), stand = svg("g")
over.className = "over"
over.ariaHidden = "true"
out.append(stand)
over.append(out)

let act: Act | undefined, name = "", began = 0, was = -1, parts: SVGGElement[] = [], mood: Mood = "rest"
let now = 0, last = 0, frame = 0, timer = 0, shut = 0, high = 0, up = 0, stirred = performance.now(), reading = 0
/** What he looks at on the screen, and until when that is more to him than anything else. */
let sees: { x: number; y: number; until: number } | undefined

const homes: SVGGElement[] = []
/** The home he is in or the edge he is at, or on his way to. */
let place: Element | undefined
/** At his place, on his way there, in somebody's hand, or in the air once that let him go, or where he fell to. */
let is: "there" | "goes" | "held" | "falls" | "lies" = "there"
/** Where he is on the screen while he is in no home, how fast he goes, and how far he has turned over. */
const at = { x: 0, y: 0, r: 20, vx: 0, vy: 0, turn: 0 }

/** For how long he has been at it. A frame's time may be from just before he began. */
const since = () => max(0, now - began) / 1000
/** The play's own view of him: what it sets is where the springs go. */
const stage = {
  hand(i, x, y, a = 0, how: Shape = "rest", size = 1) { [x, y, a, size, ...HANDS[how]].forEach((n, k) => { reach[i][k].to = n }) },
  both(x, y, a = 0, how = "rest", size = 1) { this.hand(0, -x, y, -a, how, size); this.hand(1, x, y, a, how, size) },
  at: (i) => [reach[i][0].x, reach[i][1].x],
  put(n, x, y, a = 0, size = 1, light = 1) { const el = parts[n]; if (!el) return; el.setAttribute("transform", `translate(${f(x)} ${f(y)}) rotate(${f(a)}) scale(${f(max(0, size))})`); el.style.opacity = light === 1 ? "" : String(light) },
  held(i, n, x = 0, y = 0, a = 0, size = 1) { const [hx, hy, turn] = reach[i].map((p) => p.x), r = (turn * TAU) / 360; this.put(n, hx + x * cos(r) - y * sin(r), hy + x * sin(r) + y * cos(r), turn + a, size) },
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
const goesOn = () => mood === "rest" || mood === "oops" ? starts("") : starts(mood, DOES[mood])

/** Says to every spring where to go now. */
function aim() {
  if (act && since() > act.long) { if (name === "dizzy") starts("sulk", REACTS.sulk); else goesOn() }
  const sets = stage as unknown as Record<Key, number>, t = since()
  for (const k in NUMBERS) sets[k as Key] = NUMBERS[k as Key][0]
  stage.both(HAND[0], HAND[1], HAND[2])
  // A look is short of its edge however far away the thing is.
  if (sees && now < sees.until) {
    const here = spot(), dx = sees.x - here.x, dy = sees.y - here.y, far = hypot(dx, dy) || 1, much = far / (far + 90)
    stage.left = (dx / far) * much
    stage.top = (dy / far) * much
  }
  if (act && !(low() && act === DOES[mood as keyof typeof DOES])) act.run(t, stage)
  else if (low()) {
    // Only his eyes are above it, and his fingers.
    stage.both(0.86, 0.96, 0, "fist", 0.92)
    stage.y = 0.62
    stage.top += 0.35
  }
  was = t
  for (const k in NUMBERS) s[k as Key].to = sets[k as Key]
  if (is === "held") s.tilt.to = max(-38, min(38, at.vx * 0.03))
  if (is === "goes" && trip.ducks) { s.y.to = 2.6; for (const hand of reach) hand[3].to = 0 }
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

function draw() {
  const { x, y, tilt, flat, left, top, open, low: glad, lid, sad, smile, wide, round, chew, blush } = s
  // As he lands he gets as much wider as he gets lower, with his foot where it is; in the air it is the other way round.
  const thin = flat.x - min(0.12, abs(up) * 0.011), up01 = max(0, 1 - high * 0.35)
  whole.setAttribute("transform", `translate(${f(x.x)} ${f(y.x - high + thin)}) rotate(${f(tilt.x)}) scale(${f(1 + thin * 0.8)} ${f(1 - thin)})`)
  shade.setAttribute("transform", `translate(${f(x.x)} 0) scale(${f(y.x > 0.5 || is === "held" || is === "falls" || is === "goes" ? 0 : max(0.3, up01))} 1)`)
  // The face is on a ball that turns: at its side all is narrow.
  const turn = left.x * 0.5, nod = top.x * 0.55, down = sin(nod) * 0.6, full = max(0, chew.x)
  eyes.forEach((eye, i) => {
    const side = i ? 1 : -1, a = turn + side * 0.41, soft = max(glad.x, lid.x, 0), tall = max(0.03, open.x * (0.6 + 0.4 * cos(nod)))
    // From one corner to the other, over the top and back below. Where both bend the same way it is an arc: glad, or asleep.
    const half = 0.155 * (1 + 0.5 * soft + 0.35 * max(0, 1 - open.x)), over = (0.38 - 0.6 * lid.x - 0.17 * sad.x) * tall, under = (0.38 - 0.62 * glad.x) * tall, end = f(side * half), drop = sad.x * 0.1
    eye.setAttribute("transform", `translate(${f(sin(a) * 0.98)} ${f(-0.06 + down + (glad.x - lid.x) * 0.06)}) scale(${f(max(0.2, cos(a)))} 1)`)
    eye.firstElementChild!.setAttribute("d", `M${-end} ${f(-drop)}C${-end} ${f(-drop - over)} ${end} ${f(drop - over)} ${end} ${f(drop)}C${end} ${f(drop + under)} ${-end} ${f(-drop + under)} ${-end} ${f(-drop)}Z`)
    const cheek = turn + side * 0.72
    blushes[i].setAttribute("transform", `translate(${f(sin(cheek) * 0.95)} ${f(0.3 + down * 0.9)}) scale(${f(max(0.15, cos(cheek) * 1.3))} 1)`)
    blushes[i].style.opacity = String(f(max(0, blush.x)))
    chews[i].setAttribute("transform", `translate(${f(side * (0.5 + 0.24 * full))} ${f(0.3 + 0.08 * full)})`)
  })
  // The mouth: a line that is bent, a hole that opens below it, or a small round one.
  const big = max(0, wide.x), o = max(0, min(1, round.x)), half = between(0.21 + 0.13 * big, 0.115, o) * (1 - 0.3 * full), bent = 0.17 * smile.x, corner = f(half * between(1 / 3, 1, o))
  const lip = f(between(bent * (1 - big) - 0.02 * big, -0.19, o)), deep = f(between(bent + 0.34 * big, 0.19, o))
  mouth.setAttribute("transform", `translate(${f(sin(turn) * 0.9)} ${f(0.34 + down * 0.9 - min(0, smile.x) * 0.1 - 0.05 * big + 0.05 * o)}) scale(${f(cos(turn))} 1)`)
  mouth.firstElementChild!.setAttribute("d", `M${f(-half)} 0C${-corner} ${lip} ${corner} ${lip} ${f(half)} 0C${corner} ${deep} ${-corner} ${deep} ${f(-half)} 0Z`)
  // The tongue lies on the lower edge.
  mouth.lastElementChild!.setAttribute("d", big > 0.2 ? `M${f(-half * 0.5)} ${f(deep * 0.56)}Q0 ${f(deep * 0.94)} ${f(half * 0.5)} ${f(deep * 0.56)}Q0 ${f(deep * 0.25)} ${f(-half * 0.5)} ${f(deep * 0.56)}Z` : "")
  hands.forEach((hand, i) => {
    const [hx, hy, a, size, ...how] = reach[i], moved = how.some((p) => p.moves) || !hand.hasAttribute("transform")
    hand.setAttribute("transform", `translate(${f(hx.x + x.x * 0.6)} ${f(hy.x - high * 0.8)}) rotate(${f(a.x)}) scale(${f(i ? size.x : -size.x)} ${f(size.x)})`)
    if (moved) for (const path of hand.children) path.setAttribute("d", fingers(how.map((p) => p.x)))
  })
}

// Where he is.
const small = () => innerWidth < 640, isHome = (e?: Element) => e instanceof SVGElement
/** Whether one would see him there: it is on the screen, over the upper end of which he may look with his eyes only, and no panel is over it. */
function isSeen(e: Element) {
  const { x, y, r } = spotOf(e), over = document.elementFromPoint(x, max(1, y))?.closest("[data-floor]")
  return e.checkVisibility() && x > r && x < innerWidth - r && y > (isHome(e) ? r : -2 * r) && y < innerHeight - r && (!over || over.contains(e))
}
/** The edge he can look over: that of what opened last, itself or, with `data-edge="in"`, the first thing in it. */
const edge = () => [...document.querySelectorAll("[data-edge]")].map((e) => e.getAttribute("data-edge") === "in" ? [...e.children].find((c) => !c.matches(".leaving") && c.getBoundingClientRect().height > 8) : e).findLast((e) => e && !e.closest("[data-closed], .leaving") && isSeen(e))
/** The last home there is, or the one that is not whole without him (`data-needs`). */
const belongs = () => { const seen = homes.filter(isSeen); return homes.length ? edge() ?? seen.findLast((h) => h.closest("[data-needs]")) ?? seen.at(-1) ?? document.querySelector("[data-perch]") ?? homes.at(-1) : undefined }
/** Where that is on the screen, and how large he is there: a home has a circle in it that nobody sees. */
function spotOf(e: Element): Spot {
  const b = (isHome(e) ? e.firstElementChild! : e).getBoundingClientRect(), r = small() ? 17 : 20
  return isHome(e) ? { x: b.x + b.width / 2, y: b.y + b.height / 2, r: b.width / 2 } : { x: max(2 * r, min(innerWidth - 2 * r, b.right - (b.width < 200 ? b.width / 2 : max(48, min(84, b.width * 0.14))))), y: b.top - r, r }
}
const spot = (): Spot => is === "there" && place ? spotOf(place) : at
/** Whether above what he is at there is no room for all of him. */
const low = () => is === "there" && !isHome(place) && at.y < at.r * 2.4
const shows = () => stand.setAttribute("transform", `translate(${f(at.x)} ${f(at.y)}) scale(${f(at.r)}) rotate(${f(at.turn)})`)
/** Out of where he lives, he is over the page at the same place. */
function getsOut() {
  if (is === "there" && place?.isConnected) Object.assign(at, spotOf(place), { turn: 0 })
  Object.assign(at, { vx: 0, vy: 0 })
  stand.append(me)
  shows()
}

let trip = { x: 0, y: 0, r: 0, at: 0, long: 1, ducks: false }, back = 0
/** To where he belongs now, in one jump, rolling over if it is far. To a far edge, or from there, he ducks and is up again behind it: what is read there he does not cross. */
function goes() {
  const to = belongs()
  if (is === "held" || is === "falls") return
  if (!to) return vanishes()
  if (to === place && is !== "lies" && me.isConnected) return
  if (!me.isConnected) return enters(to)
  getsOut()
  clearTimeout(back)
  const { x, y } = spotOf(to), far = hypot(x - at.x, y - at.y), ducks = is === "there" && far > 240 && !(isHome(to) && isHome(place))
  if (ducks || name === "points") {
    // What he has only just begun he does there. From elsewhere he would point at nothing.
    if (name !== "points" && act && act !== DOES[mood as keyof typeof DOES] && performance.now() - began < 400) soon = [name, bubble?.textContent ?? undefined]
    hush()
    starts("")
  }
  place = to
  is = "goes"
  trip = { ...at, at: performance.now(), long: calm.matches ? 1 : ducks ? 210 : min(850, 380 + far / 2.4), ducks }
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
  draw()
  if (!calm.matches) { high = 3.2; up = 0.01 }
  blink(380)
  wake()
}
function arrives() {
  is = "there"
  Object.assign(at, spotOf(place!), { turn: 0 })
  if (isHome(place)) place!.append(me)
  else { stand.append(me); shows(); sized.disconnect(); sized.observe(place!) }
  const next = soon
  soon = undefined
  if (next) does(...next)
}
/** An edge moves as what it is of grows. */
const sized = new ResizeObserver(() => wake())
/** Where he comes to stand when he falls from there: on the upper edge of a panel (`data-floor`), or on that of the window's end. */
const floor = () => min(innerHeight - 10, ...[...document.querySelectorAll("[data-floor]")].map((e) => e.getBoundingClientRect()).filter((b) => b.width && at.x > b.left && at.x < b.right && b.top > at.y + at.r - 14).map((b) => b.top)) - at.r
const near = () => { const to = belongs(), h = to && spotOf(to); return !h || hypot(h.x - at.x, h.y - at.y) < 90 }

/** Out on the page he follows the edge he is at, is on his way, follows the hand that has him, or falls and bounces. */
function moves(dt: number) {
  if (is === "there") Object.assign(at, spotOf(place!))
  if (is === "goes") {
    if (!place!.isConnected) return goes()
    const k = (now - trip.at) / trip.long, end = spotOf(place!), far = end.x - trip.x
    // What he put away on the way he takes up again, also when he turned back halfway.
    if (k >= 1) { if (!act) goesOn(); if (!trip.ducks) s.flat.v += 6; arrives(); return }
    if (trip.ducks) return
    at.x = between(trip.x, end.x, k)
    at.y = between(trip.y, end.y, k) - (46 + abs(far) * 0.12) * 4 * k * (1 - k)
    at.r = between(trip.r, end.r, k)
    at.turn = abs(far) > 160 ? Math.sign(far) * 360 * k * k * (3 - 2 * k) : 0
  }
  if (is === "held") {
    const k = 1 - Math.exp(-dt * 26), x = at.x, y = at.y
    at.x += (hold.x - at.x) * k
    at.y += (hold.y + at.r * 0.5 - at.y) * k
    at.vx = between(at.vx, (at.x - x) / dt, 0.3)
    at.vy = between(at.vy, (at.y - y) / dt, 0.3)
  }
  if (is === "falls") {
    const ground = floor(), { r } = at, bumps = (hard: number) => { if (hard > 160) { s.flat.v += min(8, hard / 160); play("tick", min(12, Math.round(hard / 220))) } }
    at.vy += PULL * dt
    at.x += at.vx * dt
    at.y += at.vy * dt
    at.turn += (at.vx / r) * 40 * dt
    if (at.x < r || at.x > innerWidth - r) { bumps(abs(at.vx)); at.x = max(r, min(innerWidth - r, at.x)); at.vx *= -0.62 }
    if (at.y < r) { bumps(-at.vy); at.y = r; at.vy *= -0.55 }
    if (at.y >= ground) {
      bumps(at.vy)
      at.y = ground
      at.vy = at.vy > 170 ? at.vy * -0.5 : 0
      at.vx *= at.vy ? 0.82 : 0.9
      if (!at.vy && abs(at.vx) < 60) lands()
    }
  }
  shows()
}
function lands() {
  is = "lies"
  stand.animate({ rotate: [`${f(at.turn - Math.round(at.turn / 360) * 360)}deg`, "0deg"] }, { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" })
  at.turn = at.vx = at.vy = 0
  if (hardly) does("dizzy"); else goesOn()
  // A question mark is not one without him. Elsewhere he may stay where he was put.
  if (hardly || belongs()?.closest("[data-needs]")) back = window.setTimeout(goes, hardly ? 5400 : 8000)
}
let hardly = false

const asleep = () => name === "sleep"
const busy = () => is !== "there" && is !== "lies" || (asleep() ? now - began < STILL : !!act || high > 0 || up > 0 || now < shut + 50 || now < quiet || springs.some((x) => x.moves))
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
    if (is === "lies" && at.y < floor() - 3) is = "falls" // what he stood on is gone
    if (is === "there") goes() // so may be the sight of him: the page was moved
    const quietly = now - stirred
    if (!act && mood === "rest" && now > reading + 4000 && !low()) {
      if (quietly > TIRED) starts("sleep", REACTS.sleep)
      else if (random() < 0.5) {
        const next = one(Object.keys(ACTS).filter((k) => !lately.includes(k))), words = ACTS[next].says
        lately.push(next)
        if (lately.length > 7) lately.shift()
        starts(next, ACTS[next])
        if (words && random() < 0.45) setTimeout(() => { if (name === next) says(one(words)) }, 1100)
      } else if (quietly > 4000) { const { x, y } = spot(), a = random() * TAU; sees = { x: x + cos(a) * 300, y: y - 80 + sin(a) * 200, until: now + 900 + random() * 900 } }
    }
    blink()
    wake()
  }, OFTEN * (0.7 + 0.6 * random()))
}
const blink = (ms = 75) => { if (!calm.matches) shut = performance.now() + ms }

let bubble: HTMLElement | undefined, quiet = 0
/** Beside his head, on the side that has more room. */
function follows() {
  if (!bubble) return
  const { x, y, r } = spot(), left = x > innerWidth / 2
  bubble.dataset.side = left ? "left" : "right"
  bubble.style.translate = `${f(x + (left ? -0.95 : 0.95) * r)}px ${f(max(34, y - 0.7 * r))}px`
}
let hushed = 0
/** What he said is taken back into him. */
function hush() {
  const el = bubble
  clearTimeout(hushed)
  bubble = undefined
  if (el) el.firstElementChild!.animate({ opacity: [1, 0], ...(!calm.matches && { scale: [1, 0.6] }) }, { duration: 160, easing: "ease-in", fill: "forwards" }).onfinish = () => el.remove()
}
function says(words: string, ms = 1300 + words.length * 60) {
  if (!me.isConnected) return
  hush()
  const el = bubble = document.createElement("div"), inside = document.createElement("span")
  el.className = "says"
  inside.textContent = words
  el.append(inside)
  over.append(el)
  quiet = performance.now() + ms
  follows()
  if (!calm.matches) inside.animate({ scale: [0, 1] }, { duration: 420, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" })
  hushed = window.setTimeout(hush, ms)
  wake()
}

type Asked = [what: string, words?: string, at?: Element]
/** What he would have done while nobody looked, and what he does once he has arrived. */
let missed: Asked | undefined, soon: Asked | undefined
/** Any of what he can do, what he says with it, and what he does it to. */
function does(...asked: Asked) {
  const [what, words, at] = asked, next = { ...ACTS, ...DOES, ...REACTS }[what]
  if (!next || !me.isConnected) return
  if (document.hidden) { missed = asked; return }
  if (is === "goes") { soon = asked; return }
  if (at) { const b = at.getBoundingClientRect(), { x, y, r } = spot(); stage.goal = [(b.x + b.width / 2 - x) / r, (b.y - y) / r, b.width / 2 / r] }
  if (is !== "held") starts(what, next)
  if (words) says(words)
  wake()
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

const hold = { x: 0, y: 0, id: -1, sx: 0, sy: 0 }
const PETS = ["giggle", "five", "kiss", "glad", "peek"]
let pokes = 0, strokes = 0, way = 0, stroked = 0
/** A poke is answered, each time in another way, with a note: eight of them are a scale. */
function poked() {
  const what = PETS[pokes % PETS.length]
  play("pluck", pokes++ % 8)
  if (asleep()) stir()
  else if (name === "five") does("glad", "Yes")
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
  clearTimeout(back)
  over.dataset.held = ""
  play("up")
  starts("held", REACTS.held)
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
  hardly = speed > THROWN
  is = "falls"
  if (calm.matches || !hardly && near()) { is = "lies"; goesOn(); goes() }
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
  new MutationObserver((all) => { if (all.some(({ target }) => !me.contains(target) && !over.contains(target))) due ||= window.setTimeout(() => { due = 0; if (is !== "lies" || edge()) goes() }, 60) })
    .observe(document.body, { childList: true, subtree: true, attributeFilter: ["data-open", "data-closed", "data-edge"] })
  addEventListener("pointermove", (e) => {
    stir()
    // What is being written is more to him than a hand that passes.
    if (performance.now() > reading) { sees = { x: e.clientX, y: e.clientY, until: performance.now() + 4000 }; wake() }
  })
  addEventListener("input", reads, true)
  addEventListener("keydown", stir, true)
  document.addEventListener("visibilitychange", () => document.hidden ? leaves() : comes())
  addEventListener("blur", leaves)
  addEventListener("focus", comes)
  addEventListener("resize", () => { if (is === "lies") is = "falls"; wake() })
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
    // What he is at he finishes first; what the AI is at may take long.
    if (act && act !== DOES[mood as keyof typeof DOES]) return void setTimeout(greets, 200)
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
  /** What the AI does just now, or that something went wrong. */
  be(next: Mood) {
    if (next === mood) return
    mood = next
    // What he is glad about he finishes; only sleep would never end by itself.
    if (next === "oops") does("oops", "Oops"); else if (is !== "held" && !(name in REACTS && name !== "sleep")) goesOn()
    wake()
  },
  does, says,
}
