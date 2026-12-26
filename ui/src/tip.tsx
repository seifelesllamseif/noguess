import { createContext, use } from "react"
import { Kbd, KbdGroup } from "@/parts/kbd"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/parts/tooltip"

export const MOD = /Mac|iP/.test(navigator.platform) ? "⌘" : "Ctrl"
export const SHIFT = MOD === "⌘" ? "⇧" : "Shift"
/** What takes back that something was taken back. */
export const REDO = MOD === "⌘" ? [SHIFT, MOD, "Z"] : [MOD, "Y"]

/** The key is for something else: one types, or a dialog or a menu is open. */
export const taken = (e: KeyboardEvent) => e.target instanceof Element && !!e.target.closest("input:not([type=range]), textarea") || !!document.querySelector("[role=dialog], [role=menu]")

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
