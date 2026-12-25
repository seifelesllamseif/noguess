import { useSyncExternalStore } from "react"

export type Background = "dots" | "noise" | "none"
export type Sounds = "classic" | "soft" | "retro" | "wood"
export interface Prefs {
  /** Of the boxes and the icons together. */
  corners: "round" | "sharp"
  background: Background
  /** Bars, panels and menus let the map show through, as much as `solid` leaves. */
  glass: boolean
  solid: number
  /** The AI goes on by itself, and asks only what the person alone can say. */
  auto: boolean
  /** The words to see first stand out in a text. */
  marks: boolean
  /** What the dot under the flower is: Nod as a cat, Nod as a dot with a face, or only a dot (mascot.ts). */
  mascot: "cat" | "dot" | "off"
  /** What the hand does can be heard. */
  hand: boolean
  /** How the person hears that work is done, asks them or stopped. */
  alerts: "none" | "notification" | "sound" | "both"
  /** What all of it is played on. */
  sounds: Sounds
  /** What the signs mean, under an exported picture. */
  legend: boolean
}

const KEY = "noguess-prefs"
const DEFAULTS: Prefs = { corners: "round", background: "dots", glass: true, solid: 30, auto: false, marks: true, mascot: "cat", hand: location.pathname !== "/idea" /* a guest has no switch for it */, alerts: "none", sounds: "classic", legend: true }
const listeners = new Set<() => void>()
let prefs: Prefs = (() => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } } catch { return DEFAULTS } })()
// It was a switch.
if (typeof prefs.mascot === "boolean") prefs.mascot = prefs.mascot ? "cat" : "off"
const shape = () => {
  const root = document.documentElement
  root.dataset.corners = prefs.corners
  root.toggleAttribute("data-glass", prefs.glass)
  root.style.setProperty("--solid", `${prefs.solid}%`)
}
shape()

export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]) {
  prefs = { ...prefs, [k]: v }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch {  }
  shape()
  listeners.forEach((l) => l())
}
export const readPrefs = () => prefs
export const usePrefs = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => prefs)
