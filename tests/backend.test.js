import test from "node:test";
import assert from "node:assert/strict";
import chat from "../api/chat.js";
import status from "../api/status.js";
import ambient from "../api/ambient.js";
import consult from "../api/consult.js";
import { mergeMemories, returnGreeting } from "../lib/memory.js";
import {
  BROWSER_SAVE_VERSION,
  relationship,
  recentHistory,
  retrieveMemories,
} from "../lib/world.js";

async function request(handler, body, options = {}) {
  const res = {
    headers: {},
    setHeader(k, v) {
      this.headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  await handler({ method: "POST", headers: {}, body, ...options }, res);
  return res;
}
const input = () => ({
  npcId: "engineer",
  message: "你好",
  history: [],
  memories: [],
  affinity: 0,
});

test("relationship boundaries are inclusive and clamped", () => {
  assert.deepEqual(
    [-1, 20, 21, 40, 41, 60, 61, 80, 81, 101].map(relationship),
    [
      "陌生",
      "陌生",
      "熟悉",
      "熟悉",
      "友好",
      "友好",
      "亲密",
      "亲密",
      "挚友",
      "挚友",
    ],
  );
});
test("short-term history drops expired and future messages and keeps ten", () => {
  const now = Date.now();
  const rows = Array.from({ length: 15 }, (_, i) => ({
    role: "user",
    content: String(i),
    at: now - i * 1000,
  }));
  rows.push(
    { role: "user", content: "expired", at: now - 121 * 60000 },
    { role: "user", content: "future", at: now + 1 },
  );
  const result = recentHistory(rows, now);
  assert.equal(result.length, 10);
  assert.equal(result[0].content, "5");
  assert.equal(result.at(-1).content, "14");
});
test("long-term retrieval ranks relevant memories and caps at five", () => {
  const now = Date.now();
  const rows = Array.from({ length: 9 }, (_, i) => ({
    text: `其他事情${i}`,
    at: now - i,
  }));
  rows.push({ text: "我喜欢喝咖啡", at: now - 999 });
  const result = retrieveMemories("咖啡", rows, now);
  assert.equal(result.length, 5);
  assert.equal(result[0].text, "我喜欢喝咖啡");
});
test("old saves keep useful memories and prefer newer corrections for a return greeting", () => {
  const now = Date.now();
  const memories = mergeMemories([
    { text: "我叫小雨，我喜欢写 Python。", at: now - 2000 },
    { text: "你好，你今天忙什么？", at: now - 500 },
    { text: "我的名字是小晴。", at: now - 1000 },
    { text: "我在做社区工具预约网页。", at: now },
  ]);
  assert.deepEqual(memories.map(({ kind, text }) => [kind, text]), [
    ["topic", "社区工具预约网页"],
    ["name", "小晴"],
    ["interest", "写 Python"],
  ]);
  assert.match(returnGreeting(memories), /社区工具预约网页.*进展/);
  assert.doesNotMatch(returnGreeting(memories.filter((m) => m.kind !== "topic")), /网页/);
  assert.equal(returnGreeting([]), "");
});
test("demo dialogue, memory, isolation, bounds and validation", async () => {
  delete process.env.LLM_API_KEY;
  delete process.env.APP_ACCESS_KEY;
  const greeting = await request(chat, input());
  assert.equal(greeting.statusCode, 200);
  assert.equal(greeting.body.mode, "demo");
  assert.equal(greeting.body.affinity, 3);
  assert.equal(greeting.body.memory.text, "你好");
  const remember = await request(chat, {
    ...input(),
    message: "记得我叫什么吗？",
    memories: [{ text: "我叫小鱼", at: Date.now() }],
  });
  assert.match(remember.body.reply, /小鱼/);
  const isolated = await request(chat, {
    ...input(),
    npcId: "designer",
    message: "记得我叫什么吗？",
  });
  assert.doesNotMatch(isolated.body.reply, /小鱼/);
  const upper = await request(chat, { ...input(), affinity: 99 });
  assert.equal(upper.body.affinity, 100);
  assert.equal(upper.body.delta, 1);
  const lower = await request(chat, { ...input(), message: "滚开" });
  assert.equal(lower.body.affinity, 0);
  for (const body of [
    { ...input(), npcId: "unknown" },
    { ...input(), message: " " },
    { ...input(), message: "字".repeat(1001) },
    { ...input(), affinity: -1 },
    {
      ...input(),
      history: [{ role: "system", content: "hack", at: Date.now() }],
    },
    { ...input(), memories: Array(201).fill({ text: "x", at: Date.now() }) },
  ]) {
    assert.equal((await request(chat, body)).statusCode, 400);
  }
  assert.equal((await request(chat, "{invalid")).statusCode, 400);
  assert.equal(
    (await request(chat, input(), { method: "GET" })).statusCode,
    405,
  );
});
test("new dialogue stores selected memories and recalls only the current resident's saved facts", async () => {
  const body = { ...input(), memoryVersion: 2 };
  const intro = await request(chat, {
    ...body,
    message: "我叫小雨，我喜欢拼模型。我正在做社区工具预约网页。",
  });
  assert.equal(intro.statusCode, 200);
  assert.equal(intro.body.memory, undefined);
  assert.deepEqual(intro.body.memoryUpdates.map(({ kind, text }) => [kind, text]), [
    ["name", "小雨"],
    ["interest", "拼模型"],
    ["topic", "社区工具预约网页"],
  ]);
  for (const message of [
    "你好",
    "我叫了外卖。",
    "我叫的外卖到了。",
    "我正在做什么项目？",
    "我在做一个清单，这件事不要记。",
    "我叫小朱，但请不要把这个名字记下来。",
    "我正在做一个清单，但我已经不做这个了。",
    "我在做一个清单但我决定停止了。",
    "我准备停止做预约工具了。",
  ]) {
    assert.deepEqual((await request(chat, { ...body, message })).body.memoryUpdates, []);
  }
  const newTopic = await request(chat, {
    ...body,
    message: "我不再做预约工具了，我现在在做街区地图。",
  });
  assert.equal(newTopic.body.memoryUpdates[0].text, "街区地图");
  const correction = await request(chat, {
    ...body,
    memories: intro.body.memoryUpdates,
    message: "以后叫我小晴。",
  });
  assert.match(correction.body.reply, /小晴/);
  const memories = mergeMemories(intro.body.memoryUpdates, correction.body.memoryUpdates);
  const recalled = await request(chat, {
    ...body,
    memories,
    message: "我的称呼和爱好分别是什么？",
  });
  assert.match(recalled.body.reply, /小晴.*拼模型|拼模型.*小晴/);
  assert.doesNotMatch(recalled.body.reply, /小雨/);
  assert.doesNotMatch(recalled.body.reply, /网页/);
  for (const [message, wanted, omitted] of [
    ["你还记得我叫什么吗？", /小晴/, /拼模型|网页/],
    ["我的爱好是什么？", /拼模型/, /小晴|网页/],
    ["你记得我上次提到的项目叫什么吗？", /网页/, /小晴|拼模型/],
    ["你还记得什么？", /小晴.*拼模型|拼模型.*小晴/, /小雨/],
  ]) {
    const answer = await request(chat, { ...body, memories, message });
    assert.match(answer.body.reply, wanted);
    assert.doesNotMatch(answer.body.reply, omitted);
  }
  const hidden = await request(chat, {
    ...body,
    npcId: "designer",
    history: [{ role: "user", content: "我叫小雨。", at: Date.now() }],
    message: "还记得我叫什么吗？",
  });
  assert.doesNotMatch(hidden.body.reply, /小雨|小晴/);
  const malformed = await request(chat, {
    ...body,
    memories: [{ kind: "other", text: "内容", at: Date.now() }],
  });
  assert.equal(malformed.statusCode, 400);
});
test("edited memories from a faster browser clock can be used and corrected", async () => {
  const at = Date.now() + 5 * 60000;
  const body = {
    ...input(),
    message: "你记得我的名字吗？",
    memories: [{ kind: "name", text: "小晴", at }],
  };
  assert.equal((await request(chat, body)).statusCode, 400);
  const current = { ...body, memoryVersion: 2 };
  const recall = await request(chat, current);
  assert.equal(recall.statusCode, 200);
  assert.match(recall.body.reply, /小晴/);
  const correction = await request(chat, { ...current, message: "请叫我小雨。" });
  assert.equal(mergeMemories(current.memories, correction.body.memoryUpdates)[0].text, "小雨");
});
test("optional access key is checked and never exposed by status", async () => {
  process.env.APP_ACCESS_KEY = "private-test-key";
  try {
    assert.equal((await request(chat, input())).statusCode, 401);
    assert.equal((await request(ambient)).statusCode, 401);
    assert.equal(
      (
        await request(chat, input(), {
          headers: { "x-access-key": "private-test-key" },
        })
      ).statusCode,
      200,
    );
    const info = await request(status, undefined, { method: "GET" });
    assert.equal(info.body.accessRequired, true);
    assert.doesNotMatch(JSON.stringify(info.body), /private-test-key/);
  } finally {
    delete process.env.APP_ACCESS_KEY;
  }
});
test("AI context, bounded sentiment, invalid responses, upstream failures and timeout", async () => {
  process.env.LLM_API_KEY = "secret-test-key";
  const originalFetch = globalThis.fetch;
  const currentInput = {
    ...input(),
    memoryVersion: 2,
    saveVersion: BROWSER_SAVE_VERSION,
  };
  try {
    let seen;
    globalThis.fetch = async (url, init) => {
      seen = JSON.parse(init.body);
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  reply: "你好小鱼",
                  delta: 100,
                  reason: "友好",
                  topic_quote: "12345678901",
                }),
              },
            },
          ],
        }),
      };
    };
    const stale = await request(chat, {
      ...input(),
      memories: [{ text: "我叫小鱼", at: Date.now() }],
    });
    assert.equal(stale.statusCode, 409);
    assert.match(stale.body.error, /刷新页面/);
    const previousSave = await request(chat, { ...currentInput, saveVersion: 2 });
    assert.equal(previousSave.statusCode, 409);
    assert.equal(seen, undefined);
    const result = await request(chat, {
      ...currentInput,
      memories: [{ kind: "name", text: "小鱼", at: Date.now() }],
    });
    assert.equal(result.statusCode, 200);
    assert.equal(result.body.mode, "ai");
    assert.equal(result.body.delta, 5);
    assert.match(seen.messages[1].content, /小鱼/);
    assert.equal(seen.messages.at(-1).role, "user");
    assert.deepEqual(result.body.memoryUpdates, []);
    const selected = await request(chat, {
      ...currentInput,
      message: "我的项目同事电话是12345678901。",
      memories: [{ kind: "name", text: "小鱼", at: Date.now() + 5 * 60000 }],
      history: [{ role: "assistant", content: "上条消息", at: Date.now() + 5 * 60000 }],
    });
    assert.equal(selected.statusCode, 200);
    assert.deepEqual(selected.body.memoryUpdates, []);
    assert.match(seen.messages[1].content, /称呼.*小鱼/);
    assert.equal(seen.messages[2].content, "上条消息");
    const topic = await request(chat, {
      ...currentInput,
      message: "我正在搭建团队的社区看板。",
    });
    assert.deepEqual(topic.body.memoryUpdates.map(({ kind, text }) => [kind, text]), [
      ["topic", "团队的社区看板"],
    ]);
    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: "secret-test-key" }),
    });
    const failure = await request(chat, currentInput);
    assert.equal(failure.statusCode, 502);
    assert.doesNotMatch(JSON.stringify(failure.body), /secret-test-key/);
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "{}" } }] }),
    });
    assert.equal((await request(chat, currentInput)).statusCode, 502);
    globalThis.fetch = async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "null" } }] }),
    });
    assert.equal((await request(chat, currentInput)).statusCode, 502);
    globalThis.fetch = async () => {
      throw Object.assign(new Error("timeout"), { name: "TimeoutError" });
    };
    assert.equal((await request(chat, currentInput)).statusCode, 504);
  } finally {
    globalThis.fetch = originalFetch;
    delete process.env.LLM_API_KEY;
  }
});
function setAmbientEnvironment(t, values) {
  for (const [key, value] of Object.entries(values)) {
    const previous = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
}

function ambientModelResponse(dialogues) {
  return {
    ok: true,
    json: async () => ({
      choices: [{ message: { content: JSON.stringify(dialogues) } }],
    }),
  };
}

const ambientGet = { method: "GET" };
const ambientLines = { engineer: "写代码", product: "看需求", designer: "画草图" };
const cdnCacheHeader = "Vercel-CDN-Cache-Control";

test("ambient supports GET and legacy POST in demo mode", async (t) => {
  setAmbientEnvironment(t, { LLM_API_KEY: undefined, APP_ACCESS_KEY: undefined });
  for (const method of ["GET", "POST"]) {
    const demo = await request(ambient, undefined, { method });
    assert.equal(demo.statusCode, 200);
    assert.equal(demo.body.mode, "demo");
    assert.equal(Object.keys(demo.body.dialogues).length, 3);
    assert.equal(demo.headers["Cache-Control"], "no-store");
  }
  const unsupported = await request(ambient, undefined, { method: "PUT" });
  assert.equal(unsupported.statusCode, 405);
  assert.equal(unsupported.headers.Allow, "GET, POST");
});

test("ambient batches three lines, shares in-flight results and expires after five minutes", async (t) => {
  setAmbientEnvironment(t, {
    LLM_API_KEY: "ambient-cache-test",
    APP_ACCESS_KEY: undefined,
    VERCEL_ENV: "production",
  });
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  const pending = Promise.withResolvers();
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    await pending.promise;
    return ambientModelResponse(ambientLines);
  });
  const first = request(ambient, undefined, ambientGet);
  const simultaneous = request(ambient);
  pending.resolve();
  const [get, post] = await Promise.all([first, simultaneous]);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(get.statusCode, 200);
  assert.deepEqual(get.body, { mode: "ai", dialogues: ambientLines, generatedAt: now });
  assert.deepEqual(post.body, get.body);
  assert.equal(get.headers[cdnCacheHeader], "public, s-maxage=300");
  assert.equal(get.headers["Cache-Control"], "public, max-age=0, must-revalidate");
  assert.equal(post.headers[cdnCacheHeader], undefined);
  assert.equal(post.headers["Cache-Control"], "no-store");

  now += 4 * 60 * 1000;
  const hit = await request(ambient, undefined, ambientGet);
  assert.deepEqual(hit.body, get.body);
  assert.equal(hit.headers[cdnCacheHeader], "public, s-maxage=60");
  assert.equal(fetch.mock.callCount(), 1);

  now += 60 * 1000;
  const refreshed = await request(ambient, undefined, ambientGet);
  assert.equal(refreshed.body.generatedAt, now);
  assert.equal(fetch.mock.callCount(), 2);
});

