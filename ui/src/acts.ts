import type { Shape } from "@/dots"

/**
 * All the mascot does (mascot.ts) as the cat he is; dots.ts has the same for the dot he may be instead. Each thing as a small play: for every moment `t`, in seconds since it began, what he has turned
 * into, where his paws and his tail are and what his face does. What a play does not say is as it is at rest. Everything goes there
 * on springs, so a play may begin or stop at any moment. All is around the middle of him, half of his width is 1, and he stands on 1.
 * noguess and nomiss have this same file.
 */
export interface Stage {
  /** What he is now. It sets his face, his tail and his paws too: what a play says of those it says after that. */
  is(what: Kind): void
  /** His body: where it is, how it leans, in degrees, and how much it is pressed flat. */
  x: number; y: number; tilt: number; flat: number
  /** Where he looks, from -1 to 1. */
  left: number; top: number
  /** His face: its middle, its size, how far his eyes are apart and how it is turned; and how much there is of his whiskers. */
  fx: number; fy: number; face: number; gap: number; turn: number; cat: number
  /** His eyes: how wide they are open, how far the lid is down, and how far they bend up as he laughs. */
  open: number; lid: number; low: number; sad: number
  /** His tail: where it begins and which way, 0 is to the right, how much it curls, how long it is, and how much it wags. */
  tx: number; ty: number; way: number; curl: number; tail: number; wag: number
  /** The left paw is 0. The arm to it begins at the shoulder `sx`, `sy`. */
  paw(i: 0 | 1, x: number, y: number, size?: number, sx?: number, sy?: number): void
  paws(x: number, y: number, size?: number, sx?: number, sy?: number): void
  /** The dot has a mouth, bent up or down, open wide, or round, something in his cheeks, and they get red. */
  smile: number; wide: number; round: number; chew: number; blush: number
  /** And hands: the left one is 0. Its fingers point up, and `a` degrees to the right of that. What it has is so far from it. */
  hand(i: 0 | 1, x: number, y: number, a?: number, how?: Shape, size?: number): void
  both(x: number, y: number, a?: number, how?: Shape, size?: number): void
  held(i: 0 | 1, n: number, x?: number, y?: number, a?: number, size?: number): void
  at(i: 0 | 1): [x: number, y: number]
  /** The nth thing of the play stands there. */
  put(n: number, x: number, y: number, a?: number, size?: number, light?: number): void
  /** The line of the nth thing goes this way. */
  draw(n: number, d: string): void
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
  /** Everything it needs, one group for each, before him: or `data-behind` him, or `data-worn`, which goes with him and is under his paws. */
  art?: string
  /** For how many seconds. */
  long: number
  run(t: number, s: Stage): void
  /** What he may say with it. */
  says?: string[]
}

const { sin, cos, abs, min, max, floor } = Math
export const TAU = Math.PI * 2
/** 0 until `a`, 1 from `b` on, and smooth between. */
export const goes = (t: number, a: number, b: number) => { const x = min(1, max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x) }
export const between = (a: number, b: number, much: number) => a + (b - a) * much
/** The height of what is thrown up and comes down again, `much` of its way done. */
export const arc = (much: number) => 4 * much * (1 - much)
export const wave = (t: number, often: number) => sin(t * TAU * often)

