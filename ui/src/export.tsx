import { useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"
import { cn } from "@/cn"
import { BRIEF, KNOWN, PARTS, briefed, compare, counted, fills, research, roots, since, version, type Count, type Find, type Idea, type Numbers, type Part, type Piece, type Point, type Version } from "@/idea"
import { called, into, missing, own, type Label } from "@/words"
import { Seconds, Wrong } from "@/ask"
import { bloom } from "@/bloom"
import { RING, path, type Petal as Shape } from "@/film/flower.ts"
import { Petal } from "@/flower"
import { Check, Download, FileDown, ImageDown, LoaderCircle } from "@/icons"
import { Languages } from "@/languages"
import { mascot } from "@/mascot"
import { fades, swaps } from "@/motion"
import { Dialog, DialogContent, DialogTitle } from "@/parts/dialog"
import { readPrefs, setPref, usePrefs } from "@/prefs"
import { Boxes, Crowd, Heap, SIZES, Which } from "@/seeds"
import { Fold, Segmented, Switch } from "@/settings"
import { drawn, set, translate, useNow } from "@/store"
import { back, comes, comesTo, earns, leaves, months, much, plain, range, starts } from "@/sum"
import { Swap } from "@/swap"
import { KEYS, guesses, said, side, site } from "@/version"

// What goes out is the person's own: the idea's name and its flower, and never ours. It speaks the languages they picked.

/** One of them. `t` says what stands around the idea, `say` a line of the idea itself. Without a `lang`, both are as they are here,
 *  and a line can be read from another side than the ones around it. */
interface Tongue { lang?: string; rtl: boolean; t: (label: Label) => string; say: (line: string) => string; dir: (line: string) => "rtl" | "ltr" }
const tongues = (idea: Idea, v: Version): Tongue[] => (idea.out?.length ? idea.out : [undefined]).map((lang) => {
  const say = into(idea, lang), rtl = side(say(v.text)) === "rtl"
  return { lang, rtl, t: say, say, dir: (line) => lang ? rtl ? "rtl" : "ltr" : side(line) }
})
/** What it goes out as, and how the menus call that. */
export const AS = { md: "Copy as Markdown", pdf: "Save as PDF", png: "Download as PNG", svg: "Download as SVG" }
export type Kind = keyof typeof AS
/** Whether it can go out at once: the person said in which language, and all of it was said in that. A picture needs less. */
export const ready = (idea: Idea, v: Version, kind: Kind = "pdf", base: Version | null = null) => !idea.out ? own(idea) === "en"
  : idea.out.every((lang) => { const { seen, rest } = missing(idea, lang, v, base); return !seen.length && (kind === "png" || kind === "svg" || !rest.length) })

/** A day as what stands around the idea says it, and as it is said where the person lives. The digits are those of all other numbers here. A browser does not know every way Arabic is spoken. */
const when = (at: string, { lang = "en", rtl }: Pick<Tongue, "lang" | "rtl">) => new Date(at).toLocaleDateString([navigator.languages.find((l) => l.split("-")[0] === lang) ?? lang, rtl && lang !== "en" ? "ar" : "en"].filter(called).map((l) => `${l}-u-nu-latn`), { day: "numeric", month: "long", year: "numeric" })
/** Beside the link of a find: how old its page is, and that nobody found it there. */
const notes = (f: Find, on: Tongue) => [f.date && when(`${f.date}T12:00`, on), !f.quote && on.t("not checked")].filter(Boolean)
const listed = (all: unknown[], { rtl }: Tongue) => all.join(rtl ? "، " : ", ")
const nameOf = (idea: Idea, v: Version, [on] = tongues(idea, v)) => `${on.say(idea.name)}${on.rtl ? "،" : ","} ${on.t("version")} ${v.id}`
/** Two versions, the older first. */
const order = (v: Version, base: Version | null): [Version, Version] => (!base ? [v, v] : base.id < v.id ? [base, v] : [v, base])
/** What is said about a part: what is new in it, and what is gone since the version before. */
function points(part: Part, from: Version, to: Version): (Point & { kind: Piece["kind"] })[] {
  const { fresh, gone } = since(from, to), added = from !== to ? fresh : []
  return [...said(to).map((p) => ({ ...p, kind: added.includes(p) ? "new" as const : "same" as const })), ...gone.map((p) => ({ ...p, kind: "gone" as const }))].filter((p) => p.part === part)
}
/** What was tried out in the real world by then, and what is to find out still: what is being tried first. */
const tried = (v: Version) => v.words.filter((w) => w.tried)
const asked = (idea: Idea, v: Version) => [...(idea.try?.since ? [idea.try.do] : []), ...(v.sheet?.next ?? []), ...idea.open.map((o) => o.q)]
/** What a petal says, in words. */
const state = (fill: number | null): Label => fill === null ? "Nothing said yet" : !fill ? "A guess" : fill < KNOWN ? "Partly known" : "Known"

// The picture: the flower with its names, the idea in its words, and what is known of each part. All of it is drawn by hand, so that a PNG and an SVG are the same.
const PAPER = { bg: "#ffffff", ink: "#171717", muted: "#6b6b6b", line: "#e5e5e5", new: "#15803d", gone: "#c02626" }
const NIGHT = { bg: "#0f0f0f", ink: "#fafafa", muted: "#a3a3a3", line: "#2e2e2e", new: "#4ade80", gone: "#f87171" }
let C = PAPER
const FONT = "system-ui, -apple-system, Segoe UI, sans-serif", W = 1120, SIDE = 440, GAP = 44
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

type Bit = { text: string; kind: Piece["kind"] | "quiet" }
let pen: CanvasRenderingContext2D | undefined
/** In lines no wider than `max`: cut between two words, or inside one that is wider than that. An empty one parts two paragraphs. */
function wrap(bits: Bit[], max: number, size: number, weight = 400): Bit[][] {
  pen ??= document.createElement("canvas").getContext("2d")!
  pen.font = `${weight} ${size}px ${FONT}`
  const lines: Bit[][] = [[]], wide = (t: string) => pen!.measureText(t).width
  let x = 0
  const next = () => { lines.push([]); x = 0 }
  const put = (text: string, kind: Bit["kind"], w: number) => { const last = lines.at(-1)!.at(-1); if (last?.kind === kind) last.text += text; else lines.at(-1)!.push({ text, kind }); x += w }
  for (const { text, kind: marked } of bits) for (const word of text.split(/(\s+)/)) {
    const kind = marked !== "quiet" && !word.trim() && text.trimEnd().length < text.length && text.endsWith(word) ? "same" : marked
    if (word.includes("\n")) { next(); next(); continue }
    if (!word || !word.trim() && !x) continue
    const w = wide(word)
    if (x + w <= max || !word.trim()) put(word, kind, w)
    else {
      if (x) next()
      if (w <= max) put(word, kind, w)
      else for (const letter of word) { const one = wide(letter); if (x + one > max) next(); put(letter, kind, one) }
    }
  }
  return lines
}
/** Lines from `y` down, and where the next thing can stand. Text of a language that is read from the right starts there. */
function write(lines: Bit[][], x: number, y: number, size: number, step: number, { weight = 400, fill = C.ink, rtl = false } = {}): [string, number] {
  let out = ""
  for (const line of lines) {
    if (!line.length) { y += step * 0.45; continue }
    const last = line.at(-1)!
    last.text = last.text.trimEnd()
    out += `<text x="${x}" y="${y + size}" font-size="${size}" font-weight="${weight}" fill="${fill}" xml:space="preserve"${rtl ? ` direction="rtl"` : ""}>${line.map(({ text, kind }) => kind === "same" ? esc(text)
      : `<tspan fill="${kind === "quiet" ? C.muted : C[kind]}"${kind === "quiet" ? "" : ` text-decoration="${kind === "new" ? "underline" : "line-through"}"`}>${esc(text)}</tspan>`).join("")}</text>`
    y += step
  }
  return [out, y]
}

const LEAF = path(RING.map((v, i) => (i === 1 || i === 3 ? v : v - RING[0])) as Shape), LONG = RING[5] - RING[0]
/** A petal that stands on its foot: full as far as it is known, twice as much being twice as large, an outline for a guess, dashed where nothing is said. */
const leaf = (fill: number | null, line: number, ink = C.ink) => `<path d="${LEAF}" fill="${ink}" fill-opacity="0.06" stroke="${ink}" stroke-width="${line}"${fill === null ? ` stroke-opacity="0.5" stroke-dasharray="${line * 2.4} ${line * 2.2}"` : ""}/>${fill ? `<path d="${LEAF}" fill="${ink}" transform="scale(${+Math.sqrt(fill).toFixed(3)})"/>` : ""}`
/** As a sign, in a box of `size`. */
const sign = (fill: number | null, x: number, y: number, size: number, ink?: string) => `<g transform="translate(${x + size / 2} ${y + size / 2}) scale(${size / 13}) translate(0 ${LONG / 2})">${leaf(fill, 1.05, ink)}</g>`

/** The parts as petals, each with its name at its tip, in the order they are read. All around, without a stem and the dot, which would make it our logo. */
function petals(cx: number, cy: number, known: (number | null)[], on: Tongue[], room: number) {
  const far = 112, foot = RING[0] - 1.5, k = far / (foot + LONG)
  return KEYS.map((key, i) => {
    const turn = (-90 + (i * 360) / KEYS.length) * (on[0].rtl ? -1 : 1), a = (turn * Math.PI) / 180, x = cx + Math.sin(a) * (far + 14), y = cy - Math.cos(a) * (far + 14), up = Math.cos(a)
    const lines = on.flatMap(({ t }, n) => wrap([{ text: t(PARTS[key]), kind: "same" }], room, 14, 500).map((l) => ({ text: l.map((b) => b.text).join("").trim(), n })))
    const line = (j: number) => Math.abs(up) < 0.1 ? y + 5 + (j - (lines.length - 1) / 2) * 18 : up > 0 ? y - (lines.length - 1 - j) * 18 : y + 10 + j * 18
    return `<g transform="translate(${cx} ${cy}) rotate(${turn}) scale(${k}) translate(0 ${-foot})">${leaf(known[i], 0.26)}</g>`
      + lines.map(({ text, n }, j) => `<text x="${x}" y="${line(j)}" font-size="14" font-weight="500" text-anchor="${Math.sin(a) < 0 ? "end" : "start"}" fill="${(known[i] ?? 0) >= KNOWN && !n ? C.ink : C.muted}">${esc(text)}</text>`).join("")
  }).join("")
}

/** A column of the picture, and the language that is said in it. */
interface Box { on: Tongue; x: number; w: number }
/** Where something stands that is `dx` from where a line of the column starts. */
const at = ({ on, x, w }: Box, dx: number, size = 0) => (on.rtl ? x + w - dx - size : x + dx)

export function picture(idea: Idea, v: Version, base: Version | null, dark = false, says = tongues(idea, v)) {
  C = dark ? NIGHT : PAPER
  const [from, to] = order(v, base), known = fills(to.sheet), [first] = says, two = says.length > 1
  let out = "", y = 0
  /** The same in each language, beside each other. What comes next stands under the longer one. */
  const each = (boxes: Box[], draw: (box: Box, y: number) => [string, number]) => { const all = boxes.map((b) => draw(b, y)); out += all.map(([svg]) => svg).join(""); y = Math.max(...all.map(([, end]) => end)) }
  const put = (box: Box, bits: Bit[], y: number, size: number, step: number, dx = 0, look: { weight?: number; fill?: string } = {}) => write(wrap(bits, box.w - dx, size, look.weight), at(box, dx), y, size, step, { ...look, rtl: box.on.rtl })
  const plain = (text: string, kind: Bit["kind"] = "same"): Bit[] => [{ text, kind }]
  // Two languages have a half each, on the side they are read from.
  const half = (W - GAP) / 2, halves = says.map((on, i) => ({ on, w: half, x: i > 0 !== first.rtl ? half + GAP : 0 }))

  // The idea in its own words, beside the flower; under it, where it is said twice.
  const beside = two ? halves : [{ on: first, w: W - SIDE - 20, x: first.rtl ? 0 : SIDE + 20 }]
  each(beside, (b, y) => put(b, plain(b.on.say(idea.name)), y, 32, 40, 0, { weight: 650 }))
  y += 4
  for (const x of base ? [from, to] : [to]) each(beside, (b, y) => put(b, plain(`${x.id}  ${b.on.say(x.title)}`, !base ? "same" : x === from ? "gone" : "new"), y, 15, 22, 0, { fill: C.muted }))
  y += 18
  each(beside, (b, y) => put(b, base ? compare(b.on.say(from.text), b.on.say(to.text)) : plain(b.on.say(to.text)), y, 17, 28))
  const text = `<g transform="translate(0 ${two ? 366 : Math.max(0, (330 - y) / 2)})">${out}</g>`, tall = two ? y + 366 : Math.max(y, 330)
  // At the top of a text that goes on and on, too.
  out = text + petals(two ? W / 2 : first.rtl ? W - 214 : 214, two ? 165 : Math.min(tall / 2, 260), known, says, two ? 170 : 88)
  y = tall

  if (to.sheet) {
    out += `<path d="M0 ${y + 24}H${W}" stroke="${C.line}"/>`
    y += 52
    /** What is said of one part, line by line. */
    const part = (i: number, boxes: Box[]) => {
      const list = points(KEYS[i], from, to)
      each(boxes, (b, y) => [sign(known[i], at(b, 0, 18), y - 2, 18) + put(b, plain(b.on.t(PARTS[KEYS[i]])), y - 3, 15, 20, 28, { weight: 600 })[0], y + 30])
      for (const p of list) {
        each(boxes, (b, y) => { const [svg, end] = put(b, [{ text: b.on.say(p.text), kind: p.kind }, ...(p.url ? plain(` (${site(p.url)})`, "quiet") : [])], y, 14.5, 21, 28); return [sign(p.basis === "guess" ? 0 : 1, at(b, 2, 13), y + 2.5, 13, p.kind === "same" ? undefined : C[p.kind]) + svg, end] })
        y += 7
      }
      if (!list.length) each(boxes, (b, y) => [put(b, plain(b.on.t("Nothing said yet"), "quiet"), y, 14.5, 21, 28)[0], y + 28])
    }
    if (two) KEYS.forEach((_, i) => { part(i, halves); y += 24 })
    else for (const row of [[0, 1, 2], [3, 4, 5], [6]]) {
      const top = y, last = row.length - 1, wide = (W - last * GAP) / row.length
      y = Math.max(...row.map((i, col) => { y = top; part(i, [{ on: first, w: wide, x: (first.rtl ? last - col : col) * (wide + GAP) }]); return y })) + 24
    }
    y -= 24
    if (readPrefs().legend) {
      const list = KEYS.flatMap((k) => points(k, from, to)), linked = list.find((p) => p.url)
      out += `<path d="M0 ${y + 6}H${W}" stroke="${C.line}"/>`
      y += 20
      // As many to a line as there is room for.
      each(two ? halves : [{ on: first, w: W, x: 0 }], (b, y) => {
        let x = 0, svg = ""
        const key = (label: Label, look: number | null | string | undefined, kind: Bit["kind"] = "quiet") => {
          const own = typeof look === "string" ? `(${look})  ` : "", name = own + b.on.t(label), sized = own || look === undefined ? 0 : 22, wide = sized + wrap(plain(name), W, 13).flat().reduce((sum, bit) => sum + pen!.measureText(bit.text).width, 0)
          if (x && x + wide > b.w) { x = 0; y += 22 }
          svg += (sized ? sign(look as number | null, at(b, x, 15), y, 15) : "") + write([plain(name, kind)], at(b, x + sized), y - 2, 13, 0, { rtl: b.on.rtl })[0]
          x += wide + 22
        }
        if (list.some((p) => p.basis !== "guess")) key("Known", 1)
        if (list.some((p) => p.basis === "guess")) key("A guess", 0)
        if (known.includes(null)) key("Nothing said yet", null)
        if (linked) key("Found on the web", site(linked.url!))
        if (base) { key("New", undefined, "new"); key("Gone", undefined, "gone") }
        return [svg, y + 18]
      })
    }
  }
  const w = W + 96, h = Math.ceil(y) + 96
  // Shown small, Safari and Firefox set the letters wider than they were measured, and a line ran out of the picture.
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-48 -48 ${w} ${h}" width="${w}" height="${h}" font-family="${FONT}" text-rendering="geometricPrecision"><rect x="-48" y="-48" width="${w}" height="${h}" fill="${C.bg}"/>${out}</svg>`
}

function save(href: string, file: string) {
  const a = document.createElement("a")
  a.href = href
  a.download = file
  a.click()
}
function saveFile(what: Blob, file: string) {
  const url = URL.createObjectURL(what)
  save(url, file)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function savePng(svg: string, name: string) {
  const img = new Image()
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)
  await img.decode()
  const c = document.createElement("canvas")
  c.width = img.width * 2
  c.height = img.height * 2
  const g = c.getContext("2d")!
  g.scale(2, 2)
  g.drawImage(img, 0, 0)
  save(c.toDataURL("image/png"), name + ".png")
}

export function markdown(idea: Idea, v: Version, says = tongues(idea, v)) {
  return says.map((on) => {
    const { t, say } = on, web = research(idea, v), brief = briefed(idea, v)?.brief, out = [`# ${say(idea.name)}`, say(v.text)]
    // The link comes last: a day after it would stand on its other side where one reads from the right.
    const find = (list: Find[]) => list.map((f) => { const name = f.name ?? f.q; return `- ${name ? `**${say(name)}**: ` : ""}${say(f.text)} (${listed([...notes(f, on), f.url], on)})` }).join("\n")
    const add = (title: Label, body: string, level = "##") => { if (body) out.push(`${level} ${t(title)}`, body) }
    if (brief) out.push(`## ${t("The brief")}`, brief.map((it) => `- **${t(BRIEF[it.of])}**: ${say(it.text)}${it.basis === "guess" ? ` (${t("A guess")})` : ""}`).join("\n"))
    if (v.sheet) out.push(`## ${t("What is known and what is a guess")}`)
    for (const part of KEYS) add(PARTS[part], said(v).filter((p) => p.part === part).map((p) => `- ${say(p.text)}${p.basis === "guess" ? ` (${t("A guess")})` : ""}${p.url ? ` (${p.url})` : ""}`).join("\n"), "###")
    if (tried(v).length) out.push(`## ${t("What was tried")}`, ...tried(v).map((w) => `- **${say(w.asked!)}** ${say(w.said)}\n  - ${t("Right if")}: ${say(w.yes!)}\n  - ${t("Wrong if")}: ${say(w.no!)}`))
    const sum = counted(idea, v)?.numbers
    if (sum) {
      const to = t("1 to 2"), { once = [], people = [] } = sum, ends = months(sum)
      const list = (of: Count[], by: string) => of.map((n, i) => `- ${i ? by : ""}${much(n, to)} ${say(n.name)}${n.basis === "guess" ? ` (${t("A guess")})` : ""}${n.url && n.basis !== "said" ? ` (${n.url})` : ""}`).join("\n")
      out.push(`## ${t("The numbers")}`, say(sum.title), ...sum.lines.flatMap((row) => [`### ${say(row.name)}: ${row.out ? "\u2212 " : ""}${comesTo(comes(row), say(sum.unit), to)}`, list(row.of, "× ")]), `**${t(leaves(sum))}: ${comesTo(range(sum), say(sum.unit), to)}**`)
      if (once.length) out.push(`### ${t("To start")}: ${comesTo(starts(sum), say(sum.money!), to)}`, list(once, "+ "))
      if (ends) out.push(`**${t("Months to earn it back")}: ${back(ends, to, t("1 or more"))}**`)
      add("The market", list(people, ""), "###")
    }
    add("Still to find out", asked(idea, v).map((q) => `- ${say(q)}`).join("\n"))
    if (web) {
      out.push(`## ${t("What the web says")}`, when(web.at, on))
      add("What was asked", find(web.answers), "###")
      add("There already", find(web.others), "###")
      add("What nobody seems to do yet", say(web.gap), "###")
      add("For it", find(web.support), "###")
      add("Against it", find(web.against), "###")
    }
    return out.join("\n\n") + "\n"
  }).join("\n---\n\n")
}

const text = (t: string) => t.split(/\n+/).filter((p) => p.trim()).map((p, i) => <p key={i}>{p}</p>)
const Link = ({ url }: { url: string }) => <a href={url}>{site(url)}</a>
const EDIT = { new: "add", gone: "del", same: undefined }

/** An idea's document opens on its cover; what changed between two versions opens with its name. `first`: only as much as its first page can hold. */
function Doc({ idea, v, base, says = tongues(idea, v), first }: { idea: Idea; v: Version; base: Version | null; says?: Tongue[]; first?: boolean }) {
  const [from, to] = order(v, base), web = base ? undefined : research(idea, to), known = fills(to.sheet), all = said(to), open = guesses(to)
  const next = base ? [] : asked(idea, to), brief = base ? undefined : briefed(idea, to)?.brief, sum = base ? undefined : counted(idea, to)?.numbers
  // As much of the idea as a cover has room for; a longer one has a page of its own.
  const long = Math.max(...says.map(({ say }) => say(to.text).length)) > (says.length > 1 ? 600 : 900)
  const parts = KEYS.map((part) => ({ part, list: points(part, from, to) })).filter(({ list }) => list.length && (!base || list.some((p) => p.kind !== "same")))
  /** The same line in each language, beside each other. A page ends between two of them. */
  const Row = ({ as: Tag = "div", className, more, children }: { as?: "div" | "li"; className?: string; more?: boolean; children: (on: Tongue) => ReactNode }) => (
    <Tag className={cn("row", className)} data-more={more || undefined}>{says.map((on, i) => <div key={i} lang={on.lang} dir={on.rtl ? "rtl" : "ltr"}>{children(on)}</div>)}</Tag>
  )
  /** What a part of the numbers says, with its picture, beside what it hangs on. */
  const Says = ({ of, picture, children }: { of: keyof typeof plain; picture?: (on: Tongue) => ReactNode; children: ReactNode }) => (
    <div className="count"><div>{children}</div><Row>{(on) => <><h3><bdi className="along">{plain[of](sum!, on)}</bdi></h3>{picture?.(on)}</>}</Row></div>
  )
  /** What is paid once. Where nothing of that comes back, that is all there is to say. */
  const start = (sum: Numbers) => <Counts name={({ t }) => t("To start")} comes={({ t, say }) => comesTo(starts(sum), say(sum.money!), t("1 to 2"))} of={sum.once!} by="+ " />
  /** Without a `by` they are the people there are. */
  const Counts = ({ name, comes, of, by }: { name: (on: Tongue) => string; comes?: (on: Tongue) => string; of: Count[]; by?: string }) => (
    <div className="known">
      <Row className="head">{(on) => <h3><bdi>{name(on)}</bdi>{comes && <b className="ms-auto"><bdi>{comes(on)}</bdi></b>}</h3>}</Row>
      <ul className="points">{of.map((n, i) => <Row as="li" key={n.name}>{({ t, say, dir }) => <>{by ? <Petal fill={n.basis === "guess" ? 0 : 1} /> : <Which i={i} />}<span dir={dir(n.name)}>{i > 0 && by}<b><bdi>{much(n, t("1 to 2"))}</bdi></b> {say(n.name)}{n.url && n.basis !== "said" && <> <Link url={n.url} /></>}</span>{!by && <span className="quiet ms-auto shrink-0">{SIZES[i]}</span>}</>}</Row>)}</ul>
    </div>
  )
  const Title = ({ of, also }: { of: Label; also?: (on: Tongue) => ReactNode }) => <Row className="head">{(on) => <h2><bdi>{on.t(of)}</bdi>{also?.(on)}</h2>}</Row>
  const Finds = ({ title, list }: { title: Label; list: Find[] }) => list.map((f, i) => (
    <Row key={i} className="part" more={i > 0}>{(on) => { const { t, say, dir } = on, name = say(f.name ?? f.q ?? ""); return <><h4>{!i && <bdi>{t(title)}</bdi>}</h4><p dir={dir(f.text)}>{name && <b><bdi>{name}</bdi>{/[.?!…؟。]$/.test(name) ? "" : "."} </b>}{say(f.text)} <Link url={f.url} /> <bdi className="quiet">{listed(notes(f, on), on)}</bdi></p></> }}</Row>
  ))
  return (
    <article className={cn("paper", says.length > 1 && "two")} dir={says[0].rtl ? "rtl" : "ltr"}>
      {base ? (
        <Row>{({ say, dir, ...on }) => <>
          <p className="top"><bdi>{when(to.at, on)}</bdi></p>
          <h1 dir={dir(idea.name)}>{say(idea.name)}</h1>
          <p className="about" dir={dir(from.title)}><span className="del">{from.id} {say(from.title)}</span></p>
          <p className="about" dir={dir(to.title)}><span className="add">{to.id} {say(to.title)}</span></p>
          <div className="diff" dir={dir(to.text)}>{compare(say(from.text), say(to.text)).map((d, i) => <span key={i} className={EDIT[d.kind]}>{d.text}</span>)}</div>
        </>}</Row>
      ) : (
        <header className="cover">
          <img alt="" src={bloom(idea.name, "#fafafa", all.length ? (all.length - open) / all.length : 0)} />
          <Row>{({ say, dir, ...on }) => <>
            <p className="top"><bdi>{when(to.at, on)}</bdi></p>
            <h1 dir={dir(idea.name)}>{say(idea.name)}</h1>
            {!long && <div className="about" dir={dir(to.text)}>{text(say(to.text))}</div>}
          </>}</Row>
          {to.sheet && <Row className="stands">{({ t }) => <>
            <p className="total"><bdi><strong>{open}</strong> / {all.length} {t("still guesses")}</bdi></p>
            <ol>{KEYS.map((part, i) => <li key={part}><Petal fill={known[i]} /><bdi>{t(PARTS[part])}</bdi><span><bdi>{t(state(known[i]))}</bdi></span></li>)}</ol>
          </>}</Row>}
        </header>
      )}
      {!(first && !base) && <>
        {!base && long && <section className="fresh-page"><Title of="The idea" /><Row>{({ say, dir }) => <div className="words" dir={dir(to.text)}>{text(say(to.text))}</div>}</Row></section>}
        {brief && <section className="whole"><Title of="The brief" />{(Object.keys(BRIEF) as (keyof typeof BRIEF)[]).map((of) => { const list = brief.filter((it) => it.of === of); return list.length > 0 && <div key={of} className="known">
          <Row className="head">{({ t }) => <h3><bdi>{t(BRIEF[of])}</bdi></h3>}</Row>
          <ul className="points">{list.map((it) => <Row as="li" key={it.text}>{({ say, dir }) => <><Petal fill={it.basis === "guess" ? 0 : 1} /><span dir={dir(it.text)}>{say(it.text)}</span></>}</Row>)}</ul>
        </div> })}</section>}
        {parts.length > 0 && (
          <section>
            <Title of={base ? "What changed" : "What is known and what is a guess"} />
            {parts.map(({ part, list }) => { const fill = known[KEYS.indexOf(part)]; return (
              <div key={part} className="known">
                <Row className="head">{({ t }) => <h3><Petal fill={fill} /><bdi>{t(PARTS[part])}</bdi><span><bdi>{t(state(fill))}</bdi></span></h3>}</Row>
                <ul className="points">{list.map((p, i) => <Row as="li" key={i}>{({ say, dir }) => <><Petal fill={p.basis === "guess" ? 0 : 1} /><span dir={dir(p.text)}><span className={EDIT[p.kind]}>{say(p.text)}</span>{p.url && <> <Link url={p.url} /></>}</span></>}</Row>)}</ul>
              </div>
            ) })}
          </section>
        )}
        {!base && tried(to).length > 0 && <section className="whole"><Title of="What was tried" />{tried(to).map((w) => <Row key={w.said} className="part">{({ t, say, dir }) => <>
          <h4 dir={dir(w.asked!)}>{say(w.asked!)}</h4>
          <div dir={dir(w.said)}><p>{say(w.said)}</p><p className="quiet">{t("Right if")}: {say(w.yes!)}</p><p className="quiet">{t("Wrong if")}: {say(w.no!)}</p></div>
        </>}</Row>)}</section>}
        {sum && (
          <section>
            <Title of="The numbers" also={({ say }) => <span><bdi>{say(sum.title)}</bdi></span>} />
            <Says of="sum" picture={range(sum)[0] < range(sum)[1] ? (on) => <><Heap sum={sum} on={on} /><p className="quiet"><bdi>{on.t("50 ways it can go, all as likely")}</bdi></p></> : undefined}>
              {sum.lines.map((row, i) => <Counts key={i} name={({ say }) => say(row.name)} comes={({ t, say }) => (row.out ? "\u2212 " : "") + comesTo(comes(row), say(sum.unit), t("1 to 2"))} of={row.of} by="× " />)}
            </Says>
            {!!sum.once?.length && (earns(sum) ? <Says of="start" picture={(on) => <Boxes sum={sum} on={on} />}>{start(sum)}</Says> : <div className="count">{start(sum)}</div>)}
            {!!sum.people?.length && <Says of="market" picture={(on) => <Crowd sum={sum} on={on} />}><Counts name={({ t }) => t("The market")} of={sum.people} /></Says>}
          </section>
        )}
        {next.length > 0 && <section className="whole"><Title of="Still to find out" /><ul className="asks">{next.map((q) => <Row as="li" key={q}>{({ say, dir }) => <p dir={dir(q)}>{say(q)}</p>}</Row>)}</ul></section>}
        {web && (
          <section>
            <Title of="What the web says" also={(on) => <span><bdi>{when(web.at, on)}</bdi></span>} />
            <Finds title="What was asked" list={web.answers} />
            <Finds title="There already" list={web.others} />
            {web.gap && <Row className="part">{({ t, say, dir }) => <><h4><bdi>{t("What nobody seems to do yet")}</bdi></h4><p dir={dir(web.gap)}>{say(web.gap)}</p></>}</Row>}
            <Finds title="For it" list={web.support} />
            <Finds title="Against it" list={web.against} />
          </section>
        )}
        {!base && !!to.directions?.length && <section><Title of="Other directions" />{to.directions.map((way) => <Row key={way.title} className="part">{({ say, dir }) => <><h4 dir={dir(way.title)}>{say(way.title)}</h4><div dir={dir(way.text)}><p>{say(way.text)}</p>{way.cost && <p className="quiet">{say(way.cost)}</p>}</div></>}</Row>)}</section>}
        {!base && to.parent !== null && <section className="whole"><Title of="How it got here" />{roots(idea, to).reverse().map((x) => <Row key={x.id} className="part">{({ say, dir, ...on }) => <><h4><bdi>{when(x.at, on)}</bdi></h4><p dir={dir(x.title)}>{x.id} {say(x.title)}</p></>}</Row>)}</section>}
      </>}
    </article>
  )
}

/** The document as it is printed. */
function paper(idea: Idea, v: Version, base: Version | null) {
  const el = document.createElement("div"), [on] = tongues(idea, v)
  el.id = "paper"
  // The idea's name and the page number under every page; a margin of its own also keeps the browser's address out.
  const foot = document.createElement("style"), none = "@bottom-left { content: none; } @bottom-right { content: none; }"
  foot.textContent = `@media print { @page { @bottom-left { content: ${JSON.stringify(on.say(idea.name)).replace(/</g, "\\3c ")}; } @bottom-right { content: counter(page); } }${base ? "" : ` @page :first { margin: 0; ${none} }`} }`
  el.append(foot)
  const root = createRoot(el.appendChild(document.createElement("div")))
  flushSync(() => root.render(<Doc idea={idea} v={v} base={base} />))
  return { el, gone: () => { root.unmount(); el.remove() } }
}
function printDoc(idea: Idea, v: Version, base: Version | null) {
  const { el, gone } = paper(idea, v, base), title = document.title
  document.body.append(el)
  document.title = nameOf(idea, v)
  addEventListener("afterprint", () => { gone(); document.title = title }, { once: true })
  print()
}
/** The same as a page that needs nothing else: its words, how they look, and the letters they are set in. */
async function whole(idea: Idea, v: Version, base: Version | null) {
  const { el, gone } = paper(idea, v, base), body = el.outerHTML
  gone()
  const read = (at: string) => fetch(at).then((r) => r.arrayBuffer()), look = new TextDecoder().decode(await read(document.querySelector<HTMLLinkElement>("link[rel=stylesheet]")!.href)), [letters] = /\/assets\/[^)]+\.woff2/.exec(look)!
  return `<title>${esc(nameOf(idea, v))}</title><style>@page { size: A4; }${look.replace(letters, `data:font/woff2;base64,${btoa(String.fromCharCode(...new Uint8Array(await read(letters))))}`)}</style>${body}`
}
let shown: ReturnType<typeof setTimeout> | undefined
/** As a file, which a browser of this computer makes and Nod says is there. Where none can, it is printed from here. */
async function savePdf(idea: Idea, v: Version, base: Version | null) {
  clearTimeout(shown)
  set({ pdf: "making" })
  const file = await whole(idea, v, base).then(drawn, () => null)
  set({ pdf: file && "made" })
  if (!file) return printDoc(idea, v, base)
  saveFile(file, nameOf(idea, v) + ".pdf")
  mascot.does("glad", "Your PDF is ready")
  shown = setTimeout(() => set({ pdf: null }), 1600)
}
/** On what makes a PDF: that it is at it, and that it is there. */
export function Making({ icon }: { icon: ReactNode }) {
  const { pdf } = useNow()
  return pdf === "making" ? <LoaderCircle className="animate-spin motion-reduce:animate-none" /> : <Swap on={!!pdf} from={icon} to={<Check />} />
}

