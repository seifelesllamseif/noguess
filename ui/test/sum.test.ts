import { test } from "node:test";
import assert from "node:assert/strict";
import type { Count, Numbers } from "../src/idea.ts";
import { comes, comesTo, each, even, having, most, much, range, reach, read } from "../src/sum.ts";

const n = (low: number, high: number, name: string, percent?: boolean): Count => ({ low, high, name, percent, basis: low === high ? "said" : "guess", how: "" });
const of = (...lines: [string, ...Count[]][]): Numbers => ({ title: "", unit: "€", at: "", lines: lines.map(([name, ...of]) => ({ name, out: name.startsWith("-") || undefined, of })) });
const visits = n(10, 30, "repairs"), days = n(4, 4, "Saturdays"), price = n(20, 40, "euros each"), parts = n(5, 15, "euros of parts each"), rent = n(200, 300, "euros of rent");
const van = of(["Repairs", visits, days, price], ["-Parts", visits, days, parts], ["-Rent", rent]);

test("a line is its numbers multiplied, and a share is a share of the ones before", () => {
  assert.deepEqual(comes(van.lines[0]), [800, 4800]);
  assert.deepEqual(comes(of(["Back", n(200, 200, "people"), n(10, 25, "of them", true)]).lines[0]), [20, 50]);
});

test("the whole goes from the least it can be to the most, and a number that comes in and goes out is one number", () => {
  // The least: 10 × 4 × (20 − 15) − 300. With each line at its own worst it would be 800 − 1800 − 300, which cannot be: there are not 10 and 30 repairs at once.
  assert.deepEqual(range(van), [-100, 30 * 4 * (40 - 5) - 200]);
  const loses = of(["In", visits, n(5, 5, "euros each")], ["-Out", visits, n(9, 9, "euros of parts")]);
  assert.deepEqual(range(loses), [-120, -40], "where each one costs more than it brings, the most of them are the worst");
  assert.deepEqual(range(of(["People", n(3, 3, "shops"), n(2, 5, "people each")])), [6, 15]);
});

test("the number it hangs on most is the one whose ends make the most of a difference", () => {
  assert.equal(most(van)!.name, "repairs");
  assert.equal(most(having(van, "repairs", [20, 20]))!.name, "euros each");
  assert.equal(most(of(["In", days])), undefined, "all is known");
});

test("how much it has to be for as much to come in as goes out", () => {
  // Each repair leaves 30 − 10, on 4 Saturdays, against 250 of rent.
  assert.deepEqual(even(van, visits), [250 / 80, "from"]);
  assert.equal(even(of(["In", visits]), visits), undefined, "nothing goes out");
  assert.deepEqual(even(van, rent), [20 * 4 * 20, "up to"], "of what goes out it is the most it may be");
  assert.equal(even(of(["In", visits, n(1, 1, "euro each")], ["-Out", visits, n(2, 2, "euros of parts")]), visits), undefined, "more of them makes it no better");
  assert.equal(even(of(["In", n(10, 10, "people"), n(5, 20, "of them", true)], ["-Out", n(30, 30, "euros")]), n(5, 20, "of them", true)), undefined, "never more than all of them");
});

test("a number someone puts right is that everywhere, and known where both of its ends are the same", () => {
  const now = having(van, "repairs", [12, 12]);
  assert.deepEqual(now.lines.map((row) => row.of[0].low), [12, 12, 200]);
  assert.deepEqual([now.lines[0].of[0].basis, having(van, "repairs", [8, 12]).lines[1].of[0].basis], ["said", "guess"]);
  assert.deepEqual(each(van).map((x) => x.name), ["repairs", "Saturdays", "euros each", "euros of parts each", "euros of rent"]);
});

test("its ends can be pulled past where they are, in steps that are as whole as it is", () => {
  assert.deepEqual(reach(visits), { top: 50, step: 1 });
  assert.deepEqual(reach(n(0.5, 1.5, "hours")), { top: 5, step: 0.05 });
  assert.deepEqual(reach(n(1200, 3500, "euros")), { top: 10_000, step: 100 });
  assert.deepEqual(reach(n(5, 20, "of them", true)), { top: 100, step: 1 });
});

test("a number is written as one reads it, and what was worked out no finer than it is known", () => {
  assert.deepEqual([much(visits), much(days), much(n(5, 20, "", true)), much(n(1200, 1200.5, ""))], ["10 to 30", "4", "5 to 20%", "1,200 to 1,200.5"]);
  assert.deepEqual([comesTo([-124.4, 2218], "€"), comesTo([9.64, 40.2], "people"), comesTo([0, 0], "€"), comesTo([-1500, 1_234_567], "US$"), comesTo([5, 9], "")], ["\u2212€124 to €2,220", "9.64 to 40 people", "€0", "\u2212US$1,500 to US$1.23M", "5 to 9"]);
  assert.deepEqual([much(visits, "1 bis 2"), much(visits, "eins bis zwei"), much(n(5, 20, "", true), "1 إلى 2"), comesTo([-5, 9], "€", "1 إلى 2")], ["10 bis 30", "10 to 30", "\u20665\u2069 إلى \u206620%\u2069", "\u2066\u2212€5\u2069 إلى \u2066€9\u2069"], "as another language says it");
});

test("what someone writes for it is read however they write numbers", () => {
  for (const [said, is] of [["6 to 14", [6, 14]], ["14-6", [6, 14]], ["9", [9, 9]], ["1,200", [1200, 1200]], ["1.5 to 2", [1.5, 2]], ["0,5", [0.5, 0.5]], ["about €1,250,000", [1_250_000, 1_250_000]], ["٨ إلى ١٢", [8, 12]], ["٠٫٥", [0.5, 0.5]], ["١٬٢٠٠", [1200, 1200]], ["0 to 3", [0, 3]], ["1 200", [1200, 1200]], ["10 000 to 15\u202f000", [10_000, 15_000]], ["1.200.000", [1_200_000, 1_200_000]], ["1.234,5", [1234.5, 1234.5]], ["0.125", [0.125, 0.125]], ["0,125", [0.125, 0.125]], ["1.5k to 3K", [1500, 3000]], ["2k", [2000, 2000]], ["12 thousand", [12_000, 12_000]], ["5-10k", [5000, 10_000]], ["6 to 14 thousand", [6000, 14_000]], ["500 to 2k", [500, 2000]], ["1.5 million", [1_500_000, 1_500_000]], ["1,5 Mio. €", [1_500_000, 1_500_000]], ["٣ آلاف", [3000, 3000]], ["9 constructor", [9, 9]], ["8 bis 16", [8, 16]], ["4.35k", [4350, 4350]], ["200-300", [200, 300]]] as const) assert.deepEqual(read(said), is, said);
  for (const not of ["", "many", "0", "1 2 3"]) assert.equal(read(not), undefined, not);
  assert.deepEqual([read("120", true), read("20%", true)], [undefined, [20, 20]]);
});