/** One look: its outline, begun at the top and drawn to the right. Then the middle of the face, its size, how far the eyes are apart, and how much of a cat's face it is. Then the tail: where it begins, which way, how much it curls and how long it is. And whether it has paws. */
type Look = [outline: string, face: [x: number, y: number, size: number, gap: number, cat: number], tail: [x: number, y: number, way: number, curl: number, long: number], paws?: 1]
/** Round, with so many points out of it. */
const burst = (n: number, out: number, inside: number) => "M" + Array.from({ length: n * 2 }, (_, i) => { const a = (i / n) * Math.PI, r = i % 2 ? inside : out; return `${(sin(a) * r).toFixed(3)} ${(-cos(a) * r).toFixed(3)}` }).join("L") + "Z"
const round = (r: number, y = 0) => `M0 ${y - r}A${r} ${r} 0 0 1 0 ${y + r}A${r} ${r} 0 0 1 0 ${y - r}Z`
/** What he can turn into. He is a cat first of all, and that is a dot with ears. */
export const LOOKS = {
  cat: ["M0-.408Q.229-.408 .414-.338Q.581-.637 .854-.76Q.933-.514 .924-.179C1.179 .067 1.32 .472 1.179 .736C1.056 .974 .616 1 0 1C-.616 1-1.056 .974-1.179 .736C-1.32 .472-1.179 .067-.924-.179Q-.933-.514-.854-.76Q-.581-.637-.414-.338Q-.229-.408 0-.408Z", [0, 0.16, 1, 1, 1], [0.95, 0.79, 4, -112, 1.4], 1],
  dot: [round(1), [0, 0, 0.92, 0.9, 0], [0.7, 0.7, 40, 0, 0]],
  small: [round(0.56, 0.44), [0, 0.4, 0.74, 0.8, 0], [0.3, 0.7, 40, 0, 0]],
  /** A mouse as any computer has it, with no face, and its tip where he is. */
  mouse: ["M0 0L.51 .51H.28L.457 .84L.345 .9L.16 .555L0 .71Z", [0.15, 0.4, 0, 1, 0], [0.2, 0.4, 62, 0, 0]],
  heart: ["M0-.5C.2-1.16 1.34-1.12 1.26-.2C1.18 .5 .46 .8 0 1.1C-.46 .8-1.18 .5-1.26-.2C-1.34-1.12-.2-1.16 0-.5Z", [0, 0, 1, 1, 0], [0.5, 0.7, 20, -150, 0]],
  tick: ["M.8-.98Q.92-1.06 1.04-.94L1.2-.76Q1.28-.64 1.2-.52L.12 .92Q0 1.06-.14 .94L-1.06 .18Q-1.18 .06-1.08-.06L-.88-.3Q-.76-.42-.62-.32L-.08 .1Z", [0, 0.44, 0.76, 0.7, 0], [0.1, 0.8, 40, 0, 0]],
  puff: [burst(15, 1.42, 1.08), [0, 0, 1.05, 1, 1], [0.8, -0.5, -70, 20, 1.5]],
  sun: [burst(10, 1.34, 1), [0, 0, 0.95, 1, 0], [0.7, 0.7, 40, 0, 0]],
  moon: ["M.2-1.02C1 -.86 1.24-.1 1.02 .4C.78 1.02 .06 1.18-.5 .92Q-.84 .74-.98 .42Q-1-.2-.9 .32C-.3 .52 .3 .3 .42-.14C.52-.5 .36-.8 .16-.94Q.1-1.02 .2-1.02Z", [0.5, 0.42, 0.74, 0.7, 0], [0.7, 0.7, 40, 0, 0]],
  puddle: ["M0 .42C.5 .3 .9 .6 1.34 .7C1.8 .78 1.8 1 1.44 1C1 1-1 1-1.44 1C-1.84 1-1.78 .8-1.36 .72C-.9 .62-.5 .36 0 .42Z", [0, 0.68, 0.8, 1, 0.9], [1.3, 0.84, -10, -60, 0.5]],
  loaf: ["M-.546-.144Q-.352-.197-.264-.179Q-.106-.426 .088-.496Q.158-.285 .141-.056C.704-.267 1.426 .12 1.426 .648C1.426 .956 1.144 1 .792 1C.352 1-.528 1-.88 1C-1.32 1-1.514 .824-1.461 .472C-1.426 .208-1.302 .032-1.179-.038Q-1.197-.32-1.126-.531Q-.915-.426-.774-.162Q-.669-.153-.546-.144Z", [-0.6, 0.42, 0.9, 0.82, 1], [1.1, 0.86, 180, 20, 1.2]],
  back: ["M-.836-.426Q-.634-.549-.44-.575Q-.546-.778-.528-.989Q-.229-.936-.053-.637C.792-.619 1.426-.144 1.408 .331C1.39 .824 .757 1.035 .088 1.018C-.792 1-1.426 .472-1.408-.056Q-1.408-.426-1.32-.672Q-1.021-.637-.836-.426Z", [-0.62, -0.16, 0.86, 0.94, 1], [1.2, 0.5, 40, 80, 1.1], 1],
  long: ["M0-1.05Q.2-1.05 .36-.98Q.5-1.24 .76-1.36Q.84-1.1 .82-.8C.94-.6 .9-.34 .78-.2C1 .5 1.16 1.3 .94 1.76C.82 2 .6 2.02 .5 1.86Q.42 1.72 0 1.72Q-.42 1.72-.5 1.86C-.6 2.02-.82 2-.94 1.76C-1.16 1.3-1 .5-.78-.2C-.9-.34-.94-.6-.82-.8Q-.84-1.1-.76-1.36Q-.5-1.24-.36-.98Q-.2-1.05 0-1.05Z", [0, -0.52, 0.9, 0.86, 0.9], [0, 1.6, 84, 50, 1.1], 1],
} satisfies Record<string, Look>
export type Kind = keyof typeof LOOKS

