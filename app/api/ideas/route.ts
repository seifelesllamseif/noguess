import { bring } from "@/lib/handover.ts";
import { all, create, receive } from "@/lib/store.ts";
import { text } from "@/lib/idea.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ data: await all() });
}

/** A new idea: what the person says, or what the nomiss map in a folder says. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null), said = text(body?.said), folder = text(body?.folder);
  try {
    if (folder) return Response.json({ data: await receive(await bring(folder)) });
    if (said) return Response.json({ data: await create(said) });
    throw new Error("Write the idea first");
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}
