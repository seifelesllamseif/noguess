import { text } from "../../../lib/idea.ts";
import { allow, around, invite, remove } from "../../../lib/share.ts";

export const dynamic = "force-dynamic";

/** Who may see an idea, and what they said. */
export async function GET(req: Request) {
  try { return Response.json({ data: await around(new URL(req.url).searchParams.get("id") ?? "") }); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 404 }); }
}

/** Gives the link to it, or changes what someone may do, or puts them out. Without a name that goes for whoever has the link. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null), id = text(body?.id);
  try {
    if (body?.do === "invite") return Response.json({ data: await invite(id, body.answers === true, Number(new URL(`http://${req.headers.get("host")}`).port || 80)) });
    if (body?.do === "allow") allow(id, body.answers === true, text(body.name));
    else if (body?.do === "remove") remove(id, text(body.name));
    else throw new Error("Nothing here does that");
    return Response.json({ data: null });
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}
