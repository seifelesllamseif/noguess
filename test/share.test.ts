import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { AddressInfo } from "node:net";

// Stands in for the program that opens a way in from the internet: it writes down who it is and which port it leads to, and stays. As the
// real one, it goes where the settings on this computer say, unless it is told to use none.
const dir = (process.env.IDEAS_DIR = await mkdtemp(join(tmpdir(), "share-"))), bin = join(dir, "bin"), dug = join(dir, "dug");
await mkdir(bin);
await writeFile(join(bin, "cloudflared"), `#!/bin/sh\ncase "$*" in *"--config /dev/null "*) ;; *) exit 1;; esac\nfor a; do :; done\necho "$$ $a" >> "${dug}"\necho "INF |  https://made-up.free.pinggy.net  |" >&2\nexec sleep 60\n`, { mode: 0o755 });
process.env.PATH = `${bin}:${process.env.PATH}`;
const { allow, around, invite, remove } = await import("../lib/share.ts");
const { change, create, get } = await import("../lib/store.ts");
const { grow } = await import("../lib/idea.ts");

// The page itself, as Next serves it. Whatever else is asked of it, a guest's request got through.
const asked: string[] = [], app = createServer((req, res) => {
  asked.push(`${req.method} ${req.url}`);
  if (req.url === "/idea") return res.end(`<script>one()</script><script src="/_next/static/a.js"></script><script id="x">two()</script>`);
  res.setHeader("Content-Type", "text/javascript").setHeader("Set-Cookie", "secret=1").end("code");
}).listen(0, "127.0.0.1");
await new Promise((ok) => app.once("listening", ok));
app.unref();
const at = (app.address() as AddressInfo).port;