/** What he is made of, and the line on it. What is his is of the same. */
export const INK = "var(--ink)", LINE = "var(--line)"
export const g = (inside: string, where = "") => `<g ${where}>${inside}</g>`
export const line = (d: string, color = LINE, wide = 0.07) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}"/>`
export const flat = (d: string, color: string) => `<path d="${d}" fill="${color}" stroke="none"/>`
export const shape = (d: string, color = INK) => `<path d="${d}" fill="${color}"/>`
export const ball = (r: number, color = INK, more = "") => `<circle r="${r}" fill="${color}" ${more}/>`
export const RED = "#ef5350", BLUE = "#4a90f0", VIOLET = "#8b6cf6", PINK = "#f26fb0", GREEN = "#3bb273", ORANGE = "#f59e2f", GREY = "#a6a19a"

export const HEART = shape("M0 .26C-.34 0-.3-.26-.12-.26Q-.02-.26 0-.14Q.02-.26 .12-.26C.3-.26 .34 0 0 .26Z", RED)
export const STAR = shape("M0-.24L.07-.08L.24-.07L.11 .05L.15 .22L0 .13L-.15 .22L-.11 .05L-.24-.07L-.07-.08Z", "#ffd84d")
export const DROP = shape("M0-.17Q.15 .03 .1 .12A.12 .12 0 0 1-.1 .12Q-.15 .03 0-.17Z", "#7cc7f5")
export const Z = flat("M-.16-.18H.16V-.08L-.04 .09H.17V.19H-.17V.09L.03-.08H-.16Z", GREY)
const ASKS = line("M-.17-.17A.18 .18 0 1 1 .09 .01Q0 .07 0 .17", INK, 0.13) + `<circle cy=".38" r=".085" fill="${INK}" stroke="none"/>`
export const LEAF = "M0 0C-.24-.16-.18-.44 0-.57C.18-.44 .24-.16 0 0Z", petal = (i: number) => flat(LEAF, [VIOLET, PINK, BLUE, ORANGE, GREEN, RED][i % 6])
/** Each so often a small question mark flies off, over there. */
export const asks = (t: number, s: Stage, each: number, x: number) => { if (s.now(floor(t / each) * each + 0.35)) s.flies(ASKS, x, -1.15, x * 0.4, -0.75, 1900, 1, x * 12) }
/** Short lines around where something was hit. */
export const SPARKS = (s: Stage, x: number, y: number) => { for (const a of [-60, 0, 60]) s.flies(line("M0-.1V.1", ORANGE, 0.09), x + sin((a * TAU) / 360) * 0.3, y - cos((a * TAU) / 360) * 0.3, sin((a * TAU) / 360) * 0.4, -cos((a * TAU) / 360) * 0.4, 320, 1, a) }

