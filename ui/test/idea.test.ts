import { test } from "node:test";
import assert from "node:assert/strict";
import { compare, confirmed, fills, lanes, research, type Idea, type Research, type Version } from "../src/idea.ts";

const v = (id: number, parent: number | null, more: Partial<Version> = {}): Version =>
  ({ id, parent, at: "", title: "", change: "", text: "", words: [], ...more });
const found: Research = { at: "", others: [], support: [], against: [], gap: "", answers: [] };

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

test("a second way out of a version starts its own line", () => {
  assert.deepEqual(lanes([v(1, null), v(2, 1), v(3, 1), v(4, 2), v(5, 3), v(6, 2)]), [0, 0, 1, 0, 1, 2]);
});

test("what is a guess is seen, and what was said to be right with a press can be taken back", () => {
  const one = v(1, null, { words: [{ said: "for students" }, { asked: "Is this right?", said: "In exam weeks" }], sheet: { points: [{ part: "who", text: "Students", basis: "said" }, { part: "who", text: "In exam weeks", basis: "said" }, { part: "why", text: "It is near", basis: "guess" }], next: [] } });
  assert.deepEqual(fills(one.sheet), [null, 1, null, null, 0, null]);
  assert.deepEqual(one.sheet!.points.map((p) => confirmed(one, p)), [false, true, false]);
});
