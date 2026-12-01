import test from "node:test";
import assert from "node:assert/strict";
import {
  freshState,
  validateState,
  readSave,
  updateSave,
  needsSaveMigration,
  STORAGE_KEY,
  PREVIOUS_STORAGE_KEYS,
  LEGACY_STORAGE_KEY,
} from "../src/storage.js";
import { dailyDay, dailyStory } from "../src/daily.js";
import { canMove, FLOWCHART, nearestNPC, nearestSceneTarget, OBSTACLES } from "../src/world.js";
import { NPCS } from "../lib/world.js";

test("new saves and residents have independent histories", () => {
  const a = freshState(),
    b = freshState();
  a.residents.engineer.history.push({
    role: "user",
    content: "你好",
    at: Date.now(),
  });
  assert.equal(a.residents.designer.history.length, 0);
  assert.equal(b.residents.engineer.history.length, 0);
  assert.equal(canMove(a.player.x, a.player.y), true);
  assert.equal(nearestNPC(a.player, NPCS)?.id, "engineer");
});

test("save import filters null, invalid roles and invalid dates without crashing", () => {
  const save = freshState(),
    now = Date.now();
  save.residents.engineer.history = [
    null,
    false,
    { role: "system", content: "bad", at: now },
    ...[-1, 0, Infinity, 8.64e15 + 1, "yesterday"].map((at) => ({
      role: "user",
      content: "bad",
      at,
    })),
    { role: "user", content: "<script>test</script>", at: now, localOnly: true },
  ];
  save.residents.engineer.memories = [
    null,
    { text: "bad", at: -1 },
    { text: "随便聊了几句", at: now },
    { text: "我喜欢下雨。", at: now },
  ];
  save.logs = [null, { text: "bad", at: Infinity }, { text: "good", at: now }];
  const imported = validateState(save);
  assert.deepEqual(imported.residents.engineer.history, [
    { role: "user", content: "<script>test</script>", at: now, localOnly: true },
  ]);
  assert.deepEqual(imported.residents.engineer.memories, [
    { kind: "interest", text: "下雨", at: now },
  ]);
  assert.deepEqual(imported.logs, [{ text: "good", at: now }]);
});

test("save import bounds size, strings and affinity", () => {
  const save = freshState(),
    now = Date.now();
  save.residents.engineer.affinity = 300;
  save.residents.product.affinity = -20;
  save.residents.engineer.history = Array.from({ length: 60 }, (_, i) => ({
    role: "user",
    content: `${i}:${"字".repeat(3000)}`,
    at: now,
  }));
  save.residents.engineer.memories = Array.from({ length: 210 }, (_, i) => ({
    text: `${i}:${"字".repeat(3000)}`,
    at: now,
  }));
  save.residents.engineer.memories.push(
    { kind: "name", text: "小雨", at: now },
    { kind: "interest", text: "写 Python", at: now + 120000 },
    { kind: "topic", text: "社区预约工具", at: now },
    { kind: "topic", text: "字".repeat(141), at: now + 1 },
  );
  save.logs = Array.from({ length: 110 }, () => ({
    text: "字".repeat(2000),
    at: now,
  }));
  const imported = validateState(save),
    r = imported.residents.engineer;
  assert.equal(r.affinity, 100);
  assert.equal(imported.residents.product.affinity, 0);
  assert.equal(r.history.length, 50);
  assert.equal(r.memories.length, 3);
  assert.equal(r.memories[0].text, "写 Python");
  assert.equal(imported.logs.length, 100);
  assert.equal(r.history[0].content.length, 2000);
  assert.match(r.history[0].content, /^10:/);
  assert.equal(imported.logs[0].text.length, 1000);
  const request = {
    npcId: "engineer",
    message: "字".repeat(1000),
    history: r.history.slice(-10),
    memories: r.memories,
    memoryVersion: 2,
    affinity: r.affinity,
  };
  assert.ok(
    Buffer.byteLength(JSON.stringify(request)) < 100000,
    "maximal imported Chinese histories remain within API body limit",
  );
});

