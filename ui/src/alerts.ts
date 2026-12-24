import { readPrefs } from "@/prefs"
import { play } from "@/sound"

/** What an alert is about: work is finished, questions wait for an answer, or it stopped on an error. */
export type News = "done" | "asks" | "failed"

const has = (what: "notification" | "sound") => { const { alerts } = readPrefs(); return alerts === what || alerts === "both" }
export const isBlocked = () => has("notification") && (!("Notification" in window) || Notification.permission === "denied")

/** One page tells it, however many are open. */
export function tell(news: News, title: string, body: string) {
  if (!has("sound")) play(news) // in front of the page the person hears it as all else that happens there
  if (readPrefs().alerts === "none") return
  void navigator.locks.request("noguess-alert", { ifAvailable: true }, async (mine) => {
    if (!mine) return
    if (has("sound")) play(news, 0, true)
    // In front of the page, the page itself says it.
    if (has("notification") && !isBlocked() && Notification.permission === "granted" && !document.hasFocus()) try {
      const note = new Notification(title, { body, tag: "noguess", silent: true })
      note.onclick = () => { focus(); note.close() }
    } catch { /* A phone's browser takes none from a page. */ }
    await new Promise((over) => setTimeout(over, 1500))
  })
}
