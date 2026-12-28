import { ChevronDown } from "lucide-react"
import { cn } from "@/cn"
import { fitAll, goHere, useHere, useZoom, viewport, zoomAt } from "@/canvas"
import { Target } from "@/icons"
import { Button } from "@/parts/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/parts/dropdown-menu"
import { SHIFT, Tip } from "@/tip"

// What moves the view, on the bars of both pages.

/** In a row: its room opens and closes with it. */
export const Slide = ({ on, children }: { on: boolean; children: React.ReactNode }) => (
  <span inert={!on} className={cn("grid transition-[grid-template-columns,margin,opacity,visibility] duration-220 ease-spring motion-reduce:transition-none", on ? "grid-cols-[1fr]" : "invisible -ms-1 grid-cols-[0fr] opacity-0")}><span className="min-w-0 overflow-clip [overflow-clip-margin:4px]">{children}</span></span>
)

/** Back to the version the person is at. There already, it is a lit icon, as in a maps app. */
export function GoButton({ label }: { label: string }) {
  const here = useHere()
  return (
    <Tip label={here ? "You are here" : label} keys={[SHIFT, "2"]}>
      <Button variant="ghost" aria-label={label} aria-current={here ? "location" : undefined} onClick={() => goHere()} className={cn("gap-0 px-2", here ? "max-sm:hidden" : "text-muted-foreground")}><Target /><Slide on={!here}><span className="ps-2 pe-1 max-sm:hidden">{label}</span></Slide></Button>
    </Tip>
  )
}

export function Zoom() {
  const pct = useZoom(), to = (z: () => number) => () => zoomAt(z(), undefined, undefined, true)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" aria-label={`Zoom, ${pct}%`} className="gap-1 px-2 tabular-nums max-sm:hidden" />}>{pct}%<ChevronDown className="text-muted-foreground" /></DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem onClick={to(() => viewport.z * 1.5)}>Zoom in<DropdownMenuShortcut>+</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={to(() => viewport.z / 1.5)}>Zoom out<DropdownMenuShortcut>−</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={to(() => 1)}>Zoom to 100%<DropdownMenuShortcut>{SHIFT}0</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={fitAll}>See everything<DropdownMenuShortcut>{SHIFT}1</DropdownMenuShortcut></DropdownMenuItem>
        <DropdownMenuItem onClick={() => goHere()}>Go to this version<DropdownMenuShortcut>{SHIFT}2</DropdownMenuShortcut></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
