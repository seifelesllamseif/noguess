import { test } from "node:test";
import assert from "node:assert/strict";
import { MAPPED, lanes, compare, confirm, confirmed, fills, grow, research, rework, settle, type Idea, type Point, type Research, type Version } from "../lib/idea.ts";

const v = (id: number, parent: number | null, more: Partial<Version> = {}): Version =>
  ({ id, parent, at: "", title: "", change: "", text: "", words: [], ...more });
const found: Research = { at: "", others: [{ name: "A", text: "a", url: "https://a.example/" }], support: [], against: [], gap: "", answers: [] };
const basis = (point: object, words = [{ said: "Students at my university lose their notes" }]) =>
  settle({ points: [{ part: "who", text: "x", ...point }] }, words, found).points[0]?.basis;

test("a point is said only when the quote is in the person's own words", () => {
  assert.equal(basis({ basis: "said", quote: "students at MY university" }), "said");
  assert.equal(basis({ basis: "said", quote: "teachers at my school" }), "guess");
  assert.equal(basis({ basis: "said", quote: "tudents at" }), "guess", "half a word is no quote");
  assert.equal(basis({ basis: "said" }), "guess");
  assert.equal(basis({ basis: "said", quote: "الطلاب في الجامعة" }, [{ said: "عايز أساعد الطلاب في الجامعة." }]), "said");
});

test("a point is found only when the research has its link", () => {
  assert.equal(basis({ basis: "found", url: "https://a.example/" }), "found");
  assert.equal(basis({ basis: "found", url: "https://made-up.example/" }), "guess");
  assert.equal(basis({ basis: "certain" }), "guess");
});

test("what is not a point is left out", () => {
  assert.deepEqual(settle({ points: [null, { part: "score", text: "9/10" }, { part: "who", text: " " }], next: "x" }, []), { points: [], next: [] });
  assert.deepEqual(settle(null, []), { points: [], next: [] });
});

test("what only the map said is not the person's own words", () => {
  const words = [{ asked: MAPPED, said: "Socks vanish\nPets wear them" }, { said: "cats wear them" }], from = (quote: string) => settle({ points: [{ part: "who", text: "x", basis: "said", quote }] }, words).points[0].from;
  assert.equal(from("Socks vanish"), "map");
  assert.equal(from("wear them"), undefined, "said by both is said by the person");
});

test("news changes only the points it is about", () => {
  const before: Point[] = [{ part: "who", text: "Students", basis: "said" }, { part: "why", text: "It is near", basis: "found", url: "https://a.example/" }, { part: "risk", text: "They come back", basis: "guess" }, { part: "what", text: "An app", basis: "guess" }];
  const words = [{ said: "for nurses, not students" }], now = (raw: object) => rework(before, raw, words, found).points;
  assert.deepEqual(now({ points: [] }), before);
  assert.deepEqual(now({ points: [{ replaces: 1, part: "who", text: "Nurses", basis: "said", quote: "for nurses" }, { replaces: null, part: "why", text: "It is cheap", basis: "said" }], gone: [3, 99, "x"] }),
    [{ part: "who", text: "Nurses", basis: "said" }, before[1], before[3], { part: "why", text: "It is cheap", basis: "guess" }]);
  assert.deepEqual(now({ points: [{ part: "who", text: "students.", basis: "guess" }, { part: "risk", text: "They come back", basis: "found", url: "https://a.example/" }, { replaces: 4, part: "nothing", text: "x" }] }),
    [before[0], before[1], { ...before[2], basis: "found", url: "https://a.example/" }, before[3]], "said again it is no less known, and what is no point takes nobody's place");
  assert.deepEqual(rework([], { points: [{ part: "who", text: "Nurses", basis: "guess" }] }, []).points.length, 1);
});

test("a version grows out of any earlier one, and both stay", () => {
  const idea: Idea = { id: "i", name: "Notes", state: "shaping", current: 2, open: [], versions: [v(1, null), v(2, 1)] };
  grow(idea, idea.versions[0], { title: "T", change: "c", text: "t", words: [] }, "");
  assert.deepEqual(idea.versions.map((x) => [x.id, x.parent]), [[1, null], [2, 1], [3, 1]]);
  assert.equal(idea.current, 3);
  assert.equal(idea.name, "Notes");
});

test("research counts for what grew out of its version, not for a branch beside it", () => {
  const idea: Idea = { id: "i", name: "", state: "shaping", current: 1, open: [], versions: [v(1, null), v(2, 1, { research: found }), v(3, 2), v(4, 1)] };
  assert.equal(research(idea, idea.versions[2]), found);
  assert.equal(research(idea, idea.versions[3]), undefined);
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

test("a guess the person says is right can be taken back, their own words cannot", () => {
  const one = v(1, null, { words: [{ said: "for students" }], sheet: { points: [{ part: "who", text: "Students", basis: "said" }, { part: "who", text: "In exam weeks", basis: "guess" }], next: [] } });
  assert.deepEqual(fills(one.sheet), [null, 0.5, null, null, null, null]);
  confirm(one, 1, "In exam weeks", true);
  assert.ok(confirmed(one, one.sheet!.points[1]));
  assert.equal(fills(one.sheet)[1], 1);
  assert.throws(() => confirm(one, 0, "Students", false), /changed/);
  confirm(one, 1, "In exam weeks", false);
  assert.deepEqual([one.sheet!.points[1].basis, one.words.length], ["guess", 1]);
  assert.throws(() => confirm(one, 1, "Something else by now", true), /changed/);
});

test("a second way out of a version starts its own line", () => {
  assert.deepEqual(lanes([v(1, null), v(2, 1), v(3, 1), v(4, 2), v(5, 3), v(6, 2)]), [0, 0, 1, 0, 1, 2]);
});
