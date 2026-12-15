import test from "node:test";
import assert from "node:assert/strict";
import {
  canWalkSecret, SECRET_EXIT, SECRET_START, secretFloorVisible, secretTarget,
} from "../src/elevator.js";

test("the half-floor appears at five past each ten minutes, after three presses or on return", () => {
  for (let minute = 0; minute < 60; minute++) {
    const automatic = [5, 15, 25, 35, 45, 55].includes(minute);
    assert.equal(secretFloorVisible(minute, 0, false), automatic);
    assert.equal(secretFloorVisible(minute, 2, false), automatic);
    assert.equal(secretFloorVisible(minute, 3, false), true);
    assert.equal(secretFloorVisible(minute, 0, true), true);
  }
});

test("walking up and tapping a sprite select the same cinema interaction", () => {
  const { x, y } = SECRET_START;
  assert.equal(secretTarget(x, y), undefined);
  assert.equal(secretTarget(98, 120), SECRET_EXIT);
  for (const [tx, ty, label] of [[98, 180, "乘电梯"], [420, 260, "换胶片"], [734, 175, "取电影票"]]) {
    const target = secretTarget(tx, ty);
    assert.equal(target.label, label);
    const stop = target.y + 40;
    for (let i = Math.min(x, tx); i <= Math.max(x, tx); i++) assert.ok(canWalkSecret(i, y));
    for (let j = y; j >= stop; j--) assert.ok(canWalkSecret(tx, j));
    assert.equal(secretTarget(tx, stop), target);
    assert.equal(secretTarget(tx, stop + 40), undefined);
  }
});

test("the rear wall, cinema equipment, seats and room edges block movement", () => {
  for (const [x, y] of [
    [420, 200], [98, 278], [420, 330], [734, 305], [112, 490], [600, 520],
    [27, 400], [813, 400], [420, 531], [NaN, 320], [400, NaN],
  ]) assert.equal(canWalkSecret(x, y), false);
  assert.equal(canWalkSecret(420, 530), true);
});
