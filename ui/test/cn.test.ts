import assert from "node:assert/strict"
import { test } from "node:test"
import { cn } from "../src/cn.ts"

test("a part gives way to whoever uses it", () => {
  for (const [part, use, both] of [
    ["p-4 text-sm font-medium", "p-0", "text-sm font-medium p-0"], ["p-4", "px-2", "p-4 px-2"], ["px-2.5 pt-1", "p-3", "p-3"], ["rounded-lg border", "rounded-t-xl border-b", "rounded-lg border rounded-t-xl border-b"],
    ["text-sm leading-none text-muted-foreground text-start", "text-base text-foreground", "text-start text-base text-foreground"], ["border border-transparent", "border-0 border-ring", "border-0 border-ring"],
    ["flex shrink-0 flex-col flex-wrap", "flex-1 flex-row", "flex flex-wrap flex-1 flex-row"], ["size-6 w-4", "h-8", "w-4 h-8"], ["size-6", "h-8", "size-6 h-8"], ["h-7 w-8", "size-4", "size-4"], ["ring-1 ring-border ring-inset", "ring-2", "ring-border ring-inset ring-2"],
    ["hover:bg-muted dark:hover:bg-card", "hover:bg-card", "dark:hover:bg-card hover:bg-card"], ["[&_svg:not([class*='size-'])]:size-4", "[&_svg:not([class*='size-'])]:size-3", "[&_svg:not([class*='size-'])]:size-3"],
    ["relative inline-flex top-1/2 -translate-y-1/2", "absolute grid inset-0 translate-y-0", "absolute grid inset-0 translate-y-0"], ["size-3.5!", "size-4", "size-3.5! size-4"], ["bg-clip-padding text-pretty wrap-anywhere", "bg-card", "bg-clip-padding text-pretty wrap-anywhere bg-card"],
    ["animate-in animation-delay-100", "animation-duration-300", "animate-in animation-delay-100 animation-duration-300"], ["overflow-y-auto max-h-80", "overflow-hidden max-h-8", "overflow-hidden max-h-8"],
    ["px-px no-underline", "line-through", "px-px line-through"], ["underline underline-offset-2", "no-underline", "underline-offset-2 no-underline"], ["lines text-center", "text-balance align-[-0.15em]", "lines text-center text-balance align-[-0.15em]"],
  ]) assert.equal(cn(part, false, use), both)
  assert.equal(cn(" a  b", undefined, null, "", "b c"), "a b c")
})
