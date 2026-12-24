import { dirname, join } from "node:path";
import { projects, spot } from "../../../lib/handover.ts";
import { text } from "../../../lib/idea.ts";
import { choose, install, is, nomiss, place, short } from "../../../lib/local.ts";
import { stream } from "../../../lib/run.ts";
import { change, get, homes } from "../../../lib/store.ts";

export const dynamic = "force-dynamic";

/** The projects on this computer that have a map, or where one idea is built or would be. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  try { return Response.json({ data: id ? await spot(await get(id), "", await homes()) : await projects(await homes()) }); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}

/** Has the person choose a folder in the computer's own window, or opens nomiss on the project of an idea: null where it has no such window, or no nomiss. That can be put here too. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null), id = text(body?.id);
  return stream(async (signal) => {
    const idea = id ? await get(id) : null;
    if (body?.do === "choose") {
      const [last] = await projects(await homes()), from = idea?.map ? dirname(await place(idea.map.folder)) : last ? dirname(await place(last.folder)) : await place("~");
      const picked = await choose(idea ? "Where is this idea built?" : "Which project is it?", from, signal);
      return picked === null ? null : { folder: picked && short(picked), ...(picked && idea && await spot(idea, picked)) };
    }
    if (body?.do === "install") return void await install(signal);
    if (body?.do !== "open" || !idea?.map) throw new Error("Nothing here does that");
    const at = await place(idea.map.folder);
    if (!await is(join(at, "map/MAP.md"))) throw new Error(`No map in ${idea.map.folder} any more`);
    const url = await nomiss(at, !!idea.map.fresh);
    if (url && idea.map.fresh) await change(id, (i) => { delete i.map?.fresh; });
    return url && { url };
  });
}
