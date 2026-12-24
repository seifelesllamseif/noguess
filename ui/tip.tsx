import { createContext, use } from "react"
import { Kbd, KbdGroup } from "@/ui/parts/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/ui/parts/tooltip"

export const MOD = /Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl"
export const SHIFT = MOD === "⌘" ? "⇧" : "Shift"

/** Something stands where the tooltips of what is in here would open. */
export const Quiet = createContext(false)

/** A tooltip. `offset` defaults to clearing the 48px bars its buttons sit in; pass a small one inside a dialog. */
export function Tip({ label, keys, side = "top", offset, children }: { label: string; keys?: string[]; side?: "top" | "bottom"; offset?: number; children: React.ReactElement }) {
  return (
    <Tooltip disabled={use(Quiet)}>
      <TooltipTrigger render={children} />
      <TooltipContent side={side} sideOffset={offset}>
        {label}
        {keys && <KbdGroup>{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</KbdGroup>}
      </TooltipContent>
    </Tooltip>
  )
}
