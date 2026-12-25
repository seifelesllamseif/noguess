/**
 * The dot under the question mark is alive. It looks at what the hand is at and at what is being written, says with its shape,
 * its colour and its eyes what the AI does, and is glad about every step, whatever the idea is: it is no judge of one.
 * All is drawn around 0, 0 with a radius of 1, and moves on springs, so that any mood can follow any other at any moment.
 */
export type Mood = "rest" | "think" | "search" | "read" | "write" | "ask" | "oops"

const TAU = Math.PI * 2, POINTS = 96, SVG = "http://www.w3.org/2000/svg"
/** How far out its edge is, all around. One moves from shape to shape by having some of each. */
const blossom = (n: number, deep: number) => (a: number) => 1.02 - deep + deep * 1.35 * Math.sqrt(Math.sin((a * n) / 2) ** 2 + 0.05)
const TIP = 1.52, SIDE = Math.acos(1 / TIP)
const SHAPES = {
  ball: () => 1,
  six: blossom(6, 0.2), four: blossom(4, 0.22), eight: blossom(8, 0.15), five: blossom(5, 0.21),
  page: (a: number) => 0.95 / (Math.abs(Math.cos(a)) ** 5 + Math.abs(Math.sin(a)) ** 5) ** 0.2,
  /** A ball with its point down. */
  pen: (a: number) => 0.94 / Math.cos(Math.max(0, SIDE - Math.abs(((a - TAU / 4 + TAU * 1.5) % TAU) - TAU / 2))),
}
type Shape = keyof typeof SHAPES
const NAMES = Object.keys(SHAPES) as Shape[], TURNS: Shape[] = ["six", "four", "eight", "five"]

/** What goes to where it is told to, like on a spring: how tight, and how much it is held back. */
export class Spring {
  v = 0
  to: number
  constructor(public x: number, readonly tight = 190, readonly held = 21) { this.to = x }
  step(dt: number) { this.v += ((this.to - this.x) * this.tight - this.v * this.held) * dt; this.x += this.v * dt }
  get moves() { return Math.abs(this.v) > 0.004 || Math.abs(this.to - this.x) > 0.001 }
}

const PARTS = `<path data-ink="" fill="none" stroke="currentColor" stroke-width=".13" stroke-linecap="round" d="M-1.05 1.4q.11-.17.22 0t.22 0t.22 0t.22 0t.22 0t.22 0t.22 0" pathLength="1"/><g><path data-hand="" fill="none" stroke="currentColor" stroke-width=".42" stroke-linecap="round"/><path data-body="" fill="currentColor"/>
<g data-face=""><circle data-lens=""/><circle data-pupil="" fill="currentColor"/><path data-eye=""/><path data-eye=""/><path data-mouth="" fill="none" stroke-linecap="round"/></g></g>`
const PETAL = "M0 .34C-.24 .12 -.18 -.2 0 -.38C.18 -.2 .24 .12 0 .34Z", Z = "M-.2-.2H.2V-.09L-.05 .1H.2V.2H-.2V.09L.05-.1H-.2Z"
/** After how long without anyone it falls asleep, how long a breath is then, and after how long it lies still. */
const TIRED = 50_000, BREATH = 5600, STILL = 90_000

export interface Dot { be(mood: Mood): void; glad(): void; /** It waves. */ hello(): void; end(): void }

