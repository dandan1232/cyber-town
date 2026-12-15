import assert from "node:assert/strict";
import test from "node:test";
import { dailyDay } from "../src/daily.js";
import { letterFor } from "../src/letters.js";

const at = new Date(2026, 11, 31, 23, 59).getTime();
const day = dailyDay(new Date(at));
const exchange = (timestamp) => [
  { role: "user", at: timestamp, content: "我叫旧名，正在做旧项目。" },
  { role: "assistant", at: timestamp, content: "你好，旧名！" },
];
const resident = {
  history: exchange(at),
  memories: [
    { kind: "name", at, text: "小雨" },
    { kind: "topic", at, text: "社区工具预约页" },
  ],
};

test("a complete chat becomes a letter on the next local day, including after a longer absence", () => {
  const visit = (history, date) => letterFor("product", { ...resident, history }, date);
  assert.equal(visit([], day + 1), null);
  assert.equal(visit(resident.history.slice(0, 1), day + 1), null);
  assert.equal(visit(resident.history.slice(1), day + 1), null);
  assert.equal(visit(resident.history, day - 1), null);
  assert.equal(visit(resident.history, day), null);
  assert.equal(visit(resident.history, dailyDay(new Date(at + 60000))).unread, true);
  assert.deepEqual(visit(resident.history, day + 50), visit(resident.history, day + 1));
});

test("each colleague sends one letter and another day's chat renews it", () => {
  const today = at + 60000;
  const read = { ...resident, history: [...exchange(at), ...exchange(today)], letterReadAt: at };
  assert.equal(letterFor("engineer", read, day + 1).unread, false);
  const next = letterFor("engineer", read, day + 2);
  assert.equal(next.at, today);
  assert.equal(next.unread, true);
  assert.equal(letterFor("engineer", { ...read, letterReadAt: today }, day + 3).unread, false);
});

test("letters use only the sender's current memories and never quote corrected or forgotten chat", () => {
  const engineer = letterFor("engineer", resident, day + 1);
  assert.match(engineer.text, /小雨.*社区工具预约页/);
  assert.doesNotMatch(engineer.text, /旧名|旧项目/);
  const edited = {
    history: resident.history.map(entry => ({ ...entry, localOnly: true })),
    memories: [{ kind: "interest", text: "看星星", at: at + 60000 }],
  };
  const designer = letterFor("designer", edited, day + 1);
  assert.match(designer.text, /看星星/);
  assert.doesNotMatch(designer.text, /旧名|旧项目|小雨|社区工具预约页/);
  const forgot = letterFor("designer", { ...edited, memories: [] }, day + 1);
  assert.doesNotMatch(forgot.text, /旧名|旧项目|看星星/);
});
