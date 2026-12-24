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
  /** How the person hears that work is done, asks them or stopped, and in which sounds. */
  alerts: "none" | "notification" | "sound" | "both"
  sounds: Sounds
  /** What the signs mean, under an exported picture. */
  legend: boolean
}

const KEY = "noguess-prefs"
const DEFAULTS: Prefs = { corners: "round", background: "dots", glass: true, solid: 30, alerts: "none", sounds: "classic", legend: true }
const listeners = new Set<() => void>()
let prefs: Prefs = (() => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") } } catch { return DEFAULTS } })()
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