test("ambient retries failed generation and isolates cache across access and model changes", async (t) => {
  setAmbientEnvironment(t, {
    LLM_API_KEY: "ambient-access-test",
    LLM_MODEL: "ambient-model-test",
    APP_ACCESS_KEY: undefined,
    VERCEL_ENV: "production",
  });
  let dialogues = { engineer: "没有生成完整内容" };
  const fetch = t.mock.method(globalThis, "fetch", async () => ambientModelResponse(dialogues));
  const failed = await request(ambient, undefined, ambientGet);
  assert.equal(failed.statusCode, 502);
  assert.equal(failed.headers[cdnCacheHeader], undefined);
  assert.equal(failed.headers["Cache-Control"], "no-store");

  dialogues = ambientLines;
  const recovered = await request(ambient, undefined, ambientGet);
  assert.equal(recovered.statusCode, 200);
  assert.deepEqual(recovered.body.dialogues, ambientLines);
  assert.equal(fetch.mock.callCount(), 2);

  process.env.APP_ACCESS_KEY = "ambient-private-test";
  const denied = await request(ambient, undefined, ambientGet);
  assert.equal(denied.statusCode, 401);
  assert.equal(denied.headers[cdnCacheHeader], undefined);
  assert.equal(denied.headers["Cache-Control"], "no-store");
  assert.equal(fetch.mock.callCount(), 2);

  dialogues = { ...ambientLines, designer: "换了访问配置" };
  const authorized = { ...ambientGet, headers: { "x-access-key": "ambient-private-test" } };
  const protectedReply = await request(ambient, undefined, authorized);
  assert.equal(protectedReply.statusCode, 200);
  assert.deepEqual(protectedReply.body.dialogues, dialogues);
  assert.equal(protectedReply.headers[cdnCacheHeader], undefined);
  assert.equal(protectedReply.headers["Cache-Control"], "no-store");
  assert.deepEqual((await request(ambient, undefined, authorized)).body, protectedReply.body);
  assert.equal(fetch.mock.callCount(), 3);

  process.env.LLM_MODEL = "ambient-model-updated";
  dialogues = { ...ambientLines, designer: "换了模型" };
  const changed = await request(ambient, undefined, authorized);
  assert.deepEqual(changed.body.dialogues, dialogues);
  assert.equal(fetch.mock.callCount(), 4);
});

