import { test } from "node:test";
import assert from "node:assert/strict";
import { PARTS, type Idea, type Version } from "../src/idea.ts";
import { LABELS, code, into, missing, own, spoken } from "../src/words.ts";

const v = (id: number, text: string, more: Partial<Version> = {}): Version => ({ id, parent: id - 1 || null, at: "", title: `Title ${id}`, change: "", text, words: [], ...more });
const idea = (more: Partial<Idea>, ...versions: Version[]): Idea => ({ id: "i", name: "Socks", state: "shaping", current: 1, open: [], versions, ...more });
const sheet = { next: ["Ask five people"], points: [{ part: "who", text: "People with pets", basis: "guess" }] } as Version["sheet"];

test("a language goes by its code, whatever a person calls it", () => {
  assert.deepEqual(["French", "français", "FR", "العربية", "egyptian arabic", "pt-br"].map(code), ["fr", "fr", "fr", "ar", "arz", "pt-BR"]);
  assert.equal(code("the way my gran talks"), "the way my gran talks", "the model may know it");
  assert.deepEqual(["ar-EG", "ar-Latn", "Arabic", "no code", null].map(spoken), ["ar", "ar-Latn", undefined, undefined, undefined]);
});

test("an idea that was read before languages were asked for shows its own by its letters", () => {
  const of = (text: string, lang?: string) => own(idea({ lang }, v(1, text)));
  assert.deepEqual([of("1. تطبيق للطلبة"), of("An app for الطلبة"), of("2026"), of("Une appli", "fr")], ["ar", "en", "en", "fr"]);
});

test("Arabic has all that stands around an idea, and an idea needs nothing said in its own language", () => {
  const arabic = idea({ name: "الجوارب" }, v(1, "الجوارب تضيع", { title: "First thought", sheet })), say = into(arabic, "ar");
  for (const label of [...Object.values(PARTS), ...LABELS]) assert.match(say(label), /^[\p{Script=Arabic}\p{M}\s\d،]+$/u, label);
  assert.deepEqual(missing(arabic, "ar", arabic.versions[0]), { seen: [], rest: [] });
  const english = idea({}, v(1, "Socks vanish", { sheet }));
  assert.deepEqual(missing(english, "en", english.versions[0]), { seen: [], rest: [] });
  assert.equal(into(english, "fr")("constructor"), "constructor", "what was never said stays as it is");
  assert.deepEqual(["بسعر £14.99 شهريًا", "for £14.99 a month"].map(into(english)), ["بسعر \u2066£14.99\u2069 شهريًا", "for £14.99 a month"], "a price keeps its sign before it");
});

test("only what was never said in a language is asked for, what one sees first", () => {
  const one = v(1, "Socks vanish", { title: "First thought", sheet }), two = v(2, "Socks vanish at night", { sheet: { ...sheet!, points: [...sheet!.points, { part: "why", text: "It is free", basis: "guess" }] }, directions: [{ title: "Bells", change: "c", text: "Socks ring", cost: "Noise", parts: [] }] });
  const said = (...lines: string[]) => Object.fromEntries(lines.map((l) => [l, `fr ${l}`])), is = idea({ open: [{ q: "Who pays?", how: "later" }], told: { fr: said(...LABELS, "Socks", "Socks vanish", "People with pets", "Ask five people") } }, one, two);
  assert.deepEqual(missing(is, "fr", two), { seen: ["Socks vanish at night", "Title 2", "It is free"], rest: ["Who pays?", "Bells", "Socks ring", "Noise"] });
  assert.deepEqual(missing(is, "fr", two, one), { seen: ["Socks vanish at night", "Title 2", "It is free"], rest: [] }, "between two versions only the change is said");
  assert.deepEqual(missing(is, "fr", one), { seen: [], rest: ["Who pays?"] });
  assert.deepEqual(missing(is, "de", one).seen.slice(0, LABELS.length), LABELS, "what stands around it is asked for with it, once");
  const against = [{ text: "Few pay", url: "https://a.example" }, { q: "Is it allowed?", text: "Not here", url: "https://b.example" }];
  assert.deepEqual(missing(is, "fr", { ...one, research: { at: "", others: [], support: [], against, gap: "", answers: [] } }).rest, ["Who pays?", "Is it allowed?", "Few pay", "Not here"], "an answer that speaks against it has its question");
  const brief = [{ of: "first" as const, text: "One sock", basis: "guess" as const }, { of: "works" as const, text: "Ten pairs stay", basis: "said" as const }];
  assert.deepEqual(missing(is, "fr", { ...two, brief }).rest, ["One sock", "Ten pairs stay", "Who pays?", "Bells", "Socks ring", "Noise"], "the brief comes first of what is inside");
  const tried = { asked: "Ask five people", said: "Two did", tried: true as const, about: "It is free", yes: "Three do", no: "None does" }, n = (name: string) => ({ low: 1, high: 2, name, basis: "guess" as const, how: "Ask them" });
  const lines = missing({ ...is, try: { at: "", since: "2026-01-01", days: 7, who: [], do: "Ring ten bells", costs: "", say: "Hello", yes: "One", no: "None", part: "why", about: "It is free" } }, "fr", { ...one, words: [tried, { said: "never said there" }], numbers: { title: "A month", unit: "€", at: "", lines: [{ name: "Fees", of: [n("homes"), n("times")] }, { name: "Costs", out: true, of: [n("homes")] }], once: [n("bells")], money: "€", people: [n("streets")] } }).rest;
  assert.deepEqual(lines, ["Two did", "Three do", "None does", "A month", "Fees", "Costs", "homes", "times", "bells", "streets", "Ring ten bells", "Who pays?"], "what was tried and the numbers are said too, each once, and a sign of money is the same everywhere");
});
