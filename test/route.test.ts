import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { POST } from "../api/idea.ts";
import { change, create, get } from "../lib/store.ts";
import { LABELS } from "../lib/words.ts";

// Stands in for Claude Code: says what reply.txt holds, cut in the middle of a letter, and what it does meanwhile where that is watched. It
// says a line in another language by naming that before it, writes down what it was asked for, and loses the line it is told to.
const dir = (process.env.NOGUESS_DIR = await mkdtemp(join(tmpdir(), "route-")));
process.env.CLAUDE_BIN = join(dir, "claude.cjs");
await writeFile(process.env.CLAUDE_BIN, `#!/usr/bin/env node
const fs = require("fs"), said = fs.readFileSync(0, "utf8"), { raw, pages, first = [] } = JSON.parse(fs.readFileSync(${JSON.stringify(join(dir, "reply.txt"))}, "utf8"));
fs.writeFileSync(${JSON.stringify(join(dir, "told.txt"))}, said);
if (said.startsWith("INTO: ")) {
  const lines = JSON.parse(said.slice(said.lastIndexOf("<data>") + 6, said.lastIndexOf("</data>")));
  fs.appendFileSync(${JSON.stringify(join(dir, "asked.txt"))}, JSON.stringify(Object.values(lines)) + "\\n");
  raw.lines = Object.fromEntries(Object.entries(lines).map(([n, line]) => [n, line === raw.loses ? "" : "é " + said.slice(6, said.indexOf("\\n")) + ": " + line]));
}
const watched = process.argv.includes("--include-partial-messages") ? first : [];
const b = Buffer.from([...watched, { type: "user", message: { content: [{ type: "tool_result", content: pages }] } }, { type: "result", result: JSON.stringify(raw) }].map((e) => JSON.stringify(e)).join("\\n"));
const cut = b.findIndex((x) => x > 127) + 1;
process.stdout.write(b.subarray(0, cut)); setTimeout(() => process.stdout.write(b.subarray(cut)), 30);
`, { mode: 0o755 });

/** What came ahead of the last answer. */
let ahead: any[] = [];
async function act(id: string, body: object, raw: object = {}, pages = "", first?: object[]) {
  await writeFile(join(dir, "reply.txt"), JSON.stringify({ raw, pages, first }));
  const res = await POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }), id);
  const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l)), { data, error } = lines.pop();
  ahead = lines.map((l) => l.live);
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
  const { id } = await create("One"), before = await get(id);
  await assert.rejects(act(id, { do: "say", v: 1, said: "more" }, { note: "é" }), /came back empty/);
  assert.deepEqual(await get(id), before);
  await assert.rejects(act(id, { do: "nope", v: 1 }), /Nothing here/);
});

/** What the model was asked to say in another language since the last time, one list for each time it was asked. */
async function asked(): Promise<string[][]> {
  const file = join(dir, "asked.txt"), all = await readFile(file, "utf8").catch(() => "");
  await writeFile(file, "");
  return all.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}
const speak = (id: string, v: number, out: string[], raw: object = {}) => act(id, { do: "translate", v, out }, raw);

test("an export is said in another language once, and later only what is new in it", async () => {
  const { id } = await create("Socks vanish");
  await asked();
  const first = await speak(id, 1, ["français"]);
  assert.deepEqual(first.out, ["fr"]);
  assert.equal(first.told.fr["Socks vanish"], "é French: Socks vanish");
  assert.deepEqual((await asked())[0].slice(0, LABELS.length), LABELS);
  await act(id, { do: "say", v: 1, said: "at night" }, { title: "At night", text: "Socks vanish at night, é", points: [] });
  const both = await speak(id, 2, ["fr", "en"]);
  assert.deepEqual([both.out, Object.keys(both.told)], [["fr", "en"], ["fr", "en"]]);
  assert.deepEqual(await asked(), [["Socks vanish at night, é", "At night"]], "its own language needs no model");
  assert.deepEqual((await speak(id, 2, [])).out, [], "as it is");
  const next = await speak((await create("Shoes too")).id, 1, ["fr"]);
  assert.deepEqual(await asked(), [["Shoes too"]], "what stands around an idea is the same for every idea");
  assert.ok(LABELS.every((l) => next.told.fr[l] === `é French: ${l}`), "and it has all of that too");
});

test("a long idea is said in rounds: what one sees first, then the rest in parts", async () => {
  const { id } = await create("x".repeat(1500)), next = Array.from({ length: 5 }, (_, n) => `${n}`.repeat(1200));
  await change(id, (i) => { i.versions[0].sheet = { points: [], next }; });
  await speak(id, 1, ["Welsh"]);
  assert.ok(!(await asked()).flat().some((l) => next.includes(l)));
  const { told } = await speak(id, 1, ["cy"]), parts = await asked();
  assert.deepEqual([parts.length, parts.flat().sort()], [3, next]);
  assert.ok(next.every((l) => told.cy[l].startsWith("é Welsh: ")));
});

test("a language the model knows and we do not is kept by the code it gives, and a line that is lost loses nothing", async () => {
  const { id } = await create("Socks vanish");
  assert.deepEqual((await speak(id, 1, ["how they talk in Cairo"], { lang: "arz" })).out, ["arz"]);
  await assert.rejects(speak(id, 1, ["Dutch"], { loses: "Socks vanish" }), /not translated/);
  const { out, told } = await speak(id, 1, ["arz"]);
  assert.deepEqual([out, Object.keys(told)], [["arz"], ["arz"]]);
});