const isDark = () => document.documentElement.classList.contains("dark")
export async function quickExport(kind: Kind, idea: Idea, v: Version) {
  if (kind === "md") return navigator.clipboard.writeText(markdown(idea, v))
  if (kind === "pdf") return savePdf(idea, v, null)
  const svg = picture(idea, v, null, isDark())
  if (kind === "png") return savePng(svg, nameOf(idea, v))
  saveFile(new Blob([svg], { type: "image/svg+xml" }), nameOf(idea, v) + ".svg")
}

/** One of the files there are to have: what it looks like, and all of it is the button that makes it, once all of it is said. */
function Tile({ id, label, icon, off, dim, onClick, children }: { id: string; label: string; icon: ReactNode; off: boolean; dim: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <div className={cn("group relative grid min-w-0 rounded-xl bg-muted/50 transition-colors duration-150", !off && "hover:bg-muted")}>
      <div aria-hidden inert className={cn("relative h-60 overflow-hidden rounded-t-xl transition-opacity duration-300 [--k:0.17] max-[22rem]:[--k:0.13] sm:h-88 sm:[--k:0.27]", dim && "opacity-35")}>
        <div key={id} ref={swaps} className="flex size-full animate-in items-center justify-center p-3 animation-duration-300 fade-in-0 sm:p-5">{children}</div>
      </div>
      <button type="button" disabled={off} onClick={onClick} className="flex min-h-11 items-center justify-center gap-2 px-1 pb-1 text-sm font-medium whitespace-nowrap transition-opacity max-[374px]:gap-1 max-[374px]:text-xs outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50 disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0">{icon}{label}</button>
    </div>
  )
}

