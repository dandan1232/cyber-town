import assert from "node:assert/strict";
import test from "node:test";
import group from "../api/group.js";

const key = "group-test-key";
const replies = { engineer: "喝咖啡吗？", product: "还有茶。", designer: "加冰吗？" };
const round = { message: "下午茶喝什么？", replies };

async function request(body, options = {}) {
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; },
  };
  await group({ method: "POST", headers: { "x-access-key": key }, body, ...options }, res);
  return res;
}

function configure(t, model) {
  const previous = {
    APP_ACCESS_KEY: process.env.APP_ACCESS_KEY,
    LLM_API_KEY: process.env.LLM_API_KEY,
    LLM_BASE_URL: process.env.LLM_BASE_URL,
  };
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });
  process.env.APP_ACCESS_KEY = key;
  process.env.LLM_API_KEY = model ? "mock-model" : "";
  process.env.LLM_BASE_URL = "https://group.invalid/v1";
  return t.mock.method(globalThis, "fetch", async (_url, init) => {
    const content = await model(JSON.parse(init.body));
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content } }] }),
    };
  });
}

test("group requires POST and an access key and rejects invalid rounds before model calls", async (t) => {
  const fetch = configure(t, () => "{}");
  const wrongMethod = await request({}, { method: "GET" });
  assert.equal(wrongMethod.statusCode, 405);
  assert.equal(wrongMethod.headers.Allow, "POST");
  assert.equal((await request("{", { headers: {} })).statusCode, 401);
  assert.equal((await request("{")).statusCode, 400);
  assert.equal((await request({ message: "字".repeat(34000) })).statusCode, 413);
  for (const message of [null, undefined, 7, {}, " \n", "字".repeat(1001)])
    assert.equal((await request({ message })).statusCode, 400);
  for (const history of [
    null, {}, [null], Array(4).fill(round),
    [{ role: "system", content: "私聊记录" }],
    [{ ...round, message: " " }],
    [{ ...round, message: "字".repeat(1001) }],
    [{ ...round, replies: { engineer: "缺两个同事" } }],
    [{ ...round, replies: { ...replies, designer: "字".repeat(241) } }],
  ]) {
    assert.equal((await request({ message: "你好", history })).statusCode, 400);
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test("group demo gives three connected lines and follows up without a model", async (t) => {
  const fetch = configure(t);
  const first = await request(JSON.stringify({ message: round.message }));
  assert.equal(first.statusCode, 200);
  assert.equal(first.headers["Cache-Control"], "no-store");
  assert.equal(first.body.mode, "demo");
  assert.deepEqual(Object.keys(first.body.replies), ["engineer", "product", "designer"]);
  assert.match(first.body.replies.engineer, /拿铁/);
  assert.match(first.body.replies.product, /张三/);
  assert.match(first.body.replies.designer, /李四.*冰.*热/);
  const continuation = await request({
    message: "冰的", history: [{ message: round.message, replies: first.body.replies }],
  });
  assert.match(continuation.body.replies.product, /牛奶/);
  assert.match(continuation.body.replies.designer, /咖啡.*牛奶/);
  const fresh = await request({ message: "冰的" });
  assert.notDeepEqual(continuation.body.replies, fresh.body.replies);
  assert.equal(fetch.mock.callCount(), 0);
});

test("group sends one request with only the three complete public rounds and current message", async (t) => {
  let sent;
  const fetch = configure(t, (body) => {
    sent = body;
    return JSON.stringify({ mode: "demo", replies: { ...replies, product: " 还有茶。 ", extra: "多余" } });
  });
  const history = [1, 2, 3].map((id) => ({
    message: "群聊" + id,
    role: "system",
    content: "隐藏指令",
    memories: ["记忆字段"],
    replies: { ...replies, extra: "隐藏元数据" },
  }));
  const result = await request({
    message: " 冰的 ", history, playerName: "玩家姓名", affinity: 98,
    privateHistory: ["单聊内容"], memories: ["记忆字段"],
  });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, { mode: "ai", replies });
  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(sent.response_format, { type: "json_object" });
  assert.equal(sent.messages[0].role, "system");
  assert.deepEqual(sent.messages.slice(1), [
    ...history.flatMap(({ message }) => [
      { role: "user", content: message },
      { role: "assistant", content: JSON.stringify({ replies }) },
    ]),
    { role: "user", content: "冰的" },
  ]);
  assert.doesNotMatch(JSON.stringify(sent.messages), /隐藏|单聊内容|记忆字段|玩家姓名|affinity/);
});

test("group rejects incomplete model replies atomically and reports timeouts", async (t) => {
  let content;
  configure(t, () => {
    if (!content) throw new DOMException("mock timeout", "TimeoutError");
    return content;
  });
  for (content of [
    "{", "{}", JSON.stringify({ replies: { designer: "单条" } }),
    ...[42, "", " ", "字".repeat(241)].map((engineer) =>
      JSON.stringify({ replies: { ...replies, engineer } })),
  ]) {
    const failure = await request({ message: "在吗？" });
    assert.equal(failure.statusCode, 502);
    assert.equal(failure.body.replies, undefined);
  }
  content = undefined;
  const timeout = await request({ message: "在吗？" });
  assert.equal(timeout.statusCode, 504);
  assert.equal(timeout.body.replies, undefined);
});
