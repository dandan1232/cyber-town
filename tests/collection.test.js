import test from "node:test";
import assert from "node:assert/strict";
import { freshState, validateState } from "../src/storage.js";
import { album } from "../src/collection.js";

test("collection accepts only known finds and shows unlocked stories without chat history", () => {
  const state = freshState();
  state.finds = ["ticket", "ticket", "rain", "x", "constructor"];
  state.garden.harvested = ["daisy"];
  state.residents.engineer = { affinity: 45, history: [{ role: "user", content: "私密内容", at: 1 }], memories: [] };
  const clean = validateState(state);
  assert.deepEqual(clean.finds, ["rain", "ticket"]);
  const book = album(clean);
  assert.deepEqual(book.故事.map(item => item[0]), [true, false, false]);
  assert.equal(book.花草.filter(item => item[0])[0][1], "白雏菊");
  assert.ok(!JSON.stringify(book).includes("私密内容"));
});
