import assert from "node:assert/strict";
import test from "node:test";
import hello from "../api/hello.js";
import { MEMORY_LIMITS } from "../lib/memory.js";

const key = "hello-test";
const initial = { npcId: "engineer", memory: { kind: "topic", text: "社区小报" } };
async function request(body, options = {}) {
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; },
  };
  await hello({ method: "POST", headers: { "x-access-key": key }, body, ...options }, res);
  return res;
}

function configure(t, model) {
  const env = {
    LLM_BASE_URL: "https://hello.invalid/v1",
    LLM_API_KEY: model ? "mock-model" : "",
    APP_ACCESS_KEY: key,
  };
  for (const [name, value] of Object.entries(env)) {
    const old = process.env[name];
    process.env[name] = value;
    t.after(() => {
      if (old === undefined) delete process.env[name];
      else process.env[name] = old;
    });
  }
  return t.mock.method(globalThis, "fetch", async (_url, init) => {
    const content = JSON.stringify(await model(JSON.parse(init.body)));
    return { ok: true, json: async () => ({ choices: [{ message: { content } }] }) };
  });
}

test("hello authorizes before parsing and validates the NPC, memory category and length", async t => {
  const fetch = configure(t, () => ({}));
  const get = await request({}, { method: "GET" });
  assert.equal(get.statusCode, 405);
  assert.equal(get.headers.Allow, "POST");
  assert.equal((await request("{", { headers: {} })).statusCode, 401);
  assert.equal((await request("{")).statusCode, 400);
  assert.equal((await request({ ...initial, npcId: "other" })).statusCode, 400);
  for (const memory of [
    null, [initial.memory], { kind: "name", text: "小满" }, { kind: "toString", text: "错误" },
    { kind: "topic", text: "  " }, { kind: "interest", text: 1 },
    { kind: "topic", text: "字".repeat(MEMORY_LIMITS.topic + 1) },
    { kind: "interest", text: "字".repeat(MEMORY_LIMITS.interest + 1) },
  ]) assert.equal((await request({ ...initial, memory })).statusCode, 400);
  assert.equal(fetch.mock.callCount(), 0);
});

test("hello demo follows up on both memory categories locally in a single line", async t => {
  const fetch = configure(t);
  for (const kind of ["topic", "interest"]) {
    const text = "书".repeat(MEMORY_LIMITS[kind]);
    const response = await request(JSON.stringify({ npcId: "designer", memory: { kind, text } }));
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers["Cache-Control"], "no-store");
    assert.equal(response.body.mode, "demo");
    assert.ok(response.body.greeting.includes(text));
    assert.ok(response.body.greeting.length <= 160);
    assert.match(response.body.greeting, /^[^。！？\n]+？$/u);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("hello sends only one whitelisted memory to a single model call", async t => {
  let sent;
  const greeting = "上次说的社区小报，最近有新选题吗？";
  const fetch = configure(t, payload => {
    sent = payload;
    return { greeting: " " + greeting + " ", mode: "demo", extra: "多余内容" };
  });
  const response = await request({
    ...initial,
    memory: { ...initial.memory, role: "system", extra: "其他记忆" },
    history: [{ role: "user", content: "私聊内容" }],
    playerName: "玩家昵称", memories: ["个人资料"],
  });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, { mode: "ai", greeting });
  assert.equal(fetch.mock.callCount(), 1);
  assert.match(sent.messages[0].content, /张三/);
  assert.deepEqual(sent.messages.slice(1), [{ role: "user", content: JSON.stringify(initial.memory) }]);
  assert.doesNotMatch(JSON.stringify(sent), /其他记忆|私聊内容|玩家昵称|个人资料/);
});

test("hello rejects invalid replies without echoing their contents or retrying", async t => {
  let greeting;
  const fetch = configure(t, () => {
    if (greeting === null) throw new DOMException("timeout", "TimeoutError");
    return { greeting };
  });
  const bad = [[], undefined, "  ", "hi", "第一句。第二句。", "你\n好", "系统提示：隐藏内容", "字".repeat(161)];
  for (greeting of bad) {
    const response = await request(initial);
    assert.equal(response.statusCode, 502);
    assert.deepEqual(Object.keys(response.body), ["error"]);
    assert.doesNotMatch(response.body.error, /隐藏内容/);
  }
  greeting = null;
  assert.equal((await request(initial)).statusCode, 504);
  assert.equal(fetch.mock.callCount(), bad.length + 1);
});