/** `open` with one of the files: that one is wanted, and goes out as soon as the person said in which language. */
export const ExportDialog = ({ idea, v, open, onClose, onReady }: { idea: Idea | null; v?: Version; open: boolean | Kind; onClose: () => void; onReady: (kind: Kind) => void }) => (
  <Dialog open={!!open && !!v} onOpenChange={(o) => !o && onClose()}>
    <DialogContent aria-describedby={undefined} className="rounded-2xl p-2 sm:max-w-3xl">{idea && v && <Export idea={idea} at={v.id} wants={typeof open === "string" ? open : undefined} onReady={onReady} />}</DialogContent>
  </Dialog>
)

const EDGE = "rounded-[3px] shadow-lg ring-1 ring-black/10 dark:ring-white/15"
/** The first page of it, `--k` times as large as it is printed. */
export function FirstPage({ idea, v, base = null }: { idea: Idea; v: Version; base?: Version | null }) {
  const page = useMemo(() => <Doc idea={idea} v={v} base={base} first />, [idea, v, base])
  return <div className={`relative h-[calc(1123px*var(--k))] w-[calc(794px*var(--k))] shrink-0 overflow-hidden bg-white has-[.cover]:bg-[#0a0a0a] ${EDGE}`}><div className="sheet absolute top-0 left-0 h-[1123px] w-[794px] origin-top-left scale-(--k)">{page}</div></div>
}

