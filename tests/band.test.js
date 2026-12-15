import assert from "node:assert/strict";
import test from "node:test";
import { editBeat, nearestBeat, normalizeBand } from "../src/band.js";

test("band imports keep four bounded rows and a playable tempo", () => {
  assert.deepEqual(normalizeBand(null), { bpm: 100, tracks: [0, 0, 0, 0] });
  assert.deepEqual(normalizeBand({ bpm: 500, tracks: [255, -1, 3.5, 256, 42] }), {
    bpm: 100, tracks: [255, 0, 0, 0],
  });
  assert.deepEqual(normalizeBand({ bpm: 90, tracks: "1234" }).tracks, [0, 0, 0, 0]);
  for (const bpm of [60, 117, 160]) assert.equal(normalizeBand({ bpm }).bpm, bpm);
});

test("editing toggles, recording adds, neither mutates the current loop", () => {
  const start = normalizeBand();
  const cup = editBeat(start, 0, 0);
  const both = editBeat(cup, 3, 7, true);
  assert.deepEqual(start.tracks, [0, 0, 0, 0]);
  assert.deepEqual(cup.tracks, [1, 0, 0, 0]);
  assert.deepEqual(both.tracks, [1, 0, 0, 128]);
  assert.equal(editBeat(both, 3, 7, true), both);
  assert.deepEqual(editBeat(both, 3, 7), cup);
  assert.deepEqual(normalizeBand(JSON.parse(JSON.stringify(both))), both);
  assert.equal(editBeat(both, 4, 0), both);
  assert.equal(editBeat(both, 1, 8), both);
});

test("nearest note rounds in tempo and wraps into the next bar", () => {
  assert.equal(nearestBeat(2, 140, 100), 2);
  assert.equal(nearestBeat(2, 160, 100), 3);
  assert.equal(nearestBeat(2, 160, 60), 2);
  assert.equal(nearestBeat(7, 200, 120), 0);
});
