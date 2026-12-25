import { readPrefs, type Sounds } from "@/prefs"

/**
 * What the page sounds like. All of it is made here, so there is no file to fetch, and in one scale, so that nothing is out of
 * tune with what was heard before it. What opens goes up and closes with the same sound backwards, and what is pulled, picked or
 * done one after the other climbs. One press makes one sound, whatever happens at it. After procedural-sounds (THIRD-PARTY.md).
 * noguess and nomiss have this same file.
 */
interface Layer {
  /** A wave, or air: noise, which has only the height of what it goes through. */
  of: OscillatorType | "air"
  loud: number
  in?: number
  out: number
  /** So many times as high as the note. */
  x?: number
  /** Another wave shakes it, so many times as high as the note and that far: metal rings like this. */
  shakes?: [x: number, far: number]
  /** The filter it goes through, so many times as high as the note, and how narrow. */
  through?: [BiquadFilterType, x: number, narrow?: number]
  /** The way its height takes, in half tones from the note, and when it is there. */
  slides?: [half: number, at: number][]
}
type Struck = "note" | "tick" | "up" | "down" | "pop" | "slap"

const slides = (of: OscillatorType, loud: number): Pick<Record<Struck, Layer[]>, "up" | "down" | "pop"> => ({
  up: [{ of, loud, in: 0.002, out: 0.13, slides: [[-10, 0], [0, 0.1]] }],
  down: [{ of, loud, in: 0.002, out: 0.13, slides: [[0, 0], [-10, 0.1]] }],
  pop: [{ of, loud, out: 0.26, shakes: [1.4, 0.1], slides: [[14, 0], [0, 0.065]] }],
})
/** What each kit is made of: small metal bars, a thumb piano, an old game, and wood. */
const KITS: Record<Sounds, Record<Struck, Layer[]>> = {
  classic: {
    note: [{ of: "sine", loud: 0.14, out: 0.6, shakes: [4, 0.08] }, { of: "sine", loud: 0.04, in: 0.002, out: 0.38, x: 2 }],
    tick: [{ of: "air", loud: 0.4, out: 0.011, through: ["bandpass", 5, 1.6] }, { of: "sine", loud: 0.05, out: 0.03, x: 2 }],
    // Two hands: the snap of the skin, the air between them, and the weight behind it.
    slap: [{ of: "air", loud: 1.1, out: 0.13, through: ["bandpass", 2.8, 0.8] }, { of: "air", loud: 0.35, out: 0.02, through: ["highpass", 8] }, { of: "sine", loud: 0.3, out: 0.08, x: 0.42, slides: [[0, 0], [-12, 0.05]] }],
    ...slides("sine", 0.15),
  },
  soft: {
    note: [{ of: "triangle", loud: 0.17, in: 0.005, out: 0.55, x: 0.75, shakes: [1.5, 0.04], through: ["lowpass", 2] }],
    tick: [{ of: "air", loud: 0.3, in: 0.002, out: 0.02, through: ["bandpass", 2.6, 1] }, { of: "triangle", loud: 0.05, out: 0.035 }],
    slap: [{ of: "air", loud: 1, in: 0.002, out: 0.12, through: ["bandpass", 1.6, 0.8] }, { of: "sine", loud: 0.3, out: 0.1, x: 0.33, slides: [[0, 0], [-10, 0.06]] }],
    ...slides("sine", 0.13),
  },
  retro: {
    note: [{ of: "square", loud: 0.1, out: 0.24, through: ["lowpass", 5] }],
    tick: [{ of: "square", loud: 0.1, out: 0.016, x: 1.5 }],
    slap: [{ of: "air", loud: 0.6, out: 0.09, through: ["bandpass", 4, 0.5] }, { of: "square", loud: 0.12, out: 0.05, x: 0.5, slides: [[0, 0], [-14, 0.05]] }],
    ...slides("square", 0.08),
  },
  wood: {
    note: [{ of: "triangle", loud: 0.24, out: 0.2, through: ["lowpass", 3] }, { of: "sine", loud: 0.05, out: 0.07, x: 4 }],
    tick: [{ of: "air", loud: 0.12, out: 0.01, through: ["bandpass", 4, 1.2] }, { of: "triangle", loud: 0.1, out: 0.03, x: 1.3, through: ["lowpass", 2.6] }],
    slap: [{ of: "air", loud: 0.85, out: 0.06, through: ["bandpass", 2.3, 1.4] }, { of: "triangle", loud: 0.35, out: 0.07, x: 0.9, through: ["lowpass", 3] }],
    ...slides("triangle", 0.17),
  },
}

