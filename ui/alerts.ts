import { readPrefs, type Sounds } from "@/ui/prefs"

/** What an alert is about: work is finished, questions wait for an answer, or it stopped on an error. */
export type News = "done" | "asks" | "failed"
/** One sound: its wave, how high it starts and ends, when, how long and how loud it is, and whether it shakes. */
type Tone = [wave: OscillatorType, from: number, to: number, at: number, length: number, peak: number, shakes?: boolean]

const each = (notes: number[], apart: number, tone: (f: number, at: number) => Tone[]) => notes.flatMap((f, i) => tone(f, i * apart))
const bell = (f: number, at: number, peak = 0.35): Tone[] => [["sine", f, f, at, 1.3, peak], ["sine", f * 2.76, f * 2.76, at, 0.6, peak * 0.25]]
const wood = (f: number, at: number): Tone[] => [["sine", f, f, at, 0.4, 0.5], ["sine", f * 4, f * 4, at, 0.09, 0.16]]
/** Made here, so there is no file to fetch. */
const SETS: Record<Sounds, Record<News, Tone[]>> = {
  classic: {
    done: [...each([523.25, 659.25, 783.99, 1046.5], 0.09, (f, at) => [["triangle", f, f, at, 0.42, 0.32]]), ...bell(2093, 0.4, 0.22)],
    asks: [...bell(1318.5, 0), ...bell(1975.5, 0.12, 0.28)],
    failed: [["triangle", 392, 370, 0, 0.22, 0.3], ["triangle", 311, 233, 0.2, 0.42, 0.3, true]],
  },
  soft: {
    done: each([392, 493.88, 587.33, 783.99], 0.12, (f, at) => [["sine", f, f, at, 0.55, 0.32]]),
    asks: [["sine", 659.25, 659.25, 0, 0.45, 0.4], ["sine", 987.77, 987.77, 0.11, 0.6, 0.3]],
    failed: [["sine", 349.23, 349.23, 0, 0.25, 0.35], ["sine", 261.63, 261.63, 0.2, 0.5, 0.35]],
  },
  retro: {
    done: [...each([523.25, 659.25, 783.99], 0.08, (f, at) => [["square", f, f, at, 0.1, 0.09]]), ["square", 1046.5, 1046.5, 0.24, 0.4, 0.09]],
    asks: [["square", 1046.5, 1046.5, 0, 0.08, 0.1], ["square", 1567.98, 1567.98, 0.08, 0.16, 0.1]],
    failed: [["square", 392, 196, 0, 0.35, 0.09]],
  },
  wood: {
    done: each([523.25, 659.25, 783.99, 1046.5], 0.1, wood),
    asks: each([783.99, 783.99, 1046.5], 0.14, wood),
    failed: each([311.13, 233.08], 0.2, wood),
  },
}

let audio: AudioContext | undefined
/** A browser plays nothing before the person has touched the page. */
const wake = () => { if (readPrefs().alerts !== "none") void (audio ??= new AudioContext()).resume() }
addEventListener("pointerdown", wake)
addEventListener("keydown", wake)

export async function play(news: News) {
  const asked = Date.now(), ctx = audio ??= new AudioContext()
  await ctx.resume()
  if (Date.now() - asked > 1000) return // it was let through only now: too late to say anything
  const out = ctx.createGain()
  out.gain.value = 0.32
  out.connect(ctx.destination)
  for (const [wave, from, to, at, length, peak, shakes] of SETS[readPrefs().sounds][news]) {
    const t = ctx.currentTime + 0.02 + at, tone = ctx.createOscillator(), loud = ctx.createGain()
    tone.type = wave
    tone.frequency.setValueAtTime(from, t)
    tone.frequency.exponentialRampToValueAtTime(to, t + length * 0.8)
    loud.gain.setValueAtTime(0.0001, t)
    loud.gain.exponentialRampToValueAtTime(peak, t + Math.min(0.02, length / 4))
    loud.gain.exponentialRampToValueAtTime(0.0001, t + length)
    if (shakes) {
      const shake = ctx.createOscillator(), wide = ctx.createGain()
      shake.frequency.value = 7
      wide.gain.value = 6
      shake.connect(wide).connect(tone.frequency)
      shake.start(t)
      shake.stop(t + length)
    }
    tone.connect(loud).connect(out)
    tone.start(t)
    tone.stop(t + length)
  }
}

const has = (what: "notification" | "sound") => { const { alerts } = readPrefs(); return alerts === what || alerts === "both" }
export const isBlocked = () => has("notification") && (!("Notification" in window) || Notification.permission === "denied")

/** One page tells it, however many are open. */
export function tell(news: News, title: string, body: string) {
  if (readPrefs().alerts === "none") return
  void navigator.locks.request("noguess-alert", { ifAvailable: true }, async (mine) => {
    if (!mine) return
    if (has("sound")) void play(news)
    // In front of the page, the page itself says it.
    if (has("notification") && !isBlocked() && Notification.permission === "granted" && !document.hasFocus()) try {
      const note = new Notification(title, { body, tag: "noguess", silent: true })
      note.onclick = () => { focus(); note.close() }
    } catch { /* A phone's browser takes none from a page. */ }
    await new Promise((over) => setTimeout(over, 1500))
  })
}
