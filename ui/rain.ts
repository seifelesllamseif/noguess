type Lobe = { dx: number; dy: number; s: number }
type Spot = { x: number; y: number; born: number; r0: number; rmax: number; lobes: Lobe[] }
type Drop = {
  z: number; speed: number; len: number; width: number; alpha: number
  x0: number; y0: number; landX: number; landY: number
  spawn: number; land: number; spot?: Spot; landed: boolean
}

const RAIN = {
  spawnMs: 500,
  windDeg: 9,
  puddleArea: 85 * 85,
  minPuddles: 30,
  maxPuddles: 170,
  ambientRatio: 1.4,
  spreadTauMs: 200,
  creepPxPerS: 14,
  mergeMs: 320,
  splashGravity: 2400,
  rippleMs: 380,
  watchdogMs: 3000,
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const rand = (a: number, b: number) => a + Math.random() * (b - a)
const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2)
const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3)

const puddleBase = (p: Spot, t: number) => {
  const age = Math.max(0, t - p.born)
  return p.r0 + (p.rmax - p.r0) * (1 - Math.exp(-age / RAIN.spreadTauMs)) + (RAIN.creepPxPerS * age) / 1000
}

function coverageScale(spots: Spot[], t: number, w: number, h: number) {
  const n = spots.length
  if (!n) return 1
  const cell = Math.max(40, Math.max(w, h) / 48)
  const cols = Math.ceil(w / cell)
  const rows = Math.ceil(h / cell)
  const half = Math.hypot(w / cols, h / rows) / 2
  const bases = spots.map((s) => puddleBase(s, t))
  const maxBase = Math.max(...bases)
  const B = cell * 2
  const nx = Math.max(1, Math.ceil(w / B))
  const ny = Math.max(1, Math.ceil(h / B))
  const buckets: number[][] = Array.from({ length: nx * ny }, () => [])
  spots.forEach((s, i) => buckets[clamp(Math.floor(s.y / B), 0, ny - 1) * nx + clamp(Math.floor(s.x / B), 0, nx - 1)].push(i))
  const maxRing = Math.max(nx, ny)
  let worst = 1
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < cols; ix++) {
      const x = ((ix + 0.5) * w) / cols
      const y = ((iy + 0.5) * h) / rows
      const cbx = clamp(Math.floor(x / B), 0, nx - 1)
      const cby = clamp(Math.floor(y / B), 0, ny - 1)
      let best = Infinity
      for (let r = 0; r <= maxRing; r++) {
        if (r >= 1 && ((r - 1) * B + half) / maxBase >= best) break
        for (let gy = cby - r; gy <= cby + r; gy++) {
          if (gy < 0 || gy >= ny) continue
          for (let gx = cbx - r; gx <= cbx + r; gx++) {
            if (gx < 0 || gx >= nx || Math.max(Math.abs(gx - cbx), Math.abs(gy - cby)) !== r) continue
            for (const q of buckets[gy * nx + gx]) {
              const need = (Math.hypot(x - spots[q].x, y - spots[q].y) + half) / bases[q]
              if (need < best) best = need
            }
          }
        }
      }
      if (best > worst) worst = best
    }
  }
  return worst * 1.01
}

function stratified(n: number, w: number, h: number) {
  const cols = Math.max(1, Math.round(Math.sqrt((n * w) / h)))
  const rows = Math.max(1, Math.ceil(n / cols))
  const cells: [number, number][] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push([c, r])
  for (let i = cells.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [cells[i], cells[j]] = [cells[j], cells[i]]
  }
  return cells.slice(0, n).map(([c, r]) => ({ x: ((c + Math.random()) * w) / cols, y: ((r + Math.random()) * h) / rows }))
}