/** What he does all by himself, one thing after the other. */
export const ACTS: Record<string, Act> = {
  // On his back, with the ball between his paws. Up it goes, and he has it again.
  ball: {
    long: 7.4, says: ["Mine"],
    art: g(ball(0.54) + line("M-.44-.3Q0 .06 .44-.3M-.44 .3Q0-.06 .44 .3"), "data-worn"),
    run(t, s) {
      if (t > 6.7) return
      s.is("back")
      const p = (t % 2.6) / 2.6, up = arc(goes(p, 0.5, 0.52) ? min(1, (p - 0.5) / 0.36) : 0), kick = goes(p, 0.42, 0.5) - goes(p, 0.52, 0.66)
      Object.assign(s, { turn: -31, tilt: 7 * wave(t, 0.38), wag: 14, left: 0.5, top: 0.3 - 1.1 * up, low: p > 0.9 || p < 0.15 ? 1 : 0 })
      s.paw(0, -0.14 - 0.04 * wave(t, 1.6), 0.02 - 0.3 * kick, 1, -0.5, 0.34); s.paw(1, 0.5, 0.42 + 0.04 * wave(t, 1.6) - 0.4 * kick, 1, 0.42, 0.86)
      s.put(0, 0.36, -0.1 - 1.9 * up, 40 * wave(t, 0.38) + 360 * goes(p, 0.5, 0.86), goes(t, 0.1, 0.4))
    },
  },
  // A paw is licked, and goes over his ear.
  wash: {
    long: 5.6,
    run(t, s) {
      const p = t % 1.8, up = goes(t, 0.1, 0.4) * (1 - goes(t, 5.1, 5.5)), rub = goes(p, 0.9, 1.15) - goes(p, 1.6, 1.8), lick = p < 0.9
      s.paw(1, between(0.32, between(0.12, 0.74, rub), up), between(0.88, between(0.5 + 0.06 * wave(t, 3), -0.42 + 0.2 * wave(t, 2.2), rub), up), 1, 0.62, 0.66)
      Object.assign(s, { tilt: -4 + 12 * rub * up, lid: up * (rub > 0.3 ? 1 : 0.55), left: 0.25 * up, top: 0.45 * up * (lick ? 1 : 0), wag: 5 })
    },
  },
  // Round and round after his own tail.
  chase: {
    long: 5, says: ["Almost", "Whose is that"],
    run(t, s) {
      const runs = goes(t, 0.9, 1.4) * (1 - goes(t, 3.4, 3.9))
      if (t < 0.9 || t > 3.9) { Object.assign(s, { left: t < 0.9 ? 0.9 : 0.5 * cos(t * 9), top: t < 0.9 ? 0.4 : 0.4 * sin(t * 9), open: 1.1, wag: 20, tilt: t > 3.9 ? 8 * wave(t, 1.2) : 6 }); return }
      s.is("dot")
      Object.assign(s, { tilt: 360 * 1.7 * (t - 0.9), left: 0.8, top: 0.2, cat: 1, face: 0.92, tx: 0.9, ty: 0.1, way: 60, curl: 110, tail: 1.5 * runs, y: -0.1 * abs(wave(t, 2.6)) })
    },
  },
  // It fits.
  box: {
    long: 7, says: ["I fit"],
    art: g(shape("M-1.42 0H1.42L1.32 .74H-1.32Z") + shape("M-1.42 0L-1.74 .3L-1.48 .38L-1.37 .18ZM1.42 0L1.74 .3L1.48 .38L1.37 .18Z") + line("M-.3 .4H.3")),
    run(t, s) {
      const come = goes(t, 0, 0.35), out = goes(t, 6.2, 6.6), under = goes(t, 0.7, 1) - goes(t, 2.2, 2.45), again = goes(t, 4.2, 4.4) - goes(t, 5, 5.2), hides = max(under, again)
      s.put(0, 0, between(-1.6, 0.34, come), 0, come * (1 - out))
      if (s.now(0.35)) s.hop(3)
      Object.assign(s, { y: out ? 0 : 0.92 * hides, tail: out ? 1.35 : 0, open: hides > 0.5 ? 1 : 1.1, left: t > 2.6 && t < 4 ? 0.7 * wave(t, 0.45) : 0, low: t > 5.2 ? 1 : 0 })
      if (!out) s.paws(0.62, between(0.32, 1.4, hides), 1, 0.62, between(0.5, 1.5, hides))
    },
  },
  // He looks at you, and pushes it over the edge.
  cup: {
    long: 6.4, says: ["Not me", "It fell"],
    art: g(line("M.2-.12H.3A.13 .13 0 0 1 .3 .14H.2", INK, 0.1) + shape("M-.26-.3H.26V.12Q.26 .3 .08 .3H-.08Q-.26 .3-.26 .12Z")),
    run(t, s) {
      const taps = [1, 1.8, 2.6].map((at) => goes(t, at, at + 0.16)), push = [1, 1.8, 2.6].reduce((sum, at) => sum + goes(t, at, at + 0.12) - goes(t, at + 0.2, at + 0.45), 0), gone = max(0, t - 2.72)
      s.paw(0, between(-0.32, -1.5, push), between(0.88, 0.62, push), 1, -0.88, 0.6)
      s.put(0, -1.8 - 0.12 * (taps[0] + taps[1]) - 0.3 * taps[2] - gone * 0.7, 0.7 - 0.6 * arc(min(1, gone * 3)) * (gone ? 0.4 : 0) + 6 * gone * gone, -gone * 260, goes(t, 0.1, 0.35) * (1 - goes(t, 3.4, 3.6)))
      const you = t % 0.8 > 0.4 && t < 2.6 || t > 3.6
      Object.assign(s, { left: you ? 0 : -0.8, top: gone && t < 3.6 ? 0.7 : 0.1, lid: you ? 0.35 : 0, wag: 12, low: t > 5 ? 1 : 0, tilt: -5 * push })
    },
  },
  stretch: {
    long: 3.6,
    run(t, s) {
      const on = goes(t, 0.1, 0.8) - goes(t, 2.4, 2.8)
      s.paws(between(0.32, 0.95, on), between(0.88, 0.86, on), 1, 0.5, 0.6)
      Object.assign(s, { flat: 0.34 * on, lid: on, way: between(8, -60, on), curl: between(-170, 40, on), wag: 6 })
    },
  },
  // Cats are liquid.
  melts: {
    long: 5.4, says: ["Blub", "I am soup"],
    run(t, s) {
      if (t < 0.5) { Object.assign(s, { lid: 0.6, flat: 0.12 }); return }
      if (t > 4.2) { if (s.now(4.22)) s.hop(6); Object.assign(s, { }); return }
      s.is("puddle")
      Object.assign(s, { lid: t < 2.2 ? 0.9 : 0.1, left: t > 2.2 ? 0.7 * wave(t, 0.5) : 0, top: -0.2, x: 0.12 * wave(t, 0.4) })
    },
  },
  // The red dot. He never gets it.
  laser: {
    long: 6.6, says: ["Got it", "Where"],
    art: g(ball(0.12, "#ff2d2d", 'stroke="none"') + ball(0.24, "#ff2d2d", 'stroke="none" opacity=".25"')),
    run(t, s) {
      const n = floor(t / 1.1), p = (t % 1.1) / 1.1, at = (i: number): [number, number] => [[-1.7, 0.8], [1.6, 0.4], [-1.75, 0], [1.7, 0.86], [0.2, 0.86], [-1.8, 0.6], [2.8, 0.9]][min(6, i)] as [number, number], a = at(n), b = at(n + 1), go = goes(p, 0.72, 0.95), x = between(a[0], b[0], go) + 0.04 * wave(t, 5), y = between(a[1], b[1], go), hit = goes(p, 0.5, 0.6) - goes(p, 0.85, 1), i = a[0] < 0 ? 0 : 1
      s.put(0, x, y, 0, t > 6.2 ? 0 : 1)
      if (t < 5.5) s.paw(i, between(i ? 0.32 : -0.32, a[0] * 0.86, hit), between(0.88, a[1], hit), 1.05, i ? 0.86 : -0.86, 0.55)
      if (t < 5.5 && s.now(n * 1.1 + 0.66)) SPARKS(s, a[0] * 0.9, a[1])
      Object.assign(s, { left: x * 0.6, top: y * 0.6, open: 1.15, wag: 16, tilt: 5 * x * hit, flat: p > 0.3 && p < 0.5 ? 0.12 : 0 })
    },
  },
  // All the things he can be.
  turns: {
    long: 4.4, says: ["Ta-da"],
    run(t, s) {
      const n = floor(t / 1.1), kind = (["dot", "heart", "sun", "cat"] as const)[min(3, n)]
      s.is(kind)
      if (n && s.now(n * 1.1)) s.hop(3.4)
      Object.assign(s, { left: 0, low: kind === "heart" ? 1 : 0 })
      if (kind === "cat") Object.assign(s, { wag: 12, low: 1 })
    },
  },
  yawn: {
    long: 3.4,
    run(t, s) {
      const up = goes(t, 0.4, 1) - goes(t, 2.1, 2.5)
      if (t < 2.5) s.is("moon")
      Object.assign(s, { lid: t < 2.5 ? 0.35 + 0.65 * up : 0.3, tilt: -8 * up })
      if (s.now(1.2)) s.flies(Z, 1, -0.7, 0.7, -1.1, 1600, 1)
    },
  },
  peek: {
    long: 3.8, says: ["Boo"],
    run(t, s) {
      const hides = t < 1.1
      if (!hides && t < 3) s.is("sun")
      if (hides) { s.paws(0.36, 0.12, 1.2, 0.62, 0.7); s.flat = 0.08 }
      Object.assign(s, { lid: hides ? 1 : 0, low: t > 2 ? 1 : 0, tilt: hides ? 0 : 20 * wave(t, 0.5) })
      if (s.now(1.1)) s.hop(5)
    },
  },
}

