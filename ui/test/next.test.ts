import { test } from "node:test";
import assert from "node:assert/strict";
import { ASKED, COPY, FOUND, PLAN, TRY, answers, asks, dayOf, isOver, marks, says, skips, todo, type All } from "../src/next.ts";
import type { Idea, Part, Point, Try, Version } from "../src/idea.ts";

const point = (part: Part, text: string, basis: Point["basis"] = "guess"): Point => ({ part, text, basis });
const v = (id: number, parent: number | null, more: Partial<Version> = {}): Version => ({ id, parent, at: "", title: "", change: "", text: "", words: [], ...more });
const of = (...versions: Version[]): Idea => ({ id: "i", name: "", state: "shaping", current: versions.at(-1)!.id, open: [], versions });
const nothing = { at: "", others: [], support: [], against: [], gap: "", answers: [] }, found = { ...nothing, support: [{ text: "Many do", url: "" }] }, copy = { at: "", prompt: "Build it", morning: ["All of it"], lacks: [] };
const sheet = { points: [point("risk", "Calls can be forwarded"), point("problem", "She gets scam calls", "said"), point("who", "A grandchild pays")], next: [] };
const WHO = "Is this right? A grandchild pays", RISK = "Is this right? Calls can be forwarded";

test("one thing after the other, around the flower, and past what has no answer", () => {
  const one = v(1, null, { sheet, questions: [{ q: "Who sets it up?", options: ["I do"] }] }), idea = of(one), given: All = {}, go = (step?: string) => todo(idea, one, () => given, step);
  assert.deepEqual(go(), { does: "answer", q: WHO, left: 2 });
  assert.equal(says(go()), "Check 2 guesses");
  given[WHO] = { how: "right" };
  assert.deepEqual(go(WHO), { does: "answer", q: RISK, left: 1 });
  assert.equal(says(go(WHO), WHO), "Next");
  given[RISK] = { how: "skip" };
  assert.equal(says(go()), "Answer 1 question");
  given["Who sets it up?"] = { how: "unsure" };
  assert.equal(go("Who sets it up?").does, "work");
  assert.deepEqual(answers(one, given), [{ q: "Who sets it up?", how: "suggest" }, { q: "Who sets it up?", how: "look up" }]);
});

test("going on from what has no answer says that it skips it", () => {
  const said = { said: "In my own words" }, picked = { said: "I do", how: "pick" } as const;
  assert.ok(skips() && skips({ how: "skip" }), "nothing was answered");
  assert.ok(skips(undefined, { how: "right" }) && skips(undefined, picked), "what is picked goes on by itself: the word stays as it is meanwhile");
  assert.ok(!skips(undefined, said) && !skips({ how: "right" }) && !skips(said) && !skips(picked), "there is an answer, and it is kept");
  assert.equal(says({ does: "look" }, WHO, skips()), "Skip", "the last one, too");
});

test("one that is left open comes again before anything else happens", () => {
  const one = v(1, null, { sheet }), idea = of(one);
  assert.equal(todo(idea, one, () => ({ [RISK]: { how: "right" } }), RISK).q, WHO, "it goes back to the first one");
  assert.equal(todo(idea, one, () => ({ [WHO]: { how: "right" } }), RISK).does, "ask", "the last one is done with as one goes on");
});

test("a guess that is right stays in its place, and is no guess any more", () => {
  const one = v(1, null, { sheet: { ...sheet, points: sheet.points.map((p) => p.part === "who" ? { ...p, basis: "said" as const } : p) } });
  assert.deepEqual(asks(one, { [WHO]: { how: "right" } }).map((a) => a.q), [WHO, RISK]);
  assert.deepEqual(asks(one, {}).map((a) => a.q), [RISK]);
});

