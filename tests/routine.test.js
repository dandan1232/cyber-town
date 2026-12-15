import assert from "node:assert/strict";
import test from "node:test";
import { NPCS } from "../lib/world.js";
import { createRoutine } from "../src/routine.js";
import { canMove, nearestSceneTarget } from "../src/world.js";

test("breaks visit all three destinations, avoid furniture and return to the original desks", () => {
  const original = structuredClone(NPCS);
  const { people, step } = createRoutine(NPCS);
  const visits = new Set();
  for (let i = 0; i < 1200; i++) {
    step(0.1);
    for (const n of people) {
      assert.ok(canMove(n.x, n.y), n.name + " " + n.x + "," + n.y);
      if (n.line) {
        visits.add(n.activity);
        assert.equal(nearestSceneTarget(n, people, true), n);
      }
      if (n.activity === "在工位") {
        const desk = NPCS.find(d => d.id === n.id);
        assert.equal(n.x, desk.x);
        assert.equal(n.y, desk.y);
      }
    }
  }
  assert.deepEqual([...visits], ["冲咖啡", "开短会", "沙发边休息"]);
  assert.deepEqual(NPCS, original);
});