const other = g(`<circle data-other="" r=".5"/>`)
const book = shape("M0 .1Q-.45-.14-.92-.04V.64Q-.45 .52 0 .76Q.45 .52 .92 .64V-.04Q.45-.14 0 .1Z") + line("M0 .12V.74M-.7 .16Q-.45 .1-.2 .24M-.7 .36Q-.45 .3-.2 .44M.7 .16Q.45 .1 .2 .24M.7 .36Q.45 .3 .2 .44")
/** What he does as long as the AI does something. */
export const DOES: Record<"think" | "search" | "read" | "write" | "ask", Act> = {
  // The three dots of someone who is about to say something.
  think: {
    long: Infinity, art: other + other,
    run(t, s) {
      const up = (i: number) => max(0, wave(t - i * 0.17, 0.8)) ** 2 * 0.55
      s.is("small")
      s.put(0, -1.3, 0.5 - up(0), 0, 0.8 * goes(t, 0.1, 0.35)); s.put(1, 1.3, 0.5 - up(2), 0, 0.8 * goes(t, 0.2, 0.45))
      Object.assign(s, { y: -up(1), left: [-0.8, 0.8, 0.1][floor(t / 1.25) % 3], top: -0.35 })
    },
  },
  // A magnifying glass: his eye is the glass, and his tail the handle.
  search: {
    long: Infinity, art: g(`<circle r=".74" fill="none"/>`, "data-worn"),
    run(t, s) {
      const n = floor(t / 1.2) % 5
      s.is("dot")
      s.put(0, 0, 0)
      Object.assign(s, { face: 2, gap: 0, left: [-0.6, 0.2, 0.6, -0.2, 0][n], top: [0.3, -0.7, 0.2, 0.7, -0.2][n], tx: 0.68, ty: 0.68, way: 45, curl: 0, tail: 1, x: -0.3 + 0.24 * wave(t, 0.28), y: -0.42 + 0.14 * wave(t, 0.56), tilt: 7 * wave(t, 0.28), open: 0.94 })
    },
  },
  read: {
    long: Infinity, art: g(book) + g(shape("M0 .1Q.45-.14 .92-.04V.64Q.45 .52 0 .76Z")),
    run(t, s) {
      const p = t % 4.2, line = (t % 1.4) / 1.4, turn = goes(p, 3, 3.6), c = cos(turn * Math.PI)
      s.put(0, 0, 0.5)
      s.draw(1, `M0 .1Q${0.45 * c}-.2 ${0.92 * c}-.04V.64Q${0.45 * c} .4 0 .76Z`); s.put(1, 0, 0.5, 0, turn > 0 && turn < 1 ? 1 : 0)
      s.paw(0, -0.98, 0.98, 1, -0.8, 0.8); s.paw(1, turn > 0 && turn < 1 ? between(0.9, -0.6, turn) : 0.98, 0.98 - 0.4 * arc(turn), 1, 0.8, 0.8)
      Object.assign(s, { left: -0.55 + 1.1 * line, top: 0.3, y: -0.3, wag: 5 })
    },
  },
  // Both paws on the keys, one after the other; now and then he looks up at what came of it.
  write: {
    long: Infinity, art: g(shape("M-.84 .78H.84Q.93 .78 .95 .86L1.04 1.18Q1.06 1.28 .95 1.28H-.95Q-1.06 1.28-1.04 1.18L-.95 .86Q-.93 .78-.84 .78Z") + `<path d="M-.74 .92H.76M-.82 1.13H.86" fill="none" stroke="${LINE}" stroke-width=".1" stroke-dasharray=".12 .15"/>`, "data-worn"),
    run(t, s) {
      const p = t % 3.6, looks = p > 2.9, key = (i: number) => looks ? 0.3 : max(0, wave(t + i * 0.14, 3.6))
      s.put(0, 0, 0)
      for (const i of [0, 1] as const) s.paw(i, (i ? 0.46 : -0.46) + 0.18 * wave(t + i * 0.4, 0.9), 1.02 - 0.42 * key(i), 1, i ? 0.62 : -0.62, 0.62)
      Object.assign(s, { y: -0.3, fy: 0.08, left: looks ? 0 : 0.45 * wave(t, 0.45), top: looks ? -0.5 : 0.6, open: looks ? 1.1 : 0.95, wag: 6 })
    },
  },
  // His head to one side, then to the other: he waits to hear.
  ask: {
    long: Infinity,
    run(t, s) {
      const each = 2.8, side = floor(t / each) % 2 ? -1 : 1
      Object.assign(s, { tilt: 11 * side, left: 0.12 * side, top: -0.15, open: 1.15, wag: 7 })
      asks(t, s, each, 0.55 * side + 0.35)
    },
  },
}

