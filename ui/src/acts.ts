/**
 * All the mascot does (mascot.ts), each thing as a small play: for every moment `t`, in seconds since it began, where his hands
 * are, what they hold and what his face does. What a play does not say is as it is at rest. Everything goes there on springs, so
 * a play may begin or stop at any moment. All is around the middle of his face, half of its width is 1.
 * noguess and nomiss have this same file.
 */
export interface Stage {
  /** His body: where it is, how it leans, in degrees, and how much it is pressed flat. */
  x: number; y: number; tilt: number; flat: number
  /** Where he looks, from -1 to 1. */
  left: number; top: number
  /** His eyes: how wide they are open, how far the lid is down, and how far they bend up as he laughs. */
  open: number; lid: number; low: number; sad: number
  /** His mouth: bent up or down, open wide, or round; and what he has in his cheeks. */
  smile: number; wide: number; round: number; chew: number
  blush: number
  /** The left hand is 0. Its fingers point up, and `a` degrees to the right of that. */
  hand(i: 0 | 1, x: number, y: number, a?: number, how?: Shape, size?: number): void
  both(x: number, y: number, a?: number, how?: Shape, size?: number): void
  /** The nth thing of the play stands there; or is in a hand, so far from it. */
  put(n: number, x: number, y: number, a?: number, size?: number, light?: number): void
  held(i: 0 | 1, n: number, x?: number, y?: number, a?: number, size?: number): void
  /** The line of the nth thing goes this way; and where a hand is now. */
  draw(n: number, d: string): void
  at(i: 0 | 1): [x: number, y: number]
  /** What he does it to: the middle of its upper edge, and half its width. */
  goal: [x: number, y: number, half: number]
  /** True for one moment, when the play gets there. */
  now(t: number): boolean
  /** Something small flies off: from there, that far, for so long. */
  flies(art: string, x: number, y: number, dx: number, dy: number, ms?: number, size?: number, a?: number): void
  /** The body jumps, and lands on its feet. */
  hop(speed: number): void
}
export interface Act {
  /** Everything it needs, one group for each, before his face and behind his hands: or `data-behind` his face, `data-top` of his hands, or `data-worn`, which goes with his head. */
  art?: string
  /** For how many seconds. */
  long: number
  run(t: number, s: Stage): void
  /** What he may say with it. */
  says?: string[]
}

/** Three fingers, the thumb, and how far they are apart. */
export const HANDS = {
  open: [1, 1.08, 1, 1, 1], rest: [0.42, 0.5, 0.42, 0.5, 0.25], fist: [0.06, 0.08, 0.06, 0.4, 0], point: [1.15, 0.04, 0.02, 0.35, 0],
  up: [0.02, 0.04, 0.02, 1.25, 0], flat: [0.9, 1, 0.9, 0.4, 0], pinch: [0.55, 0.16, 0.08, 0.8, 0],
}
export type Shape = keyof typeof HANDS