test("what others said of an idea is known from them, once the person takes it in", async () => {
  const { id } = await create("Lend tools"), heard = (by: string, about: string, said: string, at: string) => ({ by, about, said, at });
  await change(id, (i) => {
    i.open = [{ q: "Who pays?", how: "later" }];
    i.versions[0].sheet = { next: [], points: [{ part: "who", text: "Neighbours", basis: "guess" }, { part: "why", text: "It is free", basis: "guess" }] };
    i.heard = [heard("Sara", "Neighbours", "", "1"), heard("Omar", "Neighbours", "", "2"), heard("Omar", "no such line", "", "3"), heard("Sara", "Who pays?", "The landlord does", "4"), heard("Lena", "", "I would use it", "5")];
  });
  const left = await act(id, { do: "unhear", v: 1, by: "Lena", at: "4" });
  assert.equal(left.heard.length, 5, "each only by who said it");
  const taking = act(id, { do: "hear", v: 1 }, { text: "é", points: [{ part: "who", text: "Neighbours", basis: "guess" }, { part: "what", text: "The landlord pays", basis: "said", quote: "the landlord does" }] });
  while ((await get(id)).heard!.some((h) => !h.said)) await sleep(2);
  await change(id, (i) => { i.heard!.push(heard("Max", "", "Me too", "7")); });
  const idea = await taking;
  assert.equal(idea.versions.length, 2);
  assert.deepEqual((await get(id)).heard!.map((h) => h.by), ["Max"], "what someone says meanwhile waits for the next time");
  await change(id, (i) => { i.heard = []; });
  assert.match(await readFile(join(dir, "told.txt"), "utf8"), /Who pays\?\n-> Sara, who was shown the idea: The landlord does\nLena, who was shown the idea: I would use it/);
  assert.deepEqual(idea.versions[0].sheet.points.map((p: any) => [p.basis, p.by]), [["said", "Sara"], ["guess", undefined]]);
  assert.deepEqual(idea.versions[1].words.slice(1), [{ asked: "Is this right?", said: "Neighbours", by: "Sara" }, { asked: "Who pays?", said: "The landlord does", by: "Sara" }, { said: "I would use it", by: "Lena" }]);
  assert.deepEqual(idea.versions[1].sheet.points.map((p: any) => [p.text, p.basis, p.by]), [["Neighbours", "said", "Sara"], ["It is free", "guess", undefined], ["The landlord pays", "said", "Sara"]]);
  await assert.rejects(act(id, { do: "hear", v: 2 }), /Nobody said/);
  // Only that a guess is right: no model is needed, and nothing new to read.
  await change(id, (i) => { i.heard = [heard("Omar", "It is free", "", "6")]; });
  const sure = await act(id, { do: "hear", v: 2 }, { note: "é" });
  assert.deepEqual([sure.versions.length, sure.heard, sure.versions[1].sheet.points[1]], [2, [], { part: "why", text: "It is free", basis: "said", by: "Omar" }]);
});

test("what is searched for and written shows while it is made, and no guess shows as anything else", async () => {
  const { id } = await create("Lending tools"), url = "https://www.one.example/a", says = (...parts: string[]) => [{ type: "stream_event", event: { type: "message_start" } }, ...parts.map((text) => ({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text } } }))];
  const tool = (id: string, query: string) => ({ type: "assistant", message: { content: [{ type: "tool_use", id, name: "WebSearch", input: { query } }] } }), result = (id: string, content: string) => ({ type: "user", message: { content: [{ type: "tool_result", tool_use_id: id, content }] } });
  await act(id, { do: "look", v: 1 }, { others: [{ name: "n", text: "t", url }] }, url, [
    ...says("I will look at {\"text\": \"this\"}", " first."), tool("a", "lending tools"), result("a", `Links: [{"url":"${url}"},{"url":"${url}/b"},{"url":"https://two.example/"}] {"url":"nonsense"}`), tool("b", "é drill"), ...says('{"others": [{"na', 'me": "n"')]);
  assert.deepEqual(ahead.map((l) => l.searched.map((s: any) => `${s.words}: ${s.pages?.map((p: any) => p.name) ?? "?"}`)).filter((l, i, all) => `${l}` !== `${all[i - 1]}`), [[], ["lending tools: ?"], ["lending tools: one.example,two.example"], ["lending tools: one.example,two.example", "é drill: ?"]]);
  assert.deepEqual([...new Set(ahead.map((l) => l.at))], ["text", "", "others"]);
  assert.equal(ahead.at(-1).text, "", "what it says before a search passes for the answer");
  const raw = { title: "Only tools", text: "Tools, and é.", points: [{ part: "what", text: "Tools.", basis: "said", quote: "made up" }, { part: "constructor", text: "t", basis: "said" }], next: ["Ask"] }, json = JSON.stringify(raw);
  await act(id, { do: "say", v: 1, said: "tools" }, raw, "", says(...json.match(/.{1,7}/g)!));
  const texts = ahead.map((l) => l.text).filter((t, i, all) => t !== all[i - 1]);
  assert.ok(texts.length > 3 && texts.every((t, i) => raw.text.startsWith(t) && (!i || t.length > texts[i - 1].length)) && texts.at(-1) === raw.text, `${texts}`);
  assert.deepEqual([...new Set(ahead.map((l) => l.at))].filter(Boolean), ["title", "text", "points", "next"]);
  assert.ok(ahead.every((l) => /^searched,at,text,names(,part)?$/.test(Object.keys(l).join()) && !JSON.stringify(l).includes("basis")), "what it says of a guess goes out before it is checked");
  assert.deepEqual([...new Set(ahead.map((l) => l.part))], [undefined, "what"], "it is at a part there is not");
  await act(id, { do: "turn", v: 1 }, {}, "", says('{"directions": [{"title": "Only lad', 'ders", "change": "c"}, {"tit', 'le": "Free'));
  assert.deepEqual(ahead.map((l) => l.names).at(-1), ["Only ladders", "Free"]);
});
