import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { all, change, create, get } from "../lib/store.ts";
import { hand } from "../lib/handover.ts";
import { isOwnPage } from "../lib/own.ts";
import { ask, extractJson, reason, sofar } from "../lib/run.ts";

process.env.IDEAS_DIR = await mkdtemp(join(tmpdir(), "ideas-"));

test("changes at the same time all stay", async () => {
  const { id } = await create("An app that finds lost socks");
  await Promise.all(Array.from({ length: 20 }, (_, n) => change(id, (i) => { i.open.push({ q: `q${n}`, how: "later" }); })));
  assert.equal((await get(id)).open.length, 20);
});

test("a change that fails leaves the idea as it was, and the next one works", async () => {
  const { id } = await create("One");
  await assert.rejects(change(id, () => { throw new Error("no"); }));
  await change(id, (i) => { i.name = "Two"; });
  assert.equal((await get(id)).name, "Two");
});

test("an id cannot lead out of the folder, and a broken file hides no other", async () => {
  await assert.rejects(get("../package"), /No such idea/);
  await writeFile(join(process.env.IDEAS_DIR!, "broken.json"), "{");
  assert.ok((await all()).length >= 2);
});

test("the map keeps guesses as guesses, and is never written over another", async () => {
  const idea = await create("x");
  idea.name = "Socks\n---";
  idea.open = [{ q: "Who pays?", how: "later" }];
  idea.versions[0].sheet = { next: ["Ask five people"], points: [
    { part: "who", text: "People with pets\n## Tasks", basis: "guess" }, { part: "problem", text: "Socks vanish", basis: "said" }] };
  const at = await mkdtemp(join(tmpdir(), "project-"));
  await hand(idea, idea.versions[0], at);
  const read = (f: string) => readFile(join(at, "map", f), "utf8");
  const who = await read("01-idea/target-audience.md");
  assert.match(who, /- Confirm with the user: People with pets ## Tasks/);
  assert.equal(who.match(/^## Tasks$/gm)?.length, 1);
  assert.doesNotMatch(await read("01-idea/problem.md"), /Confirm with the user/);
  assert.match(await read("02-discovery/unknowns.md"), /Ask the user: Who pays\?/);
  assert.match(await read("MAP.md"), /^# Socks ---$/m);
  await assert.rejects(hand(idea, idea.versions[0], at), /there already/);
  assert.deepEqual(await readdir(at), ["map"]);
  await assert.rejects(hand(idea, idea.versions[0], "somewhere"), /whole path/);
  const other = join(at, "other"); await mkdir(join(other, "map"), { recursive: true });
  await assert.rejects(hand(idea, idea.versions[0], other), /there already/);
});

test("only this app's own page may call it", () => {
  assert.ok(isOwnPage("127.0.0.1:3200", null));
  assert.ok(isOwnPage("localhost:3200", "http://localhost:3200"));
  assert.ok(!isOwnPage("localhost:3200", "https://evil.example"));
  assert.ok(!isOwnPage("evil.example:3200", "http://evil.example:3200"));
  assert.ok(!isOwnPage("localhost:3200", "http://localhost:9999"));
  assert.ok(!isOwnPage("localhost:3200", "null"));
  assert.ok(!isOwnPage(null, null));
});

test("a failed agent says why, and can be stopped", async () => {
  assert.equal(reason("", "banner\n-----\nERROR: out of credits", "claude", 1), "claude: out of credits");
  assert.equal(reason("", "", "claude", 127), "claude exited 127");
  const npm = (...lines: string[]) => reason([...lines, "A complete log of this run can be found in: /tmp/x.log"].map((l) => `npm error ${l}`).join("\n"), "", "npm", 1);
  assert.equal(npm("code EACCES", "syscall mkdir", "errno -13", "Error: EACCES: permission denied, mkdir '/usr/lib/node_modules/nomiss'"), "npm: EACCES: permission denied, mkdir '/usr/lib/node_modules/nomiss'");
  assert.equal(npm("code ENOTFOUND", "errno ENOTFOUND", "network request to https://registry.npmjs.org/nomiss failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org"), "npm: request to https://registry.npmjs.org/nomiss failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org");
  assert.deepEqual(extractJson('Here:\n```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => extractJson('{"a":'), /not readable/);
  process.env.CLAUDE_BIN = "/nowhere/claude";
  await assert.rejects(ask("s", "p"), /not installed/);
  const slow = join(process.env.IDEAS_DIR!, "slow.sh");
  await writeFile(slow, "#!/bin/sh\nsleep 30\n", { mode: 0o755 });
  process.env.CLAUDE_BIN = slow;
  const stop = new AbortController(); setTimeout(() => stop.abort(), 100);
  await assert.rejects(ask("s", "p", { signal: stop.signal }), /cancelled/);
});

test("an answer can be read while it is written, and never says what it does not", () => {
  const whole = { title: "Only \"tools\"", lang: "ar", text: "A list, with {a brace},\na line, \\ and é 🔧 الأدوات.", points: [{ part: "what", replaces: null, basis: "guess" }, { n: 12, on: true }], next: ["Ask, twice."] };
  for (const json of [JSON.stringify(whole), JSON.stringify(whole, null, 2), "Here it is:\n```json\n" + JSON.stringify(whole).replace(/[^ -~]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))]) {
    let seen = 0;
    for (let i = 0; i <= json.length; i++) {
      const now = sofar(json.slice(0, i));
      if (!now) continue;
      const text: string = now.text ?? "";
      assert.ok(whole.text.startsWith(text) && text.length >= seen, `${JSON.stringify(text)} at ${i}`);
      seen = text.length;
      for (const p of now.points ?? []) if (p.basis) assert.ok("guess".startsWith(p.basis));
    }
    assert.deepEqual(sofar(json.replace(/`+$/, "")), whole);
  }
});