function Export({ idea, at, wants, onReady }: { idea: Idea; at: number; wants?: Kind; onReady: (kind: Kind) => void }) {
  const [id, setId] = useState(String(at)), [other, setWith] = useState("none"), [saved, setSaved] = useState(false), { legend } = usePrefs()
  const find = (id: string) => idea.versions.find((x) => String(x.id) === id) ?? null, v = find(id)!, base = find(other)
  const [going, setGoing] = useState<{ to: string[]; since: number }>(), [wrong, setWrong] = useState(""), work = useRef<AbortController>(null)
  const asks = !idea.out && own(idea) !== "en", asked = !!going && String(going.to) !== String(idea.out ?? [])
  // What was not said yet cannot be had yet: until then the picture of what was there before is dim.
  const seen = !asked && (asks || ready(idea, v, "png", base)), all = !asked && (asks || ready(idea, v, "pdf", base))

  /** In these languages from now on. What was never said in them comes in rounds: what one sees first, then the rest. */
  const speak = async (to: string[]) => {
    work.current?.abort()
    const { signal } = work.current = new AbortController()
    setGoing({ to, since: Date.now() }); setWrong("")
    try {
      for (let now: Idea; now = await translate(v.id, to, base?.id, signal), !ready(now, version(now, v.id), "pdf", base && version(now, base.id));) { to = now.out!; setGoing((was) => was && { ...was, to }) }
    } catch (e) { if (!signal.aborted) setWrong((e as Error).message) }
    if (!signal.aborted) { work.current = null; setGoing(undefined) }
  }
  // Another version, or a newer one than the last that was said in them; and what the AI was still at while one looked.
  const wanted = going?.to ?? idea.out
  useEffect(() => { if (wanted && !ready({ ...idea, out: wanted }, v, "pdf", base)) void speak(wanted) }, [id, other])
  useEffect(() => { if (wanted && !work.current && !ready(idea, v, "pdf", base)) void speak(wanted) }, [idea])
  useEffect(() => () => work.current?.abort(), [])
  useEffect(() => { if (wants && !asks && ready(idea, v, wants)) onReady(wants) }, [idea])

  const svg = useMemo(() => picture(idea, v, base, isDark()), [idea, v, base, legend]), { pdf } = useNow(), [listing, setListing] = useState(false)
  const png = async () => { await savePng(svg, nameOf(idea, v)); setSaved(true); setTimeout(() => setSaved(false), 1200) }
  const names = idea.versions.map((x) => [String(x.id), String(x.id)] as [string, string]), key = `${id} ${other} ${idea.out} ${seen}`
  return (
    <div onKeyDown={(e) => { if (listing && e.key === "Escape") { e.stopPropagation(); setListing(false) } }} className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <DialogTitle className="flex min-h-8 items-center gap-2 ps-3 pe-10 text-[13px] leading-5 font-normal text-muted-foreground"><Download aria-hidden className="size-4 shrink-0" />{wants ? AS[wants] : "Export"}</DialogTitle>
      {/* Which language takes the place of what it is for: nothing grows, and all of them have room. */}
      <div className="relative">
        <div inert={listing} className={cn("grid grid-cols-2 gap-2 transition-opacity duration-200", listing && "opacity-0")}>
          <Tile id={key} label={AS.pdf} icon={<Making icon={<FileDown />} />} off={!all || pdf === "making"} dim={!seen} onClick={() => void savePdf(idea, v, base)}><FirstPage idea={idea} v={v} base={base} /></Tile>
          <Tile id={key + legend} label={AS.png} icon={<Swap on={saved} from={<ImageDown />} to={<Check />} />} off={!seen} dim={!seen} onClick={() => void png()}>
            <img alt="" src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)} className={`max-h-full max-w-full ${EDGE}`} />
          </Tile>
        </div>
        {listing && <div ref={fades} className="absolute inset-0 animate-in overflow-clip rounded-xl bg-muted/50 animation-duration-200 fade-in-0"><Languages picked={wanted ?? []} onPick={(lang) => { setListing(false); void speak([lang]) }} /></div>}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] p-1 ps-3 text-muted-foreground">
        <Speaks idea={idea} asks={asks} going={going} wrong={wrong} listing={listing} onList={() => setListing(true)} onPick={(to) => { setListing(false); void speak(to) }} />
        <Fold open={!asks && !wants}>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2">
            {idea.versions.length > 1 && <>
              <span className="flex min-w-0 items-center gap-2.5">Version<Segmented label="Version" value={id} onChange={(x) => { setId(x); if (x === other) setWith("none") }} options={names} className="max-w-full overflow-x-auto" /></span>
              <span className="flex min-w-0 items-center gap-2.5"><span className="shrink-0">Compare with</span><Segmented label="Compare with" value={other} onChange={setWith} options={[["none", "Nothing"], ...names.filter(([x]) => x !== id)]} className="max-w-full overflow-x-auto" /></span>
            </>}
            <span className="ms-auto flex shrink-0 items-center gap-2 pe-2">Legend<Switch label="Legend" on={legend} onChange={(on) => setPref("legend", on)} /></span>
          </div>
        </Fold>
      </div>
    </div>
  )
}