/** What he does because of something. */
export const REACTS: Record<"hello" | "points" | "pull" | "push" | "glad" | "clap" | "oops" | "giggle" | "kiss" | "five" | "held" | "falls" | "dizzy" | "sulk" | "sleep", Act> = {
  hello: {
    long: 1.9,
    run(t, s) {
      const on = goes(t, 0.05, 0.2) * (1 - goes(t, 1.6, 1.8)), a = wave(t, 2.8)
      if (on > 0.1) s.paw(0, -1.42 - 0.22 * a, -0.2 - 0.08 * abs(a), 1.05, -0.96, 0.36)
      Object.assign(s, { tilt: 7 - 1.5 * a, open: 1.05, wag: 18 })
    },
  },
  // He has gone there as a mouse, his name on it (mascot.ts), and clicks.
  points: {
    long: 2.7,
    run(t, s) {
      s.is("mouse")
      s.flat = 0.1 * (goes(t, 0.2, 0.28) - goes(t, 0.32, 0.42))
      if (s.now(0.28)) SPARKS(s, 0, 0)
    },
  },
  glad: {
    long: 2.6,
    run(t, s) {
      if (s.now(0.12)) { s.hop(7.4); for (let i = 0; i < 9; i++) s.flies(petal(i), 0, -0.6, sin((i - 4) * 0.36) * 2.1, -cos((i - 4) * 0.36) * 1.9 - (i % 2) * 0.35, 950, 0.7, (i - 4) * 40) }
      const heart = t > 0.9 && t < 2.2
      if (heart) s.is("heart"); else if (t < 0.9) s.paws(1.4 + 0.08 * wave(t, 5), -0.24, 1, 0.96, 0.36)
      if (t < 0.9) Object.assign(s, { way: 14, curl: -30 })
      Object.assign(s, { low: 1, flat: t < 0.12 ? 0.22 : heart ? 0.07 * wave(t, 1.9) : 0, tilt: heart ? 5 * wave(t, 0.95) : 0, wag: 20 })
    },
  },
  // What is before him opens: his paws go up to its edge and pull.
  pull: {
    long: 1.7,
    run(t, s) {
      const [x] = s.goal, far = 1.36, y = -0.3, down = goes(t, 0.3, 0.42) * 0.7
      if (t < 0.66) {
        s.paw(0, x - far, y - 0.1 + down, 1, -0.9, 0.3); s.paw(1, x + far, y - 0.1 + down, 1, 0.9, 0.3)
        Object.assign(s, { top: -1, low: 0.25 * goes(t, 0.1, 0.3), flat: 0.14 * goes(t, 0.28, 0.38) })
      } else {
        s.paws(1.4 + 0.08 * wave(t, 2.4), -0.2, 1, 0.96, 0.36)
        if (s.now(0.68)) s.hop(6)
        Object.assign(s, { way: 14, curl: -30, top: -0.8, wag: 18 })
      }
    },
  },
  // And shuts again: he pushes it, and pats it twice.
  push: {
    long: 1.1,
    run(t, s) {
      const [x] = s.goal, far = 1.36, y = -0.3, pat = t > 0.5 ? abs(sin((t - 0.5) * TAU * 2.2)) : 0, up = y + 0.4 - 0.6 * goes(t, 0.2, 0.4) - 0.4 * pat
      s.paw(0, x - far, up, 1, -0.9, 0.3); s.paw(1, x + far, up, 1, 0.9, 0.3)
      Object.assign(s, { top: -1, low: 0.8 * goes(t, 0.45, 0.6) })
    },
  },
  // Done: that is what he looks like.
  clap: {
    long: 1.8,
    run(t, s) {
      if (t < 1.4) s.is("tick")
      if (s.now(0.1)) s.hop(5)
      if (s.now(0.36)) SPARKS(s, 0, -1.1)
      Object.assign(s, { low: t > 0.7 ? 1 : 0, tilt: t < 1.4 ? 5 * wave(t, 1.4) : 0, wag: 18 })
    },
  },
  // All his hair on end.
  oops: {
    long: 2.8,
    run(t, s) {
      const shock = t < 1
      if (s.now(0.02)) s.hop(6)
      if (shock) s.is("puff")
      Object.assign(s, { open: shock ? 1.3 : 1, sad: shock ? 0 : 0.8, left: shock ? 0 : -0.6, top: shock ? 0 : 0.05, tilt: shock ? 0 : -7, x: shock ? 0.05 * wave(t, 9) : 0, wag: shock ? 0 : 8 })
      if (s.now(1.1)) s.flies(DROP, 0.8, -0.7, 0.35, 0.7, 900)
    },
  },
  // Petted: he purrs.
  giggle: {
    long: 1.9,
    run(t, s) {
      Object.assign(s, { low: 1, x: 0.02 * wave(t, 11), tilt: 9 * wave(t, 0.8), flat: 0.1 + 0.03 * wave(t, 3), wag: 14 })
      for (let i = 0; i < 3; i++) if (s.now(0.08 + i * 0.2)) s.flies(HEART, (i - 1) * 0.6, -1.1, (i - 1) * 0.5, -1, 1100, 0.9 + 0.2 * (i % 2), (i - 1) * 16)
    },
  },
  // The slow blink of a cat that likes you.
  kiss: {
    long: 2.2,
    run(t, s) {
      const shuts = goes(t, 0.1, 0.5) - goes(t, 1.1, 1.5)
      Object.assign(s, { lid: shuts, tilt: 8 * goes(t, 0.4, 0.8), wag: 6 })
      if (s.now(0.7)) s.flies(HEART, 0.4, -0.2, 1.5, -1.5, 1500, 1.5, 14)
    },
  },
  // He holds it up until somebody hits it.
  five: {
    long: 3.2,
    run(t, s) {
      const on = t < 2.6
      if (on) s.paw(0, -1.46, -0.22 + 0.04 * wave(t, 1.5), 1.2, -0.94, 0.36)
      Object.assign(s, { open: 1.12, left: -0.4, top: -0.2, tilt: 6, wag: 14 })
    },
  },
  // By the neck a cat is long, and keeps still.
  held: {
    long: Infinity,
    run(t, s) {
      s.is("long")
      s.paws(0.52, 0.72, 1, 0.6, 0.12)
      Object.assign(s, { open: t % 3.4 > 3.3 ? 0.06 : 1.1, top: -0.2, wag: 3 })
    },
  },
  falls: {
    long: Infinity,
    run(_, s) {
      s.is("dot")
      Object.assign(s, { cat: 1, face: 0.95, open: 1.25 })
    },
  },
  dizzy: {
    long: 2.4, art: [0, 1, 2].map(() => g(STAR)).join(""),
    run(t, s) {
      for (const i of [0, 1, 2]) { const a = t * TAU * 0.8 + (i * TAU) / 3; s.put(i, cos(a) * 1.1, -1.24 + sin(a) * 0.24, t * 90, 0.95 + 0.25 * sin(a)) }
      Object.assign(s, { left: 0.9 * cos(t * 9), top: 0.8 * sin(t * 9), lid: 0.2, tilt: 11 * wave(t, 0.8), x: 0.1 * wave(t, 0.8) })
    },
  },
  // He looks away, and his tail says what he thinks of it.
  sulk: {
    long: 2.6,
    run(t, s) { Object.assign(s, { left: -1, top: -0.15, lid: 0.45, sad: -0.7, tilt: -4, wag: t % 1 < 0.4 ? 26 : 0 }) },
  },
  sleep: {
    long: Infinity,
    run(t, s) {
      s.is("loaf")
      Object.assign(s, { lid: 1, top: 0.3, flat: 0.04 * wave(t, 0.18) })
      if (s.now(0.8 + floor(t / 5.6) * 5.6)) for (const i of [0, 1, 2]) setTimeout(() => s.flies(Z, 0.1, -0.8, 1, -1.5, 2600, 1.1 + i * 0.25), i * 800)
    },
  },
}
