import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/cn"
import { lanes, proven, type Version } from "@/idea"
import { still, swaps } from "@/motion"
import { Percent } from "@/proven"

const BEND = 32

/** The versions as they grew: a line goes on, and a second way out of a version starts its own. */
export function Tree({ versions, current, fresh, row, onPick }: { versions: Version[]; current: number; fresh: number | null; row: string; onPick: (id: number) => void }) {
  const list = useRef<HTMLDivElement>(null), [ys, setYs] = useState<number[]>([])
  const line = lanes(versions), most = Math.max(...line, 1), step = Math.min(14, 84 / most), x = (i: number) => 14 + line[i] * step, digits = `${versions.at(-1)!.id}`.length + "ch"
  // A long title takes two lines, so where each row is has to be read.
  useLayoutEffect(() => {
    const read = () => setYs((had) => { const now = [...list.current!.children].map((r) => (r as HTMLElement).offsetTop + 16); return `${now}` === `${had}` ? had : now })
    read()
    const size = new ResizeObserver(read)
    size.observe(list.current!)
    return () => size.disconnect()
  }, [versions.length])
  const opened = useRef(true)
  useEffect(() => {
    list.current!.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", behavior: opened.current || still() ? "instant" : "smooth" })
    opened.current = false
  }, [current])
  return (
    <div ref={swaps} className="relative">
      <div ref={list} className="grid gap-0.5">
        {versions.map((v, i) => {
          const lit = (on: boolean) => () => { document.getElementById("n:" + v.id)?.toggleAttribute("data-hover", on) }
          return (
            <button key={v.id} type="button" aria-current={v.id === current ? "true" : undefined} onPointerEnter={lit(true)} onPointerLeave={lit(false)} onClick={() => onPick(v.id)} style={{ paddingInlineStart: 24 + most * step }} className={cn(row, v.id === fresh && "animate-in animation-duration-500 fade-in-0")}>
              <span style={{ minWidth: digits }} className="text-end text-muted-foreground tabular-nums"><span className="sr-only">Version </span>{v.id}</span><bdi className="min-w-0 flex-1 text-left text-pretty wrap-anywhere">{v.title}</bdi>{v.sheet && <Percent n={proven(v.sheet).percent} />}
            </button>
          )
        })}
      </div>
      {ys.length === versions.length && (
        <svg aria-hidden className="pointer-events-none absolute inset-0 size-full overflow-visible">
          {versions.map((v, i) => {
            const p = versions.findIndex((o) => o.id === v.parent), a = ys[p], to = ys[i]
            return p >= 0 && <path key={v.id} pathLength={1} className={cn("fill-none stroke-muted-foreground/55 stroke-[1.5]", v.id === fresh && "draws")} d={x(p) === x(i) ? `M${x(p)} ${a}V${to}` : `M${x(p)} ${a}C${x(p)} ${a + BEND * 0.7} ${x(i)} ${a + BEND * 0.3} ${x(i)} ${a + BEND}V${to}`} />
          })}
          {versions.map((v, i) => <circle key={v.id} cx={x(i)} cy={ys[i]} r={5} className={cn("node-dot", v.id === current ? "fill-foreground" : "fill-muted-foreground", v.id !== current && "scale-65")} />)}
        </svg>
      )}
    </div>
  )
}
