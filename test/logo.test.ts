import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { flower, path } from "../ui/film/flower.ts";

test("the icon is the logo as the page draws it", async () => {
  const icon = await readFile(new URL("../app/icon.svg", import.meta.url), "utf8"), { petals, dot, y } = flower(0);
  assert.deepEqual([...icon.matchAll(/rotate\((-?\d+)\)" d="([^"]+)"/g)].map((m) => [Number(m[1]), m[2]]), petals.slice(0, -1).map((p) => [p.turn, path(p.petal)]));
  assert.ok(icon.includes(`translate(24 ${y})`) && icon.includes(`cy="${+(dot.y - y).toFixed(2)}" r="${dot.r}"`));
});

test("it ends as nomiss's own star, upright, and moves without a jump", () => {
  const { petals, dot, y, turn } = flower(3);
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.05, `${a} is not ${b}`);
  near(y, 24); near(turn, 180); near(dot.y, 24); near(dot.r, 2.4); near(dot.stretch, 1);
  for (const p of petals) near(p.petal[5], p.turn % 90 ? 16 : 22.5);
  for (let t = 0; t < 3; t += 1 / 120) assert.ok(Math.abs(flower(t + 1 / 120).dot.y - flower(t).dot.y) < 3);
});
