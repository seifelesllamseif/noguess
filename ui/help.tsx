import type { ReactNode } from "react"
import { STATES, type State } from "@/lib/idea.ts"
import { Petal } from "@/ui/flower"
import { CircleHelp, OF_STATE } from "@/ui/icons"
import { Button } from "@/ui/parts/button"
import { Kbd, KbdGroup } from "@/ui/parts/kbd"
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/parts/popover"
import { Tabs, TabsContent, TabsIndicator, TabsList, TabsTrigger } from "@/ui/parts/tabs"
import { beside } from "@/ui/settings"
import { MOD, SHIFT, Tip } from "@/ui/tip"

const TAB = "h-full bg-transparent! data-active:border-transparent! data-active:shadow-none!"
const PANEL = "px-1 pb-1 transition-[opacity,visibility] duration-200 ease-in-out not-[[hidden]]:delay-150 [&[hidden]]:invisible [&[hidden]]:opacity-0"
const STANDS: Record<State, string> = { shaping: "You are still thinking it through.", parked: "It waits for another time.", dropped: "You let it go. It is still here.", building: "It is being built." }
const DASHED = <svg viewBox="0 0 20 14" className="h-3.5 w-5 fill-none stroke-current"><rect x="0.7" y="0.7" width="18.6" height="12.6" rx="3" strokeDasharray="3 2.4" strokeWidth="1.3" /></svg>

const MARKS: [sign: ReactNode, name: string, means: string][] = [
  [<Petal key="1" fill={1} />, "Known", "You said it, or a page on the web does."],
  [<Petal key="2" fill={0} />, "A guess", "Nobody has said so yet."],
  [<Petal key="3" fill={null} />, "Not said", "Nothing is said about it yet."],
  [DASHED, "A direction", "Where the idea could go. It is no version yet."],
  ...(Object.keys(STATES) as State[]).map((s): [ReactNode, string, string] => { const Sign = OF_STATE[s]; return [<Sign key={s} />, STATES[s], STANDS[s]] }),
]
const KEYS: [string, ...string[][]][] = [
  ["Search", [MOD, "K"]],
  ["Change it", ["C"]],
  ["Back, on again", [MOD, "Z"], [SHIFT, MOD, "Z"]],
  ["Move the map", ["Scroll"], ["Drag"]],
  ["Zoom", [MOD, "Scroll"], ["+"], ["−"]],
  ["See everything", [SHIFT, "1"]],
  ["Go to this version", [SHIFT, "2"]],
  ["Zoom to 100%", [SHIFT, "0"]],
  ["Close", ["Esc"]],
  ["Sidebar", [MOD, "B"]],
]

export function Help() {
  return (
    <Popover>
      <Tip label="What the marks mean, and shortcuts">
        <PopoverTrigger render={<Button variant="ghost" size="icon" aria-label="Help" className="text-muted-foreground" />}><CircleHelp /></PopoverTrigger>
      </Tip>
      <PopoverContent {...beside()} aria-label="Help" className="w-[25rem] max-w-[calc(100vw-1.5rem)] rounded-xl p-3">
        <Tabs defaultValue="marks" className="gap-3">
          <TabsList className="relative isolate h-9 w-full">
            <TabsTrigger value="marks" className={TAB}>Marks</TabsTrigger>
            <TabsTrigger value="keys" className={TAB}>Keys</TabsTrigger>
            <TabsIndicator className="rounded-md bg-background shadow-sm dark:bg-input/60" />
          </TabsList>
          {/* Both in one place, so the panel is as high for the one as for the other. */}
          <div className="stacked grid *:col-start-1 *:row-start-1">
            <TabsContent value="marks" keepMounted className={PANEL}>
              <dl className="grid grid-cols-[auto_auto_1fr] items-start gap-x-3 gap-y-2.5 text-[13px] leading-5">
                {MARKS.map(([sign, name, means]) => (
                  <div key={name} className="contents"><span aria-hidden className="grid h-5 w-5 place-items-center">{sign}</span><dt className="font-medium whitespace-nowrap">{name}</dt><dd className="text-pretty text-muted-foreground">{means}</dd></div>
                ))}
              </dl>
            </TabsContent>
            <TabsContent value="keys" keepMounted className={PANEL}>
              <dl className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 text-[13px] [&_kbd]:h-5 [&_kbd]:min-w-5 [&_kbd]:text-[11px]">
                {KEYS.map(([name, ...combos]) => (
                  <div key={name} className="contents">
                    <dt>{name}</dt>
                    <dd className="flex items-center gap-1.5 text-muted-foreground">{combos.map((keys, i) => <span key={i} className="contents">{i > 0 && "or"}<KbdGroup>{keys.map((k) => <Kbd key={k}>{k}</Kbd>)}</KbdGroup></span>)}</dd>
                  </div>
                ))}
              </dl>
            </TabsContent>
          </div>
        </Tabs>
      </PopoverContent>
    </Popover>
  )
}