test("saving positions uses the same boundaries and obstacles as movement", () => {
  const save = freshState();
  for (const player of [{ x: 810, y: 140 }, { x: 30, y: 140 }, { x: 420, y: 528 }]) {
    assert.equal(canMove(player.x, player.y), true);
    assert.deepEqual(validateState({ ...save, player }).player, player);
  }
  for (const player of [{ x: -300, y: 10000 }, { x: 800, y: 140 }, { x: "420", y: 310 }]) {
    assert.deepEqual(validateState({ ...save, player }).player, save.player);
  }
});

test("reading current and legacy saves preserves records after a clock rollback", () => {
  const save = freshState();
  const at = Date.now() + 120000;
  const resident = save.residents.engineer;
  resident.history.push({ role: "user", content: "你好", at, localOnly: true });
  resident.memories.push({ text: "我喜欢下雨。", at });
  save.logs.push({ text: "一次小镇互动", at });

  for (const [key, value] of [
    [STORAGE_KEY, { generation: "current", revision: 1, state: save }],
    [LEGACY_STORAGE_KEY, save],
  ]) {
    const encoded = JSON.stringify(value);
    const { state } = readSave({ getItem: (requested) => requested === key ? encoded : null });
    assert.deepEqual(state.residents.engineer.history, resident.history);
    assert.deepEqual(state.residents.engineer.memories, [{ kind: "interest", text: "下雨", at }]);
    assert.deepEqual(state.logs, save.logs);
  }
});

test("invalid save versions and corrupted JSON fail explicitly", () => {
  assert.throws(() => validateState(null), /版本/);
  assert.throws(() => validateState({ version: 2 }), /版本/);
  const incomplete = freshState();
  incomplete.residents.engineer.affinity = NaN;
  assert.throws(() => validateState(incomplete), /不完整/);
  assert.throws(() => readSave({ getItem: () => "{broken" }), SyntaxError);
  assert.deepEqual(readSave({ getItem: () => null }).state, freshState());
});

test("legacy browser progress migrates and later legacy writes cannot replace it", async () => {
  const legacy = freshState();
  legacy.residents.engineer.affinity = 15;
  const values = new Map([[LEGACY_STORAGE_KEY, JSON.stringify(legacy)]]);
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
  assert.deepEqual(readSave(storage).state, legacy);
  assert.equal(needsSaveMigration(storage), true);
  const [recentKey, olderKey] = PREVIOUS_STORAGE_KEYS;
  values.set(olderKey, JSON.stringify({
    generation: "older",
    revision: 0,
    state: freshState(),
  }));
  values.set(recentKey, JSON.stringify({
    generation: "previous",
    revision: 0,
    state: legacy,
  }));

  let pending = Promise.resolve();
  const locks = {
    request(key, action) {
      assert.equal(key, STORAGE_KEY);
      pending = pending.then(action);
      return pending;
    },
  };
  await Promise.all([
    updateSave(storage, locks, (save) => {
      save.state.residents.engineer.affinity += 3;
      return { ...save, revision: save.revision + 1 };
    }),
    updateSave(storage, locks, (save) => {
      save.state.residents.designer.affinity += 3;
      return { ...save, revision: save.revision + 1 };
    }),
  ]);
  assert.equal(needsSaveMigration(storage), false);
  values.set(LEGACY_STORAGE_KEY, JSON.stringify(freshState()));
  values.set(recentKey, JSON.stringify({
    generation: "older",
    revision: 0,
    state: freshState(),
  }));
  const current = readSave(storage);
  assert.equal(current.revision, 2);
  assert.equal(current.state.residents.engineer.affinity, 18);
  assert.equal(current.state.residents.designer.affinity, 3);
  assert.throws(() => updateSave(storage, null, (save) => save));

  await updateSave(
    storage,
    locks,
    () => ({ generation: "reset", revision: 0, state: freshState() }),
    { replace: true },
  );
  assert.equal(values.has(LEGACY_STORAGE_KEY), false);
  for (const key of PREVIOUS_STORAGE_KEYS) assert.equal(values.has(key), false);
  assert.deepEqual(
    readSave(storage),
    { generation: "reset", revision: 0, state: freshState() },
  );
});

