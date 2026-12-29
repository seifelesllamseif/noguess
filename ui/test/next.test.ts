import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL, ENDS, PLAN, TRY, answers, asks, dayOf, endOf, fits, isOver, isRun, marks, says, todo, trying, unsaid, type All, type Todo } from "../src/next.ts";
import type { Direction, Idea, Part, Point, Question, Try, Version } from "../src/idea.ts";

const point = (part: Part, text: string, basis: Point["basis"] = "guess"): Point => ({ part, text, basis });
const v = (id: number, parent: number | null, more: Partial<Version> = {}): Version => ({ id, parent, at: `2026-12-29T0${id}:00:00.000Z`, title: "", change: "", text: "", words: [], ...more });
const of = (...versions: Version[]): Idea => ({ id: "i", name: "", state: "shaping", current: versions.at(-1)!.id, open: [], versions });
const nothing = { at: "2026-12-29T01:30:00.000Z", others: [], support: [], against: [], gap: "", answers: [] }, found = { ...nothing, support: [{ text: "Many do", url: "" }] };
const sheet = { points: [point("risk", "Calls can be forwarded"), point("problem", "She gets scam calls", "said"), point("who", "A grandchild pays")], next: [] };
/** So many parts are shown by three pages each, which is 86 of 100 for each of them. */
const shown = (parts: number) => ({ points: [...(["problem", "who", "what", "instead", "why", "hard"] as Part[]).slice(0, parts).flatMap((part) => [1, 2, 3].map((n) => point(part, `${part} ${n}`, "found"))), point("risk", "Calls can be forwarded")], next: [] });
const A: Question = { q: "Who sets it up?", options: ["I do"], part: "who" }, B: Question = { q: "Does she have a mobile?", options: [], part: "instead" }, way: Direction = { title: "For homes", change: "", text: "", cost: "" };

test("there is one way to the score, and an end to it", () => {
  const one = v(1, null), given: All = {}, does = (idea: Idea, step?: string) => todo(idea, idea.versions.at(-1)!, given, step);
  assert.equal(does(of(one)).does, "read");
  Object.assign(one, { sheet, questions: [A, B] });
  assert.deepEqual(does(of(one)), { does: "answer", q: A.q, left: 2 });
  assert.equal(says(does(of(one))), "Answer 2 questions");
  given[A.q] = { said: "I do", how: "pick" };
  assert.deepEqual(does(of(one), A.q), { does: "answer", q: B.q, left: 1 });
  assert.equal(says(does(of(one), A.q), A.q), "Next");
  given[B.q] = { how: "unsure" };
  assert.equal(does(of(one), B.q).does, "look");
  one.research = found;
  assert.equal(does(of(one), B.q).does, "use", "their answers go along with that");
  assert.deepEqual(answers(one, given), [{ q: A.q, said: "I do" }, { q: B.q, how: "suggest" }, { q: B.q, how: "look up" }]);
  const two = v(2, 1, { sheet: { ...sheet, points: [...sheet.points, point("why", "It is near", "found")] }, used: true });
  assert.equal(isRun(does(of(one, two))), false, "from here on it is up to them");
  one.research = nothing;
  assert.equal(does(of(one)).does, "work", "nothing was found, and they said something");
  delete given[A.q]; delete given[B.q]; one.questions = [];
  assert.equal(isRun(does(of(one))), false, "neither was there, so there is nothing to weigh up");
});

test("a question that was left open comes again before anything else happens, up to the score", () => {
  const one = v(1, null, { sheet, questions: [A, B] }), done = { how: "unsure" } as const;
  assert.equal(todo(of(one), one, { [B.q]: done }, B.q).q, A.q);
  assert.equal(todo(of(one), one, { [A.q]: done }, B.q).does, "look", "the last one is done with as one goes on");
  const two = v(2, 1, { sheet: shown(2), used: true, questions: [A, { ...B, done: true }] }), idea = of({ ...one, research: found }, two);
  assert.deepEqual(asks(two), [A], "what they answered is not asked again");
  assert.equal(todo(idea, two, {}, ALL).does, "turn", "with a score they are asked only where they want that");
  assert.equal(todo(idea, two, { [A.q]: { said: "I do" } }, A.q).does, "work");
});

test("a press on what has no answer says that they do not know", () => {
  const said = { said: "In my own words" }, picked = { said: "I do", how: "pick" } as const;
  assert.ok(unsaid() && unsaid({ how: "unsure" }) && unsaid(undefined, picked), "what is picked goes on by itself: the word stays as it is meanwhile");
  assert.ok(!unsaid(undefined, said) && !unsaid(said) && !unsaid(picked), "there is an answer, and it is kept");
  assert.equal(says({ does: "look" }, A.q, unsaid()), "I don’t know", "the last one, too");
});

test("what was found is worked in once", () => {
  const one = v(1, null, { sheet, research: found }), two = v(2, 1, { sheet, used: true, at: "2026-12-29T02:00:00.000Z" });
  assert.deepEqual(todo(of(one, two), one, {}), { does: "on", v: 2, says: "On to 2" });
  assert.equal(todo(of({ ...one, questions: [A] }, two), { ...one, questions: [A] }, { [A.q]: { said: "I do" } }).does, "use", "but what they said to it since is not lost");
  assert.equal(todo(of({ ...one, research: { ...found, at: "2026-12-29T05:00:00.000Z" } }, two), { ...one, research: { ...found, at: "2026-12-29T05:00:00.000Z" } }, {}).does, "use", "a later search");
  assert.deepEqual(todo(of(one, two, v(3, 2, { sheet, research: found })), v(3, 2, { sheet, research: found }), {}), { does: "use", says: "Work it in" }, "one more, where there is a score already");
});