test("the AI asks, searches, and then it is up to the person", () => {
  const done: All = { [WHO]: { how: "skip" }, [RISK]: { how: "skip" } }, does = (idea: Idea, given: All = done, step?: string) => todo(idea, idea.versions.at(-1)!, () => given, step).does;
  assert.equal(does(of(v(1, null))), "read");
  assert.equal(does(of(v(1, null, { sheet }))), "ask");
  assert.equal(does(of(v(1, null, { sheet })), { ...done, [ASKED]: { how: "skip" } }), "look", "asked, though nothing had to be worked in");
  const asked = v(1, null, { sheet, questions: [{ q: "Q", options: [] }] });
  assert.equal(does(of(asked, v(2, 1, { sheet }))), "look");
  const looked = v(2, 1, { sheet, research: found });
  assert.equal(does(of(asked, looked)), "found");
  assert.equal(does(of(asked, looked), done, FOUND), "use");
  assert.equal(does(of(asked, looked), {}, FOUND), "use", "what is open is done first: a guess waits, and what was answered goes along");
  const used = { ...done, [FOUND]: { how: "right" as const } };
  assert.equal(does(of(asked, looked, v(3, 2, { sheet })), used), "ask");
  const again = v(3, 2, { sheet, questions: [{ q: "R", options: [] }] });
  assert.equal(does(of(asked, looked, again, v(4, 3, { sheet })), used), "copy", "it does not ask for ever");
  assert.equal(does({ ...of(asked, looked, again, v(4, 3, { sheet })), map: { folder: "/x", v: 1 } as Idea["map"] }, used), "try", "it is being built already");
  assert.equal(does(of(asked, looked, again, v(4, 3, { sheet, copy })), used), "try", "one night is enough");
  assert.equal(does(of(asked, looked, again, v(4, 3, { sheet, copy }), v(5, 4, { sheet })), used, COPY), "try", "for what grew out of it too");
  assert.equal(does(of(asked, looked, v(3, 2, { sheet: { ...sheet, points: [...sheet.points, { ...point("why", "It is new"), basis: "found", now: true }] } })), done), "found", "what is new is no sign that they worked the search in");
  const known = { ...sheet, points: sheet.points.concat(point("what", "a"), point("instead", "b"), point("why", "c"), point("hard", "d")).map((p) => ({ ...p, basis: "said" as const })) };
  assert.equal(does(of(looked, v(3, 2, { sheet: known })), used), "copy", "nothing is left to ask, and it was never copied");
  assert.equal(does(of(looked, v(3, 2, { sheet: known, copy })), used), "build");
});

test("a brief that is seen is built from, whatever else is open", () => {
  const one = v(1, null, { sheet, brief: [{ of: "first", text: "One drill for one house", basis: "guess" }] });
  assert.deepEqual(todo(of(one), one, () => ({}), PLAN), { does: "build" });
  assert.equal(todo(of(one), one, () => ({})).does, "answer", "and it is no answer to a guess");
});

test("what is to be looked up is looked for, but not again and again", () => {
  const done: All = { [WHO]: { how: "skip" }, [RISK]: { how: "skip" } }, one = v(1, null, { sheet, research: found, questions: [{ q: "Q", options: [] }] }), open = [{ q: "Q", how: "look up" as const }];
  const two = v(2, 1, { sheet }), idea = { ...of(one, two), open };
  const given = (v: number): All => ({ ...done, ...(v === 1 && { [FOUND]: { how: "right" } }) });
  assert.equal(todo(idea, two, given).does, "look");
  assert.notEqual(todo({ ...idea, open: [{ ...open[0], looked: true }] }, two, given).does, "look", "what a search did not find is no reason for another");
  const three = v(3, 1, { sheet, copy, research: found, questions: [{ q: "R", options: [] }] });
  assert.equal(todo({ ...of(one, three, v(4, 3, { sheet })), open }, v(4, 3, { sheet }), () => ({ ...done, [FOUND]: { how: "right" } })).does, "try");
});

const attempt = (more: Partial<Try> = {}): Try => ({ at: "", part: "who", about: "A grandchild pays", do: "Ask five", days: 7, costs: "", say: "", yes: "3 of 5", no: "none", who: [], ...more }), ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();

