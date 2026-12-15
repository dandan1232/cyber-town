import test from "node:test";
import assert from "node:assert/strict";
import { NPCS } from "../lib/world.js";
import { daylightAt } from "../src/daylight.js";
import {
  SHOP_START, SHOP_EXIT, SHOP_CLERK, SHOP_GUEST, shopGuest, shopTarget, canWalkShop,
} from "../src/shop.js";

const visit = (hour, day = 0) => ({ day, phase: daylightAt(new Date(2026, 11, 15, hour)), weather: "clear" });

test("night visitors rotate once per local date and leave at six", () => {
  for (const hour of [6, 12, 18]) {
    assert.equal(shopGuest(visit(hour)), undefined);
    assert.equal(shopTarget(688, 260, visit(hour)), undefined);
  }
  for (const hour of [0, 5, 19, 23]) {
    assert.deepEqual([0, 1, 2].map(day => shopGuest(visit(hour, day))), NPCS);
    assert.equal(shopGuest(visit(hour, -1)), NPCS[2]);
    assert.equal(shopTarget(688, 260, visit(hour)), SHOP_GUEST);
  }
});

test("the central aisle gives access to the door, clerk, guest and both shelves", () => {
  const night = visit(22);
  const { x, y } = SHOP_START;
  assert.equal(shopTarget(x, y, night), undefined);
  for (let row = y; row >= 350; row--) assert.ok(canWalkShop(x, row));
  for (let col = 92; col <= 688; col++) assert.ok(canWalkShop(col, 350));
  for (const [target, tap] of [[SHOP_EXIT, 90], [SHOP_CLERK, 188], [SHOP_GUEST, 250]]) {
    const step = target.y + 22;
    for (let row = 350; row >= step; row--) assert.ok(canWalkShop(target.x, row));
    assert.equal(shopTarget(target.x, step, night), target);
    assert.equal(shopTarget(target.x, tap, night), target);
  }
  for (const [col, tap, id] of [[290, 144, "rice"], [550, 696, "milk"]]) {
    assert.ok(canWalkShop(col, y));
    assert.equal(shopTarget(col, y, night).item, id);
    assert.equal(shopTarget(col, y, night), shopTarget(tap, y, night));
  }
  assert.equal(shopTarget(430, 180, visit(13)), SHOP_CLERK);
});

test("walls, the counter, stools and shelves block movement", () => {
  for (const [x, y] of [
    [27, 390], [813, 395], [230, 279], [410, 531], [430, 308], [688, 316],
    [144, 444], [696, 444], [NaN, 390], [400, NaN],
  ]) assert.equal(canWalkShop(x, y), false);
});
