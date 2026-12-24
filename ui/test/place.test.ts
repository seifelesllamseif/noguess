import { test } from "node:test";
import assert from "node:assert/strict";
import { place } from "../src/place.ts";

test("versions stand beside what they grew out of, and never on each other", () => {
  const versions = ([[1, null], [2, 1], [3, 1], [4, 2], [5, 2], [6, 3], [7, 1]] as const).map(([id, parent]) => ({ id, parent }));
  // The open one is large, wherever it is in the tree, and has cards under it.
  for (const open of versions) {
    const size = (id: number) => (id === open.id ? { w: 800, h: 400, below: 200 } : { w: 256, h: 40 });
    const boxes = place(versions, size), at = (id: number) => boxes.get(id)!;
    assert.equal(boxes.size, versions.length);
    assert.equal(at(4).y + at(4).h / 2, at(1).y + at(1).h / 2, "the first of each goes on in one line");
    for (const { id, parent } of versions) if (parent) assert.ok(at(id).x >= at(parent).x + at(parent).w + 40, `${id} is at the right of ${parent}`);
    const room = [...boxes].map(([id, b]) => ({ ...b, h: b.h + (size(id).below ?? 0) }));
    for (const [i, a] of room.entries()) for (const b of room.slice(i + 1))
      assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, "two are on each other");
  }
});