const TAU = Math.PI * 2, { sin, cos, abs, min, max, floor, hypot, atan2 } = Math
/** 0 until `a`, 1 from `b` on, and smooth between. */
const goes = (t: number, a: number, b: number) => { const x = min(1, max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
const between = (a: number, b: number, much: number) => a + (b - a) * much
/** The height of what is thrown up and comes down again, `much` of its way done. */
const arc = (much: number) => 4 * much * (1 - much)
const wave = (t: number, often: number) => sin(t * TAU * often)

const g = (inside: string, where = "") => `<g ${where}>${inside}</g>`
const line = (d: string, color: string, wide = 0.08) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}"/>`
const flat = (d: string, color: string) => `<path d="${d}" fill="${color}" stroke="none"/>`
const shape = (d: string, color: string) => `<path d="${d}" fill="${color}"/>`
const round = (r: number, color: string, more = "") => `<circle r="${r}" fill="${color}" ${more}/>`
const RED = "#ef5350", BLUE = "#4a90f0", VIOLET = "#8b6cf6", PINK = "#f26fb0", GREEN = "#3bb273", ORANGE = "#f59e2f", PAPER = "#fffdf7", GREY = "#a6a19a", DARK = "#4a4550", WOOD = "#d79a57", GOLD = "#f7c948"

const HEART = shape("M0 .26C-.34 0-.3-.26-.12-.26Q-.02-.26 0-.14Q.02-.26 .12-.26C.3-.26 .34 0 0 .26Z", RED)
const NOTE = `<g fill="${VIOLET}"><path d="M-.1 .16V-.22L.18-.28V.1" fill="none" stroke="${VIOLET}" stroke-width=".07"/><circle cx="-.17" cy=".17" r=".09" stroke="none"/><circle cx=".11" cy=".11" r=".09" stroke="none"/></g>`
const STAR = shape("M0-.24L.07-.08L.24-.07L.11 .05L.15 .22L0 .13L-.15 .22L-.11 .05L-.24-.07L-.07-.08Z", "#ffd84d")
const DROP = shape("M0-.17Q.15 .03 .1 .12A.12 .12 0 0 1-.1 .12Q-.15 .03 0-.17Z", "#7cc7f5")
const KERNEL = `<path d="M-.1 .02a.08 .08 0 0 1 .05-.13a.09 .09 0 0 1 .15 .03a.08 .08 0 0 1-.02 .15a.09 .09 0 0 1-.14 .02a.07 .07 0 0 1-.04-.07z" fill="#fff3c9" stroke="#d6a02a" stroke-width=".035"/>`
const BUBBLE = `<circle r=".2" fill="#c7ecff" fill-opacity=".35" stroke="#7cc4ef" stroke-width=".04"/><path d="M-.11-.05A.12 .12 0 0 1-.02-.12" fill="none" stroke="#fff" stroke-width=".05"/>`
const Z = flat("M-.16-.18H.16V-.08L-.04 .09H.17V.19H-.17V.09L.03-.08H-.16Z", GREY)
const LEAF = "M0 0C-.24-.16-.18-.44 0-.57C.18-.44 .24-.16 0 0Z"
export const BITS = { HEART, NOTE, STAR, DROP, KERNEL, BUBBLE, Z, petal: (i: number) => flat(LEAF, [VIOLET, PINK, BLUE, ORANGE, GREEN, RED][i % 6]) }

const MAG = line("M.36 .36L.8 .8", "#8a5a2b", 0.2) + round(0.5, "#1d2a3a", 'stroke="#c9ced6" stroke-width=".12"'), BIG = `<ellipse rx=".21" ry=".3" fill="#fff" stroke="none"/>`
const pens = shape("M-.09 .5V-.34H.09V.5Z", ORANGE) + shape("M-.09-.34L0-.56L.09-.34Z", "#f7dcae") + flat("M-.035-.48L0-.56L.035-.48Z", DARK) + shape("M-.09 .5V.62H.09V.5Z", PINK)

/** What he does all by himself, one thing after the other. */
export const ACTS: Record<string, Act> = {
  movie: {
    long: 8.6, says: ["Shh", "Good part"],
    art: g(`<g stroke="#fff" stroke-width=".11"><path d="M-.8-.28H-.1V.1Q-.12 .22-.26 .22H-.6Q-.78 .22-.8 .04Z" fill="${RED}" fill-opacity=".82"/><path d="M.8-.28H.1V.1Q.12 .22 .26 .22H.6Q.78 .22 .8 .04Z" fill="#35b8e0" fill-opacity=".82"/><path d="M-.1-.18H.1"/></g>`, "data-worn")
      + g(`<path d="M-.5-.36a.16 .16 0 0 1 .08-.26a.17 .17 0 0 1 .27-.12a.19 .19 0 0 1 .33 .02a.16 .16 0 0 1 .26 .14a.15 .15 0 0 1 .06 .24z" fill="#fff3c9" stroke="#d6a02a"/>` + shape("M-.52-.38L-.38 .52H.38L.52-.38Z", PAPER) + flat("M-.33-.36L-.24 .49H-.09L-.12-.36ZM.12-.36L.09 .49H.24L.33-.36Z", RED)) + g(KERNEL),
    run(t, s) {
      const bite = (t % 1.7) / 1.7, up = goes(bite, 0.12, 0.42) - goes(bite, 0.52, 0.8), eats = bite > 0.45, scare = t > 5.1 && t < 6.3, laughs = t > 6.3
      Object.assign(s, { left: 0.3 + 0.12 * wave(t, 0.4), top: -0.18, wide: scare ? 1 : bite > 0.3 && bite < 0.46 ? 0.55 : laughs ? 0.8 : 0, smile: laughs ? 1 : 0.35, chew: eats && !scare ? abs(wave(t, 2.6)) : 0, low: laughs ? 1 : 0, open: scare ? 1.25 : 1 })
      if (s.now(5.1)) { s.hop(6.5); for (let i = 0; i < 7; i++) s.flies(KERNEL, -1.05, 0.1, (i - 3) * 0.32, -1.1 - (i % 3) * 0.35, 900, 1.2, i * 70) }
      s.hand(0, -1.05 + (scare ? 0.06 * wave(t, 9) : 0), 0.72, 14, "fist")
      s.held(0, 1, 0.06, -0.06, -14)
      if (scare || laughs) s.hand(1, 1.2, scare ? -0.25 : 0.3, 14, scare ? "open" : "rest")
      else s.hand(1, between(-0.62, 0.3, up), between(0.42, 0.86, up) + 0.16 * arc(up), between(-120, -34, up), "pinch")
      const [x, y] = s.at(1)
      s.put(2, x - 0.22, y - 0.34, 0, bite > 0.14 && bite < 0.46 && !scare && !laughs ? 1 : 0)
      s.put(0, 0, -0.04)
    },
  },
  paper: {
    long: 9.4, says: ["No news", "Hm"],
    art: g(shape("M-1.02-.6Q-.5-.7 0-.56Q.5-.7 1.02-.6V.58Q.5 .5 0 .64Q-.5 .5-1.02 .58Z", PAPER) + line("M0-.54V.6", "#d8d3c6", 0.05) + line("M-.84-.36H-.18M.18-.36H.84", DARK, 0.13) + line("M-.84-.12H-.56M-.84 .02H-.56M-.84 .16H-.56M-.84 .3H-.2M.18-.12H.84M.18 .02H.84M.18 .16H.84M.18 .3H.6", "#b9b4a8", 0.06) + flat("M-.42-.16H-.16V.18H-.42Z", "#9cc3ea")) + g(shape("M-.3-.08L-.16-.28L.06-.26L.28-.16L.3 .1L.14 .28L-.12 .26L-.28 .12Z", PAPER) + line("M-.14-.1L.02 .02L.14-.12M.02 .02L-.04 .16", "#b9b4a8", 0.05), "data-top"),
    run(t, s) {
      // He reads it, crumples it, and it is gone in one bite.
      const squeeze = goes(t, 5.2, 5.9), eats = t > 6.7, read = (t % 1.5) / 1.5
      s.put(0, 0, 0.72 - 0.1 * squeeze, 2 * wave(t, 0.35), 1 - squeeze, squeeze < 1 ? 1 : 0)
      if (!squeeze) { s.both(0.98, 0.62, 10, "fist"); Object.assign(s, { left: -0.5 + read, top: 0.42, open: 0.9, sad: t > 3.6 ? 0.7 : 0, y: -0.06 }); return }
      const to = goes(t, 6.2, 6.6), rub = eats ? 0 : wave(t, 4.5) * 0.08 * (1 - to)
      s.put(1, between(0, 0.02, to), between(0.72, 0.42, to), t * 220 * (1 - to), squeeze * (1 - goes(t, 6.62, 6.78)))
      Object.assign(s, { top: 0.3 * (1 - to), wide: to && !eats ? 1 : 0, sad: 0.7 * (1 - to), chew: eats && t < 8.5 ? abs(wave(t, 2.4)) : 0, smile: t > 8.5 ? 1 : 0, low: t > 8.5 ? 1 : 0, blush: t > 8.5 ? 0.8 : 0 })
      if (eats) s.both(1.36, 0.62, 160, "rest"); else { s.hand(0, -0.34 - rub, between(0.72, 0.6, to), 55, "flat"); s.hand(1, 0.34 + rub, between(0.72, 0.6, to), -55, "flat") }
    },
  },
  football: {
    long: 7.2, says: ["Nineteen, twenty", "Don't drop it"],
    art: g(round(0.44, "#fff") + flat("M0-.18L.17-.05L.1 .15H-.1L-.17-.05Z", DARK) + line("M0-.18V-.4M.17-.05L.38-.14M.1 .15L.24 .34M-.1 .15L-.24 .34M-.17-.05L-.38-.14", DARK, 0.06), "data-top"),
    run(t, s) {
      const end = 6, each = 0.66, p = (t % each) / each, side = floor(t / each) % 2 ? 1 : -1, x = 0.13 * side * cos(p * Math.PI)
      if (t < end) {
        s.put(0, x, -1.42 - 0.95 * arc(p), t * 200, goes(t, 0, 0.2))
        Object.assign(s, { x: x * 0.8, left: x, top: -0.85, y: -0.12 * goes(p, 0.75, 1), flat: p < 0.16 ? 0.16 : 0, smile: 0.6, open: 1.1 })
        s.hand(0, -1.5, 0.12 + 0.2 * sin(p * TAU), -62, "open"); s.hand(1, 1.5, 0.12 - 0.2 * sin(p * TAU), 62, "open")
      } else {
        const [ax, ay] = s.at(0), [bx, by] = s.at(1)
        s.both(0.62, 0.98, -24, "flat"); s.put(0, (ax + bx) / 2, min(0.86, (ay + by) / 2) - 0.05, t * 60)
        Object.assign(s, { smile: 1, wide: 0.7, low: 1, blush: 0.6, top: 0.2 })
      }
    },
  },
  weights: {
    long: 7.6, says: ["One more", "Easy"],
    art: g(line("M-1.95 0H1.95", "#8f96a3", 0.12) + [-1, 1].map((k) => `<rect x="${1.62 * k - 0.1}" y="-.62" width=".2" height="1.24" rx=".07" fill="${DARK}"/><rect x="${1.85 * k - 0.08}" y="-.42" width=".16" height=".84" rx=".06" fill="${RED}"/>`).join("")),
    run(t, s) {
      const p = t % 3.6, lift = goes(p, 0.35, 0.75) * 0.72 + goes(p, 1.35, 1.75) * 1.9, down = goes(p, 2.95, 3.25), y = between(1.02 - lift, 1.02, down), hard = p > 0.4 && p < 2.95, shake = hard ? wave(t, 13) * 0.03 : 0
      s.put(0, shake, s.at(1)[1] + 0.02, shake * 60)
      s.hand(0, -1.2 + shake, y, 0, "fist"); s.hand(1, 1.2 + shake, y, 0, "fist")
      Object.assign(s, { x: shake, flat: hard ? 0.09 : 0, lid: 0, low: hard ? 0.85 : 0, sad: hard ? -0.6 : 0, blush: hard ? 1 : 0.3, top: hard ? -0.2 : 0.15, smile: hard ? -0.5 : 0.7, wide: hard ? 0 : 0.3 })
      if (hard && (s.now(floor(t / 3.6) * 3.6 + 1.5) || s.now(floor(t / 3.6) * 3.6 + 2.2))) s.flies(DROP, 0.75, -0.6, 0.55, 0.5, 700)
      if (s.now(floor(t / 3.6) * 3.6 + 3.2)) s.hop(3)
    },
  },
  rope: {
    long: 6.6, says: ["Hop, hop"],
    art: g(line("M0 0", RED, 0.09), "data-behind") + g(line("M0 0", RED, 0.09), "data-top"),
    run(t, s) {
      const a = t * TAU * 1.55, high = cos(a) * between(0.95, 2.95, (cos(a) + 1) / 2), front = sin(a) > 0
      s.hand(0, -1.42, 0.42 + 0.06 * sin(a), -72, "fist"); s.hand(1, 1.42, 0.42 + 0.06 * sin(a), 72, "fist")
      const [lx, ly] = s.at(0), [rx, ry] = s.at(1), d = `M${lx - 0.12} ${ly}C${lx - 0.5} ${ly - high} ${rx + 0.5} ${ry - high} ${rx + 0.12} ${ry}`
      s.draw(0, front ? "" : d); s.draw(1, front ? d : "")
      // It is below him when he is in the air.
      const p = (t * 1.55 + 0.71) % 1
      if (p < 0.12) s.hop(4.6)
      Object.assign(s, { smile: 0.8, wide: 0.45, top: -0.1, blush: goes(t, 2, 5) * 0.8 })
    },
  },
  tennis: {
    long: 7.4, says: ["Both sides win", "Out"],
    art: [0, 1].map(() => g(line("M0 .34V.02", WOOD, 0.15) + round(0.36, RED, 'cy="-.3"') + line("M-.2 -.06H.2", "#a83232", 0.05), "data-top")).join("") + g(round(0.11, "#fff"), "data-top"),
    run(t, s) {
      const each = 0.72, n = floor(t / each), p = (t % each) / each, to = n % 2 ? -1 : 1, x = between(-1.36, 1.36, p) * to, hit = (k: number) => (to === k ? goes(p, 0.8, 1) : 1 - goes(p, 0, 0.28)) * 0.34
      s.hand(0, -1.62 + hit(-1), 0.12, -12 + 60 * hit(-1), "fist"); s.hand(1, 1.62 - hit(1), 0.12, 12 - 60 * hit(1), "fist")
      s.held(0, 0, 0, -0.2); s.held(1, 1, 0, -0.2)
      s.put(2, x, -0.3 - 1.25 * arc(p), 0, t < 7 ? 1 : 0)
      Object.assign(s, { left: x * 0.62, top: -0.5 + 0.3 * (1 - arc(p)), tilt: 5 * x, x: x * 0.06, smile: 0.4, open: 1.1 })
    },
  },
  music: {
    long: 8, says: ["La la la", "This one"],
    art: g(line("M-1.05-.1C-1.04-1.5 1.04-1.5 1.05-.1", DARK, 0.17), "data-worn") + g(`<rect x="-1.22" y="-.36" width=".32" height=".62" rx=".14" fill="${VIOLET}"/><rect x=".9" y="-.36" width=".32" height=".62" rx=".14" fill="${VIOLET}"/>`, "data-worn"),
    run(t, s) {
      // The dance: both point out, one goes up as the other goes down.
      const a = wave(t, 1.25), b = abs(wave(t, 1.25))
      s.hand(0, -1.62 - 0.08 * a, 0.2 - 0.46 * a, -38 - 10 * a, "point"); s.hand(1, 1.62 - 0.08 * a, 0.2 + 0.46 * a, 38 - 10 * a, "point")
      Object.assign(s, { x: 0.15 * a, y: -0.13 * b, tilt: 9 * a, flat: 0.06 - 0.1 * b, smile: 1, wide: 0.8, low: 1, blush: 0.5, left: 0.25 * a })
      s.put(0, 0, 0); s.put(1, 0, 0)
      for (let i = 0; i < 8; i++) if (s.now(0.5 + i * 0.9)) s.flies(NOTE, i % 2 ? 1.25 : -1.25, -0.8, i % 2 ? 0.6 : -0.6, -1.1, 1300, 1.25, i % 2 ? 16 : -16)
    },
  },
  tea: {
    long: 8, says: ["Tea?", "Hot"],
    art: g(line("M.32-.12H.44A.16 .16 0 0 1 .44 .2H.3", PAPER, 0.11) + shape("M-.36-.34H.36V.2Q.36 .4 .16 .4H-.16Q-.36 .4-.36 .2Z", BLUE) + flat("M-.33-.31H.33V-.2H-.33Z", "#8a5a34"), "data-top") + g(line("M-.12 0q.12-.13 0-.26t0-.26M.13 0q.12-.13 0-.26t0-.26", GREY, 0.055), "data-top"),
    run(t, s) {
      const p = t % 4, blows = p > 0.7 && p < 1.9, up = goes(p, 2, 2.45) - goes(p, 3.05, 3.4), glad = p > 3.1 || p < 0.4 && t > 4
      s.hand(1, between(0.66, 0.42, up), between(0.86, 0.56, up), between(0, -34, up), "fist"); s.hand(0, between(-0.62, -0.42, up), between(0.94, 0.72, up), 62, "flat")
      s.held(1, 0, -0.44, 0.02 - 0.1 * up)
      const [x, y] = s.at(1)
      s.put(1, x - 0.46 + (blows ? 0.25 + 0.05 * wave(t, 6) : 0.05 * wave(t, 0.6)), y - 0.52, blows ? 38 : 0, 1 - up, 0.7)
      Object.assign(s, { top: blows ? 0.5 : up ? 0.1 : 0.2, left: 0.1, round: blows ? 0.85 : 0, chew: blows ? 0.35 : 0, lid: up > 0.4 ? 1 : 0, low: glad ? 1 : 0, smile: glad ? 1 : 0.3, blush: glad ? 1 : 0.2, tilt: -5 * up })
    },
  },
  paint: {
    long: 9.6, says: ["For you", "Nearly art"],
    art: g(line("M-.42 .7L-.62 1.22M.42 .7L.62 1.22M0 .7V1.1", WOOD, 0.1), "data-behind") + g(`<rect x="-.66" y="-.78" width="1.32" height="1.52" rx=".06" fill="${PAPER}"/>`, "data-behind") + Array.from({ length: 5 }, (_, i) => g(flat(LEAF, [PINK, VIOLET, BLUE, GREEN, ORANGE][i]), "data-behind")).join("") + g(round(0.13, "#ffd84d", 'stroke="none"'), "data-behind") + g(line("M0 .5V-.16", WOOD, 0.1) + shape("M-.09-.16H.09L0-.46Z", PINK), "data-top") + g(shape("M-.46 .02A.46 .34 0 1 1 .46 .02Q.44 .16 .24 .1T.04 .24Q-.46 .3-.46 .02Z", "#ecca9f") + [[-0.24, -0.06, PINK], [0, -0.16, BLUE], [0.24, -0.06, GREEN]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r=".08" fill="${c}" stroke="none"/>`).join("")),
    run(t, s) {
      const X = 1.98, Y = -0.02, dab = min(5, floor((t - 0.8) / 1.15)), p = ((t - 0.8) % 1.15) / 1.15, turn = (dab * 72 * Math.PI) / 180, done = t > 7.4
      s.put(0, X, Y); s.put(1, X, Y)
      for (let i = 0; i < 5; i++) s.put(2 + i, X + sin((i * TAU) / 5) * 0.1, Y - 0.04 - cos((i * TAU) / 5) * 0.1, i * 72, goes(t, 0.95 + i * 1.15, 1.6 + i * 1.15) * 0.92)
      s.put(7, X, Y - 0.04, 0, goes(t, 6.7, 7))
      if (done) { s.hand(1, 1.02, 0.2, 40, "point"); s.held(1, 8, 0.05, -0.05, 60) } else { s.hand(1, X - 0.52 + (t > 0.8 ? sin(turn) * 0.26 : 0) + 0.05 * wave(t, 4), Y + 0.38 - (t > 0.8 ? cos(turn) * 0.26 : 0) + 0.09 * wave(t, 5) * (p < 0.7 ? 1 : 0), 34, "pinch"); s.held(1, 8, 0.06, -0.12, 14) }
      s.hand(0, -1.05, 0.74, 24, "fist"); s.held(0, 9, 0.06, -0.24, -24)
      Object.assign(s, { left: 0.85, top: done ? 0 : 0.05 - 0.2 * cos(turn), lid: done ? 0 : 0.2, low: done ? 1 : 0, smile: done ? 1 : 0.2, wide: done ? 0.6 : 0, blush: done ? 0.9 : 0.2, x: -0.24, tilt: done ? 6 : -2 + 2 * wave(t, 0.5) })
    },
  },
  water: {
    long: 8.6, says: ["Grow", "Hello, little one"],
    art: g(line("M0 .58C-.05 .3 .05 .1 0-.3", GREEN, 0.09) + shape("M0 .28Q.3 .24 .34 0Q.06 .04 0 .28Z", GREEN) + shape("M0 .12Q-.3 .08-.34-.14Q-.06-.12 0 .12Z", GREEN)) + g(Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60})">${flat("M0-.06C-.2-.18-.16-.42 0-.5C.16-.42 .2-.18 0-.06Z", PINK)}</g>`).join("") + round(0.14, "#ffd84d")) + g(shape("M-.42 .5H.42L.32 1.02H-.32Z", "#c96f45") + shape("M-.48 .42H.48V.58H-.48Z", "#d9835a")) + g(line("M-.3-.02L-.84-.34", "#6fb7a4", 0.13) + line("M.3-.18Q.72-.3 .62 .22Q.56 .36 .32 .34", "#6fb7a4", 0.1) + shape("M-.34-.3H.34L.4 .42H-.4Z", "#7cc7b2") + shape("M-.92-.46L-.72-.22L-.8-.16L-1-.4Z", "#6fb7a4"), "data-top"),
    run(t, s) {
      const X = -2.1, pours = t > 0.8 && t < 5.2, grown = goes(t, 1.6, 4.8), bloom = goes(t, 4.8, 5.5), tip = goes(t, 0.5, 0.9) - goes(t, 5.2, 5.6), sway = 5 * wave(t, 0.7) * grown
      s.put(2, X, 0.02); s.put(0, X + 0.01 * sway, 0.6 - 0.62 * grown, sway * 0.4, 0.14 + 0.86 * grown); s.put(1, X + 0.03 * sway, 0.6 - 0.92 * grown, sway * 3, bloom)
      s.hand(1, 1.36, 0.6, 160, "rest"); s.hand(0, between(-1.05, -1.2, tip), between(0.7, -0.5, tip), between(0, 20, tip), t > 5.7 ? "rest" : "fist")
      s.held(0, 3, -0.46, 0.06, -34 * tip - 12, 1 - goes(t, 5.3, 5.6))
      for (let i = 0; i < 22; i++) if (s.now(0.95 + i * 0.19)) s.flies(DROP, X - 0.22 + (i % 3) * 0.11, -0.86 + (i % 2) * 0.1, 0.1, 1.2, 440, 0.8)
      Object.assign(s, { left: -0.8, top: pours ? 0.05 : -0.05, smile: bloom ? 1 : 0.4, low: bloom, wide: bloom * 0.7, blush: bloom, tilt: -5, x: 0.45 })
      if (s.now(5.5)) for (let i = 0; i < 3; i++) s.flies(HEART, X, -0.7, (i - 1) * 0.6, -0.9, 1200, 0.9)
    },
  },
  yoyo: {
    long: 7, says: ["Watch this"],
    art: g(line("M0 0", "#b9b4a8", 0.045)) + g(round(0.32, VIOLET) + round(0.13, "#ffd84d") + line("M0-.27A.27 .27 0 0 1 .22-.16", "#c5b5ff", 0.06)),
    run(t, s) {
      const trick = goes(t, 4.3, 4.5) - goes(t, 5.9, 6.1), a = (t - 4.4) * TAU * 1.25, p = (t % 0.95) / 0.95, long = trick ? 1.25 : 0.2 + 1.15 * arc(p)
      s.hand(1, 1.34, -0.34 - (trick ? 0.4 : 0.16 * sin(p * TAU)), trick ? 0 : 150, "point"); s.hand(0, -1.32, 0.62, -160, "rest")
      const [x, y] = s.at(1), tx = x + (trick ? sin(a) * long : 0), ty = y + 0.3 + (trick ? cos(a) * long : long)
      s.draw(0, `M${x} ${y + 0.18}L${tx} ${ty}`); s.put(1, tx, ty, t * 900)
      Object.assign(s, { left: (tx - 0.2) * 0.5, top: (ty - 0.2) * 0.55, smile: trick ? 1 : 0.5, wide: trick * 0.6, open: 1.1 })
    },
  },
  bubbles: {
    long: 8.4, says: ["Pop", "So round"],
    art: g(line("M0 .5V-.06", PINK, 0.1) + `<circle cy="-.26" r=".2" fill="#c7ecff" fill-opacity=".5" stroke="${PINK}" stroke-width=".09"/>`, "data-top"),
    run(t, s) {
      const p = t % 2.6, blows = p > 0.7 && p < 1.8, pops = t > 7.4
      s.hand(1, between(1.15, 0.62, blows ? 1 : 0), between(0.7, 0.72, blows ? 1 : 0), blows ? -14 : 8, "pinch"); s.held(1, 0, -0.05, -0.18, blows ? -10 : 0)
      s.hand(0, -1.34, pops ? -0.5 : 0.62, pops ? -10 : -160, pops ? "point" : "rest")
      for (let n = 0; n < 3; n++) for (let i = 0; i < 4; i++) if (s.now(n * 2.6 + 0.95 + i * 0.22)) s.flies(BUBBLE, 0.62, 0.32, 0.5 + ((i * 7 + n) % 4) * 0.42, -1.1 - ((i * 3 + n) % 3) * 0.55, 2300, 0.7 + ((i + n) % 3) * 0.45)
      Object.assign(s, { left: blows ? 0.35 : 0.7, top: blows ? 0.2 : -0.55, round: blows ? 0.9 : 0, chew: blows ? 0.6 : 0, smile: blows ? 0 : 0.9, wide: blows ? 0 : 0.35, blush: 0.4 })
    },
  },
  study: {
    long: 9, says: ["Interesting", "Aha"],
    art: g(`<g fill="none" stroke="${GOLD}" stroke-width=".085"><circle cx="-.4" cy="-.04" r=".32"/><circle cx=".4" cy="-.04" r=".32"/></g>` + line("M-.09-.08Q0-.16 .09-.08", GOLD, 0.085), "data-worn") + g(shape("M0 .16Q-.5-.08-1.02 .04V.74Q-.5 .62 0 .86Q.5 .62 1.02 .74V.04Q.5-.08 0 .16Z", GREEN) + shape("M0 .1Q-.45-.14-.92-.04V.64Q-.45 .52 0 .76Q.45 .52 .92 .64V-.04Q.45-.14 0 .1Z", PAPER) + line("M0 .12V.74", "#d8d3c6", 0.05) + line("M-.76 .12Q-.45 .06-.16 .22M-.76 .28Q-.45 .22-.16 .38M-.76 .44Q-.45 .38-.16 .54M.76 .12Q.45 .06 .16 .22M.76 .28Q.45 .22 .16 .38", "#b9b4a8", 0.05)) + g(shape("M0 .1Q.45-.14 .92-.04V.64Q.45 .52 0 .76Z", PAPER)) + g(round(0.36, "#ffe27a", 'cy="-.1"') + shape("M-.16 .24H.16V.42Q0 .52-.16 .42Z", GREY) + line("M-.1-.02L0 .1L.1-.02M0 .1V.24", ORANGE, 0.06) + line("M-.66-.1H-.54M.66-.1H.54M0-.76V-.64M-.46-.56L-.38-.48M.46-.56L.38-.48", ORANGE, 0.08), "data-top"),
    run(t, s) {
      const aha = goes(t, 6.6, 6.8), read = (t % 1.6) / 1.6, turn = goes(t, 3, 3.5), y = 0.62 + 0.3 * aha
      s.put(1, 0, y); s.draw(2, `M0 .1Q${0.45 * cos(turn * Math.PI)}-.${turn > 0.5 ? 14 : 24} ${0.92 * cos(turn * Math.PI)}-.04V.64Q${0.45 * cos(turn * Math.PI)} .4 0 .76Z`); s.put(2, 0, y, 0, turn > 0 && turn < 1 ? 1 : 0)
      s.put(0, 0, 0); s.put(3, 0.2, -1.72, 6 * wave(t, 1.4), aha)
      s.hand(0, -1, y + 0.34, 16, "fist")
      if (aha) s.hand(1, 1.28, -0.5, 6, "point"); else if (t > 2.8 && t < 3.6) s.hand(1, between(0.9, -0.7, turn), y + 0.2 - 0.3 * arc(turn), -20, "pinch"); else s.hand(1, 1, y + 0.34, -16, "fist")
      Object.assign(s, { left: aha ? 0 : -0.42 + 0.84 * read, top: aha ? -0.3 : 0.5, open: aha ? 1.25 : 0.95, smile: aha ? 1 : 0.1, wide: aha, y: -0.1 })
      if (s.now(6.6)) s.hop(5)
    },
  },
  laptop: {
    long: 8, says: ["Typing", "Enter"],
    art: g(`<rect x="-.86" y="-.62" width="1.72" height="1.1" rx=".1" fill="#c3c9d4"/>` + [0, 60, 120, 180, 240, 300].map((a) => `<g transform="translate(0 -.07) rotate(${a}) scale(.42)">${flat(LEAF, "#fff")}</g>`).join("") + shape("M-1.06 .48H1.06L1 .64H-1Z", "#9aa2b1"), "data-top"),
    run(t, s) {
      const last = t > 6, slam = t > 6.35 && t < 6.6, p = (i: number) => abs(wave(t, 3.4 + i)) * (wave(t, 0.45) > -0.75 ? 1 : 0)
      s.put(0, 0, 0.72)
      s.hand(0, last ? -1.4 : -1.02, last ? 0.7 : 0.94 - 0.24 * p(0), last ? -20 : 30, last ? "rest" : "flat"); s.hand(1, last && t > 6.9 ? 1.4 : 1.02, last ? slam ? 0.98 : t > 6.9 ? 0.7 : -0.5 : 0.94 - 0.24 * p(0.7), last ? t > 6.9 ? 20 : -6 : -30, last && !slam ? t > 6.9 ? "rest" : "point" : "flat")
      Object.assign(s, { left: last ? 0 : 0.3 * wave(t, 0.7), top: last && t > 6.9 ? 0 : 0.4, lid: last ? 0 : 0.18, low: t > 6.9 ? 1 : 0, smile: t > 6.6 ? 1 : 0.1, wide: t > 6.9 ? 0.6 : 0, blush: t > 6.9 ? 0.7 : 0.1, y: -0.12, tilt: last ? 0 : 2.5 * wave(t, 0.7) })
      if (s.now(6.6)) { s.hop(3.4); for (let i = 0; i < 4; i++) s.flies(STAR, 0.2, 0, (i - 1.5) * 0.7, -1.3, 800, 0.8, i * 40) }
    },
  },
  juggle: {
    long: 7.4, says: ["Three at once", "Eyes up"],
    art: [VIOLET, PINK, BLUE].map((c) => g(round(0.21, c) + line("M-.1-.08A.12 .12 0 0 1 0-.13", "#fff", 0.05), "data-top")).join(""),
    run(t, s) {
      const T = 0.92, over = t > 6.2
      for (let i = 0; i < 3; i++) {
        const u = t / T + i / 1.5, n = floor(u), p = u - n, from = (n + i) % 2 ? 1 : -1, fly = min(1, p / 0.8), x = p < 0.8 ? between(from * 1.02, -from * 1.42, fly) : between(-from * 1.42, -from * 1.02, (p - 0.8) / 0.2), y = p < 0.8 ? 0.4 - 2.15 * arc(fly) : 0.4 + 0.14 * arc((p - 0.8) / 0.2)
        if (over && i === 1) s.put(i, 0, min(-1.2, -2.3 + (t - 6.2) * 7) + (t > 6.36 ? 5 * (t - 6.36) ** 2 : 0) - (t > 6.36 ? 0 : 0), 0, t > 7.1 ? 0 : 1); else s.put(i, x, over ? 0.42 : y, 0, over && i === 2 ? 1 : 1)
      }
      const c = wave(t, 1 / T)
      s.hand(0, -1.24 - 0.16 * c, 0.74 + 0.12 * wave(t + 0.2, 1 / T), 8, "flat"); s.hand(1, 1.24 - 0.16 * c, 0.74 - 0.12 * wave(t + 0.2, 1 / T), -8, "flat")
      Object.assign(s, { left: 0.4 * wave(t, 0.5 / T), top: over && t > 6.4 ? 0.1 : -0.75, open: 1.1, smile: over && t > 6.4 ? -0.4 : 0.6, lid: over && t > 6.4 ? 0.5 : 0, round: 0 })
      if (s.now(6.36)) s.hop(1)
    },
  },
  yawn: {
    long: 3.8,
    run(t, s) {
      const up = goes(t, 0.3, 1.1) - goes(t, 2.3, 2.8)
      s.hand(0, between(-1.36, -1.12, up), between(0.62, -1.02, up), between(-160, -18, up), up > 0.4 ? "fist" : "rest"); s.hand(1, between(1.36, 0.5, up), between(0.62, 0.56, up), between(160, -30, up), up > 0.4 ? "flat" : "rest")
      Object.assign(s, { wide: up, round: 0, low: up, lid: up * 0.4, flat: -0.14 * up, top: -0.35 * up, tilt: -7 * up, blush: up * 0.4, smile: 0 })
      if (s.now(2.2)) s.flies(DROP, 0.62, -0.1, 0.2, 0.9, 700, 0.6)
    },
  },
  peek: {
    long: 4.6, says: ["Boo"],
    run(t, s) {
      const hides = t < 1.1 || t > 1.9 && t < 3.1, out = !hides && t > 1
      s.both(hides ? 0.36 : 1.3, hides ? 0.02 : -0.12, hides ? 6 : 28, hides ? "flat" : "open", hides ? 1.12 : 1)
      Object.assign(s, { lid: hides ? 1 : 0, smile: out ? 1 : 0.4, wide: out ? 1 : 0, open: 1.2, blush: 0.6, y: out ? -0.06 : 0.08 })
      if (s.now(1.1) || s.now(3.1)) s.hop(4.4)
    },
  },
}

const ask = line("M-.17-.16A.2 .2 0 1 1 .08 .06Q0 .1 0 .24", ORANGE, 0.13) + round(0.075, ORANGE, 'cy=".44" stroke="none"')
/** What he does as long as the AI does something. */
export const DOES: Record<"think" | "search" | "read" | "write" | "ask", Act> = {
  think: {
    long: Infinity, art: [0.1, 0.17].map((r) => g(round(r, "#fff"))).join("") + g(shape("M-.52 .3A.27 .27 0 0 1-.6-.2A.32 .32 0 0 1-.1-.44A.34 .34 0 0 1 .5-.26A.28 .28 0 0 1 .54 .28Q.4 .4 .2 .34Q0 .46-.2 .36Q-.4 .42-.52 .3Z", "#fff")) + [0, 1, 2].map(() => g(round(0.085, VIOLET, 'stroke="none"'))).join(""),
    run(t, s) {
      const look = floor(t / 1.7) % 3, sway = 4 * wave(t, 0.3), y = -1.52 + 0.05 * wave(t, 0.5)
      s.put(0, 0.86, -0.9, 0, goes(t, 0.1, 0.25)); s.put(1, 1.06, -1.12 + 0.03 * wave(t, 0.6), 0, goes(t, 0.2, 0.35)); s.put(2, 1.66, y, 0, goes(t, 0.3, 0.55))
      for (const i of [0, 1, 2]) s.put(3 + i, 1.4 + i * 0.27, y - 0.02 - 0.1 * max(0, wave(t - i * 0.16, 0.9)), 0, goes(t, 0.45, 0.6))
      s.hand(1, 0.46, 0.92 + 0.02 * wave(t, 1.6), -30, "pinch"); s.hand(0, -1.26, 0.72, -160, "rest")
      Object.assign(s, { left: [0.5, 0.2, 0.62][look], top: -0.6, tilt: sway - 5, lid: 0.12, smile: 0, round: 0.25 })
    },
  },
  search: {
    long: Infinity, art: g(MAG, "data-top") + g(BIG, "data-top"),
    run(t, s) {
      const x = 0.62 * wave(t, 0.36), y = -0.02 + 0.2 * wave(t, 0.72)
      s.hand(1, x + 0.86, y + 0.9, -40, "fist"); s.hand(0, -1.32, 0.66, -160, "rest")
      const [hx, hy] = s.at(1), lx = hx - 0.76, ly = hy - 0.76
      s.put(0, lx, ly); s.put(1, lx + 0.12 * wave(t, 0.36), ly + 0.06 * wave(t, 0.72))
      Object.assign(s, { left: x * 0.8, top: y + 0.1, tilt: 6 * wave(t, 0.36), smile: 0.2, x: -0.1 * wave(t, 0.36) })
    },
  },
  read: { ...ACTS.study, long: Infinity, run(t, s) { ACTS.study.run(t % 6.4, s) } },
  write: {
    long: Infinity, art: g(`<rect x="-.7" y="-.5" width="1.4" height="1.1" rx=".08" fill="${PAPER}"/>` + line("M-.5-.5V-.62M-.17-.5V-.62M.17-.5V-.62M.5-.5V-.62", GREY, 0.07)) + [0, 1, 2].map(() => g(line("M0 0", PINK, 0.075))).join("") + g(pens, "data-top"),
    run(t, s) {
      // Three lines, and a new page.
      const each = 1.15, n = floor(t / each) % 3, p = min(1, ((t % each) / each) / 0.82), X = -0.2, Y = 0.86, y = (i: number) => Y - 0.24 + i * 0.29, to = X - 0.5 + p * 1
      s.put(0, X, Y, -2)
      for (const i of [0, 1, 2]) s.draw(1 + i, i > n ? "" : `M${X - 0.5} ${y(i)}q.08-.09 .16 0t.16 0t.16 0t.16 0t.16 0t.16 0`), s.put(1 + i, 0, 0)
      s.hand(1, to + 0.3, y(n) + 0.12 + 0.05 * wave(t, 7), 0, "pinch"); s.hand(0, X - 0.84, Y + 0.14, 40, "flat")
      s.held(1, 4, -0.1, -0.14, 212)
      Object.assign(s, { left: to * 0.6, top: 0.62, smile: 0.35, tilt: -5 + 3 * p, y: -0.14, lid: 0.1 })
    },
  },
  ask: {
    long: Infinity, art: g(ask, "data-top"),
    run(t, s) {
      const p = t % 2.4, jump = p < 1.1 ? abs(wave(t, 1.8)) : 0
      s.hand(1, 1.32, -0.62 - 0.16 * jump, 8 + 8 * wave(t, 1.8), "point", 1.1); s.hand(0, -1.32, 0.64, -160, "rest")
      s.put(0, -1.12, -1.12 + 0.06 * wave(t, 0.8), -12 + 6 * wave(t, 0.8), 1.35 * goes(t, 0.1, 0.35))
      Object.assign(s, { y: -0.12 * jump, open: 1.15, tilt: 6, round: 0.7 * (1 - jump), smile: 0.4, wide: 0.3 * jump })
    },
  },
}

/** What he does because of something. */
export const REACTS: Record<"hello" | "points" | "pull" | "push" | "glad" | "clap" | "oops" | "giggle" | "kiss" | "five" | "held" | "dizzy" | "sulk" | "sleep", Act> = {
  // The hand beside his face, more than three times a second, about its wrist.
  hello: {
    long: 1.9,
    run(t, s) {
      const on = goes(t, 0.08, 0.2) * (1 - goes(t, 1.6, 1.8)), a = wave(t, 3.3) * on, b = wave(t, 3.3)
      s.hand(1, 1.66 + 0.17 * a, -0.16 - 0.05 * abs(a), 10 + 38 * a, "open", 1.32); s.hand(0, -1.32, 0.6, -160, "rest")
      Object.assign(s, { smile: 1, wide: 0.85, blush: 0.8, tilt: -7 + 1.5 * b, open: 1.05, y: -0.03 * abs(b) })
    },
  },
  // This one: his finger goes there and back.
  points: {
    long: 3.2,
    run(t, s) {
      // To where it is nearest: what stands on it is not covered.
      const [mid, y, half] = s.goal, x = max(min(0, mid + half - 0.4), mid - half + 0.4), far = hypot(x, y) || 1, dx = x / far, dy = y / far, i = dx < 0 ? 0 : 1, side = i ? 1 : -1, out = min(1.6, max(1.2, far - 0.75)) + 0.22 * abs(wave(t, 1.1))
      s.hand(i, dx * out, dy * out, (atan2(dx, -dy) * 360) / TAU, "point", 1.35); s.hand(i ? 0 : 1, -side * 1.32, 0.64, -side * 160, "rest")
      Object.assign(s, { left: dx * 0.9, top: dy * 0.8, tilt: dx * 7, smile: 1, wide: 0.3, open: 1.1, blush: 0.4 })
    },
  },
  glad: {
    long: 2.6,
    run(t, s) {
      if (s.now(0.12)) { s.hop(7.4); for (let i = 0; i < 9; i++) s.flies(BITS.petal(i), 0, -0.6, sin((i - 4) * 0.36) * 2.1, -cos((i - 4) * 0.36) * 1.9 - (i % 2) * 0.35, 950, 0.7, (i - 4) * 40) }
      const up = t < 1.1
      s.both(up ? 1.26 : 1.58, up ? -0.9 + 0.12 * wave(t, 5) : 0.12, up ? 14 : 62, up ? "fist" : "up", up ? 1 : 1.2)
      Object.assign(s, { smile: 1, wide: up ? 1 : 0.7, low: 1, blush: 1, tilt: up ? 0 : 5 * wave(t, 1.6), flat: t < 0.12 ? 0.2 : 0 })
    },
  },
  // What is before him opens: his hands fly up to its edge and pull.
  pull: {
    long: 1.7,
    run(t, s) {
      const [x, y, half] = s.goal, far = half * 0.62, down = goes(t, 0.3, 0.42) * 0.7
      if (t < 0.66) {
        s.hand(0, x - far, y - 0.15 + down, 0, "fist", 1.3); s.hand(1, x + far, y - 0.15 + down, 0, "fist", 1.3)
        Object.assign(s, { top: -1, smile: 0.2, low: 0.25 * goes(t, 0.1, 0.3), y: 0.1 * goes(t, 0.28, 0.38) })
      } else {
        s.both(1.5, -0.35 + 0.08 * wave(t, 2.4), 24, "open", 1.15)
        if (s.now(0.68)) s.hop(6)
        Object.assign(s, { top: -0.8, smile: 1, wide: 0.8, blush: 0.7 })
      }
    },
  },
  // And shuts again: he pushes it, and pats it twice.
  push: {
    long: 1.1,
    run(t, s) {
      const [x, y, half] = s.goal, far = half * 0.62, pat = t > 0.5 ? abs(sin((t - 0.5) * TAU * 2.2)) : 0
      s.hand(0, x - far, y + 0.4 - 0.6 * goes(t, 0.2, 0.4) - 0.5 * pat, 0, "flat", 1.3); s.hand(1, x + far, y + 0.4 - 0.6 * goes(t, 0.2, 0.4) - 0.5 * pat, 0, "flat", 1.3)
      Object.assign(s, { top: -1, smile: 0.7, low: 0.6 * goes(t, 0.45, 0.6) })
    },
  },
  clap: {
    long: 2,
    run(t, s) {
      const p = abs(cos(t * TAU * 2.4)), on = t < 1.7
      s.both(on ? 0.14 + 0.72 * p : 1.32, on ? 0.94 : 0.64, on ? -14 + 34 * p : 160, on ? "flat" : "rest", 1.05)
      Object.assign(s, { smile: 1, wide: 0.8, low: 1, blush: 0.8, y: -0.07 * p, tilt: 4 * wave(t, 1.2) })
      for (let i = 0; i < 4; i++) if (s.now(0.105 + i * 0.4165)) for (const k of [-1, 0, 1]) s.flies(line("M0-.1V.1", ORANGE, 0.09), k * 1.02, abs(k) - 1.25, k * 0.42, -0.3, 300, 1, k * 62)
    },
  },
  // Hands on his cheeks, and then he scratches his head.
  oops: {
    long: 2.9,
    run(t, s) {
      const shock = t < 1.1
      if (s.now(0.02)) s.hop(4)
      if (shock) s.both(0.94, 0.42, -10, "flat"); else { s.hand(1, 0.92, -0.92 + 0.09 * wave(t, 4.2), -46 + 12 * wave(t, 4.2), "flat"); s.hand(0, -1.3, 0.62, -160, "rest") }
      Object.assign(s, { open: shock ? 1.3 : 1, round: shock ? 1 : 0, sad: shock ? 0.6 : 0.8, smile: shock ? 0 : -0.55, blush: shock ? 0.2 : 1, left: shock ? 0 : -0.5, top: shock ? 0 : 0.25, tilt: shock ? 0 : -8, x: shock ? 0.04 * wave(t, 9) : 0 })
      if (s.now(1.2)) s.flies(DROP, 0.72, -0.62, 0.35, 0.7, 900)
    },
  },
  giggle: {
    long: 1.8,
    run(t, s) {
      const b = abs(wave(t, 3.4))
      s.hand(0, -0.26, 0.5 - 0.05 * b, 26, "flat"); s.hand(1, 0.26, 0.54 - 0.05 * b, -26, "flat")
      Object.assign(s, { low: 1, smile: 1, wide: 0.5, blush: 1, y: -0.08 * b, tilt: 6 * wave(t, 1.7), flat: 0.05 - 0.09 * b })
      for (let i = 0; i < 3; i++) if (s.now(0.08 + i * 0.16)) s.flies(HEART, (i - 1) * 0.6, -0.9, (i - 1) * 0.5, -1, 1100, 0.9 + 0.2 * (i % 2), (i - 1) * 16)
    },
  },
  kiss: {
    long: 2,
    run(t, s) {
      const off = goes(t, 0.5, 0.75)
      s.hand(1, between(0.24, 1.35, off), between(0.5, 0.05, off), between(-20, 58, off), "flat"); s.hand(0, -1.32, 0.62, -160, "rest")
      Object.assign(s, { round: off ? 0 : 0.6, lid: off ? 0 : 1, low: off, smile: off, blush: 1, tilt: 8 * off })
      if (s.now(0.55)) s.flies(HEART, 0.5, 0.2, 1.7, -1.3, 1500, 1.5, 14)
    },
  },
  // He holds it up until somebody hits it.
  five: {
    long: 3.2,
    run(t, s) {
      const on = t < 2.6
      s.hand(1, on ? 1.78 : 1.32, on ? -0.3 + 0.03 * wave(t, 1.5) : 0.62, on ? 10 : 160, on ? "open" : "rest", on ? 1.5 : 1); s.hand(0, -1.32, 0.62, -160, "rest")
      Object.assign(s, { smile: on ? 1 : 0, wide: on ? 0.4 : 0, open: 1.15, left: 0.4, top: -0.15, tilt: -6 })
    },
  },
  held: {
    long: Infinity,
    run(t, s) {
      s.both(1.24 + 0.1 * wave(t, 2.6), -0.66 + 0.16 * wave(t, 2.6), 24, "open")
      Object.assign(s, { open: 1.25, round: 0.8, flat: -0.1, top: -0.3 })
    },
  },
  dizzy: {
    long: 2.4, art: [0, 1, 2].map(() => g(STAR, "data-top")).join(""),
    run(t, s) {
      for (const i of [0, 1, 2]) { const a = t * TAU * 0.8 + (i * TAU) / 3; s.put(i, cos(a) * 1.05, -1.06 + sin(a) * 0.24, t * 90, 0.95 + 0.25 * sin(a)) }
      s.both(1.3, 0.72, 170, "rest")
      Object.assign(s, { left: 0.5 * cos(t * 9), top: 0.45 * sin(t * 9), lid: 0.45, smile: -0.5, tilt: 11 * wave(t, 0.8), x: 0.1 * wave(t, 0.8) })
    },
  },
  sulk: {
    long: 2.6,
    run(t, s) {
      s.hand(0, -0.4, 0.9, 74, "fist"); s.hand(1, 0.4, 0.84, -74, "fist")
      Object.assign(s, { left: -0.85, top: 0.02, lid: 0.42, sad: -0.7, smile: -0.7, blush: 0.5, chew: 0.4, tilt: -4 })
    },
  },
  sleep: {
    long: Infinity,
    run(t, s) {
      s.hand(0, -0.5, 0.86, 78, "flat"); s.hand(1, -0.02, 0.92, -78, "flat")
      Object.assign(s, { lid: 1, top: 0.35, tilt: -11, flat: 0.05 * wave(t, 0.18), round: 0.28 + 0.12 * wave(t, 0.18), blush: 0.4 })
      if (s.now(0.8 + floor(t / 5.6) * 5.6)) for (const i of [0, 1, 2]) setTimeout(() => s.flies(Z, 0.7, -0.75, 1, -1.5, 2600, 1.1 + i * 0.25), i * 800)
    },
  },
}