test("the score says which end fits, and each has a range of its own", () => {
  assert.deepEqual([0, 39, 40, 59, 60, 100].map((n) => fits(n).does), ["turn", "turn", "try", "try", "build", "build"]);
  assert.deepEqual(ENDS.map((end) => [end.from, end.to]), [[0, 40], [40, 60], [60, 100]], "one begins where the other ends");
  const does = (parts: number, more: Partial<Version> = {}) => { const one = v(1, null, { sheet: shown(parts), research: nothing, ...more }); return todo(of(one), one, {}).does; };
  assert.deepEqual([does(2), does(2, { directions: [way] }), does(4), does(6)], ["turn", "ways", "try", "build"]);
  const ends = (...all: Todo["does"][]) => all.map((does) => endOf({ does }));
  assert.deepEqual([ends("turn", "ways"), ends("try", "shown", "goes"), ends("build"), ends("use", "on", "hear", "tried", "work")], [["turn", "turn"], ["try", "try", "try"], ["build"], Array(5).fill(undefined)], "while something else comes next, none of them does");
});

test("a brief that is seen is built from, whatever else is open", () => {
  const one = v(1, null, { sheet, questions: [A], brief: [{ of: "first", text: "One drill for one house", basis: "guess" }] });
  assert.deepEqual(todo(of(one), one, {}, PLAN), { does: "build" });
  assert.equal(todo(of(one), one, {}).does, "answer", "and it is no answer to a question");
});

const attempt = (more: Partial<Try> = {}): Try => ({ at: "", part: "risk", about: "Calls can be forwarded", do: "Ask five", days: 7, costs: "", say: "", yes: "3 of 5", no: "none", who: [], ...more }), ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

test("a try is proposed for a line there still is, goes on by itself, and is asked about once its days are over", () => {
  const one = v(1, null, { sheet: shown(4), research: nothing }), does = (it?: Try, step?: string, at = one) => todo({ ...of(at), try: it }, at, {}, step);
  assert.equal(does().does, "try");
  assert.equal(does(attempt()).does, "shown", "it is there, and they have not seen it");
  assert.equal(does(attempt(), TRY).does, "start");
  assert.deepEqual(does(attempt({ since: ago(2) })), { does: "goes", says: "Day 3 of 7" });
  assert.equal(does(attempt({ since: ago(2) }), TRY).does, "tried");
  assert.equal(does(attempt({ since: ago(8) })).does, "tried", "its days are over");
  const other = attempt({ about: "Something else" });
  assert.equal(does(other).does, "try", "the line it was for is gone");
  assert.deepEqual([trying({ ...of(one), try: other }, one), trying({ ...of(one), try: { ...other, since: ago(1) } }, one)?.about], [undefined, "Something else"], "one that is under way is not lost with it");
});

test("a try is on its first day as it begins, and over once its days have passed", () => {
  const since = "2026-03-01T10:00:00.000Z", at = (days: number) => Date.parse(since) + days * 864e5;
  assert.deepEqual([0, 0.9, 1, 6.9, 7].map((d) => dayOf(attempt({ since }), at(d))), [1, 1, 2, 7, 8]);
  assert.deepEqual([6.9, 7].map((d) => isOver(attempt({ since }), at(d))), [false, true]);
  assert.ok(!isOver(attempt()) && !isOver(undefined), "it has not begun");
  assert.equal(dayOf(attempt({ since }), at(-1)), 1, "a clock that was put right");
});

test("what someone else said waits until there is a score, and is worked in before anything else then", () => {
  const heard = [{ by: "Mia", about: "", said: "x", at: "" }], one = v(1, null, { sheet }), two = v(1, null, { sheet, research: nothing });
  assert.deepEqual([todo({ ...of(one), heard }, one, {}).does, todo({ ...of(two), heard }, two, {}).does], ["look", "hear"]);
});

test("the words to see first are those a point has in common with the text, or the ones it came with", () => {
  const text = "My grandma is 78 and gets 3 different scam calls a week. I want a digital gatekeeper to answer unknown calls on her normal landline before it rings.";
  const at = (points: Point[]) => marks(text, points).map((m) => `${m.part}: ${text.slice(m.from, m.to)}`);
  assert.deepEqual(at([point("problem", "Grandma gets different scam calls every week."), point("what", "A digital gatekeeper answers calls."), point("instead", "She uses her normal landline.")]), ["problem: different scam calls", "what: digital gatekeeper", "instead: normal landline"]);
  assert.deepEqual(at([{ ...point("who", "Somebody old"), mark: "grandma is 78" }]), ["who: grandma is 78"]);
  assert.deepEqual(at([point("why", "It is of no use to a cat")]), [], "nothing in common");
  assert.deepEqual(at([point("what", "A digital gatekeeper"), point("why", "The digital gatekeeper listens")]).length, 1, "no words twice");
  assert.deepEqual(marks("", [point("what", "x")]), []);
  const arabic = "جدتي عمرها ٧٨ سنة وتصلها مكالمات احتيال كل أسبوع.";
  assert.deepEqual(marks(arabic, [point("problem", "تصل الجدة مكالمات احتيال كثيرة")]).map((m) => arabic.slice(m.from, m.to)), ["مكالمات احتيال"]);
});
