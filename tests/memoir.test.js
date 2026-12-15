import test from "node:test";
import assert from "node:assert/strict";
import { freshState, validateState } from "../src/storage.js";
import { memoirScenes } from "../src/memoir.js";

test("a new town shows only the opening, without invented milestones", () => {
  const state = freshState();
  assert.deepEqual(memoirScenes(state).map(scene => scene.id), ["opening"]);
  state.residents.engineer.memories = [{ kind: "topic", text: "secret", at: 42 }];
  state.logs = [{ at: 1, text: "old notes" }];
  state.garden.plant = { id: "sunflower", plantedAt: 10, wateredAt: null, viaRain: false };
  assert.deepEqual(memoirScenes(state).map(scene => scene.id), ["opening"]);
});

test("the earliest available exchange and unlocked stories use public character names only", () => {
  const state = freshState();
  state.avatar.name = "房主";
  state.residents.engineer.history = [{ at: 5, role: "user", content: "私人消息" }];
  state.residents.product.history = [{ at: 2, role: "user", content: "明天的面试" }];
  state.residents.designer.storyUnlocked = true;
  state.residents.designer.memories = [{ kind: "name", text: "秘密称呼", at: 3 }];
  state.logs = [{ text: "私人记录", at: 4 }];
  const scenes = memoirScenes(state);
  assert.deepEqual(scenes.map(scene => scene.id), ["opening", "meet", "story", "stars", "end"]);
  assert.match(scenes[1].line, /李四/);
  assert.match(scenes[2].line, /王五/);
  assert.doesNotMatch(JSON.stringify(scenes), /房主|私人|面试|秘密/);
});

test("only named cats, actual harvests, gifts and photos appear in the reel", () => {
  const state = freshState();
  state.catPuzzle = { solved: true, asked: ["engineer", "product", "designer"], name: "周五" };
  state.garden.harvested = ["daisy", "daisy", "fake"];
  state.gifts.sent = { engineer: { day: 123, flower: "daisy" }, product: { day: 125, flower: "tulip" } };
  state.frame = "https://example.org/private.png";
  state.finds = ["photo"];
  const scenes = memoirScenes(validateState(state));
  assert.deepEqual(scenes.map(scene => scene.id), ["opening", "cat", "bloom", "gift", "camera", "end"]);
  assert.deepEqual(scenes[2].flowers, ["daisy"]);
  assert.match(scenes[3].line, /白雏菊.*张三/);
  assert.doesNotMatch(JSON.stringify(scenes), /李四|郁金香|private/);
});
