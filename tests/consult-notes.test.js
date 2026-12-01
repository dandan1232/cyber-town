import assert from "node:assert/strict";
import test from "node:test";
import {
  CONSULT_NOTES_KEY,
  CONSULT_NOTES_LIMIT,
  normalizeConsultResult,
  readConsultNotes,
  updateConsultNotes,
} from "../src/consult-notes.js";

const result = {
  mode: "demo",
  advice: { engineer: "做小样", product: "找用户", designer: "画草图" },
  nextStep: "请一位使用者试一下草图",
};

function note(id) {
  return { ...normalizeConsultResult(`问题 ${id}`, result), id, completed: false };
}

function localStore(values = new Map()) {
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

test("reads only bounded and valid saved consultation notes", () => {
  const valid = note("first");
  const storage = localStore(new Map([[CONSULT_NOTES_KEY, JSON.stringify({
    version: 1,
    notes: [null, { ...valid, nextStep: "字".repeat(241) }, { ...valid, extra: "discard" },
      { ...valid, completed: true }, ...Array.from({ length: 20 }, (_, index) => note(`note-${index}`))],
  })]]));
  const notes = readConsultNotes(storage);
  assert.equal(notes.length, CONSULT_NOTES_LIMIT);
  assert.deepEqual(notes[0], valid);
  assert.equal(normalizeConsultResult("字".repeat(1001), result), null);
  storage.setItem(CONSULT_NOTES_KEY, JSON.stringify({ version: 2, notes }));
  assert.throws(() => readConsultNotes(storage), /格式无法读取/);
});

test("consultation writes read the latest notes under the lock and remove the key when empty", async () => {
  const storage = localStore();
  let pending = Promise.resolve();
  const locks = {
    request(key, action) {
      assert.equal(key, CONSULT_NOTES_KEY);
      const write = pending.then(action);
      pending = write.catch(() => {});
      return write;
    },
  };
  const first = note("first");
  const second = note("second");
  await Promise.all([
    updateConsultNotes(storage, locks, (notes) => [first, ...notes]),
    updateConsultNotes(storage, locks, (notes) => [second, ...notes]),
  ]);
  assert.deepEqual(readConsultNotes(storage), [second, first]);

  const completed = { ...second, completed: true };
  await updateConsultNotes(storage, locks, (notes) => [completed, notes[1]]);
  await assert.rejects(updateConsultNotes(storage, locks, (notes) => [
    ...notes,
    ...Array.from({ length: CONSULT_NOTES_LIMIT }, (_, index) => note(`note-${index}`)),
  ]), /请先删除一张/);
  assert.deepEqual(readConsultNotes(storage), [completed, first]);
  await updateConsultNotes(storage, locks, () => []);
  assert.equal(storage.getItem(CONSULT_NOTES_KEY), null);
});
