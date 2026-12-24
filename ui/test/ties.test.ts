import { test } from "node:test";
import assert from "node:assert/strict";
import { bend, clear, meets, turn, type Ends, type P } from "../src/ties.ts";

/** The points of a curve, as many as it takes to see it. */
const seen = (line: P[]): P[] => Array.from({ length: (line.length - 1) / 3 }, (_, n) => line.slice(n * 3, n * 3 + 4)).flatMap((c) => Array.from({ length: 41 }, (_, i): P => {
  const t = i / 40, at = (k: 0 | 1) => (1 - t) ** 3 * c[0][k] + 3 * (1 - t) ** 2 * t * c[1][k] + 3 * (1 - t) * t * t * c[2][k] + t ** 3 * c[3][k];
  return [at(0), at(1)];
}));

test("a wire goes through its tie, level there and at both ends", () => {
  const line = bend([{ at: [0, 0], way: [1, 0] }, { at: [32, 5], way: [1, 0], off: 5 }, { at: [96, 400], way: [1, 0] }]);
  assert.deepEqual([line[0], line[3], line[6]], [[0, 0], [32, 5], [96, 400]]);
  for (const [a, b] of [[0, 1], [2, 3], [3, 4], [5, 6]]) assert.ok(line[a][1] === line[b][1] && line[a][0] < line[b][0], `it is not level at ${a}`);
});

test("wires that share a tie never cross behind it, wherever they go", () => {
  const to = (x: number, y: number, into: 1 | -1 = 1): Ends => ({ a: [0, 0], b: [x, y], out: 1, into });
  for (const [what, wires] of Object.entries({
    "down and up in one column": [to(96, 0), to(96, 130), to(96, 200), to(96, -90), to(96, -300)],
    "near and far ones": [to(96, 60), to(480, 90), to(900, -40), to(480, -200), to(96, -80)],
    "back to its own column": [to(0, 50, -1), to(0, 160, -1), to(0, -50, -1), to(0, -210, -1), to(112, 20), to(112, -20)],
  })) {
    const all = [...wires].sort((a, b) => turn(a) - turn(b)).map(({ a, b, out, into }, i) => {
      const off = (i - (wires.length - 1) / 2) * 5;
      return { b, line: seen(bend([{ at: a, way: [out, 0] }, { at: [32, off], way: [out, 0], off }, { at: b, way: [into, 0] }])) };
    });
    for (const [i, one] of all.entries()) for (const two of all.slice(i + 1))
      for (let n = 2; n < one.line.length; n++) assert.equal(meets(two.line, one.line[n - 1], one.line[n]), undefined, `${what}: the wires to ${one.b} and ${two.b} cross`); // they start as one
  }
});

test("a line drawn across a wire meets it where they cross, and nowhere else", () => {
  const wire: P[] = [[0, 0], [10, 0], [20, 10]];
  assert.deepEqual(meets(wire, [5, -5], [5, 5]), [5, 0]);
  assert.deepEqual(meets(wire, [15, 0], [15, 20]), [15, 5]);
  assert.equal(meets(wire, [5, 1], [5, 9]), undefined);
  assert.equal(meets(wire, [0, 3], [10, 3]), undefined, "beside it is not across it");
});

test("a tie lies on no card", () => {
  const cards = [{ x: 0, y: 0, w: 256, h: 60 }, { x: 0, y: 84, w: 256, h: 40 }, { x: 352, y: -100, w: 880, h: 360 }];
  assert.deepEqual(clear([300, 30], 16, cards), [300, 30], "it moves though nothing is in its way");
  assert.deepEqual(clear([250, 30], 16, cards), [266, 30]);
  assert.deepEqual(clear([800, 250], 16, cards), [800, 276]);
  for (let x = -40; x < 1300; x += 23) for (let y = -140; y < 300; y += 17) {
    const [u, v] = clear([x, y], 16, cards);
    for (const c of cards) assert.ok(u + 4 <= c.x || u - 4 >= c.x + c.w || v + 12 <= c.y || v - 12 >= c.y + c.h, `at ${x}, ${y} it is put on a card, at ${u}, ${v}`);
  }
});