const ways = async () => (await readFile(dug, "utf8")).trim().split("\n").map((l) => { const [pid, to] = l.split(" "); return { pid: +pid, port: +new URL(to).port }; });
const runs = (pid: number) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const gone = async (pid: number) => { for (let i = 0; i < 60 && runs(pid); i++) await sleep(50); return !runs(pid); };
/** Asked at the guests' door, exactly as written: a path is not tidied up first. */
async function door(ask: string, token = "", body?: unknown, headers: Record<string, string> = {}) {
  const [method, path] = ask.split(" "), { port } = (await ways()).at(-1)!;
  return new Promise<{ code: number; headers: Record<string, any>; said: string; data: any; error?: string }>((ok, no) => {
    const req = request({ host: "127.0.0.1", port, method, path, headers: { ...(token && { authorization: `Bearer ${token}` }), ...headers } }, (res) => {
      let said = "";
      res.setEncoding("utf8").on("data", (d) => (said += d)).on("end", () => { let json: any; try { json = JSON.parse(said); } catch { /* no answer in words */ } ok({ code: res.statusCode!, headers: res.headers, said, ...json }); });
    }).on("error", no);
    req.end(body === undefined ? undefined : JSON.stringify(body));
  });
}
const token = (link: string) => { assert.match(link, /^https:\/\/made-up\.free\.pinggy\.net\/idea#i=[0-9a-f]{32}$/); return link.slice(-32); };
/** Someone comes by the link and says who they are. They are given a key of their own. */
const signs = (link: string, name: string, face?: string) => door("POST /join", token(link), { name, face });
const enter = async (link: string, name: string, face?: string): Promise<string> => { const { data, error } = await signs(link, name, face); assert.ok(data?.token, error); return data.token; };

/** Everyone is out of it, and the time it takes until the way in closes is over. */
function leave(id: string) {
  mock.timers.enable({ apis: ["setTimeout"] });
  remove(id);
  mock.timers.tick(60_000);
  mock.timers.reset();
}

async function lending() {
  const { id } = await create("MY OWN WORDS");
  return change(id, (i) => {
    Object.assign(i, { name: "Lend tools", state: "parked", open: [{ q: "Who pays?", how: "look up" }], map: { folder: "~/secret/place", v: 1 }, told: { ar: { x: "TOLD" } }, heard: [{ by: "Omar", about: "", said: "OMAR SAID", at: "1" }] });
    i.versions[0].text = "THE FIRST TEXT";
    grow(i, i.versions[0], { title: "Drills only", change: "WHY IT CHANGED", text: "Neighbours lend each other drills.", words: [{ said: "MY OTHER WORDS" }, { said: "BEFORE", by: "Mia" }], sheet: { next: ["Count the drills"], points: [
      { part: "who", text: "Neighbours", basis: "guess" }, { part: "why", text: "It is free", basis: "guess" }, { part: "what", text: "Drills only", basis: "said" }, { part: "risk", text: "They come back", basis: "said", by: "Omar" }] } }, "");
    i.versions[1].directions = [{ title: "A DIRECTION", change: "", text: "", cost: "" }];
  });
}

test("a guest gets the idea as it is now, and nothing else there is", async () => {
  const { id } = await lending(), other = await create("ANOTHER IDEA"), sara = await enter(await invite(id, true, at), "Sara");
  const { data, code, headers } = await door("GET /data", sara);
  assert.deepEqual([code, data.me, data.idea.name, data.idea.versions.length, data.idea.versions[0].id], [200, { name: "Sara", answers: true }, "Lend tools", 1, 2]);
  assert.deepEqual(data.idea.versions[0].sheet.points[3], { part: "risk", text: "They come back", basis: "said" }, "who said it is not theirs to know");
  assert.doesNotMatch(JSON.stringify(data), /MY OWN|MY OTHER|FIRST TEXT|WHY IT|TOLD|OMAR|Omar|BEFORE|Mia|secret|DIRECTION|parked|look up|ANOTHER/);
  assert.equal((await door(`GET /data?tag=${data.tag}`, sara)).code, 204, "what they have is not sent again");
  assert.equal(headers["strict-transport-security"], "max-age=31536000");

  asked.length = 0;
  for (const ask of ["GET /api/ideas", `GET /api/ideas/${id}`, `GET /api/ideas/${other.id}`, `POST /api/ideas/${id}`, "POST /api/projects", "GET /_next/static/../../api/ideas", "GET /_next/static/%2e%2e/%2e%2e/api/ideas", "GET /_next/static/..%2f..%2fapi/ideas", "GET //evil.example/_next/static/a.js", "GET /_next/image?url=/api/ideas", "POST /idea", "GET /icon.svg/../api/ideas", "DELETE /data", "GET /answer"])
    assert.ok([404, 400].includes((await door(ask, sara, ask.startsWith("POST") ? { do: "go", v: 1 } : undefined)).code), ask);
  assert.deepEqual(asked, [], "a guest's request reached the page's own server");
  assert.equal((await get(id)).current, 2);

  const page = await door("GET /idea"), own = page.headers["content-security-policy"];
  assert.equal(page.code, 200);
  assert.doesNotMatch(page.said, /Lend/);
  assert.equal(own.match(/'sha256-/g).length, 2, "its own scripts run, by what they say");
  assert.doesNotMatch(own.match(/script-src[^;]*/)[0], /unsafe/);
  const file = await door("GET /_next/static/chunks/a-1~b.js?v=1");
  assert.deepEqual([file.code, file.said, file.headers["content-type"], file.headers["set-cookie"]], [200, "code", "text/javascript", undefined]);
  assert.deepEqual(asked, ["GET /idea", "GET /_next/static/chunks/a-1~b.js"]);
  const clear = await door("GET /idea?x", "", undefined, { "x-forwarded-proto": "http", host: "made-up.free.pinggy.net" });
  assert.deepEqual([clear.code, clear.headers.location], [301, "https://made-up.free.pinggy.net/idea?x"]);
  assert.equal((await door("GET /")).headers.location, "/idea");
  leave(id);
});

test("whoever is put out is out at once and does not come back by the link, and the others stay", async () => {
  const { id } = await lending(), link = await invite(id, true, at), again = async () => (await around(id)).link?.fresh;
  assert.deepEqual([await invite(id, true, at), await again()], [link, false], "it is the same link for as long as it works");
  await assert.rejects(invite("nowhere", true, at), /No such idea/);
  const [sara, omar] = [await enter(link, "Sara"), await enter(link, "Omar")], codes = (...tokens: string[]) => Promise.all(tokens.map(async (t) => (await door("GET /data", t)).code));
  assert.deepEqual(await codes(sara, omar, token(link), "", "0".repeat(32), sara.slice(1)), [200, 200, 401, 403, 403, 403]);
  remove(id, "Sara");
  assert.deepEqual([await codes(sara, omar, token(link)), (await signs(link, "Sara 2")).code, await again()], [[403, 200, 403], 403, true]);
  const next = await invite(id, true, at);
  assert.notEqual(next, link);
  await enter(next, "Lena");
  remove(id, "Omar"); remove(id, "Lena"); leave(id);
  assert.deepEqual([await around(id).then((a) => [a.link, a.people]), await codes(token(next))], [[null, []], [403]], "nobody is left");
});

test("whoever has the link says a name first, one that nobody else there has", async () => {
  const { id } = await lending(), link = await invite(id, true, at), said = await door("GET /data", token(link));
  assert.deepEqual([said.code, JSON.parse(said.said)], [401, { error: "What is your name?", name: "Lend tools" }], "all they know of it is what it is called");
  assert.equal((await door("POST /answer", token(link), { about: "", said: "x" })).code, 401);
  for (const name of ["", "<b>", "a\u200db", " . ", "x".repeat(41)]) assert.match((await signs(link, name)).error!, /up to 40 letters/, name);
  const lena = await enter(link, " Lena  H ", "https://evil.example/x.png");
  assert.deepEqual((await door("GET /data", lena)).data.me, { name: "Lena H", answers: true }, "a picture from anywhere is none");
  assert.match((await signs(link, "lena h")).error!, /has that name/);
  assert.deepEqual((await around(id)).people, [{ name: "Lena H", face: undefined, answers: true, here: true }]);
  assert.doesNotMatch(JSON.stringify(await around(id)), /[0-9a-f]{32}/, "any program on this computer can read that, and could come in by it");
  for (let i = 0; i < 49; i++) await enter(link, `Guest ${i}`);
  assert.match((await signs(link, "One more")).error!, /no more room/);
  allow(id, false, "Guest 1");
  assert.deepEqual((await around(id)).people.filter((p) => !p.answers).map((p) => p.name), ["Guest 1"]);
  allow(id, false);
  assert.equal((await door("GET /data", lena)).data.me.answers, false);
  remove(id, "Guest 1");
  assert.equal((await door("GET /data", await enter(await invite(id, true, at), "Max"))).data.me.answers, false, "what one may do holds for who comes next, also by another link");
  leave(id);
  assert.deepEqual([(await door("GET /data", lena)).code, (await signs(link, "Tom")).code], [403, 403]);
});

test("what a guest says waits, and changes nothing", async () => {
  const { id } = await lending(), link = await invite(id, true, at), sara = await enter(link, "Sara", "https://avatars.githubusercontent.com/sara?s=64"), say = async (body: object, who = sara) => { await sleep(2); return door("POST /answer", who, body); }; // no two at the same moment
  const before = (await get(id)).versions;
  await say({ about: "Neighbours", said: "" });
  await say({ about: "It is free", said: "I would pay" });
  await say({ about: "It is free", said: "  I would pay a little " });
  await say({ about: "Who pays?", said: "The landlord" });
  const { data } = await say({ about: "", said: "x".repeat(3000) });
  assert.deepEqual(data.idea.heard.map((h: any) => [h.about, h.said.length]), [["Neighbours", 0], ["It is free", 20], ["Who pays?", 12], ["", 2000]], "said again takes the place of what they said before");
  for (const [body, why] of [[{ about: "Drills only", said: "no" }, /changed meanwhile/], [{ about: "Who pays?", said: "" }, /Write it first/], [{ about: "", said: " " }, /Write it first/], ["nonsense", /Write it first/]] as const) assert.match((await say(body as object)).error!, why);
  assert.equal((await door("POST /answer", sara, { about: "", said: "y".repeat(20_000) })).code, 400);
  const heard = (await get(id)).heard!;
  assert.deepEqual([heard.length, heard[0].by, heard[1].by, heard[1].face], [5, "Omar", "Sara", "https://avatars.githubusercontent.com/sara?s=64"]);
  assert.deepEqual((await say({ drop: heard[4].at })).data.idea.heard.length, 3);
  assert.equal((await say({ drop: "1" })).data.idea.heard.length, 3);
  assert.ok((await get(id)).heard!.some((h) => h.by === "Omar"), "nobody takes back what someone else said");
  // Whoever comes under the name of someone who was here before is let in, and is not taken for them.
  const omar = await enter(link, "Omar");
  await say({ about: "Who pays?", said: "Me" }, omar);
  await change(id, (i) => { i.heard!.push({ by: "Omar", about: "Neighbours", said: "BEFORE", at: "2" }); });
  assert.deepEqual((await say({ drop: "1" }, omar)).data.idea.heard.map((h: any) => h.said), ["Me"]);
  assert.deepEqual((await say({ about: "Neighbours", said: "Mine" }, omar)).data.idea.heard.map((h: any) => h.said), ["Me", "Mine"]);
  assert.deepEqual((await get(id)).heard!.filter((h) => h.by === "Omar").map((h) => h.said), ["OMAR SAID", "Me", "BEFORE", "Mine"]);
  assert.deepEqual((await get(id)).versions, before);
  for (let i = 0; i < 20; i++) await say({ about: "", said: `${i}` });
  assert.match((await say({ about: "", said: "more" })).error!, /Take one of yours back first/);
  allow(id, false, "Sara");
  assert.match((await say({ about: "Who pays?", said: "me" })).error!, /only look/);
  leave(id);
});

test("whoever is put out while they are still writing is not heard, and does not come in", async () => {
  const { id } = await lending(), link = await invite(id, true, at), lena = await enter(link, "Lena"), { port } = (await ways()).at(-1)!;
  await enter(link, "Sara");
  const slowly = (path: string, who: string, body: object, meanwhile: () => void) => new Promise<number>((ok, no) => {
    const req = request({ host: "127.0.0.1", port, method: "POST", path, headers: { authorization: `Bearer ${who}` } }, (res) => { res.resume(); ok(res.statusCode!); }).on("error", no), all = JSON.stringify(body);
    req.write(all.slice(0, 5));
    setTimeout(() => { meanwhile(); req.end(all.slice(5)); }, 60);
  });
  assert.equal(await slowly("/answer", lena, { about: "", said: "too late" }, () => remove(id, "Lena")), 400);
  const next = await invite(id, true, at);
  await enter(next, "Tom");
  assert.equal(await slowly("/join", token(next), { name: "Max" }, () => remove(id, "Tom")), 403);
  assert.deepEqual([(await around(id)).people.map((p) => p.name), (await get(id)).heard!.map((h) => h.by)], [["Sara"], ["Omar"]]);
  assert.equal(await slowly("/join", token(await invite(id, true, at)), { name: "Max" }, () => leave(id)), 403);
});

test("the way in opens for the first one, shuts behind the last, and never stays open without us", async () => {
  const [one, two] = [await lending(), await lending()], had = (await ways()).length;
  const [link, same, other] = await Promise.all([invite(one.id, true, at), invite(one.id, true, at), invite(two.id, true, at)]), { pid } = (await ways()).at(-1)!;
  assert.equal((await ways()).length, had + 1, "one way for all of them");
  assert.ok(link === same && link !== other);
  remove(one.id);
  await sleep(100);
  assert.ok(runs(pid) && (await around(two.id)).open);
  const sara = await enter(other, "Sara");
  mock.timers.enable({ apis: ["setTimeout"] });
  remove(two.id, "Sara");
  // Her page hears that it is over, for as long as it may take to ask. A link made meanwhile keeps the way open.
  assert.deepEqual([(await door("GET /data", sara)).code, runs(pid)], [403, true]);
  await invite(one.id, true, at);
  mock.timers.tick(60_000);
  assert.ok((await around(one.id)).open);
  remove(one.id);
  mock.timers.tick(60_000);
  mock.timers.reset();
  assert.ok(await gone(pid), "it is still open");
  assert.ok(!(await around(two.id)).open);
  // One that ends by itself: the next link gets a new one, and leads to the same place.
  const { hash } = new URL(await invite(one.id, true, at));
  process.kill((await ways()).at(-1)!.pid);
  for (let i = 0; i < 40 && (await around(one.id)).open; i++) await sleep(50);
  assert.ok(!(await around(one.id)).open);
  assert.equal(new URL(await invite(one.id, true, at)).hash, hash);
  assert.equal((await ways()).length, had + 3);
  leave(one.id);
  // Ours ends without a word: so does what it opened.
  const ours = spawn(process.execPath, ["--input-type=module", "-e", `import { dig } from ${JSON.stringify(new URL("../lib/tunnel.ts", import.meta.url).href)}; await dig(1, ${JSON.stringify(dir)}, () => {}); console.log("open"); setInterval(() => {}, 1000);`], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((ok) => ours.stdout.once("data", ok));
  const left = (await ways()).at(-1)!.pid;
  assert.ok(runs(left));
  ours.kill("SIGKILL");
  assert.ok(await gone(left), "it goes on without us");
});

test("where no way in can be opened, it says so and lets nobody in", async () => {
  const { id } = await lending(), path = process.env.PATH, none = join(dir, "none");
  await mkdir(none);
  await writeFile(join(none, "ssh"), "#!/bin/sh\necho 'no route to host' >&2\nexit 255\n", { mode: 0o755 });
  await writeFile(join(none, "sh"), `#!/bin/sh\nexec /bin/sh "$@"\n`, { mode: 0o755 });
  process.env.PATH = none;
  await assert.rejects(invite(id, true, at), /install cloudflared/).finally(() => { process.env.PATH = path; });
  assert.deepEqual(await around(id), { people: [], link: null, open: false, heard: [{ by: "Omar", about: "", said: "OMAR SAID", at: "1" }] });
});