test("daily choices use the local date and retain the first valid choice for the latest two days", () => {
  const exampleDay = dailyDay(new Date(2026, 10, 25, 0, 1));
  assert.equal(dailyDay(new Date(2026, 10, 25, 23, 59)), exampleDay);
  assert.equal(dailyDay(new Date(2026, 10, 26)), exampleDay + 1);
  const day = dailyDay();
  assert.notEqual(dailyStory(day).id, dailyStory(day + 1).id);
  const entry = (date, index = 0) => {
    const story = dailyStory(date);
    assert.deepEqual(
      story.opinions.map((opinion) => opinion.npcId),
      NPCS.map((npc) => npc.id),
    );
    assert.equal(story.choices.length, 2);
    return { day: date, storyId: story.id, choiceId: story.choices[index].id };
  };
  const today = entry(day);
  const yesterday = entry(day - 1);
  const save = freshState();
  save.dailyChoices = [
    today,
    entry(day, 1),
    entry(day - 2),
    null,
    yesterday,
    entry(day + 30),
    { ...today, day: day + 1, choiceId: "unknown" },
  ];
  assert.deepEqual(
    validateState(JSON.parse(JSON.stringify(save))).dailyChoices,
    [yesterday, today],
  );
});

test("collision rejects room edges, nonfinite positions and every furniture rectangle", () => {
  for (const [x, y] of [
    [27, 300],
    [813, 300],
    [420, 104],
    [420, 531],
    [NaN, 310],
    [420, Infinity],
  ])
    assert.equal(canMove(x, y), false);
  for (const rect of OBSTACLES)
    assert.equal(canMove(rect.x + rect.w / 2, rect.y + rect.h / 2), false);
  assert.equal(canMove(420, 310), true);
  // The avatar's ten-pixel footprint must not clip through the side of a desk.
  assert.equal(canMove(145, 140), false);
  assert.equal(canMove(140, 140), true);
});

test("interaction chooses the closest NPC only within 82 pixels, without mutating order", () => {
  const npcs = [
    { id: "far", x: 70, y: 0 },
    { id: "near", x: 20, y: 0 },
  ];
  assert.equal(nearestNPC({ x: 0, y: 0 }, npcs).id, "near");
  assert.equal(npcs[0].id, "far");
  assert.equal(nearestNPC({ x: 0, y: 0 }, [{ x: 82, y: 0 }]), undefined);
  assert.equal(nearestNPC({ x: 0, y: 0 }, []), undefined);
  for (const npc of NPCS)
    assert.equal(nearestNPC({ x: npc.x, y: npc.y + 30 }, NPCS).id, npc.id);
});

test("scene actions select the available flowchart only in reach and ahead of a farther resident", () => {
  const atDesk = { x: FLOWCHART.x, y: FLOWCHART.y - 40 };
  const atLimit = { x: FLOWCHART.x, y: FLOWCHART.y - 62 };
  const besideResident = { x: 420, y: 403 };
  const besidePaper = { x: 397, y: 390 };
  assert.equal(canMove(atDesk.x, atDesk.y), true);
  assert.equal(nearestSceneTarget(atDesk, NPCS, false), undefined);
  assert.equal(nearestSceneTarget(atLimit, NPCS, true), undefined);
  assert.equal(nearestSceneTarget(atDesk, NPCS, true), FLOWCHART);
  assert.equal(nearestNPC(besidePaper, NPCS).id, "designer");
  assert.equal(nearestSceneTarget(besidePaper, NPCS, true), FLOWCHART);
  assert.equal(nearestSceneTarget(besideResident, NPCS, true).id, "designer");
});
