const EASE = "cubic-bezier(0.2, 0.1, 0.3, 1)"
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches

/** React has taken `el` out of `parent`: puts it back where it was, out of reach, while it fades. */
export function leave(el: Element, parent: HTMLElement, place: Partial<CSSStyleDeclaration>, y = 0, light = 1, duration = y ? 220 : 150) {
  const ghost = document.createElement("div")
  ghost.className = "leaving"
  ghost.inert = true
  ghost.ariaHidden = "true"
  Object.assign(ghost.style, place)
  ghost.append(el)
  parent.append(ghost)
  ghost.animate({ opacity: [light, 0], ...(y && !still() && { transform: ["none", `translateY(${y}px) scale(0.98)`] }) }, { duration, easing: y ? EASE : "ease-in-out", fill: "forwards" }).onfinish = () => ghost.remove()
}

/** For the `ref` of what comes and goes: it leaves the way it came. */
export const fades = (el: HTMLElement | null) => goes(el, 10)
/** Where something was just taken away, until the end of React's commit, which puts the next one there. */
let left: Element[] = []
/** For the words that take the place of others: the old ones fade, the new ones rise into their place. What has no other before it is just there. */
export const swaps = (el: HTMLElement | null) => {
  if (el && left.includes(el.offsetParent!)) el.animate({ opacity: [0, 1], ...(!still() && { transform: ["translateY(6px)", "none"] }) }, { duration: 220, delay: 100, easing: EASE, fill: "backwards" })
  return goes(el, 0)
}
const goes = (el: HTMLElement | null, y: number) => () => {
  const parent = el?.offsetParent as HTMLElement | null
  // What could not be seen has no way out.
  if (!el || !parent || !el.checkVisibility({ opacityProperty: true })) return
  const scrolled = [el, ...el.children].map((c) => [c, c.scrollTop] as const)
  // The next text starts at its top.
  const read = el.role === "tabpanel" ? parent.scrollTop : 0
  if (read) parent.scrollTop = 0
  // What stands on the toolbar keeps its distance to it, the rest to the top.
  const place = { left: el.offsetLeft + "px", ...(parent.id === "above" ? { bottom: parent.clientHeight - el.offsetTop - el.offsetHeight + "px" } : { top: el.offsetTop - read + "px" }), width: el.offsetWidth + "px", height: el.offsetHeight + "px", translate: getComputedStyle(el).translate }
  const light = Number(getComputedStyle(el).opacity) // less than 1 for what had not come in yet
  if (!y) left.push(parent)
  // After React's commit, before the next paint.
  queueMicrotask(() => {
    left = []
    if (el.isConnected) return // it goes with what it was in
    leave(el, parent, place, y, light)
    scrolled.forEach(([c, top]) => { c.scrollTop = top })
  })
}

/** For a row that was not in the list a moment ago: it makes its own room. */
export const comes = (el: HTMLElement | null) => { if (el && !still()) el.animate({ height: ["0px", el.offsetHeight + "px"], minHeight: ["0px", "0px"], overflow: ["clip", "clip"], opacity: [0, 1] }, { duration: 260, easing: EASE }) }

/** For what grows and shrinks to what it holds. */
export const grows = (el: HTMLElement | null) => {
  if (!el) return
  const size = () => ({ width: el.offsetWidth, height: el.offsetHeight })
  let last = size(), grow: Animation | undefined
  const ghost = (n: Node) => n instanceof Element && n.matches(".leaving")
  const watch = new MutationObserver((changes) => {
    if (changes.every((c) => [...c.addedNodes, ...c.removedNodes].every(ghost))) return
    const from = grow?.playState === "running" ? size() : last
    grow?.cancel()
    last = size()
    if (still() || (from.width === last.width && from.height === last.height)) return
    grow = el.animate({ width: [from.width + "px", last.width + "px"], height: [from.height + "px", last.height + "px"] }, { duration: 220, easing: EASE })
    el.dataset.growing = ""
    grow.onfinish = () => { delete el.dataset.growing }
  })
  watch.observe(el, { childList: true, subtree: true })
  return () => watch.disconnect()
}
/** The same, for a panel that also comes and goes. */
export const smooth = (el: HTMLElement | null) => {
  const grown = grows(el), gone = fades(el)
  return () => { grown?.(); gone() }
}

const watching = new Set<() => void>()
const sizes = new ResizeObserver(() => watching.forEach((l) => l()))
/** For the `ref` of what something else is as high as. */
export const sized = (el: HTMLElement | null) => { if (el) { sizes.observe(el); return () => sizes.unobserve(el) } }
export const whenSized = (read: () => void) => { watching.add(read); return () => { watching.delete(read) } }
