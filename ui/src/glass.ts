// Glass bends what is behind it along its rim, as a lens does: each panel gets a displacement map of its own size and
// corners, which pulls the map in toward the middle near the edge, strongest at the edge itself.
// shortcut: only Chromium draws an SVG filter as a backdrop (navigator.userAgentData tells it); elsewhere the plain blur
// in page.css stays. One map per panel, drawn again when it changes size.

const PANELS = '[data-glass] :is(aside, header, section, #above > *, .behind, [role="dialog"], [role="menu"]):is(.bg-sidebar, .bg-popover)'
const RIM = 28 // how far in from the edge the glass bends, px
const PUSH = 22 // how far it moves what is behind at the very edge, px
const BLUR = "blur(10px) saturate(1.7)" // lighter than page.css, so the bent rim shows

const NS = "http://www.w3.org/2000/svg"
const ids = new WeakMap<Element, { id: string; size: string; map: SVGFilterElement }>()
let styled = new Set<HTMLElement>(), n = 0, defs: SVGDefsElement | null = null

/** The displacement map: red moves across, green down, 128 stays. Drawn at a quarter of the pixels and stretched. */
function lens(w: number, h: number, r: number) {
  const cw = Math.ceil(w / 2), ch = Math.ceil(h / 2)
  const canvas = Object.assign(document.createElement("canvas"), { width: cw, height: ch })
  const ctx = canvas.getContext("2d")!, img = ctx.createImageData(cw, ch), px = img.data
  const hx = w / 2, hy = h / 2
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const ax = x * 2 + 1 - hx, ay = y * 2 + 1 - hy
    const qx = Math.abs(ax) - (hx - r), qy = Math.abs(ay) - (hy - r)
    const depth = r - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0)
    let dx = 0, dy = 0
    if (depth > 0 && depth < RIM) {
      const t = 1 - depth / RIM, m = t * t * PUSH
      let nx = 0, ny = 0
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); nx = qx / l; ny = qy / l } else if (qx > qy) nx = 1; else ny = 1
      dx = -Math.sign(ax) * nx * m
      dy = -Math.sign(ay) * ny * m
    }
    const i = (y * cw + x) * 4
    px[i] = 127.5 + (dx / (2 * PUSH)) * 255
    px[i + 1] = 127.5 + (dy / (2 * PUSH)) * 255
    px[i + 2] = 128
    px[i + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}

function filterFor(el: HTMLElement) {
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight)
  const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2)
  const size = `${w}x${h}x${r}`, had = ids.get(el)
  if (had?.size === size) return had.id
  const id = had?.id ?? `glass-${++n}`
  had?.map.remove()
  const f = document.createElementNS(NS, "filter")
  Object.entries({ id, x: "0", y: "0", width: `${w}`, height: `${h}`, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" }).forEach(([k, v]) => f.setAttribute(k, v))
  f.innerHTML = `<feImage href="${lens(w, h, r)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="lens"/>`
    + `<feDisplacementMap in="SourceGraphic" in2="lens" scale="${2 * PUSH}" xChannelSelector="R" yChannelSelector="G"/>`
  defs!.append(f)
  ids.set(el, { id, size, map: f })
  return id
}

const sizes = new ResizeObserver((all) => {
  // As it changes size its map is stretched along: what the filter does not reach would show through sharp.
  for (const { target: el } of all) for (const part of [ids.get(el)?.map, ids.get(el)?.map.firstElementChild]) {
    part?.setAttribute("width", `${(el as HTMLElement).offsetWidth}`)
    part?.setAttribute("height", `${(el as HTMLElement).offsetHeight}`)
  }
  queue()
})
let waiting = false
// shortcut: a panel that grows as it opens gets a map of its own once it has stopped, not every frame
function queue() { if (!waiting) { waiting = true; setTimeout(pass, 150) } }

function pass() {
  waiting = false
  // One that is hidden has no size to bend anything at.
  const now = new Set(matchMedia("(prefers-reduced-transparency: reduce)").matches ? [] : [...document.querySelectorAll<HTMLElement>(PANELS)].filter((el) => el.offsetWidth && el.offsetHeight))
  for (const el of styled) if (!now.has(el)) { el.style.backdropFilter = ""; sizes.unobserve(el); ids.get(el)!.map.remove(); ids.delete(el) }
  for (const el of now) {
    if (!styled.has(el)) sizes.observe(el)
    el.style.backdropFilter = `url(#${filterFor(el)}) ${BLUR}`
  }
  styled = now
}

if ("userAgentData" in navigator) {
  const svg = document.createElementNS(NS, "svg")
  svg.setAttribute("aria-hidden", "true")
  svg.style.cssText = "position:absolute;width:0;height:0;pointer-events:none"
  defs = document.createElementNS(NS, "defs")
  svg.append(defs)
  document.body.append(svg)
  new MutationObserver(queue).observe(document.documentElement, { attributes: true, attributeFilter: ["data-glass", "class"], childList: true, subtree: true })
  queue()
}
