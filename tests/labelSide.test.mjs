import test from "node:test";
import assert from "node:assert/strict";
import { labelSide, labelAt } from "../src/lib/labelSide.js";

const N = 72;
const ring = Array.from({ length: N }, (_, i) => {
  const a = (i / N) * 2 * Math.PI;
  return { x: 100 * Math.cos(a), y: 100 * Math.sin(a) };
});

test("a corner's name goes outside the circuit, whichever way the road runs", () => {
  for (const pts of [ring, [...ring].reverse()]) {
    for (let i = 0; i < N; i++) {
      const side = labelSide(pts, i);
      assert.ok(Math.abs(Math.hypot(side.nx, side.ny) - 1) < 1e-9);
      const at = labelAt(pts[i].x, pts[i].y, side, 12, 0);
      assert.ok(Math.hypot(at.x, at.y) > 110, `point ${i} is not clear of the road`);
    }
  }
});

test("text grows away from the road", () => {
  assert.equal(labelAt(0, 0, { nx: 1, ny: 0 }, 5, 10).textAnchor, "start");
  assert.equal(labelAt(0, 0, { nx: -1, ny: 0 }, 5, 10).textAnchor, "end");
  assert.equal(labelAt(0, 0, { nx: 0, ny: 1 }, 5, 10).textAnchor, "middle");
});
