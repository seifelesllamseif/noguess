import { useState } from "react"
import { cn } from "@/cn"

const HUES = [210, 260, 330, 20, 45, 150, 185]
function drawn(name: string) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]).join("").toUpperCase() || "?"
  let h = 0
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const hue = HUES[h % HUES.length]
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="hsl(${hue} 70% 82%)"/><text x="32" y="41" text-anchor="middle" font-family="system-ui,sans-serif" font-size="24" font-weight="600" fill="hsl(${hue} 45% 28%)">${initials.replace(/[<&]/g, "")}</text></svg>`)
}

/** A person's picture, or their initials where there is none, or it does not load. */
export function Face({ name, face, className }: { name: string; face?: string; className?: string }) {
  const [missing, setMissing] = useState("")
  return <img src={face && face !== missing ? face : drawn(name)} alt="" referrerPolicy="no-referrer" onError={() => face && setMissing(face)} className={cn("size-6 shrink-0 rounded-full bg-muted object-cover", className)} />
}

/** What was typed for a person, as a name and where their picture is: `@name` is GitHub's, an address may have one at Gravatar. */
export async function person(typed: string): Promise<{ name: string; face?: string }> {
  const at = typed.match(/^@([A-Za-z0-9-]{1,39})$/)?.[1]
  if (at) return { name: at, face: `https://avatars.githubusercontent.com/${at}?s=64` }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(typed)) return { name: typed }
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(typed.toLowerCase()))
  return { name: typed.split("@")[0], face: `https://gravatar.com/avatar/${[...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("")}?s=64&d=404` }
}
