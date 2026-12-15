import test from "node:test";
import assert from "node:assert/strict";
import {
  HOME_START, HOME_EXIT, canWalkHome, homeTarget, normalizeHome,
} from "../src/home.js";

test("home layouts keep only recognized furniture, flowers and fabric colours", () => {
  const layout = { furniture: "vinyl", palette: "blue", flower: "daisy", photo: false, cat: false };
  assert.deepEqual(normalizeHome(layout), layout);
  const invalid = { furniture: "toString", palette: "__proto__", flower: ["daisy"], photo: "false", cat: 0 };
  assert.deepEqual(normalizeHome(invalid), normalizeHome());
  assert.deepEqual(normalizeHome(null), normalizeHome({}));
});

test("apartment door, flower vase, photo, bed and furniture work by tap and on foot", () => {
  assert.equal(homeTarget(76, 182), HOME_EXIT);
  assert.equal(homeTarget(HOME_START.x, HOME_START.y).label, "布置公寓");
  for (const [tapX, tapY, x, y, label] of [
    [76, 182, 76, 266, "回办公室"],
    [198, 108, 198, 270, "挂合影"],
    [420, 116, 290, 260, "听雨声"],
    [420, 218, 420, 308, "插花"],
    [144, 338, 144, 422, "换家具"],
    [702, 292, 702, 422, "布置卧室"],
  ]) {
    assert.equal(homeTarget(tapX, tapY).label, label);
    assert.ok(canWalkHome(x, y));
    assert.equal(homeTarget(x, y), homeTarget(tapX, tapY));
  }
});

test("living room has clear aisles while furniture, walls and plants block movement", () => {
  for (let x = 76; x <= 702; x++) assert.ok(canWalkHome(x, HOME_START.y));
  for (let y = 256; y <= HOME_START.y; y++) assert.ok(canWalkHome(280, y));
  for (let x = 76; x <= 280; x++) assert.ok(canWalkHome(x, 256));
  for (const [x, y] of [[420, 99], [820, 490], [76, 500], [180, 365], [655, 336], [420, 269], [NaN, 290]])
    assert.equal(canWalkHome(x, y), false);
});
