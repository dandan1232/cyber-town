import assert from "node:assert/strict";
import test from "node:test";
import { visitPath, visitTopic } from "../src/hello.js";
import { freshState } from "../src/storage.js";
import { canMove } from "../src/world.js";
import { dailyDay } from "../src/daily.js";

test("visitors use a previous interest or topic, never today's notes, name or history", () => {
  const { residents } = freshState();
  const now = new Date(2026, 11, 15, 15);
  const yesterday = now.getTime() - 86400000;
  residents.engineer.memories = [{ kind:"name", text:"小王", at:yesterday }];
  residents.product.memories = [{ kind:"topic", text:"今天", at:+now }];
  assert.equal(visitTopic(residents, dailyDay(now)), undefined);
  residents.designer.memories = [{ kind:"interest", text:"画插画", at:yesterday }];
  assert.deepEqual(visitTopic(residents, dailyDay(now)), {
    npcId:"designer", memory:{ kind:"interest", text:"画插画" }, at:yesterday,
  });
});

test("visitors go around furniture to get within talking range", () => {
  const player = { x: 420, y: 274 };
  const path = visitPath({ x:420, y:420 }, player);
  assert.ok(path.length > 4);
  for (const p of path) assert.ok(canMove(p.x, p.y));
  const end = path.at(-1);
  assert.ok(Math.hypot(end.x-player.x, end.y-player.y) < 82);
});
