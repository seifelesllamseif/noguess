import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { gunzipSync } from "node:zlib";

const temp = await mkdtemp(join(tmpdir(), "server-")), dir = (process.env.NOGUESS_DIR = join(temp, "ideas")), page = join(temp, "page");
const { handle, isOwnPage, open } = await import("../lib/server.ts");
const { create } = await import("../lib/store.ts");
await mkdir(join(page, "assets"), { recursive: true });
await writeFile(join(page, "index.html"), "<title>noguess</title><script>one()</script>");
await writeFile(join(page, "assets/a-1.js"), "code");
const key = await open(page), server = createServer((req, res) => void handle(req, res, key)).listen(0, "127.0.0.1");
await new Promise((ok) => server.once("listening", ok));
server.unref();
const { port } = server.address() as AddressInfo, own = { authorization: `Bearer ${key}` };

/** Asked exactly as written: with any host, and without tidying up the path. */
const ask = (what: string, headers: Record<string, string> = {}, body?: string) => new Promise<{ code: number; headers: Record<string, any>; body: Buffer }>((ok, no) => {
  const [method, path] = what.split(" ");
  request({ host: "127.0.0.1", port, method, path, headers }, (res) => { const parts: Buffer[] = []; res.on("data", (d) => parts.push(d)).on("end", () => ok({ code: res.statusCode!, headers: res.headers, body: Buffer.concat(parts) })); }).on("error", no).end(body);
});

test("only this app's own page may call it", () => {
  assert.ok(isOwnPage("127.0.0.1:3200", undefined));
  assert.ok(isOwnPage("localhost:3200", "http://localhost:3200"));
  assert.ok(!isOwnPage("localhost:3200", "https://evil.example"));
  assert.ok(!isOwnPage("evil.example:3200", "http://evil.example:3200"));
  assert.ok(!isOwnPage("localhost:3200", "http://localhost:9999"));
  assert.ok(!isOwnPage("localhost:3200", "null"));
  assert.ok(!isOwnPage(undefined, undefined));
});

test("without the key there is the page and nothing in it", async () => {
  const { id } = await create("MY IDEA");
  for (const what of ["GET /api/ideas", `GET /api/ideas/${id}`, `POST /api/ideas/${id}`, "POST /api/ideas", "GET /api/projects", "POST /api/projects", `GET /api/share?id=${id}`, "POST /api/share", "GET /api", "GET /api/nothing"])
    for (const headers of [{}, { authorization: "Bearer " }, { authorization: `Bearer ${key.slice(1)}` }, { ...own, origin: "https://evil.example" }, { ...own, host: "evil.example" }] as Record<string, string>[]) {
      const { code, body } = await ask(what, headers, what.startsWith("POST") ? "{}" : undefined);
      assert.deepEqual([code, body.includes("MY IDEA")], [401, false], `${what} ${JSON.stringify(headers)}`);
    }
  const all = await ask("GET /api/ideas", own);
  assert.deepEqual([all.code, JSON.parse(all.body.toString()).data.map((r: any) => r.id)], [200, [id]]);
  for (const what of ["GET /api/nothing", "GET /api/constructor", "DELETE /api/ideas", "GET /api/__proto__/x"]) assert.equal((await ask(what, own)).code, 404, what);
  const at = join(dir, ".key");
  assert.deepEqual([(await stat(at)).mode & 0o777, (await stat(dir)).mode & 0o777], [0o600, 0o700], "others on this computer cannot read it");
  assert.deepEqual([await open(page), await readFile(at, "utf8")], [key, key], "a page that was left open goes on after a restart");
});

test("it gives the page and its files, and no other file", async () => {
  const html = await ask("GET /"), js = await ask("GET /assets/a-1.js"), small = await ask("GET /assets/a-1.js", { "accept-encoding": "br, gzip" });
  assert.match(html.headers["content-security-policy"], /script-src 'self' 'sha256-[\w+/=]+';/);
  assert.deepEqual([html.headers["x-frame-options"], html.headers["cache-control"]], ["DENY", "no-store"]);
  assert.deepEqual([js.body.toString(), js.headers["content-type"], gunzipSync(small.body).toString(), small.headers["content-encoding"]], ["code", "text/javascript; charset=utf-8", "code", "gzip"]);
  for (const what of ["GET /index.html", "GET /assets", "GET /assets/../index.html", "GET /assets/%2e%2e/index.html", "GET /../ideas/.key", "GET /.key", "GET //assets/a-1.js", "GET /idea"]) assert.equal((await ask(what)).code, 404, what);
});

test("what is made for a page ends when the page goes", async () => {
  const claude = (process.env.CLAUDE_BIN = join(temp, "claude")), at = join(temp, "pid"), { id } = await create("One");
  const says = (text: string) => JSON.stringify({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text } } });
  await writeFile(claude, `#!/bin/sh\necho '${JSON.stringify({ type: "stream_event", event: { type: "message_start" } })}'\necho '${says('{"title": "Only to')}'\necho $$ > ${at}\nexec sleep 60\n`, { mode: 0o755 });
  const gone = new AbortController(), r = await fetch(`http://127.0.0.1:${port}/api/ideas/${id}`, { method: "POST", headers: own, body: JSON.stringify({ do: "say", v: 1, said: "more" }), signal: gone.signal });
  const lines = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  let said = "";
  while (!said.includes("title")) said += (await lines.read()).value;
  assert.match(said, /"live"/, "it shows while it is made");
  const pid = Number(await readFile(at, "utf8")), runs = () => { try { return process.kill(pid, 0); } catch { return false; } };
  assert.ok(runs());
  gone.abort();
  await lines.read().catch(() => {});
  for (let i = 0; i < 60 && runs(); i++) await sleep(50);
  assert.ok(!runs(), "it goes on for nobody");
});