test("consult validates requests and offers role-specific demo advice", async (t) => {
  const previousKey = process.env.APP_ACCESS_KEY;
  const previousModelKey = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  t.after(() => {
    if (previousKey === undefined) delete process.env.APP_ACCESS_KEY;
    else process.env.APP_ACCESS_KEY = previousKey;
    if (previousModelKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = previousModelKey;
  });
  process.env.APP_ACCESS_KEY = "consult-test-key";
  const options = { headers: { "x-access-key": "consult-test-key" } };
  const question = "预约网页的入口，长辈找不到怎么办？";
  const method = await request(consult, { question }, { method: "GET" });
  assert.equal(method.statusCode, 405);
  assert.equal(method.headers.Allow, "POST");
  assert.equal((await request(consult, { question })).statusCode, 401);
  for (const invalid of [undefined, null, 42, " \n ", "字".repeat(1001)]) {
    assert.equal(
      (await request(consult, { question: invalid }, options)).statusCode,
      400,
    );
  }
  const demo = await request(consult, { question }, options);
  assert.equal(demo.statusCode, 200);
  assert.equal(demo.headers["Cache-Control"], "no-store");
  assert.deepEqual(Object.keys(demo.body), ["mode", "advice", "nextStep"]);
  assert.equal(demo.body.mode, "demo");
  assert.deepEqual(Object.keys(demo.body.advice), ["engineer", "product", "designer"]);
  assert.match(demo.body.advice.engineer, /原型/);
  assert.match(demo.body.advice.product, /两位目标用户/);
  assert.match(demo.body.advice.designer, /首屏/);
  assert.match(demo.body.nextStep, /今天/);
  const generic = await request(
    consult,
    { question: " " + "字".repeat(1000) + " " },
    options,
  );
  assert.equal(generic.statusCode, 200);
  assert.notEqual(generic.body.nextStep, demo.body.nextStep);
});

test("consult calls the model once with only this question and rejects incomplete advice", async (t) => {
  const previousKey = process.env.LLM_API_KEY;
  process.env.LLM_API_KEY = "consult-model-test-key";
  t.after(() => {
    if (previousKey === undefined) delete process.env.LLM_API_KEY;
    else process.env.LLM_API_KEY = previousKey;
  });
  const answer = {
    advice: {
      engineer: " 先试通一条最短流程 ",
      product: "旁观一位用户完成操作",
      designer: "简化首屏入口",
      extra: "只应保留三位同事",
    },
    nextStep: " 画一张首屏草图给一位用户试用 ",
    mode: "pretend",
  };
  const sent = [];
  let modelReply = answer;
  let upstreamOk = true;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    sent.push(JSON.parse(init.body));
    return {
      ok: upstreamOk,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(modelReply) } }],
      }),
    };
  });
  const question = "我要怎么验证这个预约入口？";
  const body = {
    question: " " + question + " ",
    history: ["旧对话仅供本机查看"],
    memories: ["此记忆不能进入会诊"],
    affinity: 60,
  };
  const result = await request(consult, body);
  assert.equal(result.statusCode, 200);
  assert.deepEqual(result.body, {
    mode: "ai",
    advice: {
      engineer: "先试通一条最短流程",
      product: "旁观一位用户完成操作",
      designer: "简化首屏入口",
    },
    nextStep: "画一张首屏草图给一位用户试用",
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].messages.length, 2);
  assert.deepEqual(sent[0].messages[1], { role: "user", content: question });
  assert.doesNotMatch(JSON.stringify(sent), /旧对话仅供本机查看|此记忆不能进入会诊/);

  for (const invalid of [
    { ...answer, advice: { ...answer.advice, designer: " " } },
    { ...answer, advice: { engineer: "只有一条建议" } },
    { ...answer, nextStep: 42 },
    { ...answer, nextStep: "字".repeat(241) },
  ]) {
    modelReply = invalid;
    const failure = await request(consult, { question });
    assert.equal(failure.statusCode, 502);
    assert.match(failure.body.error, /会诊建议格式/);
    assert.equal(failure.body.advice, undefined);
  }
  upstreamOk = false;
  const unavailable = await request(consult, { question });
  assert.equal(unavailable.statusCode, 502);
  assert.match(unavailable.body.error, /模型服务暂时不可用/);
  assert.equal(unavailable.body.advice, undefined);
});
