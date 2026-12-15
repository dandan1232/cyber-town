import test from "node:test";
import assert from "node:assert/strict";
import { canWalkRoof, ROOF_START, ROOF_EXIT, ROOF_VIEW, ROOF_GUEST } from "../src/rooftop.js";

test("the roof entrance, telescope and guest are reachable along clear paths", () => {
  const { x, y } = ROOF_START;
  for (const target of [ROOF_EXIT, ROOF_VIEW, ROOF_GUEST]) {
    const stopY = target === ROOF_GUEST ? target.y : target.y + 40;
    for (let i = Math.min(x, target.x); i <= Math.max(x, target.x); i++)
      assert.ok(canWalkRoof(i, y));
    for (let j = Math.min(y, stopY); j <= Math.max(y, stopY); j++)
      assert.ok(canWalkRoof(target.x, j));
    assert.ok(Math.abs(stopY - target.y) < 65);
  }
});

test("railings, planters, stairwell, telescope and bench block movement", () => {
  for (const [x, y] of [
    [400, 270], [400, 531], [27, 402], [813, 402], [NaN, 404],
    [100, 387], [420, 305], [248, 306], [743, 305], [673, 394],
    [80, 480], [752, 501],
  ]) assert.equal(canWalkRoof(x, y), false);
});
