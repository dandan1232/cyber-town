import test from "node:test";
import assert from "node:assert/strict";
import { freshState, validateState } from "../src/storage.js";

test("older saves and invalid avatar choices get safe defaults", () => {
  const original = freshState();
  assert.deepEqual(validateState({ ...original, avatar: undefined }), original);
  const avatar = { name: "  小羊123456789", hair: "bob", skin: "#123", color: "toString" };
  assert.deepEqual(validateState({ ...original, avatar }).avatar, {
    ...original.avatar, name: "小羊123456", hair: "bob",
  });
});
