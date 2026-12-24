// Other people at one idea over the internet, let in by the person whose it is: to look, or to say what they know of its
// guesses. They come in by a door of their own, a second server that only a tunnel leads to, so nothing a guest sends can
// pass for the person at this computer. One link shows one idea, to whoever has it, and they say themselves who they are.
// Links end with the server.
import { createHash, randomBytes } from "node:crypto";
import { createServer, get as request, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { PARTS, research, text, version, type Heard, type Idea, type Part, type Version } from "./idea.ts";
import { change, dir, get } from "./store.ts";
import { dig, type Way } from "./tunnel.ts";

type Guest = { name: string; face?: string; token: string; answers: boolean; /** When they came in. */ since: string; seen: number };
type Shown = { link: string; /** Nobody was given that link yet. */ fresh: boolean; answers: boolean; guests: Guest[] };
// One for the whole process: each route has a copy of this file.
const all: { ideas: Map<string, Shown>; way: Way | null; opening: Promise<Way> | null; door: Promise<number> | null; /** Where the page itself is. */ app: number; over?: NodeJS.Timeout } =
  ((globalThis as any).noguessShare ??= { ideas: new Map(), way: null, opening: null, door: null, app: 0 });

/** More than this are not asked what they think, they are a crowd. */
const MOST = 50, THOUGHTS = 20, LONG = 2000;
/** A page that has not asked for this long is closed, or asleep. */
const HERE_FOR = 15_000;
/** An open page asks again within this. */
const HEARS = 8_000;
const secret = () => randomBytes(16).toString("hex");
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** A name as people have them. What cannot be seen in one would make it look like somebody else's. */
const named = (x: unknown) => { const name = text(x).normalize("NFC").replace(/\s+/g, " "); return /^(?=.*[\p{L}\p{N}])[\p{L}\p{M}\p{N} '’._-]{1,40}$/u.test(name) ? name : ""; };
/** A picture is GitHub's or Gravatar's: every page of the idea loads it. */
const pictured = (x: unknown) => (/^https:\/\/(avatars\.githubusercontent\.com\/[A-Za-z0-9-]{1,39}\?s=64|gravatar\.com\/avatar\/[0-9a-f]{64}\?s=64&d=404)$/.test(text(x)) ? { face: text(x) } : {});

async function way(app: number): Promise<Way> {
  all.app = app;
  return all.way ?? (all.opening ??= door().then((port) => dig(port, dir(), (gone) => { if (all.way === gone) all.way = null; })).then((open) => (all.way = open)).finally(() => { all.opening = null; }));
}
/** The link to an idea, for whoever has it: the same one for as long as it lets someone in. */
export async function invite(id: string, answers: boolean, app: number): Promise<string> {
  await get(id);
  const { url } = await way(app);
  clearTimeout(all.over);
  if (!all.ideas.has(id)) all.ideas.set(id, { link: secret(), fresh: true, answers, guests: [] });
  const here = all.ideas.get(id)!;
  here.fresh = false;
  return `${url}/idea#i=${here.link}`;
}

/** What someone may do from now on, or whoever has the link: those who came by it too. */
export function allow(id: string, answers: boolean, name = "") {
  const here = all.ideas.get(id);
  if (here && !name) here.answers = answers;
  for (const g of here?.guests ?? []) if (!name || g.name === name) g.answers = answers;
}

/** Puts someone out at once, and ends the link, or they would be back by it: the others stay in by what they were given as they came. Without a name everyone is out. */
export function remove(id: string, name = "") {
  const here = all.ideas.get(id), guests = name ? here?.guests.filter((g) => g.name !== name) : [];
  if (here && guests?.length) Object.assign(here, { link: secret(), fresh: true, guests }); else all.ideas.delete(id);
  // The way in closes behind the last one, once their page could hear that it is over: until then it still shows the idea.
  clearTimeout(all.over);
  if (!all.ideas.size) all.over = setTimeout(() => { all.way?.close(); all.way = null; }, HEARS).unref();
}

export type Person = Pick<Guest, "name" | "face" | "answers"> & { here: boolean };
/** Who came in, what whoever has the link may do, and what they said. Never the link: any program on this computer can read this. */
export type Around = { people: Person[]; link: Pick<Shown, "answers" | "fresh"> | null; /** It leads here. */ open: boolean; heard: Heard[] };
export async function around(id: string): Promise<Around> {
  const here = all.ideas.get(id), { heard = [] } = await get(id);
  return { people: here?.guests.map(({ name, face, answers, seen }) => ({ name, face, answers, here: Date.now() - seen < HERE_FOR })) ?? [], link: here ? { answers: here.answers, fresh: here.fresh } : null, open: !!all.way, heard };
}

/** Our side of the way in, opened once. */
const door = () => (all.door ??= new Promise<number>((ok, no) => {
  const server = createServer((req, res) => void handle(req, res).catch(() => { if (res.headersSent) res.destroy(); else res.writeHead(500).end(); }));
  Object.assign(server, { requestTimeout: 10_000, headersTimeout: 10_000, maxConnections: 256 });
  server.once("error", (e) => { all.door = null; no(e); }).listen(0, "127.0.0.1", () => ok((server.address() as AddressInfo).port)).unref();
}));

const HEADERS = {
  // A browser that was here once comes by https only. Said at this door alone: on localhost it would hold for every other program there.
  "Strict-Transport-Security": "max-age=31536000", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex",
};
const OVER = "This link is over";

/** What they said since they came in. Under their name someone may have been here before, who need not be them. */
const theirs = (h: Heard, { name, since }: Guest) => h.by === name && h.at >= since;
/** What a guest may know: the idea as it is now. Not how it got here, what the person said word for word, what others said, nor where on this computer it is built. */
function view(idea: Idea, guest: Guest): Idea {
  const { id, name, lang, current } = idea, v = version(idea, current);
  const sheet = v.sheet && { next: v.sheet.next, points: v.sheet.points.map(({ part, text, basis, url, by }) => ({ part, text, basis, url, ...(by === guest.name && { by }) })) };
  return { id, name, lang, current, state: "shaping", open: idea.open.map(({ q }) => ({ q, how: "later" })), heard: idea.heard?.filter((h) => theirs(h, guest)) ?? [],
    versions: [{ id: v.id, parent: null, at: v.at, title: v.title, change: "", text: v.text, words: [], sheet, research: research(idea, v) }] };
}
export type Visit = { idea: Idea; me: { name: string; face?: string; answers: boolean }; tag: string };
async function visit(id: string, guest: Guest): Promise<Visit> {
  const { name, face, answers } = guest, seen = { idea: view(await get(id), guest), me: { name, face, answers } };
  return { ...seen, tag: createHash("sha256").update(JSON.stringify(seen)).digest("hex").slice(0, 16) };
}

/** What a guest can say something about, by its words: the guesses, what nobody knows yet, and a part nothing is said about. */
const guess = (v: Version, about: string) => v.sheet?.points.some((p) => p.basis === "guess" && p.text === about);
const asked = (i: Idea, v: Version, about: string) => v.sheet?.next.includes(about) || i.open.some((o) => o.q === about) || (Object.keys(PARTS) as Part[]).some((part) => PARTS[part] === about && !v.sheet?.points.some((p) => p.part === part));

/** What a guest says, or takes back, waits for the person whose idea it is. */
function hear(i: Idea, guest: Guest, body: any) {
  const { name: by, face } = guest, v = version(i, i.current), about = text(body?.about), said = text(body?.said).slice(0, LONG), had = i.heard ?? [];
  if (body?.drop) return void (i.heard = had.filter((h) => !theirs(h, guest) || h.at !== body.drop));
  if (about && !guess(v, about) && !asked(i, v, about)) throw new Error("That line changed meanwhile");
  if (!said && !guess(v, about)) throw new Error("Write it first");
  if (!about && had.filter((h) => theirs(h, guest) && !h.about).length >= THOUGHTS) throw new Error("Take one of yours back first");
  i.heard = [...had.filter((h) => !about || !theirs(h, guest) || h.about !== about), { by, ...(face && { face }), about, said, at: new Date().toISOString() }];
}

/** Everything a guest can ask for. What is not here does not exist for them: no other idea, no agent, no file. */
async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);
  const end = (code: number, body?: object) => { res.writeHead(code, { "Cache-Control": "no-store", ...(body && { "Content-Type": "application/json" }) }).end(body && JSON.stringify(body)); };
  // The tunnel says how a request came to it. One in the clear is sent to the safe address, and nothing of it is read.
  if (req.headers["x-forwarded-proto"] === "http") return void res.writeHead(301, { Location: `https://${req.headers.host}${req.url}` }).end();
  const { pathname, searchParams } = new URL(`http://door${req.url}`), ask = `${req.method} ${pathname}`;
  if (ask === "GET /") return void res.writeHead(302, { Location: "/idea" }).end();
  if (ask === "GET /idea") return page(res);
  if (/^GET \/(_next\/static\/[\w.~/-]+|icon\.svg)$/.test(ask)) return file(pathname, req, res);
  if (!["GET /data", "POST /join", "POST /answer"].includes(ask)) return end(404);

  // Who sends it comes first: nobody waits for what a stranger has to say, but for the word of a link.
  const token = /^Bearer ([0-9a-f]{32})$/.exec(req.headers.authorization ?? "")?.[1];
  const [id, here] = [...all.ideas].find(([, h]) => token && (h.link === token || h.guests.some((g) => g.token === token))) ?? [], guest = here?.guests.find((g) => g.token === token);
  if (!id || !here) return end(403, { error: OVER });
  try {
    if (ask === "POST /join" && !guest) {
      const body = await read(req), name = named(body?.name);
      if (!name) return end(400, { error: "Use a name of up to 40 letters" });
      if (all.ideas.get(id)?.link !== token) return end(403, { error: OVER }); // it ended meanwhile
      // Two of one name would be one person to whoever reads what they say.
      if (here.guests.some((g) => same(g.name, name))) return end(400, { error: "Someone here has that name" });
      if (here.guests.length >= MOST) return end(400, { error: "There is no more room here" });
      const own = secret();
      here.guests.push({ name, ...pictured(body?.face), token: own, answers: here.answers, since: new Date().toISOString(), seen: Date.now() });
      return end(200, { data: { token: own } });
    }
    if (!guest) return end(401, { error: "What is your name?", name: (await get(id)).name });
    guest.seen = Date.now();
    if (ask === "POST /answer") {
      const body = await read(req);
      // Whoever was put out while this waited says nothing more.
      if (!guest.answers || !all.ideas.get(id)?.guests.includes(guest)) return end(400, { error: "You can only look at this one" });
      await change(id, (i) => hear(i, guest, body));
    }
    const seen = await visit(id, guest);
    return searchParams.get("tag") === seen.tag ? end(204) : end(200, { data: seen });
  } catch (e) { end(400, { error: (e as Error).message }); }
}

async function read(req: IncomingMessage): Promise<any> {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) { if ((size += part.length) > 16_000) throw new Error("That is too long"); parts.push(part); }
  try { return JSON.parse(Buffer.concat(parts).toString()); } catch { return null; }
}

/** The page, which holds nothing of the idea yet. No script runs in it but its own. */
async function page(res: ServerResponse) {
  const html = await (await fetch(`http://127.0.0.1:${all.app}/idea`)).text();
  const own = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>(.*?)<\/script>/gs)].map(([, code]) => `'sha256-${createHash("sha256").update(code).digest("base64")}'`);
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
    "Content-Security-Policy": `default-src 'none'; script-src 'self' ${[...new Set(own)].join(" ")}; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' data: blob: https://avatars.githubusercontent.com https://gravatar.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` }).end(html);
}

/** A file of the page, as it is sent to the person's own browser. */
function file(path: string, req: IncomingMessage, res: ServerResponse) {
  request({ host: "127.0.0.1", port: all.app, path, headers: { "accept-encoding": req.headers["accept-encoding"] ?? "identity" } }, (from) => {
    res.writeHead(from.statusCode ?? 502, Object.fromEntries(["content-type", "content-length", "content-encoding", "cache-control", "vary"].flatMap((h) => (from.headers[h] ? [[h, from.headers[h]]] : []))));
    from.pipe(res);
  }).on("error", () => { if (res.headersSent) res.destroy(); else res.writeHead(502).end(); });
}
