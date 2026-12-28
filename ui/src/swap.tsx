import { cn } from "@/cn"

/** Cross-fades two icons: scale 0.25 to 1, blur 4px to 0. */
export function Swap({ on, from, to }: { on: boolean; from: React.ReactNode; to: React.ReactNode }) {
  const look = (shown: boolean) => cn("col-start-1 row-start-1 transition-[opacity,scale,filter] duration-200 ease-spring", !shown && "opacity-0 motion-safe:scale-25 motion-safe:blur-xs")
  return <span className="grid place-items-center"><span className={look(!on)}>{from}</span><span className={look(on)}>{to}</span></span>
}
