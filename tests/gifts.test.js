import test from "node:test";
import assert from "node:assert/strict";
import { addBouquet, advanceGifts, normalizeGifts } from "../src/gifts.js";

test("one bouquet goes to one friend, with a next-day keepsake and no duplicate claims", () => {
  const old = normalizeGifts(undefined, ["daisy"]);
  const send = {type: "send", flower: "daisy", id: "engineer"};
  const sent = advanceGifts(old, send, 99);
  assert.equal(normalizeGifts(sent, ["daisy"]).stock.daisy, 0);
  assert.equal(advanceGifts(sent, {...send, id:"product"}, 99), sent);
  const more = addBouquet(sent, "daisy");
  assert.equal(advanceGifts(more, send, 100), more);
  const take = {type:"take", day:99, id:"engineer"};
  assert.equal(advanceGifts(more, take, 99), more);
  const claimed = advanceGifts(more, take, 100);
  assert.deepEqual(claimed.received, ["engineer"]);
  assert.equal(advanceGifts(claimed, take, 100), claimed);
  assert.equal(advanceGifts(claimed, send, 100).stock.daisy, 0);
});
