import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { all, change, create, get } from "../lib/store.ts";
import { hand } from "../lib/handover.ts";
import { isOwnPage } from "../lib/own.ts";
import { ask, extractJson, reason } from "../lib/run.ts";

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
  assert.deepEqual(extractJson('Here:\n```json\n{"a":1}\n```'), { a: 1 });
  assert.throws(() => extractJson('{"a":'), /Nothing was changed/);
  process.env.CLAUDE_BIN = "/nowhere/claude";
  await assert.rejects(ask("s", "p"), /not installed/);
  const slow = join(process.env.IDEAS_DIR!, "slow.sh");
  await writeFile(slow, "#!/bin/sh\nsleep 30\n", { mode: 0o755 });
  process.env.CLAUDE_BIN = slow;
  const stop = new AbortController(); setTimeout(() => stop.abort(), 100);
  await assert.rejects(ask("s", "p", stop.signal), /cancelled/);
});
