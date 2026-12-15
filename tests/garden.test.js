import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceGarden, flowerNames, gardenStage, needsRain, normalizeGarden,
} from "../src/garden.js";

const plant = { type: "plant", id: "sunflower" };
const harvest = { type: "harvest" };
const water = { type: "water" };
const rain = { type: "rain" };
const empty = normalizeGarden();
const dry = advanceGarden(empty, plant, "clear", 100);

test("旧存档使用空花箱，损坏的花种和时间不会污染已收获记录", () => {
  assert.deepEqual(empty, { plant: null, harvested: [] });
  const harvested = ["toString", "daisy", ["tulip"], null, "daisy", "sunflower"];
  for (const invalid of [
    { id: "__proto__", plantedAt: 0 },
    { id: "daisy", plantedAt: -1 },
    { id: "daisy", plantedAt: Infinity },
    { id: "daisy", plantedAt: "1" },
  ]) {
    assert.deepEqual(normalizeGarden({ plant: invalid, harvested }), {
      plant: null, harvested: ["daisy", "sunflower"],
    });
  }
  const corrupt = { ...dry.plant, viaRain: true, wateredAt: 99 };
  assert.deepEqual(normalizeGarden({ plant: corrupt, harvested: "daisy" }), dry);
  const ahead = { ...dry.plant, plantedAt: 200, wateredAt: 300 };
  assert.deepEqual(normalizeGarden({ plant: ahead }, 100).plant, { ...dry.plant, wateredAt: 100 });
  assert.strictEqual(advanceGarden(empty, { ...plant, id: ["tulip"] }, "rain", 100), empty);
});

test("空箱不能浇水或收获，未浇水的种子可以等待且不能被新种子覆盖", () => {
  assert.equal(gardenStage(empty), "empty");
  assert.equal(needsRain(empty, "rain"), false);
  for (const action of [water, rain, harvest, null])
    assert.strictEqual(advanceGarden(empty, action, "rain", 100), empty);
  assert.equal(gardenStage(dry, 1_000_000), "dry");
  for (const action of [plant, harvest, rain, { type: "unknown" }])
    assert.strictEqual(advanceGarden(dry, action, "clear", 1_000_000), dry);
  assert.strictEqual(advanceGarden(dry, water, "clear", 99), dry);
  assert.strictEqual(advanceGarden(dry, { ...water, plantedAt: 99 }, "clear", 101), dry);
});

test("从浇水开始计时，读档后按真实时间生长，浇第二次水不会重置时间", () => {
  const at = 200_000;
  const wet = advanceGarden(dry, water, "clear", at);
  assert.equal(wet.plant.viaRain, false);
  assert.equal(wet.plant.wateredAt, at);
  assert.equal(dry.plant.wateredAt, null);
  const restored = normalizeGarden(JSON.parse(JSON.stringify(wet)));
  assert.deepEqual(restored, wet);
  assert.strictEqual(advanceGarden(restored, water, "clear", at + 1), restored);
  assert.equal(gardenStage(restored, at), "sprout");
  assert.equal(gardenStage(restored, at + 59_999), "sprout");
  assert.equal(gardenStage(restored, at + 60_000), "leaves");
  assert.equal(gardenStage(restored, at + 120_000), "bud");
  assert.strictEqual(advanceGarden(restored, harvest, "clear", at + 179_999), restored);
  assert.equal(gardenStage(restored, at + 180_000), "bloom");
  assert.equal(gardenStage(restored, at + 86_400_000), "bloom");
  assert.strictEqual(advanceGarden(restored, { ...harvest, plantedAt: 10 }, "clear", at + 180_000), restored);
  const picked = advanceGarden(restored, harvest, "clear", at + 180_000);
  assert.deepEqual(picked, { plant: null, harvested: ["sunflower"] });
});

test("只有下雨和雷雨能替干种子浇水，雨中播种即时生效且仅浇一次", () => {
  for (const weather of ["snow", "clear"]) {
    assert.equal(needsRain(dry, weather, 100), false);
    assert.strictEqual(advanceGarden(dry, rain, weather, 100), dry);
  }
  for (const weather of ["rain", "storm"]) {
    assert.equal(needsRain(dry, weather, 99), false);
    assert.equal(needsRain(dry, weather, 100), true);
    const wet = advanceGarden(dry, rain, weather, 100);
    assert.deepEqual(wet, advanceGarden(empty, plant, weather, 100));
    assert.equal(wet.plant.viaRain, true);
    assert.equal(wet.plant.wateredAt, 100);
    assert.equal(needsRain(wet, weather, 101), false);
    assert.strictEqual(advanceGarden(wet, rain, weather, 101), wet);
  }
});

test("三种花都能收获，再种相同的花不会重复计入图鉴", () => {
  let garden = empty;
  const ids = Object.keys(flowerNames);
  let now = 0;
  for (const id of [...ids, ...ids]) {
    garden = advanceGarden(garden, { type: "plant", id }, "storm", now);
    now += 180_000;
    garden = advanceGarden(garden, harvest, "clear", now);
    assert.equal(garden.plant, null);
  }
  assert.deepEqual(garden.harvested, ["sunflower", "daisy", "tulip"]);
});