test("what nobody can know from here is tried out before it is built, once, and only by who wants to", () => {
  const done: All = { [WHO]: { how: "skip" }, [RISK]: { how: "skip" } }, asked = v(1, null, { sheet, research: nothing, questions: [{ q: "Q", options: [] }] }), again = v(2, 1, { sheet, copy, questions: [{ q: "R", options: [] }] }), last = v(3, 2, { sheet });
  const does = (more: Partial<Idea> = {}, step?: string, given: (v: number) => All = () => done, at = last) => todo({ ...of(asked, again, at), ...more }, at, given, step).does;
  assert.equal(does(), "try");
  assert.equal(does({ try: attempt() }), "shown", "it is there, and they have not seen it");
  assert.equal(does({ try: attempt() }, TRY), "start");
  assert.equal(does({ try: attempt() }, undefined, (id) => id === 2 ? { ...done, [TRY]: { how: "skip" } } : done), "build", "what was put off stays put off as the idea goes on");
  assert.equal(does({ try: attempt({ since: ago(2) }) }), "build", "nobody has to wait for it");
  assert.equal(does({ try: attempt({ since: ago(8) }) }), "tried", "its days are over");
  assert.equal(does({ try: attempt({ since: ago(8) }) }, TRY), "build", "they went past it");
  assert.equal(does({}, undefined, undefined, v(3, 2, { sheet, words: [{ asked: "Ask five", said: "Two of them", tried: true }] })), "build", "one was tried, and more is up to them");
  assert.equal(does({}, undefined, () => ({}), v(3, 2, { sheet: { points: sheet.points.map((p) => ({ ...p, basis: "said" as const })), next: [] } })), "build", "there is no guess to settle");
});

test("a try is on its first day as it begins, and over once its days have passed", () => {
  const since = "2026-03-01T10:00:00.000Z", at = (days: number) => Date.parse(since) + days * 864e5;
  assert.deepEqual([0, 0.9, 1, 6.9, 7].map((d) => dayOf(attempt({ since }), at(d))), [1, 1, 2, 7, 8]);
  assert.deepEqual([6.9, 7].map((d) => isOver(attempt({ since }), at(d))), [false, true]);
  assert.ok(!isOver(attempt()) && !isOver(undefined), "it has not begun");
  assert.equal(dayOf(attempt({ since }), at(-1)), 1, "a clock that was put right");
});

test("what was found waits until it was seen or worked in, whatever version that is", () => {
  const known = { points: (["problem", "who", "what", "instead", "why", "risk", "hard"] as Part[]).map((part) => point(part, part, "said")), next: [] }, looked = v(1, null, { sheet: known, copy, research: found }), later = v(2, 1, { sheet: known });
  const does = (idea: Idea, of: (v: number) => All = () => ({}), auto = false) => todo(idea, idea.versions.at(-1)!, of, null, auto).does;
  assert.equal(does(of(looked, later)), "found", "they changed something meanwhile");
  assert.equal(does(of(looked, later), undefined, true), "use", "no question to anyone");
  assert.equal(does(of(looked, later), (v): All => v === 1 ? { [FOUND]: { how: "skip" } } : {}), "build");
  assert.equal(does(of(looked, v(2, 1, { sheet: { ...known, points: [...known.points, point("risk", "x", "found")] } }))), "build", "it says something that was found");
  assert.equal(does(of(looked, v(2, 1, { sheet: known, used: true })), undefined, true), "build", "no search is worked in twice, though no line of it shows");
  assert.equal(does(of(v(1, null, { sheet: known, copy, research: nothing }))), "build", "nothing to see");
});

test("what someone else said comes before the AI goes on", () => {
  const one = v(1, null, { sheet: { points: [], next: [] } });
  assert.equal(todo({ ...of(one), heard: [{ by: "Mia", about: "", said: "x", at: "" }] }, one, () => ({})).does, "hear");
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
