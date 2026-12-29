import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { aged, briefed, compare, confirmed, copied, fills, lanes, left, looked, quiet, research, score, searched, signs, stale, stands, there, tokens, type Idea, type Plan, type Point, type Research, type Sheet, type Version } from "../src/idea.ts";

const v = (id: number, parent: number | null, more: Partial<Version> = {}): Version =>
  ({ id, parent, at: "", title: "", change: "", text: "", words: [], ...more });
const found: Research = { at: "", others: [], support: [], against: [], gap: "", answers: [] };
const of = (...versions: Version[]): Idea => ({ id: "i", name: "", state: "shaping", current: 1, open: [], versions });

test("research counts for what grew out of its version, not for a branch beside it", () => {
  const idea = of(v(1, null), v(2, 1, { research: found }), v(3, 2), v(4, 1), v(5, 3, { words: [{ asked: "Which direction?", said: "Tools only" }] }));
  assert.equal(research(idea, idea.versions[2]), found);
  assert.equal(research(idea, idea.versions[3]), undefined);
  assert.equal(research(idea, idea.versions[4]), undefined, "nor for another way, which is another idea");
});

test("a brief stands for what grew out of its version, until one is written there", () => {
  const plan = (text: string): Plan[] => [{ of: "first", text, basis: "guess" }], idea: Idea = { id: "i", name: "", state: "shaping", current: 1, open: [], versions: [v(1, null, { brief: plan("a") }), v(2, 1, { brief: [] }), v(3, 2, { brief: plan("b") }), v(4, null)] };
  assert.deepEqual(idea.versions.map((x) => briefed(idea, x)?.id), [1, 1, 3, undefined]);
  const night = { at: "", prompt: "Build it", morning: ["All of it"], lacks: [] }, tried: Idea = { ...idea, versions: [v(1, null, { copy: night }), v(2, 1), v(3, 2, { copy: night }), v(4, null)] };
  assert.deepEqual(tried.versions.map((x) => copied(tried, x)?.id), [1, 1, 3, undefined], "and so does the night in which somebody copied it");
  tried.versions[0].copy = { ...night, at: "2026-12-27T09:00:00.000Z" }; tried.versions[1].at = "2026-12-27T08:00:00.000Z";
  assert.deepEqual(tried.versions.map((x) => copied(tried, x)?.id), [1, undefined, 3, undefined], "but not one that ended after it grew out of that version");
});

test("what is new is so for a year, in what grew out of that version too", () => {
  const line = (text: string, date: string, more: Partial<Point> = {}): Point => ({ part: "why", text, basis: "found", date, now: true, ...more }), at = Date.parse("2026-12-28T09:00:00Z");
  const sheet: Sheet = { next: [], points: [line("spring", "2026-04-02"), line("last week", "2026-12-20"), line("not new", "2026-12-21", { now: undefined }), line("a year ago", "2025-12-28"), line("before that", "2025-12-20"), line("no day", "2026-19-39")] };
  assert.deepEqual(signs(v(1, null, { sheet }), at).map((p) => p.text), ["last week", "spring", "a year ago"]);
  assert.deepEqual([signs(v(1, null)), sheet.points[0].text], [[], "spring"], "the lines stay in their order");
  const now = { at: "2026-12-27T09:00:00.000Z" }, idea: Idea = { id: "i", name: "", state: "shaping", current: 1, open: [], versions: [v(1, null, { now }), v(2, 1, { at: "2026-12-28T09:00:00.000Z" }), v(3, 1, { at: "2026-12-26T09:00:00.000Z" }), v(4, null)] };
  assert.deepEqual(idea.versions.map((x) => looked(idea, x)?.id), [1, 1, undefined, undefined], "but not in one that grew before that");
});