/** Which language it goes out in: as it is, in the idea's own, in another one, or in both. Asked first where the idea is not in ours. */
function Speaks({ idea, asks, going, wrong, listing, onList, onPick }: { idea: Idea; asks: boolean; going?: { to: string[]; since: number }; wrong: string; /** The list of all languages is open. */ listing: boolean; onList: () => void; onPick: (to: string[]) => void }) {
  const mine = own(idea), out = going?.to ?? idea.out
  // The other one: what this idea was put into before, or ours. No language is offered that they neither wrote it in nor picked for it.
  const second = [...(out ?? []), ...Object.keys(idea.told ?? {}), "en"].find((l) => l !== mine)
  const value = !out ? mine === "en" ? mine : "" : !out.length ? "as" : out.length > 1 ? "both" : out[0], known = (lang: string) => called(lang) ?? lang
  const pick = (value: string) => value === "more" ? onList() : onPick(value === "as" ? [] : value === "both" ? [mine, second!] : [value])
  return (
    <div className="grid grid-cols-[minmax(0,1fr)]">
      <Fold open={asks && !going}><p className="pt-1 pb-3 text-[15px] leading-6 font-medium text-foreground">Which language do you want?</p></Fold>
      <div className="flex min-h-9 flex-wrap items-center gap-x-2.5 gap-y-1">
        <span className="shrink-0">Language</span>
        <Segmented label="Language" value={listing ? "more" : value} onChange={pick} className="max-w-full flex-wrap"
          options={[...(mine === "en" ? [] : [["as", "As is"] as [string, string]]), [mine, known(mine)], ...(second ? [[second, known(second)], ["both", "Both"]] as [string, string][] : []), ["more", "Other…"]]} />
        {going && <span role="status" className="flex animate-in items-center gap-2 animation-duration-200 fade-in-0"><span className="shimmer">Translating</span><Seconds since={going.since} /></span>}
      </div>
      <Wrong>{wrong}</Wrong>
    </div>
  )
}