function makeSpot(d: Drop, scale: number): Spot {
  const lobes: Lobe[] = []
  const lobe = (off: [number, number], s: [number, number]) => {
    const a = rand(0, Math.PI * 2)
    const o = rand(...off)
    lobes.push({ dx: Math.cos(a) * o, dy: Math.sin(a) * o, s: rand(...s) })
  }
  for (let l = 3 + ((Math.random() * 3) | 0); l > 0; l--) lobe([0.55, 0.85], [0.28, 0.46])
  for (let m = 2 + ((Math.random() * 4) | 0); m > 0; m--) lobe([1.2, 1.9], [0.06, 0.14])
  return { x: d.landX, y: d.landY, born: d.land, lobes, r0: 1.5 + 2.5 * d.z, rmax: (10 + 38 * d.z) * scale * rand(0.9, 1.15) }
}

function plan(w: number, h: number) {
  const tan = Math.tan((RAIN.windDeg * Math.PI) / 180)
  const nP = clamp(Math.round((w * h) / RAIN.puddleArea), RAIN.minPuddles, RAIN.maxPuddles)
  const scale = clamp(Math.sqrt((w * h) / (1280 * 800)), 0.75, 1.35)
  const drop = (z: number, landX: number, landY: number, puddle: boolean): Drop => {
    const speed = 1800 + 1800 * z
    const len = (16 + 40 * z) * scale
    const y0 = -len - rand(0, 80)
    const spawn = RAIN.spawnMs * Math.sqrt(Math.random())
    const d: Drop = {
      z, speed, len, width: 0.8 + 1.4 * z, alpha: 0.3 + 0.6 * z,
      x0: landX - tan * (landY - y0), y0, landX, landY, spawn, land: spawn + ((landY - y0) / speed) * 1000, landed: false,
    }
    if (puddle) d.spot = makeSpot(d, scale)
    return d
  }
  const drops = stratified(nP, w, h).map((p) => drop(rand(0.55, 1), p.x, p.y, true))
  for (let i = Math.round(nP * RAIN.ambientRatio); i > 0; i--) drops.push(drop(rand(0.1, 0.5), rand(-0.05, 1.05) * w, rand(0.05, 1.02) * h, false))
  const spots = drops.flatMap((d) => (d.spot ? [d.spot] : []))
  const mergeStart = Math.max(...spots.map((s) => s.born)) + 40
  return { drops, tan, scale, mergeStart, mergeK: Math.max(1, coverageScale(spots, mergeStart + RAIN.mergeMs, w, h)) }
}

function background(theme: "light" | "dark") {
  const html = document.documentElement
  const was = html.classList.contains("dark")
  html.classList.toggle("dark", theme === "dark")
  const css = getComputedStyle(document.querySelector("main")!.parentElement!).backgroundColor
  html.classList.toggle("dark", was)
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!
  c.fillStyle = css
  c.fillRect(0, 0, 1, 1)
  const [r, g, b] = c.getImageData(0, 0, 1, 1).data
  return `${r}, ${g}, ${b}`
}

let running: (() => void) | null = null

export const finishRain = () => running?.()

