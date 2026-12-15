import test from "node:test";
import assert from "node:assert/strict";
import { NPCS } from "../lib/world.js";
import { OBSTACLES } from "../src/world.js";
import { canCatMove, catPlayTarget, jumpCat } from "../src/cat-play.js";

test("cats can hide under the three desks and play different tricks", () => {
  const pos = {};
  const lines = new Set();
  for (const [i, desk] of OBSTACLES.slice(0, 3).entries()) {
    Object.assign(pos, { x: desk.x + 50, y: desk.y + 32 });
    assert.ok(canCatMove(pos.x, pos.y, OBSTACLES));
    const target = catPlayTarget(pos, OBSTACLES, NPCS);
    assert.equal(target.under, true);
    assert.equal(target.speaker.id, NPCS[i].id);
    lines.add(target.line);
    jumpCat(pos, target);
    assert.equal(pos.perch, desk);
    jumpCat(pos, catPlayTarget(pos, OBSTACLES, NPCS));
    assert.equal(pos.perch, null);
    assert.ok(pos.y > desk.y + desk.h);
  }
  assert.equal(lines.size, 3);
  assert.equal(canCatMove(735, 380, OBSTACLES), false);
});
