import { useLayoutEffect, useRef, useState } from "react"
import { cn } from "cn"

/** The highlight of what is picked in a row of choices: it glides to the next one. Its row is `relative isolate`. */
export function Pill({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null), [at, setAt] = useState({ left: 0, width: 0 })
  useLayoutEffect(() => {
    const row = ref.current!.parentElement!, find = () => {
      const { offsetLeft: left, offsetWidth: width } = row.querySelector<HTMLElement>("[aria-checked=true], [aria-pressed=true]")!
      setAt((was) => (was.left === left && was.width === width ? was : { left, width }))
    }
    find()
    // A row that was hidden on a narrow screen has its places only once it shows.
    const size = new ResizeObserver(find), picked = new MutationObserver(find)
    size.observe(row)
    picked.observe(row, { subtree: true, attributeFilter: ["aria-checked", "aria-pressed"] })
    return () => { size.disconnect(); picked.disconnect() }
  }, [])
  return <span ref={ref} aria-hidden style={at} className={cn("absolute inset-y-0.5 -z-1 transition-[left,width] duration-300 ease-spring motion-reduce:transition-none", className)} />
}
