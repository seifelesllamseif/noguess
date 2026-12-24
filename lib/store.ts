import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { homedir } from "node:os";
import { join } from "node:path";
import { bare, type Brought } from "./handover.ts";
import { MAPPED, fills, grow, version, type Idea, type Point } from "./idea.ts";
import { LABELS, type Words } from "./words.ts";

export const dir = () => process.env.NOGUESS_DIR || join(homedir(), ".noguess");

function file(id: string): string {
  if (!/^[\w-]+$/.test(id)) throw new Error("No such idea");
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
  catch (e: any) { throw e?.code === "ENOENT" ? new Error("No such idea") : new Error(`${file(id)} cannot be read: ${e?.message}`); }
}

export type Row = Pick<Idea, "id" | "name" | "state"> & { fills: ReturnType<typeof fills> };

async function ideas(): Promise<Idea[]> {
  const names = await readdir(dir()).catch((e) => { if (e?.code === "ENOENT") return []; throw e; });
  const read = await Promise.all(names.filter((n) => n.endsWith(".json")).map((n) => get(n.slice(0, -5)).catch((e) => { console.error(e.message); return null; })));
  return read.filter((i) => i !== null);
}

export async function all(): Promise<Row[]> {
  return (await ideas())
    .sort((a, b) => b.versions.at(-1)!.at.localeCompare(a.versions.at(-1)!.at))
    .map(({ id, name, state, current, versions }) => ({ id, name, state, fills: fills(versions.find((v) => v.id === current)?.sheet) }));
}

/** The projects ideas are built in. */
export const homes = async () => (await ideas()).flatMap((i) => i.map?.folder ?? []);

/** What stands around an idea in an export, where another idea's was said in that language already. */
export async function around(lang: string): Promise<Words> {
  const had: Words = Object.assign({}, ...(await ideas()).map((i) => i.told?.[lang]));
  return Object.fromEntries(LABELS.filter((l) => Object.hasOwn(had, l)).map((l) => [l, had[l]]));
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

/** What a project's map says, as an idea: a new one, or the next version of the one that is built there. */
export async function receive({ folder, name, text, points, open, next, research }: Brought): Promise<Idea> {
  const said = (points: Point[]) => points.filter((p) => p.from === "map").map((p) => p.text).join("\n");
  const words = (points: Point[]) => said(points) ? [{ asked: MAPPED, said: said(points) }] : [];
  const own = { title: "From its map", change: "What the map of the project says." };
  const had = (await ideas()).find((i) => i.map?.folder === folder);
  if (!had) return write({
    id: randomUUID().slice(0, 8), name, state: "shaping", current: 1, open, map: { folder, v: 1 },
    versions: [{ id: 1, parent: null, at: new Date().toISOString(), ...own, text, words: words(points), sheet: { points, next }, ...(research && { research }) }],
  });
  return change(had.id, (i) => {
    const from = version(i, i.map!.v), known = from.sheet?.points ?? [], flat = (s: string) => s.replace(/\s+/g, " ");
    // What the person said here stays their own word where the map still says the same.
    const now = points.map((p) => { const mine = known.find((x) => x.part === p.part && bare(x.text) === p.text); return mine && (mine.basis === "guess") === (p.basis === "guess") ? mine : p; });
    if (flat(text) === flat(from.text) && now.length === known.length && now.every((p) => known.includes(p))) return;
    grow(i, from, { ...own, text, words: [...from.words, ...words(now)], sheet: { points: now, next } }, name);
    i.map = { folder, v: i.current };
    i.open = [...i.open, ...open.filter((o) => !i.open.some((x) => x.q === o.q))];
  });
}
