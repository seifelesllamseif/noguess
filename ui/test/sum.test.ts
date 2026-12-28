import { test } from "node:test";
import assert from "node:assert/strict";
import type { Count, Numbers } from "../src/idea.ts";
import { back, backs, comes, comesTo, each, even, having, heap, lefts, months, most, much, plain, range, reach, read, starts, type Says } from "../src/sum.ts";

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

test("what is paid once comes back in so many months, or nobody can say when", () => {
  const tester = n(300, 900, "euros for a tester"), cards = n(50, 50, "euros for cards"), all = n(40_000, 90_000, "people");
  const with_ = (sum: Numbers, ...once: Count[]): Numbers => ({ ...sum, once, money: "€", people: [all] });
  // It leaves 100 to 700 in a month.
  const pays = with_(of(["In", n(5, 20, "repairs"), n(40, 40, "euros each")], ["-Rent", n(100, 100, "euros of rent")]), tester, cards);
  assert.deepEqual([range(pays), starts(pays), months(pays)], [[100, 700], [350, 950], [1, 10]]);
  assert.deepEqual([months(with_(van, tester)), back(months(with_(van, tester))!)], [[1, Infinity], "1 or more"], "in its worst month nothing is left");
  assert.equal(months(with_(of(["In", visits], ["-Out", n(90, 99, "euros")]), tester)), undefined, "it never does");
  assert.equal(months(van), undefined, "nothing is paid before");
  assert.equal(months({ ...with_(of(["Children", visits]), tester), unit: "children" }), undefined, "no money comes in");
  assert.deepEqual([back([2, 14]), back([3, 3]), back([2, 121]), back([2, Infinity], undefined, "1 ou plus"), back([2, 14], "1 bis 2")], ["2 to 14", "3", "2 or more", "2 ou plus", "2 bis 14"]);
  // They are numbers like all others, but the month hangs on none of them.
  assert.deepEqual(each(pays).map((x) => x.name), ["repairs", "euros each", "euros of rent", "euros for a tester", "euros for cards", "people"]);
  assert.deepEqual([most(with_(of(["In", days]), tester)), even(pays, tester)], [undefined, undefined]);
  const now = having(pays, "euros for a tester", [400, 400]);
  assert.deepEqual([starts(now), now.once![0].basis, now.people, pays.once![0].low], [[450, 450], "said", [all], 300]);
});

const once = [n(300, 900, "euros for a tester")], people = [n(20_000, 100_000, "could"), n(2_000, 10_000, "are near"), n(300, 1_000, "come")], paid = { ...van, money: "€", once, people };
/** The same each time, and anywhere from 0 to 1. */
const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

test("fifty ways it can go stand for all there are, from the worst to the best", () => {
  const next = dice(), all = Array.from({ length: 20_000 }, () => { const [a, b, c, d] = [visits, price, parts, rent].map(({ low, high }) => low + (high - low) * next()); return [a * 4 * (b - c) - d, 300 + 600 * next()]; });
  const left = lefts(paid), share = (ways: boolean[]) => ways.filter(Boolean).length / ways.length;
  assert.deepEqual([left.length, left], [50, left.toSorted((a, b) => a - b)]);
  assert.ok(left[0] >= range(paid)[0] && left[49] <= range(paid)[1], "none is worse or better than it can be");
  assert.ok(Math.abs(share(left.map((x) => x > 0)) - share(all.map(([x]) => x > 0))) < 0.03, "something is left as often");
  assert.ok(Math.abs(share(backs(paid).map((m) => m <= 1)) - share(all.map(([x, cost]) => x >= cost))) < 0.03, "and it has come back as often");
  assert.deepEqual([backs({ ...paid, lines: [paid.lines[2]] }).every((m) => m === Infinity), lefts(paid)], [true, left], "never is not a number of months, and nothing jumps from one look to the next");
});

test("each way has a place of its own on the line, and none lies where something is left that loses", () => {
  const next = dice(3);
  for (let i = 0; i < 2000; i++) {
    const least = (next() - 0.5) * 10 ** (next() * 6), most = least + 10 ** (next() * 6), about = next(), wide = next() ** 3;
    const values = Array.from({ length: 50 }, () => least + (most - least) * Math.min(1, Math.max(0, about + (next() - 0.5) * wide))).sort((a, b) => a - b), { wall, seeds } = heap(values, [least, most], 30);
    assert.equal(new Set(seeds.map(String)).size, 50);
    for (const [k, [x, y]] of seeds.entries()) assert.ok(x >= 0 && x < 30 && y >= 0 && y < 8 && values[k] <= 0 === x < wall, `${values[k]} at ${x} ${y}, nothing at ${wall}`);
  }
});

