import { useSyncExternalStore } from "react"
import { finishRain, rainTo } from "@/rain"

export type Mode = "light" | "dark" | "system"
const KEY = "noguess-theme"
const media = matchMedia("(prefers-color-scheme: dark)")
const listeners = new Set<() => void>()
const read = (): Mode => {
  try {
    const v = localStorage.getItem(KEY)
    return v === "light" || v === "dark" ? v : "system"
  } catch { return "system" }
}
let mode = read()

const dark = (m: Mode) => (m === "system" ? media.matches : m === "dark")
const paint = () => {
  document.documentElement.classList.toggle("dark", dark(mode))
  listeners.forEach((l) => l())
}
// On paper everything is light, and the browser says so while it prints: that is no change of what he set.
media.addEventListener("change", () => mode === "system" && !matchMedia("print").matches && paint())

export function setTheme(next: Mode) {
  finishRain()
  mode = next
  try { localStorage.setItem(KEY, next) } catch {  }
  listeners.forEach((l) => l())
  if (dark(next) !== document.documentElement.classList.contains("dark")) rainTo(dark(next) ? "dark" : "light", paint)
}
export const toggleTheme = () => {
  finishRain()
  setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark")
}

export const useTheme = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => mode)

const sub = (l: () => void) => (listeners.add(l), () => { listeners.delete(l) })
export const useDark = () => useSyncExternalStore(sub, () => document.documentElement.classList.contains("dark"))