/** Half tones from the C in the middle of all this to the nth note of its scale, which has no two notes that quarrel. */
const climb = (n: number) => 12 * Math.floor(n / 5) + [0, 2, 4, 7, 9][((n % 5) + 5) % 5]
type Strike = [what: Struck, half: number, at?: number, loud?: number, long?: number]
/** What can be heard, and how it goes. Of all that happens at the same moment only the last in this list sounds. `n` is how far along it is. */
const SOUNDS = {
  /** A notch in the way of what is pulled, from 0 to 12. */
  tick: (n) => [["tick", n]],
  /** Something is touched on the way past. */
  pluck: (n) => [["note", climb(n), 0, 0.35, 0.6]],
  /** A high five: two hands that do not meet quite at once, and he is glad. */
  five: () => [["slap", 0, 0, 0.45], ["slap", 1, 0.012], ["note", climb(3), 0.11, 0.45, 0.5], ["note", climb(5), 0.18, 0.55, 0.8]],
  tap: () => [["tick", 0, 0, 0.5], ["note", climb(-2), 0, 0.75, 0.35]],
  up: () => [["up", 7]],
  down: () => [["down", 7]],
  on: () => [["note", climb(-2), 0, 0.7, 0.3], ["note", climb(0), 0.05, 0.8, 0.5]],
  off: () => [["note", climb(0), 0, 0.7, 0.3], ["note", climb(-2), 0.05, 0.8, 0.5]],
  /** One of a few, the nth of them. */
  pick: (n) => [["tick", 0, 0, 0.4], ["note", climb(Math.min(n, 8) - 1), 0, 0.75, 0.45]],
  /** The rest of that way at once, from notch n on. */
  run: (n) => Array.from({ length: 12 - n }, (_, i) => ["tick", n + i, i * 0.034]),
  /** A cable tie is pulled tight, and is cut. */
  tie: () => [...[0, 3, 6, 9, 12].map((half, i): Strike => ["tick", half, i * 0.016, 0.7]), ["note", climb(-5), 0.09, 0.8, 0.3]],
  untie: () => [["note", climb(-5), 0, 0.8, 0.3], ...[12, 8, 4].map((half, i): Strike => ["tick", half, 0.05 + i * 0.016, 0.7])],
  /** The nth thing the AI is at. */
  step: (n) => [["note", climb(Math.min(n, 11) - 4), 0, 0.45, 0.7]],
  right: () => [["pop", climb(2)]],
  go: () => [["note", climb(0), 0, 0.9, 0.5], ["note", climb(3), 0.07, 1, 0.9]],
  asks: () => [["note", climb(1)], ["note", climb(4), 0.13, 1, 1.3], ["note", climb(4), 0.33, 0.18]],
  done: () => [["note", climb(0), 0, 0.9], ["note", climb(2), 0.08, 0.9], ["note", climb(3), 0.16, 0.9], ["note", climb(5), 0.24, 1, 1.3], ["note", climb(5), 0.44, 0.18]],
  /** A third that does not belong to the scale, going down. */
  failed: () => [["note", -9, 0, 1, 0.6], ["note", -12, 0.17]],
} satisfies Record<string, (n: number) => Strike[]>
export type Sound = keyof typeof SOUNDS
const RANK = Object.keys(SOUNDS)

let audio: AudioContext | undefined, air: AudioBuffer | undefined, next: { what: Sound; n: number } | undefined, rest: ReturnType<typeof setTimeout> | undefined
/** A browser plays nothing before the person has touched the page. */
const wake = () => { if (readPrefs().hand || readPrefs().alerts !== "none") void (audio ??= new AudioContext()).resume() }
addEventListener("pointerdown", wake, true)
addEventListener("keydown", wake, true)

/** Plays what goes with something the hand does here, where the person wants that. With `anyway` it is what they asked to hear. */
export function play(what: Sound, n = 0, anyway = false) {
  if (!anyway && !(readPrefs().hand && navigator.userActivation.hasBeenActive && document.hasFocus())) return
  // What comes of a press is there with the next picture, however slow the computer is. A page nobody sees draws none.
  const now = () => setTimeout(() => { const { what, n } = next!; next = undefined; void sound(SOUNDS[what](n)) }, 12)
  if (!next) if (document.hidden) now(); else requestAnimationFrame(now)
  if (!next || RANK.indexOf(what) >= RANK.indexOf(next.what)) next = { what, n }
}