test("each part of the numbers is said in one plain line, and nothing that is not sure is always or never", () => {
  const as = (t: Says["t"] = (label) => label): Says => ({ t, say: (line) => line }), says = (sum: Numbers, on = as()) => [plain.sum(sum, on), plain.start(sum, on), plain.market(sum, on)];
  assert.deepEqual(says(paid), ["Something is left 9 of 10 times", "Earned back in a year 9 of 10 times", "1 in 92 of them is yours after a year"], "it can lose, though hardly ever");
  assert.deepEqual(says({ ...paid, ...of(["In", visits, days, price]) }).slice(0, 2), ["About €2,330", "Earned back in a year every time"]);
  const sure = { ...paid, ...of(["In", days, n(30, 30, "euros each")], ["-Out", n(70, 70, "euros of rent")]), once: [n(200, 200, "euros")] };
  assert.deepEqual(says(sure).slice(0, 2), ["What is left: €50", "Months to earn it back: 4"], "all is known");
  assert.deepEqual(says({ ...paid, ...of(["In", days], ["-Out", rent]) }).slice(0, 2), ["Nothing is left any time", "Not earned back in a year"]);
  assert.deepEqual(says({ ...paid, ...of(["In", visits, days]), unit: "repairs" }).slice(0, 2), ["About 81 repairs", "To start: €300 to €900"], "no money comes in, and nothing goes out");
  const rare = plain.sum({ ...paid, ...of(["In", n(0, 100, "euros")], ["-Out", n(98, 98, "euros of rent")]) }, as());
  assert.equal(rare, "Something is left 1 of 10 times", "once in fifty is not never");
  assert.equal(plain.sum(paid, as((label) => label.replace("Something is left 7 of 10 times", "In 7 von 10 Fällen bleibt etwas"))), "In 9 von 10 Fällen bleibt etwas");
  assert.equal(plain.sum(paid, as((label) => label.replace("Something is left 7 of 10 times", "Meistens bleibt etwas"))), "Something is left 9 of 10 times", "a language that lost the number says it as it is here");
});

test("its ends can be pulled past where they are, in steps that are as whole as it is", () => {
  assert.deepEqual(reach(visits), { top: 50, step: 1 });
  assert.deepEqual(reach(n(0.5, 1.5, "hours")), { top: 5, step: 0.05 });
  assert.deepEqual(reach(n(1200, 3500, "euros")), { top: 10_000, step: 100 });
  assert.deepEqual(reach(n(5, 20, "of them", true)), { top: 100, step: 1 });
});

test("a number is written as one reads it, and what was worked out no finer than it is known", () => {
  assert.deepEqual([much(visits), much(days), much(n(5, 20, "", true)), much(n(1200, 1200.5, ""))], ["10 to 30", "4", "5 to 20%", "1,200 to 1,200.5"]);
  assert.deepEqual([much(n(800_000, 3_500_000, "")), much(n(1_234_567, 1_230_000_000, "")), read(much(n(800_000, 3_500_000, "")))], ["800,000 to 3.5M", "1,234,567 to 1.23B", [800_000, 3_500_000]], "in millions where nothing is lost by it");
  for (const is of [0.004, 0.125, 999_999, 1_000_000, 3_500_000, 12_345_000, 999_990_000, 2_000_000_000, 5_010_000_000, 1_234_500_000, 999_990_000_000, 1_000_000_000_000]) assert.deepEqual(read(much(n(is, is, ""))), [is, is], `${much(n(is, is, ""))} is read as it is shown`);
  assert.equal(much(n(3, 8_000_000, "")), "3 to 8,000,000", "not 3 to 8M, which is 3 million to most");
  for (const low of [0, 0.5, 3, 999, 1000, 45_000, 1_000_000]) for (const high of [1_000_000, 8_000_000, 999_990_000, 2_000_000_000]) assert.deepEqual(read(much(n(low, high, ""))), [low, high], much(n(low, high, "")));
  assert.deepEqual([comesTo([-124.4, 2218], "€"), comesTo([9.64, 40.2], "people"), comesTo([0, 0], "€"), comesTo([-1500, 1_234_567], "US$"), comesTo([5, 9], "")], ["\u2212€124 to €2,220", "9.64 to 40 people", "€0", "\u2212US$1,500 to US$1.23M", "5 to 9"]);
  assert.deepEqual([much(visits, "1 bis 2"), much(visits, "eins bis zwei"), much(n(5, 20, "", true), "1 إلى 2"), comesTo([-5, 9], "€", "1 إلى 2"), comesTo([3e6, 3e6], "شخص", "1 إلى 2")], ["10 bis 30", "10 to 30", "\u200f\u20665\u2069 إلى \u206620%\u2069", "\u200f\u2066\u2212€5\u2069 إلى \u2066€9\u2069", "\u200f\u20663M\u2069 شخص"], "as another language says it");
});

test("what someone writes for it is read however they write numbers", () => {
  for (const [said, is] of [["6 to 14", [6, 14]], ["14-6", [6, 14]], ["9", [9, 9]], ["1,200", [1200, 1200]], ["1.5 to 2", [1.5, 2]], ["0,5", [0.5, 0.5]], ["about €1,250,000", [1_250_000, 1_250_000]], ["٨ إلى ١٢", [8, 12]], ["٠٫٥", [0.5, 0.5]], ["١٬٢٠٠", [1200, 1200]], ["0 to 3", [0, 3]], ["1 200", [1200, 1200]], ["10 000 to 15\u202f000", [10_000, 15_000]], ["1.200.000", [1_200_000, 1_200_000]], ["1.234,5", [1234.5, 1234.5]], ["0.125", [0.125, 0.125]], ["0,125", [0.125, 0.125]], ["1.5k to 3K", [1500, 3000]], ["2k", [2000, 2000]], ["12 thousand", [12_000, 12_000]], ["5-10k", [5000, 10_000]], ["6 to 14 thousand", [6000, 14_000]], ["500 to 2k", [500, 2000]], ["1.5 million", [1_500_000, 1_500_000]], ["1,5 Mio. €", [1_500_000, 1_500_000]], ["٣ آلاف", [3000, 3000]], ["9 constructor", [9, 9]], ["8 bis 16", [8, 16]], ["4.35k", [4350, 4350]], ["200-300", [200, 300]]] as const) assert.deepEqual(read(said), is, said);
  for (const not of ["", "many", "0", "1 2 3"]) assert.equal(read(not), undefined, not);
  assert.deepEqual([read("120", true), read("20%", true)], [undefined, [20, 20]]);
});
