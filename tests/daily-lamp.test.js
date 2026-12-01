import test from "node:test";
import assert from "node:assert/strict";
import { dailyDay, dailyLampFollowUp, dailyStory } from "../src/daily.js";

const lampDay = dailyDay(new Date(2026, 11, 2));
const lampStory = dailyStory(lampDay);
const lampChoice = (choiceId) => ({ day: lampDay, storyId: lampStory.id, choiceId });

test("the lamp scene appears only on the following local date", () => {
  const choices = [lampChoice("angle-lamp")];
  assert.equal(dailyLampFollowUp(choices, lampDay - 1), null);
  assert.equal(dailyLampFollowUp(choices, dailyDay(new Date(2026, 11, 2, 23, 59))), null);
  assert.equal(dailyLampFollowUp(choices, dailyDay(new Date(2026, 11, 3)))?.placement, "angle-lamp");
  assert.equal(dailyLampFollowUp(choices, dailyDay(new Date(2026, 11, 3, 23, 59)))?.placement, "angle-lamp");
  assert.equal(dailyLampFollowUp(choices, lampDay + 2), null);
});

test("only a valid lamp choice from yesterday supplies scene details", () => {
  const otherDay = lampDay + 1;
  const otherStory = dailyStory(otherDay);
  const other = { day: otherDay, storyId: otherStory.id, choiceId: otherStory.choices[0].id };
  assert.equal(dailyLampFollowUp([lampChoice("writing-desk"), other], otherDay + 1), null);
  assert.equal(dailyLampFollowUp([lampChoice("unknown")], lampDay + 1), null);
  assert.equal(dailyLampFollowUp([], lampDay + 1), null);
});

test("both lamp choices supply distinct placements and fixed resident lines", () => {
  const angled = dailyLampFollowUp([lampChoice("angle-lamp")], lampDay + 1);
  const moved = dailyLampFollowUp([lampChoice("writing-desk")], lampDay + 1);
  assert.equal(angled.placement, "angle-lamp");
  assert.match(angled.description, /窗边.*纸胶带/);
  assert.equal(angled.npcId, "designer");
  assert.equal(angled.line, "胶带贴好了，灯照得到本子。");
  assert.equal(moved.placement, "writing-desk");
  assert.match(moved.description, /共用写字桌.*手画的流程图/);
  assert.equal(moved.npcId, "product");
  assert.equal(moved.line, "写字桌有灯了，来看看流程图。");
});
