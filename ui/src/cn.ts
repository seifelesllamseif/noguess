/** What a class sets that begins like others which set something else. */
const KINDS: [RegExp, string][] = [
  [/^(static|relative|absolute|fixed|sticky)$/, "position"], [/^(flex|grid|block|hidden|contents|inline(-\w+)?)$/, "display"],
  [/^text-(\[[\d.]|xs|sm|base|lg|\d?xl)/, "size leading"], [/^text-(start|end|left|right|center)$/, "text:side"], [/^text-(pretty|balance)$/, "text:wrap"], [/^(no-)?underline$|^line-through$/, "text:line"], [/^font-(sans|heading)$/, "family"],
  [/^flex-(row|col)/, "direction"], [/^flex-wrap$/, "wraps"], [/^flex-/, "grow shrink basis"], [/^size-/, "w h"],
  [/^border-(dashed|solid)$/, "dashes"], [/^border-(?!\d|[tbse](-|$))/, "edge"], [/^ring-(\d|\[)/, "rings"], [/^ring-inset$/, "inner"], [/^stroke-\[/, "strokes"], [/^outline-(\d|none|hidden)/, "outlines"],
]
/** Top, bottom, left, right, start and end, for one that names no side, or two of them. */
const SIDES: Record<string, string> = { "": "tblrse", x: "lrse", y: "tb" }

function sets(name: string): string[] {
  const kind = KINDS.find(([is]) => is.test(name)), side = /^-?(p|m|inset|gap|overflow|rounded|border)-?([xytblrse])?(?=-|$)/.exec(name), edge = /^-?(top|bottom|left|right|start|end)-/.exec(name)
  return kind ? kind[1].split(" ") : side ? [...SIDES[side[2] ?? ""] ?? side[2]].map((to) => side[1] + to) : edge ? ["inset" + edge[1][0]]
    : [name.replace(/^-?(((min|max|grid|auto|col|row|scroll|underline|outline(?=-o)|animation|bg(?=-clip)|justify(?=-self))-)?[^-]+(-[xy](?=-))?).*/, "$1")]
}

/** Joins class names. Of two that set the same thing under the same condition the last one counts: a part gives way to whoever uses it. (Base UI would take a function too, which nobody here writes.) */
export function cn(...names: (string | false | null | undefined | ((state: never) => unknown))[]): string {
  const set = new Set<string>()
  return (names.filter((name) => typeof name === "string").join(" ").match(/\S+/g) ?? []).reverse().filter((name) => {
    const [, when = "", is] = /^(.*:)?(.*)$/.exec(name)!, all = sets(is).map((kind) => when + kind + is.endsWith("!"))
    return all.some((kind) => !set.has(kind)) && all.forEach((kind) => set.add(kind)) === undefined
  }).reverse().join(" ")
}
