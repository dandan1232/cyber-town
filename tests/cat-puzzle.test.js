import assert from "node:assert/strict";
import test from "node:test";
import { advancePuzzle, normalizePuzzle } from "../src/cat-puzzle.js";
import { freshState, mergePuzzleClues, validateState } from "../src/storage.js";
import { NOTICE_WALL, canMove, nearestSceneTarget, officeCat } from "../src/world.js";
import { NPCS } from "../lib/world.js";

test("only three unique clues and a correct answer unlock the cat's name", () => {
  let puzzle = normalizePuzzle();
  for (const npc of NPCS) {
    assert.equal(advancePuzzle(puzzle, { guess: "product" }), puzzle);
    puzzle = advancePuzzle(puzzle, { ask: npc.id });
    assert.equal(advancePuzzle(puzzle, { ask: npc.id }), puzzle);
  }
  assert.equal(advancePuzzle(puzzle, { guess: "designer" }), puzzle);
  assert.equal(advancePuzzle(puzzle, { name: "周五" }), puzzle);
  const solved = advancePuzzle(puzzle, { guess: "product" });
  assert.equal(solved.solved, true);
  assert.equal(advancePuzzle(solved, { name: "unknown" }), solved);
  for (const name of ["回车", "饭团", "周五"]) {
    const catPuzzle = advancePuzzle(solved, { name });
    assert.equal(catPuzzle.name, name);
    assert.equal(advancePuzzle(catPuzzle, { name: "饭团" }), catPuzzle);
    assert.deepEqual(validateState({ ...freshState(), catPuzzle }).catPuzzle, catPuzzle);
  }
});

test("older saves, incomplete clues and malformed cat data cannot skip the puzzle", () => {
  assert.deepEqual(validateState({ ...freshState(), catPuzzle: undefined }), freshState());
  assert.deepEqual(normalizePuzzle({
    asked: ["product", "product", "visitor"], solved: true, name: "回车",
  }), { asked: ["product"], solved: false, name: null, joinedDay: null });
  assert.equal(normalizePuzzle({ asked: NPCS.map(n => n.id), solved: true, name: "toString" }).name, null);
});

test("the cat drawing can be reached from the aisle under the windows", () => {
  assert.equal(nearestSceneTarget({ x: 420, y: 112 }, NPCS, false), NOTICE_WALL);
  assert.equal(nearestSceneTarget({ x: 420, y: 175 }, NPCS, false), undefined);
});

test("concurrent snapshots combine clues once and never transfer them to a replacement save", () => {
  const snapshot = (ask) => ({
    generation: "first", revision: 1,
    state: { ...freshState(), catPuzzle: advancePuzzle(normalizePuzzle(), { ask }) },
  });
  const a = snapshot("engineer"), b = snapshot("designer");
  const both = mergePuzzleClues(a, b);
  assert.deepEqual(both.state.catPuzzle.asked, ["engineer", "designer"]);
  assert.deepEqual(both, mergePuzzleClues(b, a));
  assert.equal(mergePuzzleClues(both, a), both);
  const reset = { generation: "new", revision: 0, state: freshState() };
  assert.equal(mergePuzzleClues(reset, both), reset);
});

test("a named cat changes places daily without blocking the flowchart or residents", () => {
  assert.equal(officeCat(normalizePuzzle(), 0), null);
  for (const name of ["回车", "饭团", "周五"]) {
    const puzzle = { name, joinedDay: 100 };
    const places = new Set();
    for (let day = 99; day < 130; day++) {
      const cat = officeCat(puzzle, day);
      assert.deepEqual(cat, officeCat(puzzle, day));
      assert.notEqual(cat.place, officeCat(puzzle, day + 1).place);
      places.add(cat.place);
      const nearby = { x: cat.x, y: cat.y + 55 };
      assert.ok(canMove(nearby.x, nearby.y));
      assert.equal(nearestSceneTarget(nearby, NPCS, true, cat), cat);
      for (const npc of NPCS) assert.equal(nearestSceneTarget(npc, NPCS, true, cat), npc);
      assert.equal(nearestSceneTarget({ x: 385, y: 392 }, NPCS, true, cat).x, 385);
    }
    assert.equal(places.size, 4);
  }
});
