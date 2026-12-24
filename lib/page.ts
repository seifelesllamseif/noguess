// The page as it was built, for this computer's own browser and for whoever is let in. Read once: an update of noguess changes
// nothing under one that runs, and nobody can ask for a file that is not one of these.
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join } from "node:path";
import { gzipSync } from "node:zlib";

const TYPES: Record<string, string> = { ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const files = new Map<string, { type: string; body: Buffer; zipped?: Buffer }>();
let html = "", rules = "";

export async function load(folder: string) {
  html = await readFile(join(folder, "index.html"), "utf8");
  // No script runs in it but its own.
  const own = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>(.*?)<\/script>/gs)].map(([, code]) => ` 'sha256-${createHash("sha256").update(code).digest("base64")}'`);
  rules = `default-src 'none'; script-src 'self'${own.join("")}; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'; img-src 'self' data: blob: https://avatars.githubusercontent.com https://gravatar.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
  files.clear();
  for (const name of await readdir(join(folder, "assets"))) files.set(`/assets/${name}`, { type: TYPES[extname(name)] ?? "application/octet-stream", body: await readFile(join(folder, "assets", name)) });
}

/** With each answer, whoever it goes to. */
export const HEADERS = { "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" };

/** The page itself, which holds nothing of any idea yet. */
export function page(res: ServerResponse, title?: string) {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Content-Security-Policy": rules }).end(title ? html.replace(/<title>.*?<\/title>/, `<title>${title}</title>`) : html);
}

/** A file of the page. Each has another name once it changes, so a browser asks for it once. Says whether there is one. */
export function file(path: string, req: IncomingMessage, res: ServerResponse): boolean {
  const it = files.get(path);
  if (!it) return false;
  const zip = it.type.startsWith("text/") && /\bgzip\b/.test(String(req.headers["accept-encoding"]));
  res.writeHead(200, { "Content-Type": it.type, "Cache-Control": "public, max-age=31536000, immutable", Vary: "Accept-Encoding", ...(zip && { "Content-Encoding": "gzip" }) }).end(zip ? (it.zipped ??= gzipSync(it.body)) : it.body);
  return true;
}
