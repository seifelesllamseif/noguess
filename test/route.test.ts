import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { POST } from "../app/api/ideas/[id]/route.ts";
import { create } from "../lib/store.ts";

// Stands in for Claude Code: says what reply.json holds, cut in the middle of a letter.
const dir = (process.env.IDEAS_DIR = await mkdtemp(join(tmpdir(), "route-")));
process.env.CLAUDE_BIN = join(dir, "claude.cjs");
await writeFile(process.env.CLAUDE_BIN, `#!/usr/bin/env node
const { raw, pages } = JSON.parse(require("fs").readFileSync(${JSON.stringify(join(dir, "reply.txt"))}, "utf8"));
const b = Buffer.from([{ type: "user", message: { content: [{ type: "tool_result", content: pages }] } }, { type: "result", result: JSON.stringify(raw) }].map((e) => JSON.stringify(e)).join("\\n"));
const cut = b.findIndex((x) => x > 127) + 1;
process.stdout.write(b.subarray(0, cut)); setTimeout(() => process.stdout.write(b.subarray(cut)), 30);
`, { mode: 0o755 });

async function act(id: string, body: object, raw: object = {}, pages = "") {
  await writeFile(join(dir, "reply.txt"), JSON.stringify({ raw, pages }));
  const res = await POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });
  const { data, error } = await res.json();
  if (error) throw new Error(error);
  return data;
}

test("each kind of answer goes where it belongs", async () => {
  const { id } = await create("تطبيق للطلبة");
  await act(id, { do: "ask", v: 1 }, { questions: [{ q: "Who?", options: ["Students"] }] });
  const idea = await act(id, { do: "answer", v: 1, answers: [
    { q: "Who?", said: "Students" }, { q: "Price?", how: "suggest" }, { q: "Where?", how: "later" }, { q: "Rivals?", how: "look up" }] },
    { text: "الطلبة", change: "c", points: [{ part: "who", text: "x", basis: "said", quote: "students" }, { part: "why", text: "y", basis: "said", quote: "Price" }] });
  assert.deepEqual(idea.open, [{ q: "Where?", how: "later" }, { q: "Rivals?", how: "look up" }]);
  const made = idea.versions[1];
  assert.equal(made.text, "الطلبة", "no letter is lost on the way");
  assert.deepEqual(made.words.slice(1), [{ asked: "Who?", said: "Students" }]);
  assert.deepEqual(made.sheet.points.map((p: any) => p.basis), ["said", "guess"], "a question is not the person's words");
  const later = await act(id, { do: "answer", v: 2, answers: [{ q: "When?", how: "later" }] });
  assert.equal(later.versions.length, 2, "nothing known, nothing new");
});

test("an invented link is dropped, and a second search keeps what the first found", async () => {
  const { id } = await create("Lending tools");
  const others = (...urls: string[]) => ({ others: urls.map((url) => ({ name: "n", text: url, url })) });
  await act(id, { do: "look", v: 1 }, others("https://one.example/a/", "https://one.example/a-made-up", "https://made-up.example"), 'é Links: [{"url":"https://one.example/a"}]');
  await act(id, { do: "say", v: 1, said: "for students" }, { text: "é", points: [] });
  const idea = await act(id, { do: "look", v: 2 }, others("https://two.example"), 'é [{"url":"https://two.example/"}]');
  assert.deepEqual(idea.versions[0].research.others.map((o: any) => o.url), ["https://one.example/a/"]);
  assert.deepEqual(idea.versions[1].research.others.map((o: any) => o.url), ["https://two.example", "https://one.example/a/"]);
});

test("a direction names only parts there are, and becomes a version under its own name", async () => {
  const { id } = await create("One");
  const turned = await act(id, { do: "turn", v: 1 }, { directions: [{ title: "Ask, never list", change: "c", text: "é", parts: ["what", "what", "constructor", "price", "risk"] }, { title: "Without a text", change: "c" }] });
  assert.deepEqual(turned.versions[0].directions.map((d: any) => [d.title, d.parts]), [["Ask, never list", ["what", "risk"]]]);
  const taken = await act(id, { do: "take", v: 1, n: 0 }, { title: "Another name", text: "é", points: [{ part: "constructor", text: "x", basis: "guess" }, { part: "who", text: "y", basis: "guess" }] });
  assert.equal(taken.versions[1].title, "Ask, never list");
  assert.deepEqual(taken.versions[1].sheet.points.map((p: any) => p.part), ["who"]);
});

test("a reply without the idea in it changes nothing", async () => {
  const { id } = await create("One");
  await assert.rejects(act(id, { do: "say", v: 1, said: "more" }, { note: "é" }), /Nothing was changed/);
  await assert.rejects(act(id, { do: "nope", v: 1 }), /Nothing here/);
});
