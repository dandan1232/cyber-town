import test from "node:test";
import assert from "node:assert/strict";
import { NPCS } from "../lib/world.js";
import { friendshipStories, hasFriendshipStory } from "../src/friendship.js";
import {
  freshState,
  LEGACY_STORAGE_KEY,
  readSave,
  updateSave,
  validateState,
} from "../src/storage.js";

test("each resident has a distinct story unlocked from affinity 41", () => {
  assert.deepEqual(Object.keys(friendshipStories), NPCS.map(({ id }) => id));
  const stories = Object.values(friendshipStories);
  assert.equal(new Set(stories.map(({ title }) => title)).size, NPCS.length);
  assert.equal(new Set(stories.map(({ text }) => text)).size, NPCS.length);
  assert.equal(hasFriendshipStory({ affinity: 40 }), false);
  assert.equal(hasFriendshipStory({ affinity: 41 }), true);
  assert.equal(hasFriendshipStory({ affinity: 85 }), true);
});

test("save validation retains unlocked stories and drops malformed flags", () => {
  const save = freshState();
  save.residents.engineer.storyUnlocked = true;
  save.residents.product.storyUnlocked = "true";
  save.residents.designer.storyUnlocked = 1;

  const { residents } = validateState(save);
  assert.equal(residents.engineer.storyUnlocked, true);
  assert.equal(hasFriendshipStory(residents.engineer), true);
  assert.equal(Object.hasOwn(residents.product, "storyUnlocked"), false);
  assert.equal(Object.hasOwn(residents.designer, "storyUnlocked"), false);
});

test("a legacy unlock survives lower affinity, save export and import, and clears on reset", async () => {
  const legacy = freshState();
  legacy.residents.engineer.affinity = 41;
  legacy.residents.product.affinity = 40;
  const entries = new Map([[LEGACY_STORAGE_KEY, JSON.stringify(legacy)]]);
  const storage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
  const locks = { request: (_key, run) => run() };

  const loaded = readSave(storage);
  assert.equal(loaded.state.residents.engineer.storyUnlocked, true);
  assert.equal(Object.hasOwn(loaded.state.residents.product, "storyUnlocked"), false);

  await updateSave(storage, locks, (latest) => {
    const state = structuredClone(latest.state);
    state.residents.engineer.affinity = 38;
    return { ...latest, revision: latest.revision + 1, state };
  });
  const saved = readSave(storage).state;
  const imported = validateState(JSON.parse(JSON.stringify(saved)));
  assert.equal(imported.residents.engineer.affinity, 38);
  assert.equal(imported.residents.engineer.storyUnlocked, true);

  await updateSave(
    storage,
    locks,
    () => ({ generation: "reset", revision: 0, state: freshState() }),
    { replace: true },
  );
  const reset = readSave(storage).state;
  assert.deepEqual(reset, freshState());
  assert.equal(hasFriendshipStory(reset.residents.engineer), false);
});
