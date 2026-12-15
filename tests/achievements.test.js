import test from "node:test";
import assert from "node:assert/strict";
import { earned, isLateShift } from "../src/achievements.js";
import { freshState, validateState } from "../src/storage.js";

test("badges reject unknown and duplicate IDs, and recognize prior saves", () => {
  const save = freshState();
  save.secretUnlocked = true;
  save.residents.product.storyUnlocked = true;
  save.badges = ["pet", "bogus", "pet", "garden"];
  assert.deepEqual(earned(validateState(save)).map(([id]) => id), ["pet", "cinema", "story"]);
  save.garden.harvested = ["sunflower", "daisy", "tulip"];
  assert.ok(earned(validateState(save)).some(([id]) => id === "garden"));
});

test("late focus rewards follow the local 23:00 through 04:59 window", () => {
  for (const hour of [22, 23, 0, 4, 5, 12])
    assert.equal(isLateShift(new Date(2026, 4, 1, hour)), [23, 0, 4].includes(hour));
});
