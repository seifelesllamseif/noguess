// What this computer's own browser talks to. It starts programs and writes files, so it answers on this computer only, and only
// to the page that was opened by the link noguess gave: the key at its end is in a file nobody else here can read.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import * as idea from "../api/idea.ts";
import * as ideas from "../api/ideas.ts";
import * as projects from "../api/projects.ts";
import * as share from "../api/share.ts";
import { HEADERS, file, load, page } from "./page.ts";
import { dir } from "./store.ts";

export const link = (port: number, key: string) => `http://127.0.0.1:${port}/#k=${key}`;

/** Makes ready to answer with the page that was built in `folder`. Gives the key: the same one for as long as the ideas are there, so that a page left open goes on. */
export async function open(folder: string): Promise<string> {
  await load(folder);
  await mkdir(dir(), { recursive: true, mode: 0o700 });
  const at = join(dir(), ".key"), had = await readFile(at, "utf8").catch(() => "");
  if (/^[0-9a-f]{32}$/.test(had)) return had;
  const key = randomBytes(16).toString("hex");
  await writeFile(at, key, { mode: 0o600 });
  return key;
}

/** Another site open in the browser can reach a local port too: its host or its origin gives it away. */
export function isOwnPage(host: string | undefined, origin: string | undefined): boolean {
  if (!host || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return false;
  return origin === undefined || origin === `http://${host}`;
}

type Does = (req: Request, id: string) => Response | Promise<Response>;
const API: Record<string, { GET?: Does; POST?: Does }> = { ideas, projects, share };

export async function handle(req: IncomingMessage, res: ServerResponse, key: string): Promise<void> {
  for (const [name, value] of Object.entries({ ...HEADERS, Server: "noguess" })) res.setHeader(name, value);
  const { pathname } = new URL(`http://page${req.url}`), [, api, name, id] = pathname.split("/"), end = (code: number, error: string) => void res.writeHead(code, { "Content-Type": "application/json" }).end(JSON.stringify({ error }));
  if (api !== "api") return pathname === "/" ? page(res) : file(pathname, req, res) ? undefined : end(404, "Nothing here");
  if (!isOwnPage(req.headers.host, req.headers.origin) || req.headers.authorization !== `Bearer ${key}`) return end(401, "Open the link that noguess printed");
  const does = (name === "ideas" && id ? idea : Object.hasOwn(API, name) ? API[name] : {})[req.method as "GET" | "POST"];
  if (!does) return end(404, "Nothing here");
  const body = req.method === "POST" && { body: Readable.toWeb(req) as ReadableStream, duplex: "half" };
  const answer = await does(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, ...body } as RequestInit), id);
  res.writeHead(answer.status, Object.fromEntries(answer.headers));
  // A page that goes away ends this, and with it what was being made for it.
  await pipeline(Readable.fromWeb(answer.body as any), res).catch(() => {});
}
