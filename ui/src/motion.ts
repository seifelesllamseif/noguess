export const EASE = "cubic-bezier(0.2, 0.1, 0.3, 1)"
const SOFT = "cubic-bezier(0.23, 1, 0.32, 1)"
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches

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

type Word = { word: string; x: number; y: number; h: number }
/** Every word in `el`, and where it stands on the card that `el` is on. */
function words(el: HTMLElement): Word[] {
  const card = el.closest<HTMLElement>(".node")!, at = card.getBoundingClientRect(), k = at.width / card.offsetWidth, text = el.firstChild as Text, range = document.createRange()
  return [...text.data.matchAll(/\S+/g)].map((m) => {
    range.setStart(text, m.index)
    range.setEnd(text, m.index + m[0].length)
    const r = range.getBoundingClientRect()
    return { word: m[0], x: (r.x - at.x) / k - card.clientLeft, y: (r.y - at.y) / k - card.clientTop, h: r.height / k }
  })
}
/** A text that is higher than that is cut (version.tsx), in px. */
export const LONG = 320
let sent: { field: HTMLTextAreaElement; from: Word[] } | undefined
/** What is written in a field on a card is sent: `lands` has the words fly from there. */
export function sends(field: HTMLTextAreaElement) {
  const twin = document.createElement("div")
  twin.dir = "auto"
  twin.style.cssText = `position:absolute;white-space:pre-wrap;overflow-wrap:break-word;width:${field.clientWidth}px`
  twin.textContent = field.value
  field.before(twin)
  // Words that are out of sight in a long text have nowhere to come from.
  sent = field.scrollHeight > field.clientHeight + 1 ? undefined : { field, from: words(twin) }
  twin.remove()
}
/** For the `ref` of the text that was just sent: each word flies to its place, and what stands around it waits for that. */
export const lands = (el: HTMLElement | null) => {
  const was = sent, to = el && was && el.offsetHeight <= LONG ? words(el) : []
  sent = undefined
  if (!el || !was || still() || to.length !== was.from.length || to.some((w, i) => w.word !== was.from[i].word)) return
  const [dx, dy] = (["x", "y"] as const).map((k) => to.reduce((n, w, i) => n + w[k] - was.from[i][k], 0) / to.length)
  // On a phone they are there already: they would only cross each other to be on other lines.
  if (Math.hypot(dx, dy) < 100) return
  // Those that are furthest on the way leave first: none runs into another.
  const flock = document.createElement("div"), wave = Math.min(150, to.length * 12), on = was.from.map((w) => w.x * dx + w.y * dy), first = Math.max(...on), last = Math.min(...on)
  flock.ariaHidden = "true"
  flock.className = el.className + " mt-0!"
  to.forEach(({ word, x, y, h }, i) => {
    const one = document.createElement("span"), a = was.from[i]
    one.textContent = word
    one.style.cssText = `position:absolute;white-space:pre;transform-origin:0 0;left:${x}px;top:${y}px;line-height:${h}px`
    flock.append(one)
    one.animate({ transform: [`translate(${a.x - x}px,${a.y - y}px) scale(${a.h / h})`, "none"] }, { duration: 480, delay: ((first - on[i]) / (first - last || 1)) * wave, easing: EASE, fill: "backwards" })
  })
  el.closest(".node")!.append(flock)
  was.field.style.color = "transparent"
  const own = el.closest(".cut")!
  for (const e of own.parentElement!.children) if (e !== own) e.animate({ opacity: [0, 1] }, { duration: 260, delay: 320 + wave / 2, easing: "ease-out", fill: "backwards" })
  el.animate({ opacity: [0, 0] }, { duration: 480 + wave }).onfinish = () => flock.remove()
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