/** What the one before is heard through, how many there were in the last moments, and when that was counted. */
let one: GainNode | undefined, many = 0, counted = 0
async function sound(strikes: Strike[]) {
  const asked = Date.now(), ctx = audio ??= new AudioContext()
  clearTimeout(rest)
  await ctx.resume()
  // Nothing runs on for a page that is only read.
  rest = setTimeout(() => void ctx.suspend(), 20_000)
  if (Date.now() - asked > 1000) return // it was let through only now: too late to say anything
  const kit = KITS[readPrefs().sounds], t = ctx.currentTime + 0.01, some = (much: number) => 1 + (Math.random() * 2 - 1) * much
  // Whoever is quick hears one at a time, and each of many softer: nothing piles up.
  many = many * 2 ** ((counted - asked) / 500) + 1
  counted = asked
  one?.gain.setTargetAtTime(0, ctx.currentTime, 0.015)
  const own = one = ctx.createGain()
  own.gain.value = 1 / (1 + 0.45 * (many - 1))
  own.connect(ctx.destination)
  // No two are quite the same, as with everything that is struck by hand.
  for (const [what, half, at = 0, loud = 1, long = 1] of strikes) for (const l of kit[what]) strike(ctx, own, l, 523.25 * 2 ** (half / 12) * some(0.003), t + at, loud * some(0.08), long)
}

function strike(ctx: BaseAudioContext, to: AudioNode, { of, loud, in: rise = 0.001, out, x = 1, shakes, through, slides = [[0, 0]] }: Layer, note: number, t: number, much: number, long: number) {
  const gain = ctx.createGain(), end = t + rise + out * long
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(loud * much, t + rise)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  gain.connect(to)
  const starts = (n: AudioScheduledSourceNode) => { n.start(t); n.stop(end) }
  const moves = (p: AudioParam, height: number) => slides.forEach(([half, at], i) => { const to = height * 2 ** (half / 12); if (i) p.exponentialRampToValueAtTime(to, t + at); else p.setValueAtTime(to, t) })
  let last: AudioNode
  if (of === "air") {
    air ??= (() => { const b = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b })()
    const hiss = ctx.createBufferSource()
    hiss.buffer = air
    starts(hiss)
    last = hiss
  } else {
    const wave = ctx.createOscillator()
    wave.type = of
    moves(wave.frequency, note * x)
    if (shakes) {
      const shake = ctx.createOscillator(), far = ctx.createGain()
      shake.frequency.value = note * shakes[0]
      far.gain.value = note * shakes[1]
      shake.connect(far).connect(wave.frequency)
      starts(shake)
    }
    starts(wave)
    last = wave
  }
  if (through) {
    const filter = ctx.createBiquadFilter()
    filter.type = through[0]
    filter.Q.value = through[2] ?? 1
    if (of === "air") moves(filter.frequency, note * through[1]); else filter.frequency.value = note * through[1]
    last = last.connect(filter)
  }
  last.connect(gain)
}

// What is pressed says by its role what it is, so that no button has to name its sound.
addEventListener("click", (e) => {
  const el = (e.target as Element).closest?.<HTMLElement>("button, a[href], summary, [role=tab], [role=radio], [role=option], [role^=menuitem]"), row = el?.closest("[role=radiogroup], [role=tablist], [role=listbox], [role=menu]")
  if (!el || el.matches(":disabled, [aria-disabled=true], [aria-haspopup], [data-quiet]")) return
  const is = el.getAttribute("aria-pressed") ?? (el.role === "switch" ? el.getAttribute("aria-checked") : null), open = el.getAttribute("aria-expanded")
  if (row) play("pick", [...row.querySelectorAll(`[role=${el.role}]`)].indexOf(el))
  else if (is) play(is === "true" ? "off" : "on")
  else if (el.ariaLabel === "Close") play("down")
  else if (open) play(open === "true" ? "down" : "up")
  else play("tap")
}, true)
addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement
  if (el.type === "range") play("tick", Math.round((12 * (+el.value - +el.min)) / (+el.max - +el.min)))
  else if (el.type === "checkbox") play(el.checked ? "on" : "off")
}, true)

// A dialog, a panel, a menu or a list to choose from, however it came to open or close.
const BOX = "[role=dialog], [role=menu], [role=presentation]:has(> [role=listbox])", opens = (n: Node) => n instanceof Element && (n.matches(BOX) ? n : n.querySelector(BOX))?.hasAttribute("data-open")
new MutationObserver((all) => {
  for (const { type, target, addedNodes } of all)
    if (type === "childList" ? [...addedNodes].some(opens) : (target as Element).matches(BOX)) play(type === "childList" || (target as Element).hasAttribute("data-open") ? "up" : "down")
}).observe(document.body, { childList: true, subtree: true, attributeFilter: ["data-open"] })