test("a link opens its page at the words that show it", () => {
  const url = "https://a.example/b", opens = (quote?: string, from = url) => there(from, quote).replace(url, "").replace(/#(.*?):~:text=/, "$1|");
  for (const none of [undefined, "", " "]) assert.equal(opens(none), "", "nobody saw it there");
  assert.equal(opens("“now 800-members, & more.”"), "|now%20800%2Dmembers%2C%20%26%20more", "what means something else in an address does not there");
  assert.equal(opens("one two three four five, six seven eight nine ten eleven."), "|one%20two%20three%20four%20five,seven%20eight%20nine%20ten%20eleven", "of many only how they begin and end");
  assert.equal(opens("In … the city pays for tools ... and more"), "|the%20city%20pays%20for%20tools", "of pieces the longest");
  assert.equal(opens("نصب انستاباي"), `|${encodeURIComponent("نصب انستاباي")}`);
  assert.equal(opens("as it is", url + "#part"), "part|as%20it%20is", "a place it leads to already stays");
});

test("the score is counted as the engine counts it", () => {
  type Case = Partial<Sheet> & { what: string; versions?: (Omit<Version, "research"> & { research?: Partial<Research> })[]; score: number | null };
  for (const { what, points, versions, score: is } of JSON.parse(readFileSync(new URL("score.json", import.meta.url), "utf8")) as Case[]) {
    // One with only lines was searched for, and nothing was found.
    const idea = of(...(versions ?? [v(1, null, { sheet: { points: points!, next: [] }, research: found })]).map((x): Version => ({ ...x, research: x.research && { ...found, ...x.research } })));
    assert.equal(score(idea, idea.versions.at(-1)!), is, what);
  }
  const line = (more: Partial<Point>): Point => ({ part: "risk", text: "", basis: "said", ...more });
  assert.deepEqual([line({}), line({ from: "map" }), line({ from: "try" }), line({ from: "seen" }), line({ by: "Lena" }), line({ basis: "found" }), line({ basis: "guess", against: true }), line({ against: true })].map(stands), ["said", "said", "shown", "shown", "shown", "shown", "guess", "against"]);
});

test("they are asked about what they said nothing of, once", () => {
  const line = (part: Point["part"], more: Partial<Point> = {}): Point => ({ part, text: part, basis: "said", ...more }), sheet = (...points: Point[]) => ({ sheet: { points, next: [] } });
  const one = v(1, null, { ...sheet(line("problem"), line("who", { basis: "guess" }), line("what", { basis: "found" }), line("why", { by: "Lena" })), questions: [{ q: "a", options: [], part: "risk", done: true }, { q: "b", options: [], part: "hard" }] });
  assert.deepEqual(quiet(of(one), one), ["who", "what", "instead", "why", "hard"], "what a page or someone else says is not their own word, and an open question is no answer");
  const two = v(2, 1, sheet(line("problem"), line("hard"))), way = v(3, 2, { ...sheet(line("problem"), line("hard")), words: [{ asked: "Which direction?", said: "Tools only" }] });
  assert.deepEqual(quiet(of(one, two), two), ["who", "what", "instead", "why"], "it was asked in the version before");
  assert.deepEqual(quiet(of(one, two, way), way), ["who", "what", "instead", "why", "risk"], "another way is another idea");
  assert.deepEqual(quiet(of(v(1, null, { asked: true })), v(1, null, { asked: true })), [], "nothing more came to mind");
});

test("asking for the same once more brings something only for a new version, or on another day", () => {
  const at = "2026-12-29T09:00:00", later = new Date("2026-12-29T18:00:00"), web = { ...found, support: [{ text: "Many do", url: "" }] };
  const one = v(1, null, { research: web }), two = v(2, 1, { used: true }), three = v(3, 2), idea = of(one, two, three);
  assert.ok(!stale(idea, one, one, at, later) && !stale(idea, two, one, at, later), "that what was found is worked in is no change of theirs");
  assert.ok(stale(idea, three, one, at, later) && stale(idea, one, one, at, new Date("2026-12-30T01:00:00")));
  const waits = (...all: Version[]) => searched(of(...all), all.at(-1)!)?.waits;
  assert.deepEqual([waits(one), waits(one, two), waits(one, two, three), waits(one, v(2, 1)), waits(v(1, null, { research: found })), waits(v(1, null))], [true, false, false, true, false, undefined]);
  assert.equal(waits(one, two, v(3, 2, { research: web })), true, "a second search");
});

test("what was found and is not in the idea is listed, what speaks against it first", () => {
  const f = (text: string, quote?: string) => ({ text, url: `https://${text}.example`, quote });
  const web: Research = { ...found, others: [{ ...f("app", "an app"), name: "App" }], support: [f("many", "so many")], against: [f("fatwa", "it is not allowed"), f("few")], answers: [{ ...f("price"), q: "What does it cost?" }] };
  const line = (basis: "found" | "guess" | "said", from?: { url: string; quote?: string }) => ({ part: "risk" as const, text: basis, basis, ...from }), sheet = (...points: ReturnType<typeof line>[]) => ({ sheet: { points, next: [] } });
  const names = (v: Version) => left(web, v).map((f) => f.text);
  const all = ["fatwa", "few", "price", "app", "many"];
  assert.deepEqual(names(v(2, 1, sheet(line("found", web.others[0]), line("guess", web.against[1])))), ["fatwa", "price", "many"], "a guess that was made of a find has it worked in too");
  assert.deepEqual(names(v(2, 1, sheet(line("guess", { url: web.others[0].url })))), all, "a line from before that page was read stands on other words");
  assert.deepEqual([names(v(2, 1, sheet(line("said")))), names(v(2, 1))], [all, all], "nothing of it was worked in");
  assert.deepEqual([names(v(1, null, { ...sheet(line("said")), research: web })), names(v(1, null, { research: web }))], [[], []], "it was only just found");
  assert.deepEqual(names(v(1, null, { ...sheet(line("found", web.support[0])), research: web })), all.slice(0, 4), "a second search");
  // An earlier noguess kept no words of a page: there the link alone says which find a line is from.
  const old: Research = { ...found, against: [{ text: "fatwa", url: "https://a.example" }], support: [{ text: "many", url: "https://b.example" }] };
  assert.deepEqual(left(old, v(2, 1, sheet(line("guess", { url: "https://b.example" })))), old.against);
});

test("a page says its age in a month, and what was used is a number one can read", () => {
  assert.deepEqual(["2020-02-01", "2024-12-31"].map(aged), ["Feb 2020", "Dec 2024"]);
  assert.deepEqual([940, 2310, 181_100, 999_499, 999_500].map(tokens), ["940 tokens", "2k tokens", "181k tokens", "999k tokens", "1.0M tokens"]);
});

test("compare gives back both texts", () => {
  const from = "An app for students who lose notes", to = "A site for students and teachers who lose notes";
  const pieces = compare(from, to), join = (not: string) => pieces.filter((p) => p.kind !== not).map((p) => p.text).join("");
  assert.equal(join("gone"), to);
  assert.equal(join("new"), from);
  assert.ok(pieces.some((p) => p.kind === "new" && p.text.includes("and teachers")));
  assert.deepEqual(compare("same", "same"), [{ text: "same", kind: "same" }]);
  assert.equal(compare("", "new").filter((p) => p.kind === "new")[0].text, "new");
  const read = (from: string, to: string) => compare(from, to).map((p) => p.text).join("");
  assert.equal(read("they trust each other", "they trust each neighbour"), "they trust each other neighbour");
  assert.equal(read("they trust each other", "they trust"), "they trust each other");
});

test("a text that is only tidied up has not changed", () => {
  assert.deepEqual(compare("maybe i cant pay for it", "Maybe I can't pay for it."), [{ text: "Maybe I can't pay for it.", kind: "same" }]);
  assert.deepEqual(compare("in my fridge", "In our fridge,").map((p) => `${p.kind} ${p.text}`), ["same In ", "gone my ", "new our ", "same fridge,"]);
});

test("a second way out of a version starts its own line", () => {
  assert.deepEqual(lanes([v(1, null), v(2, 1), v(3, 1), v(4, 2), v(5, 3), v(6, 2)]), [0, 0, 1, 0, 1, 2]);
});

test("what is a guess is seen, and what was said to be right with a press can be taken back", () => {
  const one = v(1, null, { words: [{ said: "for students" }, { asked: "Is this right?", said: "In exam weeks" }], sheet: { points: [{ part: "who", text: "Students", basis: "said" }, { part: "who", text: "In exam weeks", basis: "said" }, { part: "why", text: "It is near", basis: "guess" }], next: [] } });
  assert.deepEqual(fills(one.sheet), [null, 0.5, null, null, 0, null, null], "their own word is half of it, however often they say it");
  assert.deepEqual(one.sheet!.points.map((p) => confirmed(one, p)), [false, true, false]);
});
