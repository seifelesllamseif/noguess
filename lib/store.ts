import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { fills, type Idea } from "./idea.ts";

const dir = () => process.env.IDEAS_DIR || join(process.cwd(), "data");

function file(id: string): string {
  if (!/^[\w-]+$/.test(id)) throw new Error("No such idea.");
  return join(dir(), `${id}.json`);
}

async function write(idea: Idea): Promise<Idea> {
  await mkdir(dir(), { recursive: true });
  // Beside it first: a crash halfway leaves the old file whole.
  const half = `${file(idea.id)}.${randomUUID()}.half`;
  await writeFile(half, JSON.stringify(idea, null, 2));
  await rename(half, file(idea.id));
  return idea;
}

export async function get(id: string): Promise<Idea> {
  try { return JSON.parse(await readFile(file(id), "utf8")); }
  catch (e: any) { throw e?.code === "ENOENT" ? new Error("No such idea.") : new Error(`${file(id)} cannot be read: ${e?.message}`); }
}

export type Row = Pick<Idea, "id" | "name" | "state"> & { fills: ReturnType<typeof fills> };

export async function all(): Promise<Row[]> {
  const names = await readdir(/* turbopackIgnore: true */ dir()).catch((e) => { if (e?.code === "ENOENT") return []; throw e; });
  const ideas = await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => get(n.slice(0, -5)).catch((e) => { console.error(e.message); return null; })));
  return ideas.filter((i) => i !== null)
    .sort((a, b) => b.versions.at(-1)!.at.localeCompare(a.versions.at(-1)!.at))
    .map(({ id, name, state, current, versions }) => ({ id, name, state, fills: fills(versions.find((v) => v.id === current)?.sheet) }));
}

export function create(said: string): Promise<Idea> {
  return write({
    id: randomUUID().slice(0, 8), name: said.split(/\s+/).slice(0, 6).join(" "), state: "shaping", current: 1, open: [],
    versions: [{ id: 1, parent: null, at: new Date().toISOString(), title: "First thought", change: "The idea as you first said it.", text: said, words: [{ said }] }],
  });
}

const queues = new Map<string, Promise<unknown>>();

/** Changes an idea as it is on disk now, one change at a time: an answer that took minutes must not undo what
 *  happened meanwhile. */
export function change(id: string, how: (idea: Idea) => Idea | void): Promise<Idea> {
  const next = (queues.get(id) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const idea = await get(id);
    return write(how(idea) ?? idea);
  });
  queues.set(id, next);
  return next;
}
