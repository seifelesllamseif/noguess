import { all, create } from "@/lib/store.ts";
import { text } from "@/lib/idea.ts";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ data: await all() });
}

export async function POST(req: Request) {
  const said = text((await req.json().catch(() => null))?.said);
  return said ? Response.json({ data: await create(said) }) : Response.json({ error: "Write the idea first, as rough as you like." }, { status: 400 });
}