export function rainTo(next: "light" | "dark", apply: () => void) {
  finishRain()
  const w = window.innerWidth
  const h = window.innerHeight
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || w <= 0 || h <= 0) return apply()

  const rgb = background(next)
  const color = `rgb(${rgb})`
  const p = plan(w, h)

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const canvas = document.createElement("canvas")
  canvas.setAttribute("aria-hidden", "true")
  canvas.width = Math.max(1, Math.round(w * dpr))
  canvas.height = Math.max(1, Math.round(h * dpr))

  // Under the cards and panels: what is on screen can be read and used while it rains.
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none"
  document.querySelector("main")!.prepend(canvas)
  document.documentElement.dataset.raining = ""
  const ctx = canvas.getContext("2d")!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

  const streak = ctx.createLinearGradient(0, -1, 0, 0)
  streak.addColorStop(0, `rgba(${rgb}, 0)`)
  streak.addColorStop(1, color)
  const tilt = -Math.atan(p.tan)
  const puddles: Spot[] = []
  const splashes: { x: number; y: number; vx: number; vy: number; r: number; born: number; life: number }[] = []
  const rings: { x: number; y: number; born: number; rmax: number; z: number }[] = []
  let raf = 0

  const end = () => {
    if (running !== end) return
    running = null
    cancelAnimationFrame(raf)
    clearTimeout(watchdog)
    canvas.remove()
    delete document.documentElement.dataset.raining
    apply()
  }
  running = end
  const watchdog = setTimeout(end, RAIN.watchdogMs)

  const land = (d: Drop) => {
    if (d.spot) puddles.push(d.spot)
    else rings.push({ x: d.landX, y: d.landY, born: d.land, rmax: (5 + 16 * d.z) * p.scale, z: d.z })

    for (let j = Math.round(2 + d.z * 4); j > 0; j--) {
      const a = rand(-Math.PI * 0.92, -Math.PI * 0.08)
      const v = rand(60, 210) * (0.5 + d.z)
      splashes.push({ x: d.landX, y: d.landY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(0.6, 1.2) * (0.6 + d.z), born: d.land, life: rand(200, 340) })
    }
  }

  const draw = (t: number, k: number) => {
    ctx.clearRect(0, 0, w, h)
    ctx.globalAlpha = 1
    ctx.fillStyle = color
    ctx.beginPath()
    for (const s of puddles) {
      const r = puddleBase(s, t) * k
      ctx.moveTo(s.x + r, s.y)
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2)
      for (const lb of s.lobes) {
        ctx.moveTo(s.x + lb.dx * r + r * lb.s, s.y + lb.dy * r)
        ctx.arc(s.x + lb.dx * r, s.y + lb.dy * r, r * lb.s, 0, Math.PI * 2)
      }
    }
    ctx.fill()
    ctx.fillStyle = streak
    for (const d of p.drops) {
      if (d.landed || t < d.spawn) continue
      const y = d.y0 + (d.speed * (t - d.spawn)) / 1000
      ctx.save()
      ctx.translate(d.x0 + p.tan * (y - d.y0), y)
      ctx.rotate(tilt)
      ctx.scale(1, d.len)
      ctx.globalAlpha = d.alpha
      ctx.fillRect(-d.width / 2, -1, d.width, 1)
      ctx.restore()
    }
    ctx.lineWidth = 1
    ctx.strokeStyle = color
    for (let i = rings.length - 1; i >= 0; i--) {
      const g = rings[i]
      const q = (t - g.born) / RAIN.rippleMs
      if (q >= 1) { rings.splice(i, 1); continue }
      const rad = 1 + g.rmax * easeOutCubic(q)
      ctx.globalAlpha = (1 - q) * (0.3 + 0.4 * g.z)
      ctx.beginPath()
      ctx.ellipse(g.x, g.y, rad, rad * 0.85, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.fillStyle = color
    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i]
      const age = t - s.born
      if (age >= s.life) { splashes.splice(i, 1); continue }
      const at = age / 1000
      ctx.globalAlpha = 1 - age / s.life
      ctx.beginPath()
      ctx.arc(s.x + s.vx * at, s.y + s.vy * at + 0.5 * RAIN.splashGravity * at * at, s.r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  const t0 = performance.now()
  const frame = (now: number) => {
    const t = now - t0
    for (const d of p.drops) if (!d.landed && t >= d.land) { d.landed = true; land(d) }
    const q = clamp((t - p.mergeStart) / RAIN.mergeMs, 0, 1)
    if (q < 1) {
      draw(t, 1 + (p.mergeK - 1) * easeInOutCubic(q))
      raf = requestAnimationFrame(frame)
      return
    }

    ctx.globalAlpha = 1
    ctx.fillStyle = color
    ctx.fillRect(0, 0, w, h)
    // The background is the new colour already; everything on it follows in one short fade.
    if (document.startViewTransition) document.startViewTransition(end)
    else end()
  }
  raf = requestAnimationFrame(frame)
}
