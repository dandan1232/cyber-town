import test from "node:test";
import assert from "node:assert/strict";
import { daylightAt } from "../src/daylight.js";

test("office lighting changes at the local hour, including across midnight", () => {
  for (const [hour, before, after] of [
    [0, "夜晚", "夜晚"],
    [6, "夜晚", "清晨"],
    [10, "清晨", "白天"],
    [17, "白天", "黄昏"],
    [19, "黄昏", "夜晚"],
  ]) {
    const start = new Date(2026, 11, 15, hour);
    assert.equal(daylightAt(new Date(start.getTime() - 1)).label, before);
    assert.equal(daylightAt(start).label, after);
  }
});

test("each period reuses the same scene palette across days", () => {
  for (const [first, last] of [[6, 9], [10, 16], [17, 18], [19, 5]]) {
    assert.equal(
      daylightAt(new Date(2026, 11, 15, first)),
      daylightAt(new Date(2026, 11, 16, last, 59, 59)),
    );
  }
});
