import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, grow, lanes, research, settle, type Idea, type Research, type Version } from "../lib/idea.ts";

const v = (id: number, parent: number | null, more: Partial<Version> = {}): Version =>
  ({ id, parent, at: "", change: "", text: "", words: [], ...more });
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

test("a version grows out of any earlier one, and both stay", () => {
  const idea: Idea = { id: "i", name: "Notes", state: "shaping", current: 2, open: [], versions: [v(1, null), v(2, 1)] };
  grow(idea, idea.versions[0], { change: "c", text: "t", words: [] }, "");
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
});

test("a second way out of a version starts its own line", () => {
  assert.deepEqual(lanes([v(1, null), v(2, 1), v(3, 1), v(4, 2), v(5, 3), v(6, 2)]), [0, 0, 1, 0, 1, 2]);
});
