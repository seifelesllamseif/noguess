import type { Metadata } from "next";
import { App } from "@/ui/load";

export const metadata: Metadata = { title: "An idea", robots: { index: false } };

/** What someone who was let in sees: lib/share.ts serves it to them, and one idea with it. */
export default function Page() {
  return <App />;
}