/** Brings the dot in `at` to life: it is just there, or falls into its place. `touched` is called with how often it was poked. */
export function dot(at: SVGGElement, touched: (n: number) => void, falls = false): Dot {
  at.innerHTML = PARTS
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), pen = document.createElement("canvas").getContext("2d")!, gone = new AbortController()
  const $ = (name: string) => [...at.querySelectorAll<SVGElement>(`[data-${name}]`)], [body] = $("body"), [hand] = $("hand"), [face] = $("face"), [lens] = $("lens"), [pupil] = $("pupil"), [mouth] = $("mouth"), [ink] = $("ink"), eyes = $("eye"), whole = body.parentElement as unknown as SVGGElement
  const some = Object.fromEntries(NAMES.map((n) => [n, new Spring(n === "ball" ? 1 : 0, 150, 17)])) as Record<Shape, Spring>
  const s = {
    spin: new Spring(0, 110, 13), x: new Spring(0, 160, 16), y: new Spring(0, 160, 16), tilt: new Spring(0, 170, 15), flat: new Spring(0, 420, 15),
    /** Where it looks, from -1 to 1. */
    left: new Spring(0, 260, 27), top: new Spring(0, 260, 27),
    open: new Spring(0, 1500, 66), low: new Spring(0, 420, 32), high: new Spring(0, 420, 36), sad: new Spring(0, 260, 26),
    smile: new Spring(0, 260, 22), round: new Spring(0, 260, 22), lens: new Spring(0, 200, 20), hand: new Spring(0, 200, 17),
    pullX: new Spring(0, 300, 11), pullY: new Spring(0, 300, 11),
    /** Its arm: how far it is out, and where it points. */
    arm: new Spring(0, 260, 19), swing: new Spring(0.6, 320, 15),
  }
  const springs = [...Object.values(some), ...Object.values(s)]
  let mood: Mood = "rest", since = 0, now = 0, last = 0, frame = 0, timer = 0, gladUntil = 0, shut = 0, high = 0, up = 0, beat = -1, breath = 0, pokes = 0, held = false, wrote = 0, reading = 0, waves = 0
  /** What it looks at on the screen, and until when that is more to it than anything else. */
  let sees: { x: number; y: number; until: number } | undefined, stirred = performance.now()

  const asleep = () => mood === "rest" && now - stirred > TIRED
  /** Something small flies off it, and is gone. */
  const flies = (d: string, frames: PropertyIndexedKeyframes, how: KeyframeAnimationOptions) => {
    if (calm.matches) return
    const el = document.createElementNS(SVG, "path")
    el.setAttribute("d", d)
    el.setAttribute("fill", "currentColor")
    at.append(el)
    el.animate(frames, { fill: "both", ...how }).onfinish = () => el.remove()
  }
  /** Says to every spring where to go now. */
  function aim() {
    const t = Math.max(0, now - since) / 1000, joy = now < gladUntil, sleeps = asleep(), greets = now < waves && mood === "rest" && !joy && !held
    let shape: Shape = "ball", left = 0, top = 0, x = 0, y = 0, tilt = 0, open = 1, low = 0, lid = 0, smile = 0
    // A look is short of its edge however far away the thing is.
    const here = sees && now < sees.until ? at.getScreenCTM() : null
    if (here) {
      const dx = sees!.x - here.e, dy = sees!.y - here.f, far = Math.hypot(dx, dy) || 1, much = far / (far + 90)
      left = (dx / far) * much
      top = (dy / far) * much
    }
    if (mood === "think") {
      const n = Math.floor(t / 0.74)
      if (n !== beat) { beat = n; s.spin.to += n ? 1.25 : 0; if (n) s.flat.v += 1.6 }
      shape = TURNS[n % 4]
      left = [-0.34, 0.3, 0.06, -0.16][n % 4]
      top = -0.5
      lid = 0.24
    } else if (mood === "search") {
      x = Math.cos(t * 2.7) * 0.26
      y = Math.sin(t * 2.7) * 0.17
      left = Math.cos(t * 2.7 + 1.5)
      top = Math.sin(t * 2.7 + 1.5)
    } else if (mood === "read") {
      // Along a line in four looks, back to its start, and one line down.
      const line = Math.floor(t / 1.5), along = (t / 1.5) % 1
      shape = "page"
      left = along < 0.88 ? -0.5 + Math.floor(along / 0.22) / 3 : -0.5
      top = -0.1 + (line % 3) * 0.2
      tilt = -0.05
      if (line !== beat) { beat = line; if (line) s.flat.v += 0.9 }
    } else if (mood === "write") {
      // It fills a line from left to right, and hops back for the next one.
      const p = (t / 1.9) % 1, at = Math.min(1, p / 0.8), back = p < 0.8 ? 0 : (p - 0.8) / 0.2
      shape = "pen"
      wrote = back ? 1 : at
      x = back ? 0.85 - back * 1.5 : -0.65 + at * 1.5
      y = back ? -0.55 : -0.12 + Math.sin(t * 22) * 0.05
      tilt = 0.2 + (back ? 0.1 : Math.sin(t * 22 + 1) * 0.04)
      left = back ? -0.4 : 0.12
      top = 0.5
    } else if (mood === "ask") {
      tilt = 0.2
      open = 1.12
    } else if (mood === "oops" && !top) top = 0.3
    if (joy) { low = 1; smile = 1; lid = 0; tilt = Math.sin((gladUntil - now) / 190) * 0.13 }
    if (greets) { smile = 1; tilt = -0.14 }
    s.arm.to = +greets
    s.swing.to = greets ? -0.72 + Math.sin((waves - now) / 62) * 0.34 : 0.6
    s.flat.to = held ? 0.24 : 0
    if (sleeps) {
      const slept = now - stirred - TIRED, n = Math.ceil(slept / BREATH)
      lid = 1
      left = 0
      top = 0.35
      s.flat.to = Math.sin((slept / BREATH) * TAU) * 0.05
      if (n !== breath) {
        breath = n
        for (const i of [0, 1, 2]) flies(Z, { transform: ["translate(0.75px, -0.75px) scale(0.4)", "translate(1.8px, -2.5px) scale(1.15)"], opacity: [0, 0.8, 0.8, 0] }, { duration: 2800, delay: 300 + i * 850 })
      }
    }
    if (now < shut) open = 0.06
    for (const n of NAMES) some[n].to = +(n === shape)
    const is = (m: Mood) => +(mood === m && !joy)
    s.left.to = left; s.top.to = top; s.x.to = x; s.y.to = y; s.tilt.to = tilt; s.open.to = open; s.low.to = low; s.high.to = lid
    s.sad.to = is("oops"); s.smile.to = is("oops") ? -0.8 : smile; s.round.to = is("ask"); s.lens.to = s.hand.to = is("search")
  }

  function step(dt: number) {
    for (const spring of springs) spring.step(dt)
    // Up in the air it falls, and lands on its feet.
    if (high > 0 || up > 0) {
      up -= 34 * dt
      high += up * dt
      if (high <= 0) { high = 0; s.flat.v += Math.min(9, -up * 0.75); up = up < -3 ? -up * 0.34 : 0 }
    }
  }

  const f = (n: number) => +n.toFixed(3)
  function draw() {
    const { spin, x, y, tilt, flat, left, top, open, low, high: lid, sad, smile, round, lens: glass, hand: grip, pullX, pullY, arm, swing } = s
    // As it lands or is pressed it gets as much wider as it gets lower, with its foot where it is; as it flies, the other way round.
    const thin = flat.x - Math.min(0.14, Math.abs(up) * 0.012), wide = 1 + thin * 0.8, tall = 1 - thin, sum = NAMES.reduce((n, k) => n + some[k].x, 0) || 1
    const pull = Math.hypot(pullX.x, pullY.x), ux = pull && pullX.x / pull, uy = pull && pullY.x / pull
    const edge = Array.from({ length: POINTS }, (_, i) => {
      const a = (i / POINTS) * TAU, r = NAMES.reduce((n, k) => n + (some[k].x && some[k].x * SHAPES[k](k === "page" || k === "pen" ? a : a - spin.x)), 0) / sum
      // What faces the hand that pulls comes along most.
      const px = Math.cos(a) * r, py = Math.sin(a) * r, comes = 0.55 + 0.45 * (px * ux + py * uy)
      return [px * wide + pullX.x * comes, 1 - (1 - py) * tall + pullY.x * comes]
    })
    const mid = (i: number) => { const [a, b] = edge[i % POINTS], [c, d] = edge[(i + 1) % POINTS]; return `${f((a + c) / 2)} ${f((b + d) / 2)}` }
    body.setAttribute("d", `M${mid(POINTS - 1)}${edge.map(([a, b], i) => `Q${f(a)} ${f(b)} ${mid(i)}`).join("")}Z`)
    whole.setAttribute("transform", `translate(${f(x.x)} ${f(y.x - high)}) rotate(${f(tilt.x * 57.3)})`)

    // The eyes are on a ball that turns: at its side they are narrow.
    face.setAttribute("transform", `translate(${f(pullX.x * 0.6)} ${f(pullY.x * 0.6 + thin)})`)
    const turn = left.x * 0.56, nod = top.x * 0.6, down = Math.sin(nod) * 0.62, away = 1 - Math.min(1, Math.max(0, glass.x))
    eyes.forEach((eye, i) => {
      const side = i ? 1 : -1, a = turn + side * 0.42, soft = Math.max(low.x, lid.x, 0), tall = Math.max(0.03, open.x * (0.6 + 0.4 * Math.cos(nod)))
      // From one corner to the other, over the top and back below. Where both bend the same way it is an arc: glad, or asleep.
      const half = 0.15 * (1 + 0.5 * soft + 0.35 * Math.max(0, 1 - open.x)), over = (0.36 - 0.58 * lid.x - 0.17 * sad.x) * tall, under = (0.36 - 0.6 * low.x) * tall, out = f(side * half), drop = sad.x * 0.11
      eye.setAttribute("transform", `translate(${f(Math.sin(a) * 0.98)} ${f(0.02 + down + (low.x - lid.x) * 0.06)}) scale(${f(Math.max(0.2, Math.cos(a)) * away)} ${f(away)})`)
      eye.setAttribute("d", `M${-out} ${f(-drop)}C${-out} ${f(-drop - over)} ${out} ${f(drop - over)} ${out} ${f(drop)}C${out} ${f(drop + under)} ${-out} ${f(-drop + under)} ${-out} ${f(-drop)}Z`)
    })
    const says = Math.max(Math.abs(smile.x), round.x), half = 0.2 * Math.max(0, says - round.x)
    mouth.setAttribute("transform", `translate(${f(Math.sin(turn) * 0.9)} ${f(0.38 + down * 0.9 - Math.min(0, smile.x) * 0.1)}) scale(${f(Math.cos(turn) * away)} ${f(away)})`)
    mouth.setAttribute("d", `M${f(-half)} 0Q0 ${f(0.24 * smile.x)} ${f(half)} 0.001`)
    mouth.setAttribute("stroke-width", says < 0.05 ? "0" : `${f(0.1 + 0.13 * round.x)}`)
    lens.setAttribute("r", `${f(Math.max(0, glass.x) * 0.66)}`)
    pupil.setAttribute("r", `${f(Math.max(0, glass.x) * 0.25)}`)
    pupil.setAttribute("cx", `${f(left.x * 0.3)}`)
    pupil.setAttribute("cy", `${f(top.x * 0.3)}`)
    ink.style.opacity = mood === "write" && now >= gladUntil && wrote < 1 ? "0.55" : "0"
    ink.setAttribute("stroke-dasharray", `${f(mood === "write" ? wrote : 0)} 2`)
    // An arm bends as it is swung: its hand comes a little later.
    const reach = (long: number, a: number) => `${f(0.78 + arm.x * long * Math.cos(a))} ${f(0.14 + arm.x * long * Math.sin(a))}`
    hand.setAttribute("d", grip.x > 0.02 ? `M.6 .6L${f(0.6 + grip.x * 0.66)} ${f(0.6 + grip.x * 0.66)}` : arm.x > 0.02 ? `M.78 .14Q${reach(0.6, swing.x)} ${reach(1.15, swing.x - swing.v * 0.035)}` : "")
  }

  const busy = () => held || high > 0 || up > 0 || mood !== "rest" && mood !== "ask" && mood !== "oops" || now < gladUntil || now < waves || now < shut + 50 || asleep() && now - stirred < STILL || springs.some((x) => x.moves)
  function tick(t: number) {
    const dt = Math.min(0.05, (t - last) / 1000)
    last = now = t
    aim()
    const shows = now < gladUntil ? "glad" : mood
    if (at.dataset.mood !== shows) at.dataset.mood = shows
    if (calm.matches) for (const spring of springs) { spring.x = spring.to; spring.v = 0 } else for (let i = 0; i < 4; i++) step(dt / 4)
    draw()
    // Nothing runs on for one that is at rest: it is woken for its next look.
    frame = calm.matches || !busy() ? 0 : requestAnimationFrame(tick)
    if (!frame) later()
  }
  function wake() {
    if (frame) return
    clearTimeout(timer)
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  /** Now and then it blinks, and looks around where nobody moves. Long asleep, it waits for someone. */
  function later() {
    if (now < gladUntil) timer = window.setTimeout(wake, gladUntil - now + 20)
    else if (!calm.matches && now - stirred < STILL) timer = window.setTimeout(() => {
      now = performance.now()
      if (!asleep()) {
        const here = at.getScreenCTM(), a = Math.random() * TAU
        blink()
        if (here && now - stirred > 4000 && Math.random() < 0.5) sees = { x: here.e + Math.cos(a) * 300, y: here.f - 80 + Math.sin(a) * 200, until: now + 900 + Math.random() * 900 }
      }
      wake()
    }, 1800 + Math.random() * 3600)
  }
  const blink = (ms = 75) => { if (!calm.matches) shut = performance.now() + ms }

  const stir = () => {
    const t = performance.now(), slept = mood === "rest" && t - stirred > TIRED
    stirred = t
    breath = 0
    if (!slept) return
    s.open.v = 30
    s.flat.v = -5
    blink()
    wake()
  }
  const looks = (x: number, y: number, ms: number) => { sees = { x, y, until: performance.now() + ms }; wake() }
  /** Someone writes: it looks at the last letter, and nods along. */
  const reads = (e: Event) => {
    const field = e.target
    if (!(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) || !field.checkVisibility()) return
    const box = field.getBoundingClientRect(), words = field.value.slice(0, field.selectionStart ?? undefined).split("\n").at(-1)!
    pen.font = getComputedStyle(field).font
    const wide = pen.measureText(words).width
    stir()
    reading = performance.now() + 1600
    s.flat.v += 0.8
    if (/[.!?]\s?$/.test(words)) blink()
    looks(box.x + wide % (box.width || 1), wide > box.width ? box.bottom : box.y + 10, 1600)
  }
  const moves = (e: PointerEvent) => {
    stir()
    if (held) { const { a } = at.getScreenCTM()!, x = (e.clientX - from.x) / a, y = (e.clientY - from.y) / a, much = 1.5 / (Math.hypot(x, y) + 1.5); s.pullX.to = x * much; s.pullY.to = y * much }
    // What is being written is more to it than a hand that passes.
    if (performance.now() > reading) looks(e.clientX, e.clientY, 4000)
  }
  let from = { x: 0, y: 0 }
  const presses = (e: PointerEvent) => { if (e.button) return; e.stopPropagation(); held = true; from = { x: e.clientX, y: e.clientY }; at.setPointerCapture(e.pointerId); at.toggleAttribute("data-held", true); wake() }
  const lets = () => { if (!held) return; held = false; at.toggleAttribute("data-held", false); s.pullX.to = s.pullY.to = 0; touched(pokes++); if (pokes % 8 === 0) return glad(); gladUntil = performance.now() + 900; hop(5.4); wake() }
  const hop = (speed: number) => { if (!calm.matches && high === 0) { up = speed; high = 0.001 } }
  const glad = () => {
    gladUntil = performance.now() + 1700
    hop(6.6)
    for (let i = 0; i < 6; i++) {
      const to = (far: number, size: number) => `rotate(${i * 30 - 75}deg) translateY(${-far}px) scale(${size})`
      flies(PETAL, { transform: [to(0.7, 0.2), to(1.75, 1), to(2.35, 0.1)], opacity: [1, 1, 0] }, { duration: 620, delay: 60 + i * 14, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" })
    }
    wake()
  }

  addEventListener("pointermove", moves, gone)
  addEventListener("input", reads, { capture: true, signal: gone.signal })
  addEventListener("keydown", stir, { capture: true, signal: gone.signal })
  at.addEventListener("pointerdown", presses)
  at.addEventListener("pointerup", lets)
  at.addEventListener("pointercancel", lets)
  // Its eyes open once it is there, and the flower too.
  blink(falls ? 620 : 450)
  if (falls && !calm.matches) high = 4.5
  const hello = window.setTimeout(() => { if (!falls) hop(4.4); wake() }, 640)
  draw()
  wake()

  return {
    be(next) {
      if (next === mood) return
      mood = next
      since = performance.now()
      beat = -1
      // There is something to do: a joy that lasts is short then.
      if (next !== "rest") gladUntil = Math.min(gladUntil, since + 1000)
      stir()
      blink()
      if (next === "oops") s.x.v = 9
      if (next === "ask") hop(5)
      wake()
    },
    glad,
    hello() {
      if (calm.matches) return
      waves = performance.now() + 1500
      stir()
      wake()
    },
    end() {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      clearTimeout(hello)
      gone.abort()
    },
  }
}
