export const EASE = "cubic-bezier(0.2, 0.1, 0.3, 1)"
const SOFT = "cubic-bezier(0.23, 1, 0.32, 1)"
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches
/** Once what just changed is on the screen, which a busy computer shows late. */
export const onScreen = (then: () => void) => { requestAnimationFrame(() => requestAnimationFrame(then)) }

/** React has taken `el` out of `parent`: puts it back where it was, out of reach, while it fades. */
export function leave(el: Element, parent: HTMLElement, place: Partial<CSSStyleDeclaration>, y = 0, light = 1, duration = y ? 220 : 150) {
  const ghost = document.createElement("div")
  ghost.className = "leaving"
  ghost.inert = true
  ghost.ariaHidden = "true"
  Object.assign(ghost.style, place)
  ghost.append(el)
  // What comes back before it is gone has the name for itself (`el` in world.tsx finds it by that).
  for (const e of ghost.querySelectorAll("[id^='n:']")) e.removeAttribute("id")
  parent.append(ghost)
  ghost.animate({ opacity: [light, 0], ...(y && !still() && { transform: ["none", `translateY(${y}px) scale(0.98)`] }) }, { duration, easing: y ? EASE : "ease-in-out", fill: "forwards" }).onfinish = () => ghost.remove()
}

/** For the `ref` of what comes and goes: it leaves the way it came. */
export const fades = (el: HTMLElement | null) => goes(el, 10)
/** For what was drawn out from behind something, so far to the right and down: it is wound back there. */
export const winds = (x: number, y: number) => (el: HTMLElement | null) => () => {
  const { offsetParent: parent, offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = el!
  queueMicrotask(() => {
    if (!parent?.isConnected || el!.isConnected) return
    leave(el!, parent as HTMLElement, { left: left + "px", top: top + "px", width: width + "px", height: height + "px" }, 0, 1, 260)
    if (!still()) el!.parentElement!.animate({ translate: ["0 0", `${-x}px ${-y}px`] }, { duration: 260, easing: "cubic-bezier(0.5, 0, 0.8, 0.4)", fill: "forwards" })
  })
}
/** Where something was just taken away, until the end of React's commit, which puts the next one there. */
let left: Element[] = []
/** For the words that take the place of others: the old ones fade, the new ones rise into their place. What has no other before it is just there. */
export const swaps = (el: HTMLElement | null) => {
  if (el && left.includes(el.offsetParent!)) el.animate({ opacity: [0, 1], ...(!still() && { transform: ["translateY(6px)", "none"] }) }, { duration: 220, delay: 100, easing: EASE, fill: "backwards" })
  return goes(el, 0)
}
/** For a number that counts: the next one rolls in from below while the one before goes out at the top. */
export const rolls = (el: HTMLElement | null) => {
  if (el && !still() && left.includes(el.offsetParent!)) el.animate({ opacity: [0, 1], filter: ["blur(1.5px)", "none"], transform: ["translateY(60%)", "none"] }, { duration: 200, easing: SOFT })
  return goes(el, -10)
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
  if (y <= 0) left.push(parent)
  // After React's commit, before the next paint.
  queueMicrotask(() => {
    left = []
    if (el.isConnected) return // it goes with what it was in
    leave(el, parent, place, y, light)
    scrolled.forEach(([c, top]) => { c.scrollTop = top })
  })
}

const there = new WeakSet<Element>()
/** For a panel, the list in it, a row of that and what opens below one: each makes its own room as it comes to the one it is in, and gives it back as it goes. What a panel opens with is just there. */
export const unfolds = (el: HTMLElement | null) => {
  if (!el) return
  const list = el.parentElement!, shut = { height: "0px", paddingBlock: "0px", marginBlock: "0px", opacity: 0, overflow: "clip" }, open = () => ({ height: el.offsetHeight + "px", overflow: "clip" }), how = { duration: 220, easing: EASE }
  if (there.has(list) && !still()) el.animate([shut, open()], how)
  queueMicrotask(() => there.add(el))
  return () => {
    const next = el.nextSibling, from = open()
    // After React's commit, before the next paint.
    queueMicrotask(() => {
      if (el.isConnected || !list.isConnected || still()) return
      el.inert = true
      list.insertBefore(el, next?.parentNode === list ? next : null)
      el.animate([from, shut], how).onfinish = () => el.remove()
    })
  }
}

/** For a row that was not in the list a moment ago: it makes its own room. */
export const comes = (el: HTMLElement | null) => { if (el && !still()) el.animate({ height: ["0px", el.offsetHeight + "px"], minHeight: ["0px", "0px"], overflow: ["clip", "clip"], opacity: [0, 1] }, { duration: 260, easing: EASE }) }

/** For what grows and shrinks to what it holds. */
export const grows = (el: HTMLElement | null) => {
  if (!el) return
  const size = () => ({ width: el.offsetWidth, height: el.offsetHeight })
  let from = size(), grow: Animation | undefined
  const ghost = (n: Node) => n instanceof Element && n.matches(".leaving")
  const watch = new MutationObserver((changes) => {
    if (changes.every((c) => [...c.addedNodes, ...c.removedNodes].every(ghost))) return
    // There is room for what one writes at once.
    if (changes.every((c) => c.target instanceof HTMLTextAreaElement)) return grow?.cancel()
    grow?.cancel()
    const to = size()
    if (still() || (from.width === to.width && from.height === to.height)) return
    grow = el.animate({ width: [from.width + "px", to.width + "px"], height: [from.height + "px", to.height + "px"] }, { duration: 220, easing: EASE })
    el.dataset.growing = ""
    grow.onfinish = () => { delete el.dataset.growing }
  })
  // The size it was last seen at, whatever made it so: a window that got narrow, or what opens in it by itself.
  const seen = new ResizeObserver(() => { from = size() })
  watch.observe(el, { childList: true, subtree: true })
  seen.observe(el, { box: "border-box" })
  return () => { watch.disconnect(); seen.disconnect() }
}
/** The same, for a panel that also comes and goes. */
export const smooth = (el: HTMLElement | null) => {
  const grown = grows(el), gone = fades(el)
  return () => { grown?.(); gone() }
}

/** For the `ref` of what more is written into: its end stays in view, unless the person looks at something above it. */
export const follows = (el: HTMLElement | null) => {
  if (!el) return
  let end = true
  const go = () => { if (end) el.scrollTo({ top: el.scrollHeight, behavior: still() ? "instant" : "smooth" }) }
  const more = new MutationObserver(go), read = () => { end = false }
  more.observe(el, { childList: true, subtree: true, characterData: true })
  el.addEventListener("wheel", read, { passive: true })
  el.addEventListener("touchmove", read, { passive: true })
  go()
  return () => { more.disconnect(); el.removeEventListener("wheel", read); el.removeEventListener("touchmove", read) }
}

/** What someone calls right: the sign for it jumps, and at the height of that short rays fly off all around `on`. After Pin UI's Chat Reactions (THIRD-PARTY.md). */
export function pops(sign: Element, on = sign) {
  if (still()) return
  sign.animate({ scale: ["1", "1.3", "1"], rotate: ["0deg", "-16deg", "0deg"] }, { duration: 420, easing: "ease-in-out" })
  const rays = document.createElement("span")
  rays.className = "rays"
  rays.ariaHidden = "true"
  // Where on its edge each one starts, and which way it flies.
  for (const [x, y, turn] of [...[3, 27, 50, 73, 97].flatMap((x) => [[x, 0, (x - 50) * 0.9], [x, 100, 180 - (x - 50) * 0.9]]), [0, 50, -90], [100, 50, 90]].filter((_, i) => on.clientWidth > 60 || i % 4 < 2 || i > 9))
    rays.append(Object.assign(document.createElement("i"), { style: `left: ${x}%; top: ${y}%; rotate: ${turn}deg` }))
  on.append(rays) // they go along where it moves
  const at = (out: number, long: number) => `translateY(${-out}px) scaleY(${long})`
  for (const ray of rays.children) ray.animate({ opacity: [0, 1, 1, 0], transform: [at(1, 0.2), at(6, 1), at(9, 0.8), at(12, 0.2)] }, { duration: 460, delay: 110, easing: SOFT, fill: "both" }).onfinish = () => rays.remove()
}

const watching = new Set<() => void>()
const sizes = new ResizeObserver(() => watching.forEach((l) => l()))
/** For the `ref` of what something else is as high as. */
export const sized = (el: HTMLElement | null) => { if (el) { sizes.observe(el); return () => sizes.unobserve(el) } }
export const whenSized = (read: () => void) => { watching.add(read); return () => { watching.delete(read) } }
