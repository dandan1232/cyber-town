import assert from "node:assert/strict";
import test from "node:test";
import { advanceFocus } from "../src/focus.js";

const minute = 60000;
const start = new Date(2026, 11, 15, 10).getTime();

test("only the linked note id follows a timer through pause, resume and completion", () => {
  const first = advanceFocus(null, "start", start, "abc");
  assert.equal(first.noteId, "abc");
  const paused = advanceFocus(first, "pause", start + minute);
  assert.equal(paused.noteId, "abc");
  assert.deepEqual(advanceFocus(paused, "start", start + minute, "xyz"), paused);
  assert.equal(advanceFocus(paused, "stop", start + minute).noteId, undefined);
  const resumed = advanceFocus(paused, "resume", start + 2 * minute);
  const ready = advanceFocus(resumed, "tick", resumed.until);
  assert.equal(ready.noteId, "abc");
  assert.deepEqual(advanceFocus(ready, "start", resumed.until, "xyz"), ready);
  assert.deepEqual(advanceFocus(ready, "dismiss-note", resumed.until, "xyz"), ready);
  const dismissed = advanceFocus(ready, "dismiss-note", resumed.until, "abc");
  assert.equal(dismissed.noteId, undefined);
  assert.equal(dismissed.count, 1);
  assert.equal(advanceFocus(dismissed, "start", resumed.until, "xyz").noteId, "xyz");
});

test("focus uses wall time across reloads and records a finished round only once", () => {
  const running = advanceFocus(null, "start", start);
  assert.equal(running.until, start + 25 * minute);
  const restored = advanceFocus(JSON.parse(JSON.stringify(running)), "tick", running.until - 1);
  assert.deepEqual(restored, running);
  const ready = advanceFocus(restored, "tick", running.until + minute);
  assert.equal(ready.mode, "ready");
  assert.equal(ready.count, 1);
  assert.deepEqual(advanceFocus(ready, "tick", running.until + 2 * minute), ready);
  const rest = advanceFocus(ready, "rest", running.until + 2 * minute);
  assert.equal(rest.until, running.until + 7 * minute);
  const after = advanceFocus(rest, "tick", rest.until);
  assert.equal(after.mode, "idle");
  assert.equal(after.count, 1);
  const next = advanceFocus(after, "start", rest.until);
  assert.equal(advanceFocus(next, "tick", next.until).count, 2);
});

test("pausing freezes the remaining time, stopping or finishing a break earns no round", () => {
  const running = advanceFocus(null, "start", start);
  const paused = advanceFocus(running, "pause", start + 10 * minute);
  assert.equal(paused.until, 0);
  assert.equal(paused.remaining, 15 * minute);
  assert.deepEqual(advanceFocus(paused, "tick", start + 50 * minute), paused);
  const resumed = advanceFocus(paused, "resume", start + 50 * minute);
  assert.equal(resumed.until, start + 65 * minute);
  const stopped = advanceFocus(resumed, "stop", resumed.until - 1);
  assert.equal(stopped.mode, "idle");
  assert.equal(stopped.count, 0);
  const ready = advanceFocus(resumed, "pause", resumed.until);
  assert.equal(ready.count, 1);
  const rest = advanceFocus(ready, "rest", resumed.until);
  const idle = advanceFocus(rest, "stop", resumed.until + minute);
  assert.equal(idle.mode, "idle");
  assert.equal(idle.count, 1);
});

test("the report uses the local day of completion and drops yesterday's report", () => {
  const midnight = new Date(2026, 11, 16).getTime();
  const running = advanceFocus(null, "start", midnight - 15 * minute);
  const ready = advanceFocus(running, "tick", midnight + 15 * minute);
  assert.equal(ready.count, 1);
  const tomorrow = new Date(2026, 11, 17).getTime();
  assert.equal(advanceFocus(ready, "tick", tomorrow).count, 0);
  assert.equal(advanceFocus(running, "tick", tomorrow).count, 0);
});

test("invalid sessions do not create an unbounded countdown or corrupt the report", () => {
  const idle = advanceFocus(null, "tick", start);
  for (const invalid of [
    { mode: "focus", until: -1 },
    { mode: "break", until: start + 6 * minute },
    { mode: "focus", until: 0, remaining: Infinity },
    { mode: "focus", until: start + 26 * minute },
    { mode: "ready", day: idle.day, count: 1e15 },
  ]) assert.deepEqual(advanceFocus(invalid, "tick", start), idle);
});
