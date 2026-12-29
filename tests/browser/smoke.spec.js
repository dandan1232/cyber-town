import { once } from "node:events";
import { createServer as createHttpServer } from "node:http";
import { json as readJson } from "node:stream/consumers";
import { expect, test } from "@playwright/test";
import { createServer as createViteServer } from "vite";
import ambient from "../../api/ambient.js";
import chat from "../../api/chat.js";
import hello from "../../api/hello.js";
import group from "../../api/group.js";
import consult from "../../api/consult.js";
import status from "../../api/status.js";
import { CONSULT_NOTES_KEY } from "../../src/consult-notes.js";
import { FOCUS_KEY } from "../../src/focus.js";
import { dailyDay, dailyStory } from "../../src/daily.js";
import { freshState, STORAGE_KEY } from "../../src/storage.js";

const handlers = {
  "/api/ambient": ambient,
  "/api/chat": chat,
  "/api/group": group,
  "/api/hello": hello,
  "/api/consult": consult,
  "/api/status": status,
};
let httpServer;
let vite;
let url;

async function handleApi(req, res, next) {
  const handler = handlers[req.url.split("?")[0]];
  if (!handler) return next();
  try {
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) body += chunk;
    req.body = body || undefined;
    res.status = (code) => {
      res.statusCode = code;
      return res;
    };
    res.json = (value) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(value));
    };
    await handler(req, res);
  } catch (error) {
    next(error);
  }
}

test.beforeAll(async () => {
  // Keep the test worker independent of the developer's model and access settings.
  delete process.env.LLM_API_KEY;
  delete process.env.APP_ACCESS_KEY;
  vite = await createViteServer({
    configFile: false,
    envFile: false,
    server: { middlewareMode: true, hmr: false },
    plugins: [
      {
        name: "browser-test-api",
        configureServer(server) {
          server.middlewares.use(handleApi);
        },
      },
    ],
  });
  httpServer = createHttpServer(vite.middlewares);
  await once(httpServer.listen(0, "127.0.0.1"), "listening");
  url = `http://127.0.0.1:${httpServer.address().port}/`;
});

test.afterAll(async () => {
  if (httpServer?.listening) await new Promise((resolve) => httpServer.close(resolve));
  await vite?.close();
});

test.afterEach(() => {
  delete process.env.APP_ACCESS_KEY;
});

test("avatar choices persist across reload and appear in photos", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(url);
  async function open() {
    await page.click("#open-explore");
    await page.click("#open-avatar");
  }
  await open();
  await page.fill("#avatar-name", "小松");
  await page.click("#avatar-dialog [title=丸子头]");
  await page.click("#avatar-dialog [title=小麦]");
  await page.click("#avatar-dialog [title=薄荷]");
  await page.click("#avatar-dialog [type=submit]");
  await expect(page.locator("#avatar-dialog")).not.toBeVisible();
  await page.reload();
  await open();
  await expect(page.locator("#avatar-name")).toHaveValue("小松");
  for (const title of ["丸子头", "小麦", "薄荷"])
    await expect(page.locator(`#avatar-dialog [aria-label="${title}"]`)).toBeChecked();
  await page.keyboard.press("Escape");
  await page.click("#open-photo");
  await expect(page.locator("#photo-dialog canvas")).toHaveAttribute("aria-label", /小松/);
  await page.keyboard.press("Escape");
  const scene = page.locator("#world");
  const { width, height } = await scene.boundingBox();
  await scene.click({ position: { x: width * 735 / 840, y: height * 382 / 560 } });
  const coffee = page.locator("#coffee-dialog canvas");
  await expect(coffee).toBeVisible();
  expect(await scenePixel(coffee, 63, 32)).toEqual([201, 139, 97, 255]);
  expect(await scenePixel(coffee, 63, 36)).toEqual([151, 195, 175, 255]);
});

test("cat view can hide, jump and tease without moving the human", async ({ page }) => {
  const state = freshState();
  state.avatar.skin = "#955c42";
  state.catPuzzle = { asked: ["engineer", "product", "designer"], solved: true, name: "饭团", joinedDay: dailyDay() };
  state.player = { x: 172, y: 195 };
  await page.addInitScript(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify({ generation: "play", revision: 0, state }));
  }, { key: STORAGE_KEY, state });
  const start = new Date();
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(+start + 1000));
  await page.goto(url);
  await page.click("#open-explore");
  await page.click("#open-cat");
  await expect(page.locator("#room-name")).toHaveText("橘猫视角");
  await page.keyboard.down("w");
  await page.clock.runFor(340);
  await expect(page.locator("#proximity")).toContainText("藏在桌底");
  expect(await scenePixel(page.locator("#world"), 174, 166)).toEqual([149, 92, 66, 255]);
  await page.keyboard.up("w");
  await page.keyboard.press("e");
  await expect(page.locator("#toast")).toContainText("张三");
  await expect(page.locator("#interact")).toContainText("跳下来");
  await page.click("#interact");
  await page.keyboard.press("Escape");
  await expect(page.locator("#room-name")).toHaveText("共享办公室");
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state.player, STORAGE_KEY)).toEqual(state.player);
});

test("garden saves rain watering and blooms offline on the rooftop", async ({ page }) => {
  const start = new Date(2026, 11, 15, 10);
  await page.clock.setFixedTime(start);
  await page.goto(url);
  await page.selectOption("#weather", "clear");
  await page.click("#open-explore");
  await page.click("#open-garden");
  await page.click('[data-seed="daisy"]');
  await expect(page.locator("#garden-status")).toContainText("等待浇水");
  await page.click("#close-garden");
  await page.selectOption("#weather", "rain");
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).state.garden.plant.viaRain, STORAGE_KEY)).toBe(true);
  await page.clock.setFixedTime(new Date(+start + 180000));
  await page.reload();
  await page.click("#change-room");
  const scene = page.locator("#world");
  const { width, height } = await scene.boundingBox();
  await scene.click({ position: { x: width * 248 / 840, y: height * 290 / 560 } });
  await expect(page.locator("#garden-status")).toContainText("白雏菊 · 开花了");
  await page.click("[data-garden-action=harvest]");
  await expect(page.locator("#garden-count")).toContainText("1/3");
});

test("the elevator remembers a secret screening and returns to the office", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 18, 1));
  await page.goto(url);
  async function lift() {
    await page.click("#open-explore");
    await page.click("#open-elevator");
  }
  await lift();
  const half = page.locator('[data-floor="secret"]');
  await expect(half).toBeHidden();
  for (let i = 0; i < 3; i++) await page.click("#elevator-star");
  await half.click();
  await expect(page.locator("#room-name")).toHaveText("星空放映室");
  await expect(page.locator("#residents .resident")).toHaveCount(0);
  const scene = page.locator("#world");
  const { width, height } = await scene.boundingBox();
  await scene.click({ position: { x: width / 2, y: height * 306 / 560 } });
  await expect(page.locator("#cinema-line")).toContainText("月亮值夜班");
  await page.click("#cinema-action");
  await expect(page.locator("#cinema-line")).toContainText("云朵特快");
  await page.click("#close-cinema");
  await page.click("#open-photo");
  await expect(page.locator("#photo-dialog canvas")).toHaveAttribute("aria-label", /星空放映室/);
  await page.keyboard.press("Escape");
  await page.click("#change-room");
  await expect(page.locator("#residents .resident")).toHaveCount(3);
  await page.reload();
  await lift();
  await expect(half).toBeVisible();
});

test("group chat retries after unlocking and keeps only its own recent context in this page", async ({ page }) => {
  process.env.APP_ACCESS_KEY = "group-test";
  await page.setViewportSize({ width: 360, height: 740 });
  const requests = [];
  page.on("request", req => {
    if (req.url().endsWith("/api/group")) requests.push(req.postDataJSON());
  });
  await page.goto(url);
  await expect(page.locator("#access-entry")).toBeVisible();
  await page.click("#open-explore");
  await page.click("#open-group");
  await page.click("#group-example");
  await page.click("#group-send");
  await expect(page.locator("#access-dialog")).toBeVisible();
  await page.fill("#access-key", "group-test");
  await page.click("#access-submit");
  await expect(page.locator("#access-dialog")).toBeHidden();
  await expect(page.locator("#group-message")).toHaveValue(/下午茶/);
  await page.click("#group-send");
  await expect(page.locator("#group-mode")).toHaveText("规则演示");
  const log = page.locator("#group-log");
  await expect(log).toContainText("乌龙茶");
  await page.fill("#group-message", "冰的");
  await page.keyboard.press("Enter");
  await expect(log).toContainText("牛奶");
  await expect(log.locator("[data-speaker]")).toHaveCount(8);
  expect(requests).toHaveLength(2);
  expect(requests[0]).toEqual({ message: expect.stringContaining("下午茶"), history: [] });
  expect(requests[1].history).toHaveLength(1);
  expect(requests[1].history[0].message).toBe(requests[0].message);
  await page.fill("#group-message", "下一句");
  await page.keyboard.press("Escape");
  await page.click("#open-explore");
  await page.click("#open-group");
  await expect(page.locator("#group-message")).toHaveValue("下一句");
  await page.reload();
  await page.click("#open-explore");
  await page.click("#open-group");
  await expect(log.locator("[data-speaker]")).toHaveCount(0);
  await expect(page.locator("#group-message")).toHaveValue("");
});

test("hidden achievements reveal only earned titles and survive a reload", async ({ page }) => {
  const date = new Date(2026, 11, 15, 12);
  await page.clock.setFixedTime(date);
  const state = freshState();
  state.catPuzzle = { asked: ["engineer", "product", "designer"], solved: true, name: "回车", joinedDay: dailyDay(date) };
  state.player = { x: 172, y: 195 };
  await page.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ generation: "badges", revision: 0, state }));
  }, { key: STORAGE_KEY, state });
  await page.goto(url);
  await page.locator("#world").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("e");
  await page.selectOption("#weather", "storm");
  await page.click("#change-room");
  await expect(page.locator("#open-achievements small")).toContainText("2 /");
  await page.reload();
  await page.click("#open-explore");
  await page.click("#open-achievements");
  const panel = page.locator("#achievements-dialog");
  await expect(panel).toContainText("雨中登顶");
  await expect(panel).toContainText("呼噜发动机");
  await expect(panel).not.toContainText("最后一盏灯");
  await expect(panel.locator(".found")).toHaveCount(2);
});

test("collection remembers the weather and telescope and lets readers revisit a story", async ({ page }) => {
  const state = freshState();
  state.residents.engineer.storyUnlocked = true;
  await page.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ generation: "book", revision: 0, state }));
  }, { key: STORAGE_KEY, state });
  await page.goto(url);
  await page.selectOption("#weather", "clear");
  await page.selectOption("#weather", "snow");
  await page.click("#change-room");
  const scene = page.locator("#world");
  const { width, height } = await scene.boundingBox();
  await scene.click({ position: { x: width / 2, y: height * 278 / 560 } });
  await expect(page.locator("#sky-dialog")).toBeVisible();
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).state.finds, STORAGE_KEY)).toContain("scope");
  await page.reload();
  await page.click("#open-explore");
  await page.click("#open-collection");
  const dialog = page.locator("#collection-dialog");
  await expect(dialog).toContainText("下雪");
  await dialog.getByRole("button", { name: "物件" }).click();
  await expect(dialog).toContainText("天台望远镜");
  await dialog.getByRole("button", { name: "故事" }).click();
  await expect(dialog).toContainText("两张同名访客证");
  await expect(dialog).not.toContainText("门后的交接表");
});

test("starting focus elsewhere closes a stale elevator and credits the actual overnight finish", async ({ page, context }) => {
  const start = new Date(2026, 11, 15, 4, 15);
  await page.clock.setFixedTime(start);
  await page.goto(url);
  await page.click("#open-explore");
  await page.click("#open-elevator");
  const other = await context.newPage();
  await other.clock.setFixedTime(start);
  await other.goto(url);
  await other.click("#open-focus");
  await other.click("#focus-primary");
  await expect(page.locator("#elevator-dialog")).toBeHidden();
  await expect(page.locator("#open-focus")).toHaveText("25:00");
  await other.close();
  await page.goto("about:blank");
  await page.clock.setFixedTime(new Date(2026, 11, 15, 5, 10));
  await page.goto(url);
  await expect(page.locator("#open-focus")).toHaveText("专注完成");
  await page.click("#open-explore");
  await page.click("#open-achievements");
  await expect(page.locator("#achievements-dialog")).toContainText("最后一盏灯");
});

test("flowers can be given only once and a return gift arrives tomorrow", async ({ page }) => {
  const state = freshState();
  state.garden.harvested = ["tulip"];
  await page.addInitScript(({ state, key }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ state, revision:0, generation:"gifts" }));
  }, { state, key: STORAGE_KEY });
  await page.clock.setFixedTime(new Date(2026, 11, 15, 12));
  await page.goto(url);
  await page.click("#open-explore");
  await page.click("#open-gifts");
  const button = page.locator("[data-gift=designer]");
  await button.click();
  await expect(button).toHaveText("明天收礼");
  await expect(page.locator("[data-bouquet=tulip]")).toContainText("× 0");
  await page.clock.setFixedTime(new Date(2026, 11, 16, 9));
  await expect(button).toHaveText("拆回礼");
  await button.click();
  await expect(page.locator("#keepsakes")).toContainText("晚霞色卡");
  await page.reload();
  await page.click("#open-explore");
  await page.click("#open-gifts");
  await expect(button).toBeDisabled();
  await expect(page.locator("#keepsakes")).toContainText("晚霞色卡");
});

test("apartment keeps furniture, harvested flowers and the selected photo", async ({ page }) => {
  const state = freshState();
  state.garden.harvested = ["daisy"];
  await page.addInitScript(({ state, key }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({state, generation:"home", revision:0}));
  }, { state, key: STORAGE_KEY });
  await page.goto(url);
  await page.click("#open-photo");
  await page.click("#hang-photo");
  await expect(page.locator("#frame-status")).toContainText("照片已挂");
  await page.keyboard.press("Escape");
  await page.click("#open-explore");
  await page.click("#open-home");
  await expect(page.locator("#room-name")).toHaveText("私人公寓");
  await page.click("#residents .room-action");
  await page.click("[data-home-furniture=vinyl]");
  await expect(page.locator("[data-home-furniture=vinyl]")).toHaveAttribute("aria-pressed","true");
  await page.click("[data-home-flower=daisy]");
  await expect(page.locator("[data-home-flower=daisy]")).toHaveAttribute("aria-pressed","true");
  await page.click("#close-home");
  await page.click("#change-room");
  await page.reload();
  await page.click("#open-explore");
  await page.click("#open-elevator");
  await page.click("[data-floor=home]");
  await page.locator("#world").focus();
  await page.keyboard.press("e");
  await expect(page.locator("[data-home-furniture=vinyl]")).toHaveAttribute("aria-pressed","true");
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, STORAGE_KEY);
  expect(saved.frame).toMatch(/^data:image\/png/);
  expect(saved.player).toEqual(state.player);
});

test("night shop serves warm milk and its window seat changes with the clock", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 22));
  await page.goto(url);
  await page.click("#open-explore");
  await page.click("#open-shop");
  const choices = page.locator("#residents .room-action");
  await expect(choices).toHaveCount(2);
  const scene = page.locator("#world");
  const { width, height } = await scene.boundingBox();
  await scene.click({ position: { x: width * 430 / 840, y: height * 300 / 560 } });
  await page.click("[data-shop-item=milk]");
  await page.click('[data-shop-choice="0"]');
  await expect(page.locator("#shop-line")).toContainText("星星糖");
  await page.click("#close-shop");
  await choices.last().click();
  await expect(page.locator("#shop-title")).toContainText("窗边");
  await page.clock.setFixedTime(new Date(2026, 11, 16, 9));
  await expect(page.locator("#shop-dialog")).toBeHidden();
  await expect(choices).toHaveCount(1);
  await page.click("#change-room");
  await expect(page.locator("#room-name")).toHaveText("共享办公室");
});

test("a paper plane flies from the roof and delivers an unread reply the next morning", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 15, 16));
  await page.goto(url);
  await page.click("#open-explore");
  await page.click("#open-plane");
  await expect(page.locator("#room-name")).toHaveText("楼顶天台");
  await page.focus("#plane-angle");
  await page.keyboard.press("ArrowRight");
  await page.click("#plane-send");
  await expect(page.locator("#plane-status")).toContainText("明天");
  await page.click("#close-plane");
  await expect(page.locator("#unread")).toHaveText("");
  await page.clock.setFixedTime(new Date(2026, 11, 16, 8));
  await page.reload();
  await expect(page.locator("#unread")).toHaveText("1");
  await page.click("#open-letters");
  await page.click("#letter-plane");
  await page.click("#plane-read");
  await expect(page.locator("#plane-letter")).toContainText("回信");
  await expect(page.locator("#unread")).toHaveText("");
});

test("the printer mystery unlocks a cat ending and remembers it through a replay", async ({ page }) => {
  const state = freshState();
  state.catPuzzle = { asked: ["engineer","product","designer"], solved:true, name:"饭团", joinedDay:dailyDay() };
  await page.addInitScript(({ state, key }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({state, generation:"case", revision:0}));
  }, { state, key: STORAGE_KEY });
  await page.goto(url);
  const printer = async () => {
    const scene = page.locator("#world");
    const { width, height } = await scene.boundingBox();
    await scene.click({ position: { x: width * 71 / 840, y: height * 225 / 560 } });
  };
  await printer();
  await expect(page.locator("[data-witness=engineer]")).toBeVisible();
  for (const id of ["engineer", "designer", "product"]) {
    await page.click("[data-witness=" + id + "]");
  }
  await expect(page.locator("[data-ending=stairs]")).toBeVisible();
  await expect(page.locator("[data-ending=cat]")).toBeHidden();
  await page.click("#close-mystery");
  await page.click("#open-explore");
  await page.click("#open-cat");
  await printer();
  await page.click("[data-ending=cat]");
  await expect(page.locator("#mystery-outcome")).toContainText("猫爪签收");
  await page.click("#mystery-replay");
  await expect(page.locator("#mystery-inspect")).toBeVisible();
  await page.reload();
  await page.click("#open-explore");
  await page.click("#open-mystery");
  await expect(page.locator("#mystery-endings")).toContainText("1 / 3");
});

test("office band records and restores a beat without a microphone", async ({ page }) => {
  await page.setViewportSize({ width:320, height:650 });
  await page.goto(url);
  async function open() {
    await page.click("#open-explore");
    await page.click("#open-band");
  }
  await open();
  const first = page.locator("[data-track=cup] [data-beat='0']");
  await first.click();
  await expect(first).toHaveAttribute("aria-pressed","true");
  await page.click("#band-record");
  await expect(page.locator("#band-record")).toHaveAttribute("aria-pressed","true");
  await page.keyboard.press("4");
  await expect(page.locator("[data-track=cat] [aria-pressed=true]")).toHaveCount(1);
  await page.click("#close-band");
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key)).state.band.tracks[3], STORAGE_KEY)).toBeGreaterThan(0);
  await page.reload();
  await open();
  await expect(first).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("#band-record")).toHaveAttribute("aria-pressed","false");
  await page.click("#band-clear");
  await expect(first).toHaveAttribute("aria-pressed","false");
});

test("visit greetings require opt-in, approach the player and use one topic once per day across tabs", async ({ page, context }) => {
  const state = freshState();
  const at = Date.now() - 86400000;
  state.residents.designer.memories = [{ kind:"topic", text:"音乐面试", at }];
  state.residents.designer.history = [{ role:"user", content:"不要发送的私聊", at }];
  await page.addInitScript(({state,key}) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({state, generation:"hello", revision:0}));
  }, {state, key:STORAGE_KEY});
  const requests = [];
  context.on("request", request => {
    if (request.url().endsWith("/api/hello")) requests.push(request.postDataJSON());
  });
  await page.goto(url);
  await expect(page.locator("#mode")).toContainText("演示模式");
  await page.click("#open-explore");
  await page.click("#open-hello");
  await expect(page.locator("#hello-switch")).toHaveAttribute("aria-checked","false");
  expect(requests).toHaveLength(0);
  await page.click("#hello-switch");
  await expect(page.locator("#hello-switch")).toHaveAttribute("aria-checked","true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#hello-strip")).toContainText("音乐面试", { timeout: 20000 });
  await page.click("#hello-answer");
  await expect(page.locator("#chat-name")).toHaveText("王五");
  await expect(page.locator("#messages")).toContainText("音乐面试");
  await page.click("#close-chat");
  await page.reload();
  const other = await context.newPage();
  await other.goto(url);
  await expect(other.locator("#open-hello small")).toContainText("今天已问候");
  await other.close();
  expect(requests).toEqual([{ npcId:"designer", memory:{kind:"topic",text:"音乐面试"} }]);
});

test("memoir screens the player's milestones without private chat text", async ({ page }) => {
  const state = freshState();
  state.secretUnlocked = true;
  state.residents.engineer.history = [
    { role:"user", content:"私人原文", at:1000 },
    { role:"assistant", content:"私人回复", at:2000 },
  ];
  state.garden.harvested = ["tulip"];
  await page.addInitScript(({ state, key }) => {
    localStorage.setItem(key, JSON.stringify({state, generation:"film", revision:0}));
  }, { state, key: STORAGE_KEY });
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(url);
  await page.click("#open-explore");
  await page.click("#open-elevator");
  await page.click("[data-floor=secret]");
  await page.click("#residents .room-action");
  await page.click("#memoir-next");
  await expect(page.locator("#memoir-scene")).toContainText("张三");
  await expect(page.locator("#memoir-dialog")).not.toContainText("私人");
  await page.click("#memoir-next");
  await expect(page.locator("#memoir-scene")).toContainText("郁金香");
  await page.click("#close-memoir");
  await page.click("#open-explore");
  await page.click("#open-memoir");
  await expect(page.locator("#memoir-count")).toHaveText(/^1\s*\//);
});

test("a greeting survives a trip upstairs mid-walk and can be answered after moving away", async ({ page }) => {
  const state = freshState();
  const now = new Date(2026, 11, 18, 14);
  state.residents.designer.memories = [{ kind:"interest", text:"画猫", at:+now - 86400000 }];
  await page.clock.install({ time:now });
  await page.clock.pauseAt(new Date(+now + 1000));
  await page.addInitScript(({state,key}) => {
    localStorage.setItem(key, JSON.stringify({state, generation:"return", revision:0}));
  }, {state, key:STORAGE_KEY});
  let requests = 0;
  await page.route("**/api/hello", route => {
    requests++;
    return route.fulfill({ json:{ mode:"demo", greeting:"今天想画哪只猫？" } });
  });
  await page.goto(url);
  await expect(page.locator("#mode")).toContainText("演示模式");
  await page.click("#open-explore");
  await page.click("#open-hello");
  await page.click("#hello-switch");
  await expect(page.locator("#hello-switch")).toHaveAttribute("aria-checked","true");
  await page.keyboard.press("Escape");
  const response = page.waitForResponse(res => res.url().endsWith("/api/hello"));
  await page.clock.runFor(350);
  await response;
  await page.clock.runFor(760);
  await expect(page.locator("#activity-designer")).toContainText("来打招呼");
  await page.click("#change-room");
  await page.clock.runFor(300);
  await page.click("#change-room");
  await page.clock.runFor(4300);
  await expect(page.locator("#hello-strip")).toContainText("今天想画哪只猫");
  await page.keyboard.down("ArrowLeft");
  await page.clock.runFor(1100);
  await page.keyboard.up("ArrowLeft");
  await page.click("#hello-answer");
  await expect(page.locator("#chat-name")).toHaveText("王五");
  await expect(page.locator("#messages")).toContainText("今天想画哪只猫");
  expect(requests).toBe(1);
});

test("the mobile activity menu fits both the original and after-work entries", async ({ page }) => {
  await page.setViewportSize({ width:360, height:770 });
  await page.goto(url);
  await page.click("#open-explore");
  const menu = page.locator("#explore-dialog");
  await expect(menu.locator("#explore-grid button")).toHaveCount(15);
  expect(await menu.evaluate(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize({ width:320, height:568 });
  await page.click("#open-memoir");
  await expect(page.locator("#memoir-dialog")).toBeVisible();
  await page.click("#close-memoir");
  await page.click("#settings");
  await expect(page.locator("#settings-dialog")).toContainText("公寓合影");
});

test("starts a demo chat and remembers it after reload", async ({ page }) => {
  const introduction = "我叫小雨，我在做一个社区工具预约网页。";
  const thread = page.locator("#messages");
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "今天，和谁聊聊？" })).toBeVisible();
  await expect(page.locator("#mode")).toContainText("演示模式");
  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await page.getByLabel("说点什么吧").fill(introduction);
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(thread.getByText(introduction, { exact: true })).toBeVisible();
  const reply = await thread.locator(".assistant p").last().textContent();

  await page.reload();
  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await expect(thread.getByText(introduction, { exact: true })).toBeVisible();
  await expect(thread.getByText(reply, { exact: true })).toBeVisible();
  await expect(thread.getByText("你上次提到「一个社区工具预约网页」，后来进展怎么样？")).toBeVisible();
});

async function walkToResident(page, key, name) {
  await page.keyboard.down(key);
  const interact = page.getByRole("button", { name: new RegExp(`和${name}聊聊`) });
  try {
    await expect(interact).toBeEnabled();
  } finally {
    await page.keyboard.up(key);
  }
  await interact.click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}

function deskLampDate() {
  const date = new Date(2026, 11, 1, 12);
  while (dailyStory(dailyDay(date)).id !== "desk-lamp") date.setDate(date.getDate() + 1);
  return date;
}

function scenePixel(scene, x, y) {
  return scene.evaluate((canvas, [px, py]) =>
    Array.from(canvas.getContext("2d").getImageData(px, py, 1, 1).data), [x, y],
  );
}

test("the notice wall keeps clues across tabs, gives hints and saves one ending", async ({ page, context }) => {
  await page.goto(url);
  const other = await context.newPage();
  await other.setViewportSize({ width: 320, height: 700 });
  await other.goto(url);
  const puzzle = page.locator("#cat-puzzle");
  await page.getByRole("button", { name: "便签墙谜题" }).click();
  await other.locator("#open-puzzle").click();
  await expect(puzzle.locator("#guesses")).toBeHidden();
  await Promise.all([
    puzzle.locator('[data-ask="engineer"]').click(),
    other.locator('[data-ask="designer"]').click(),
  ]);
  await expect(puzzle.locator("#puzzle-prompt")).toContainText("2 / 3");
  await other.reload();
  await other.locator("#open-puzzle").click();
  await other.locator('[data-ask="product"]').click();
  await expect(puzzle.locator("#guesses")).toBeVisible();
  await puzzle.locator('[data-guess="designer"]').click();
  await expect(puzzle.getByText(/胡子还没出现/)).toBeVisible();
  await puzzle.locator('[data-guess="product"]').click();
  await expect(other.locator("#cat-names")).toBeVisible();
  await other.locator('[data-name="回车"]').click();
  await expect(puzzle.getByText(/你能从那个键上挪挪吗/)).toBeVisible();
  expect(await other.locator("#cat-puzzle").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(puzzle).toBeHidden();
  await page.reload();
  await page.locator("#open-puzzle").click();
  await expect(puzzle.getByRole("heading")).toHaveText("你好，回车！");
  await expect(puzzle.locator("#cat-names")).toBeHidden();
  await puzzle.getByRole("button", { name: "关闭谜题" }).click();
  await expect(page.locator("#logs")).toContainText("给橘猫取名「回车」");
});

test("the office cat reacts to taps and E and relocates at midnight", async ({ page }) => {
  const date = new Date(2026, 11, 15, 12);
  await page.clock.setFixedTime(date);
  const state = freshState();
  state.catPuzzle = {
    asked: ["engineer", "product", "designer"], solved: true, name: "回车", joinedDay: dailyDay(date),
  };
  state.player = { x: 172, y: 195 };
  await page.addInitScript(({ key, state }) => {
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ generation: "cat", revision: 0, state }));
  }, { key: STORAGE_KEY, state });
  await page.goto(url);
  const scene = page.locator("#world");
  await expect(scene).toHaveAttribute("aria-label", /回车今天在张三的桌上/);
  await expect(page.locator("#interact")).toContainText("摸摸回车");
  await scene.focus();
  await page.keyboard.press("e");
  await expect(page.locator("#toast")).toContainText("回车蹭了蹭你");
  await expect.poll(() => scenePixel(scene, 184, 116)).toEqual([245, 113, 88, 255]);
  date.setDate(date.getDate() + 1);
  await page.clock.setFixedTime(date);
  await expect(scene).toHaveAttribute("aria-label", /回车今天在李四的桌上/);
  const { width, height } = await scene.boundingBox();
  await scene.click({ position: { x: width * 674 / 840, y: height * 133 / 560 } });
  await expect(page.locator("#toast")).toContainText("本子");
  await page.reload();
  await expect(scene).toHaveAttribute("aria-label", /回车今天在李四的桌上/);
});

test.describe("coffee break", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("invites each colleague by touch or keyboard without changing their records", async ({ page }) => {
    const state = freshState();
    state.player = { x: 735, y: 458 };
    await page.addInitScript(({ key, state }) => {
      localStorage.setItem(key, JSON.stringify({ generation: "coffee", revision: 0, state }));
    }, { key: STORAGE_KEY, state });
    const requests = [];
    page.on("request", req => {
      if (req.method() === "POST") requests.push(req.url());
    });
    await page.goto(url);
    const scene = page.locator("#world");
    const dialog = page.locator("#coffee-dialog");
    const actions = dialog.locator("#coffee-actions button");
    await expect(page.locator("#interact")).toContainText("请喝咖啡");
    await scene.focus();
    await page.keyboard.press("e");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    const { width, height } = await scene.boundingBox();
    await scene.tap({ position: { x: width * 720 / 840, y: height * 350 / 560 } });
    for (const name of ["张三", "李四", "王五"]) {
      const replies = new Set();
      for (const i of [0, 1]) {
        await dialog.getByRole("button", { name: "邀请" + name }).tap();
        await expect(dialog.locator("#coffee-speaker")).toHaveText(name);
        await expect(actions).toHaveCount(2);
        await actions.nth(i).tap();
        await expect(dialog.locator("#coffee-answer")).toContainText("你说");
        replies.add(await dialog.locator("#coffee-line").textContent());
        await dialog.getByRole("button", { name: "再邀请一位" }).tap();
      }
      expect(replies.size).toBe(2);
    }
    await dialog.getByRole("button", { name: "关闭咖啡角" }).tap();
    await expect(dialog).toBeHidden();
    expect(requests).toEqual([]);
    expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, STORAGE_KEY)).toEqual(state);
  });
});

test("pixel photos use only the scene and chosen companions, with a downloadable PNG", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(url);
  const dialog = page.locator("#photo-dialog");
  const preview = dialog.locator("canvas");
  await page.locator("#open-photo").click();
  await expect(preview).toHaveAttribute("aria-label", "张三、你、李四、王五在共享办公室的合影");
  await expect(dialog.getByRole("checkbox")).toBeHidden();
  await page.keyboard.press("Escape");
  const state = freshState();
  state.catPuzzle = {
    asked: ["engineer", "product", "designer"], solved: true, name: "周五", joinedDay: dailyDay(),
  };
  await page.evaluate(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify({ generation: "photo", revision: 0, state }));
  }, { key: STORAGE_KEY, state });
  await page.reload();
  await page.locator("#change-room").click();
  await page.locator("#open-photo").click();
  await dialog.getByLabel("合影伙伴").selectOption("designer");
  await expect(preview).toHaveAttribute("aria-label", "王五、你、周五在楼顶天台的合影");
  await dialog.getByRole("checkbox").uncheck();
  await expect(preview).toHaveAttribute("aria-label", "王五、你在楼顶天台的合影");
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  const pending = page.waitForEvent("download");
  await dialog.getByRole("link", { name: "下载 PNG" }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/楼顶天台\.png$/);
  const data = [];
  for await (const chunk of await download.createReadStream()) data.push(chunk);
  const bytes = Buffer.concat(data);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([888, 668]);
  await page.keyboard.press("Escape");
  await expect(page.locator("#room-name")).toHaveText("楼顶天台");
});

test("a colleague leaves a personal note on return, remembering which letters were read", async ({ page }) => {
  const date = new Date(2026, 11, 15, 18);
  await page.clock.setFixedTime(date);
  await page.goto(url);
  await page.locator("#open-letters").click();
  await expect(page.locator("#letters-empty")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator("#interact").click();
  await page.locator("#message").fill("我叫小雨，我在做一个社区工具预约网页。");
  await page.locator("#send").click();
  await expect(page.locator("#messages .user")).toBeVisible();
  await page.locator("#close-chat").click();
  await expect(page.locator("#unread")).toBeEmpty();
  date.setDate(date.getDate() + 1);
  await page.clock.setFixedTime(date);
  await expect(page.locator("#unread")).toHaveText("1");
  await page.reload();
  const mail = page.locator('[data-letter="engineer"]');
  await page.locator("#open-letters").click();
  await expect(mail).toContainText("未读");
  await mail.locator("summary").click();
  await expect(mail.locator(".letter-copy")).toContainText("小雨，上次提到的「一个社区工具预约网页」");
  await expect(mail).toContainText("已读");
  await expect(page.locator('[data-letter="product"]')).toBeHidden();
  await page.reload();
  await expect(page.locator("#unread")).toBeEmpty();
  await page.locator("#open-letters").click();
  await mail.locator("summary").click();
  await mail.getByRole("button", { name: "去找张三" }).click();
  await expect(page.locator("#chat-name")).toHaveText("张三");
  await expect(page.locator("#messages .user")).toHaveCount(1);
});

test("a focus round brings the player downstairs, survives reload and leads to a coffee break", async ({ page }) => {
  const date = new Date(2026, 11, 15, 12);
  await page.clock.install({ time: date });
  await page.clock.pauseAt(new Date(date.getTime() + 1000));
  await page.goto(url);
  const entry = page.locator("#open-focus");
  const primary = page.locator("#focus-primary");
  await page.locator("#change-room").click();
  await entry.click();
  await primary.click();
  await expect(entry).toHaveText("25:00");
  await expect(page.locator("#room-name")).toHaveText("共享办公室");
  await page.locator("#close-focus").click();
  await page.clock.fastForward(60000);
  await expect(entry).toHaveText("24:00");
  await expect(page.locator("#interact")).toContainText("查看计时");
  expect(await scenePixel(page.locator("#world"), 214, 176)).toEqual([100, 131, 117, 255]);
  await entry.click();
  await primary.click();
  await expect(entry).toHaveText("已暂停");
  await page.reload();
  await entry.click();
  await expect(page.locator("#focus-time")).toHaveText("24:00");
  await primary.click();
  await expect(entry).toHaveText("24:00");
  await page.clock.fastForward(24 * 60000);
  await expect(entry).toHaveText("专注完成");
  await page.locator("#focus-report summary").click();
  await expect(page.locator("#focus-total")).toHaveText("1 轮 · 25 分钟");
  await page.locator("#focus-coffee").click();
  await expect(page.locator("#coffee-dialog")).toBeVisible();
  await expect(entry).toHaveText("休 05:00");
  await page.keyboard.press("Escape");
  await page.clock.fastForward(5 * 60000);
  await expect(entry).toHaveText("专注");
});

test("a rooftop visit supports its own movement, telescope and conversation without moving the office save", async ({ page }) => {
  const date = new Date(2026, 11, 15, 21);
  await page.clock.install({ time: date });
  await page.clock.pauseAt(new Date(date.getTime() + 1000));
  await page.goto(url);
  const room = page.locator("#change-room");
  const scene = page.locator("#world");
  const travel = async (key, ms) => {
    await scene.focus();
    await page.keyboard.down(key);
    await page.clock.runFor(ms);
    await page.keyboard.up(key);
    await page.clock.runFor(330);
  };
  await room.click();
  await expect(scene).toHaveAttribute("aria-label", /天台。左边的门/);
  await expect(page.locator("#residents .resident")).toHaveCount(1);
  const guest = await page.locator("#residents strong").textContent();
  await travel("ArrowRight", 960);
  await travel("ArrowUp", 490);
  await page.keyboard.press("e");
  await expect(page.locator("#sky-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await travel("ArrowRight", 850);
  await page.keyboard.press("e");
  await expect(page.locator("#chat-name")).toHaveText(guest);
  await page.getByRole("button", { name: "结束对话" }).click();
  await room.click();
  await expect(page.locator("#interact")).toContainText("和张三聊聊");
  await room.click();
  await travel("ArrowLeft", 1100);
  await page.keyboard.press("e");
  await expect(room).toHaveText("去天台");
  await expect(page.locator("#residents .resident")).toHaveCount(3);
  await room.click();
  await page.reload();
  await expect(page.locator("#interact")).toContainText("和张三聊聊");
});

test("rooftop chat keeps the last office position and changes guests after a midnight conversation", async ({ page, context }) => {
  const date = new Date(2026, 11, 15, 23, 59);
  await page.clock.install({ time: date });
  await page.clock.pauseAt(new Date(date.getTime() + 1000));
  await page.goto(url);
  await page.locator("#change-room").click();
  const guest = await page.locator("#residents strong").textContent();
  const other = await context.newPage();
  await other.goto(url);
  const position = { x: 380, y: 242 };
  await other.evaluate(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify({ generation: "legacy", revision: 0, state }));
  }, { key: STORAGE_KEY, state: { ...freshState(), player: position } });
  await page.locator("#world").focus();
  await page.keyboard.down("ArrowRight");
  await page.clock.runFor(1720);
  await page.keyboard.up("ArrowRight");
  await page.keyboard.press("e");
  await expect(page.locator("#chat-name")).toHaveText(guest);
  await page.clock.fastForward(65000);
  await expect(page.locator("#chat-name")).toHaveText(guest);
  await page.locator("#message").fill("你好，夜景真美！");
  await page.locator("#send").click();
  await expect(page.locator("#messages .user")).toBeVisible();
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).state, STORAGE_KEY);
  expect(saved.player).toEqual(position);
  await page.locator("#close-chat").click();
  await page.clock.runFor(350);
  const next = await page.locator("#residents strong").textContent();
  expect(next).not.toBe(guest);
  await expect(page.locator("#interact")).toContainText(next);
});

test("residents take breaks, pause with the scene and can chat at their new location", async ({ page }) => {
  const date = new Date(2026, 11, 15, 12);
  const state = freshState();
  state.player = { x: 688, y: 301 };
  await page.addInitScript(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify({ generation: "walk", revision: 0, state }));
  }, { key: STORAGE_KEY, state });
  await page.clock.install({ time: date });
  await page.clock.pauseAt(new Date(date.getTime() + 1000));
  await page.goto(url);
  await page.clock.runFor(100);
  await page.locator("#pause").click();
  await page.clock.fastForward(15000);
  await expect(page.locator("#activity-engineer")).toHaveText("· 在工位");
  await page.locator("#pause").click();
  for (const ms of [13000, 7000, 1000, 500]) await page.clock.fastForward(ms);
  await expect(page.locator("#activity-engineer")).toHaveText("· 冲咖啡");
  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await expect(page.locator("#chat-name")).toHaveText("张三");
  await page.clock.fastForward(20000);
  await expect(page.locator("#activity-engineer")).toHaveText("· 冲咖啡");
});

test("town weather follows local time and can be overridden without location access", async ({ page }) => {
  const date = new Date(2026, 11, 15, 8);
  await page.clock.setFixedTime(date);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  const picker = page.getByLabel("小镇天气");
  const auto = picker.locator("option").first();
  await expect(auto).toContainText("自动 · ");
  const label = await auto.textContent();
  date.setHours(11);
  await page.clock.setFixedTime(date);
  await expect(auto).not.toHaveText(label);
  await picker.selectOption("snow");
  const scene = page.locator("#world");
  await expect.poll(() => scenePixel(scene, 144, 65)).toEqual([227, 245, 255, 255]);
  await picker.selectOption("rain");
  await expect.poll(() => scenePixel(scene, 144, 65)).not.toEqual([227, 245, 255, 255]);
  await picker.selectOption("storm");
  date.setHours(15);
  await page.clock.setFixedTime(date);
  await expect(picker).toHaveValue("storm");
  await picker.selectOption("auto");
  await expect(picker).toHaveValue("auto");
});

test("the local clock changes the window light and follows the lamp at night", async ({ page }) => {
  const date = deskLampDate();
  date.setHours(7);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.setFixedTime(date);
  await page.goto(url);
  await page.getByLabel("小镇天气").selectOption("clear");
  const scene = page.locator("#world");
  const clock = page.locator("#clock");
  for (const [hour, label, sky] of [
    [7, "清晨", [137, 203, 209, 255]],
    [12, "白天", [147, 197, 205, 255]],
    [18, "黄昏", [212, 123, 121, 255]],
    [21, "夜晚", [34, 54, 87, 255]],
  ]) {
    date.setHours(hour);
    await page.clock.setFixedTime(date);
    await expect(clock).toContainText(label);
    await expect.poll(() => scenePixel(scene, 138, 23)).toEqual(sky);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Keep the speech bubble visible so its five-second rotation cannot mask a collision.
  await page.locator("#residents .resident").filter({ hasText: "李四" }).click();
  await scene.evaluate(() => new Promise(requestAnimationFrame));
  const warmLight = [255, 241, 171, 255];
  expect(await scenePixel(scene, 641, 135)).toEqual(warmLight);
  await page.locator("#daily-board summary").click();
  await page.getByRole("button", { name: "把台灯移到共用写字桌" }).click();
  await expect(page.locator("#daily-result")).toBeVisible();
  date.setDate(date.getDate() + 1);
  await page.clock.setFixedTime(date);
  await page.locator("#residents .resident").filter({ hasText: "王五" }).click();
  await expect.poll(() => scenePixel(scene, 377, 344)).toEqual(warmLight);
  expect(await scenePixel(scene, 641, 135)).not.toEqual(warmLight);
});

test("moves the lamp and adds a resident greeting on the next local date", async ({ page }) => {
  const date = deskLampDate();
  await page.clock.setFixedTime(date);
  await page.goto(url);

  const scene = page.locator("#world");
  const board = page.locator("#daily-board summary");
  const pixel = (x, y) => scenePixel(scene, x, y);
  const lampColor = [68, 95, 81, 255];
  const tableColor = [200, 160, 118, 255];
  await expect.poll(() => pixel(628, 153)).toEqual(lampColor);
  await board.click();
  await page.getByRole("button", { name: "把台灯移到共用写字桌" }).click();
  await expect(page.locator("#daily-result-label")).toContainText("把台灯移到共用写字桌");
  expect(await pixel(628, 153)).toEqual(lampColor);

  date.setDate(date.getDate() + 1);
  await page.clock.setFixedTime(date);
  await expect(scene).toHaveAttribute("aria-label", /台灯搬到了共用写字桌/);
  await expect.poll(() => pixel(364, 362)).toEqual(lampColor);
  expect(await pixel(628, 153)).toEqual(tableColor);
  expect(await pixel(380, 358)).toEqual([88, 121, 99, 255]);

  await board.click();
  await scene.focus();
  await walkToResident(page, "ArrowRight", "李四");
  const followUp = page.getByText("写字桌有灯了，来看看流程图。", { exact: true });
  await expect(followUp).toBeVisible();
  await page.getByRole("button", { name: "结束对话" }).click();
  await page.getByRole("button", { name: /和李四聊聊/ }).click();
  await expect(followUp).toHaveCount(0);
  await page.getByRole("button", { name: "结束对话" }).click();

  date.setDate(date.getDate() + 1);
  await page.clock.setFixedTime(date);
  await expect(scene).not.toHaveAttribute("aria-label", /台灯搬到了共用写字桌/);
  await expect.poll(() => pixel(628, 153)).toEqual(lampColor);
  expect(await pixel(364, 362)).toEqual(tableColor);
});

test.describe("flowchart interaction", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("opens by keyboard and touch only on the writing-desk follow-up day", async ({ page }) => {
    const date = deskLampDate();
    const choiceDay = dailyDay(date);
    const state = freshState();
    state.player = { x: 385, y: 392 };
    state.dailyChoices = [{ day: choiceDay, storyId: "desk-lamp", choiceId: "writing-desk" }];
    await page.addInitScript(({ key, state }) => {
      if (localStorage.getItem(key) === null)
        localStorage.setItem(key, JSON.stringify({ generation: "flowchart-test", revision: 0, state }));
    }, { key: STORAGE_KEY, state });
    await page.clock.install({ time: date });
    await page.clock.pauseAt(new Date(date.getTime() + 1000));
    await page.goto(url);
    const scene = page.locator("#world");
    const action = page.locator("#interact");
    const dialog = page.locator("#flowchart-dialog");
    const title = dialog.getByRole("heading", { name: "共用桌上的流程图" });
    const advanceDay = async () => {
      date.setDate(date.getDate() + 1);
      await page.clock.setFixedTime(date);
      await page.clock.runFor(350);
    };
    const holdDirection = async (key, milliseconds) => {
      await page.keyboard.down(key);
      try {
        await page.clock.runFor(milliseconds);
      } finally {
        await page.keyboard.up(key);
      }
      await page.clock.runFor(350);
    };

    await expect(action).toContainText("和王五聊聊");
    await advanceDay();
    await expect(action).toContainText("查看流程图");
    await expect(action).toBeEnabled();

    await scene.focus();
    await page.keyboard.press("e");
    await expect(title).toBeVisible();
    await expect(dialog.getByRole("listitem")).toHaveText([
      "打开预约页", "找到「我要预约」 ？", "选一个时段",
    ]);
    await expect(dialog.getByText(/第一次来的人，会看到这个按钮吗？/)).toBeVisible();

    const playerColor = [243, 155, 121, 255];
    expect(await scenePixel(scene, 385, 382)).toEqual(playerColor);
    await holdDirection("ArrowLeft", 350);
    expect(await scenePixel(scene, 385, 382)).toEqual(playerColor);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await scene.focus();
    await holdDirection("ArrowRight", 220);
    await expect(action).toContainText("和王五聊聊");
    await holdDirection("ArrowLeft", 220);
    await expect(action).toContainText("查看流程图");
    await action.tap();
    await expect(title).toBeVisible();
    await dialog.getByRole("button", { name: "关闭流程图" }).tap();
    await expect(dialog).toBeHidden();

    await action.tap();
    await advanceDay();
    await expect(dialog).toBeHidden();
    await expect(action).toContainText("和王五聊聊");

    state.dailyChoices[0].choiceId = "angle-lamp";
    await page.evaluate(({ key, state }) => {
      localStorage.setItem(key, JSON.stringify({ generation: "alternate-flowchart-test", revision: 0, state }));
    }, { key: STORAGE_KEY, state });
    date.setDate(date.getDate() - 1);
    await page.clock.setFixedTime(date);
    await page.reload();
    await expect(action).toContainText("和王五聊聊");
    await expect(dialog).toBeHidden();
  });
});

test("unlocks one resident's story and keeps it after affinity falls", async ({ page }) => {
  await page.goto(url);
  const state = freshState();
  state.residents.engineer.affinity = 40;
  await page.evaluate(({ key, state }) => {
    localStorage.setItem(key, JSON.stringify({ generation: "story-test", revision: 0, state }));
  }, { key: STORAGE_KEY, state });
  await page.reload();
  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  const story = page.locator("#friendship-story");
  const summary = story.getByText(/两张同名访客证/);
  const relation = page.locator("#relation-text");
  const message = page.getByLabel("说点什么吧");
  const send = page.getByRole("button", { name: "发送", exact: true });
  await expect(relation).toContainText("40/100");
  await expect(story).toBeHidden();

  await message.fill("今天办公室人多吗？");
  await send.click();
  await expect(relation).toHaveText("友好 · 好感度 41/100");
  await expect(summary).toBeVisible();
  await expect(story.locator("p")).toBeVisible();
  await message.fill("我讨厌你。");
  await send.click();
  await expect(relation).toContainText("38/100");

  await page.reload();
  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await expect(summary).toBeVisible();
  await expect(story.locator("p")).toBeHidden();
  await summary.click();
  await expect(story.locator("p")).toContainText("前台拿着两张不同的访客证");
  await page.getByRole("button", { name: "结束对话" }).click();
  await walkToResident(page, "ArrowRight", "李四");
  await expect(story).toBeHidden();
});

test("keeps unsent drafts separate for each resident", async ({ page }) => {
  await page.goto(url);
  const message = page.getByLabel("说点什么吧");
  const close = page.getByRole("button", { name: "结束对话" });
  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await message.fill("想和张三聊接口设计");
  await close.click();

  await walkToResident(page, "ArrowRight", "李四");
  await expect(message).toHaveValue("");
  await message.fill("想和李四聊需求取舍");
  await close.click();

  await walkToResident(page, "ArrowLeft", "张三");
  await expect(message).toHaveValue("想和张三聊接口设计");
  await close.click();
  await walkToResident(page, "ArrowRight", "李四");
  await expect(message).toHaveValue("想和李四聊需求取舍");
});

async function openWithUnavailableStatus(page) {
  await page.route(
    "**/api/status",
    (route) => route.fulfill({ status: 503, json: { error: "测试服务器暂未就绪" } }),
    { times: 1 },
  );
  await page.goto(url);
  await expect(page.locator("#mode")).toHaveText("服务未连接");
}

test("recovers the mode and background requests after a successful chat", async ({ page }) => {
  await openWithUnavailableStatus(page);
  let ambientRecovered = false;
  page.on("response", (response) => {
    if (
      new URL(response.url()).pathname === "/api/ambient" &&
      response.request().method() === "GET" &&
      response.ok()
    ) {
      ambientRecovered = true;
    }
  });
  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await page.getByLabel("说点什么吧").fill("你好，张三！");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.locator("#messages").getByText("你好，张三！", { exact: true })).toBeVisible();
  await expect(page.locator("#mode")).toContainText("演示模式");
  await expect.poll(() => ambientRecovered).toBe(true);
});

test("recovers after the browser comes back online", async ({ context, page }) => {
  await openWithUnavailableStatus(page);
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await context.setOffline(false);
  await expect(page.locator("#mode")).toContainText("演示模式");
});

test("unlocks protected browser features and prompts again after reload", async ({ page }) => {
  const testKey = "browser-smoke-test-key";
  process.env.APP_ACCESS_KEY = testKey;
  const protectedRequests = [];
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith("/api/") && path !== "/api/status") {
      protectedRequests.push({
        path,
        authorized: request.headers()["x-access-key"] === testKey,
      });
    }
  });

  await page.goto(url);
  const entry = page.locator("#access-entry");
  const dialog = page.locator("#access-dialog");
  const key = dialog.locator("#access-key");
  const submit = dialog.locator("#access-submit");
  await expect(entry).toBeVisible();
  await entry.click();
  await key.fill("wrong-test-key");
  await submit.click();
  await expect(dialog.locator("#access-status")).toContainText("请输入正确的访问口令");
  expect(protectedRequests).toEqual([]);

  await key.fill(testKey);
  await submit.click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => protectedRequests).toContainEqual({ path: "/api/ambient", authorized: true });

  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await page.getByLabel("说点什么吧").fill("你好，张三！");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.locator("#messages").getByText("你好，张三！", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "结束对话" }).click();
  await page.getByRole("button", { name: "三人会诊", exact: true }).click();
  await page.getByLabel("你卡在哪一步？").fill("帮我看看预约表的入口怎么设计？");
  await page.getByRole("button", { name: "请大家给建议" }).click();
  await expect(page.getByRole("heading", { name: "行动便签" })).toBeVisible();

  const requestCount = protectedRequests.length;
  expect(protectedRequests.map(({ path }) => path)).toEqual(
    expect.arrayContaining(["/api/chat", "/api/consult", "/api/ambient"]),
  );
  expect(protectedRequests.every(({ authorized }) => authorized)).toBe(true);
  const keyWasStored = await page.evaluate((accessKey) =>
    [localStorage, sessionStorage].some((storage) =>
      Object.values(storage).some((value) => value.includes(accessKey)),
    ), testKey,
  );
  expect(keyWasStored).toBe(false);
  await page.reload();
  await expect(entry).toBeVisible();
  expect(protectedRequests).toHaveLength(requestCount);
});

test("a saved action starts a private focus round and completion remains an explicit choice", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.fulfill({ contentType: "text/css", body: "" }));
  const date = new Date(2026, 11, 15, 12);
  await page.clock.install({ time: date });
  await page.clock.pauseAt(new Date(date.getTime() + 1000));
  await page.goto(url);
  const question = "模拟会诊 91103 我下一步先做什么？";
  const submitted = [];
  page.on("request", req => {
    if (req.url().includes("/api/") && req.postData()?.includes(question)) submitted.push(req.url());
  });
  const saved = async () => page.evaluate(key => JSON.parse(localStorage.getItem(key)).notes[0], CONSULT_NOTES_KEY);
  await page.click("#open-consult");
  await page.fill("#consult-question", question);
  await page.click("#consult-send");
  await page.click("#consult-save");
  await expect(page.locator("#consult-focus")).toBeVisible();
  const note = await saved();
  await page.click("#consult-focus");
  await expect(page.locator("#focus-phase")).toHaveText("专注中");
  await expect(page.locator("#focus-step-text")).toHaveText(note.nextStep);
  const timer = await page.evaluate(key => localStorage.getItem(key), FOCUS_KEY);
  expect(JSON.parse(timer).noteId).toBe(note.id);
  expect(timer).not.toContain(question);
  expect(timer).not.toContain(note.nextStep);
  await page.click("#focus-stop");
  await expect(page.locator("#focus-step")).toBeHidden();
  expect((await saved()).completed).toBe(false);
  await page.click("#close-focus");
  await page.click("#open-consult");
  await page.click("#consult-focus");
  await expect(page.locator("#focus-phase")).toHaveText("专注中");
  await page.reload();
  await page.click("#open-focus");
  await expect(page.locator("#focus-step-text")).toHaveText(note.nextStep);
  await page.clock.fastForward(25 * 60000);
  await page.click("#focus-step-later");
  await expect(page.locator("#focus-step-status")).toContainText("稍后");
  expect((await saved()).completed).toBe(false);
  await page.click("#close-focus");
  await page.click("#open-consult");
  await page.click("#consult-saved-summary");
  await page.getByRole("button", { name: question, exact: true }).click();
  await page.click("#consult-focus");
  await expect(page.locator("#focus-phase")).toHaveText("专注中");
  await page.clock.fastForward(25 * 60000);
  await expect(page.locator("#focus-step-done")).toBeVisible();
  expect((await saved()).completed).toBe(false);
  await page.click("#focus-step-done");
  await expect(page.locator("#focus-step-status")).toContainText("已标为完成");
  expect((await saved()).completed).toBe(true);
  await page.click("#close-focus");
  await page.click("#open-consult");
  await expect(page.locator("#consult-step-status")).toHaveText("已完成");
  await expect(page.locator("#consult-focus")).toBeHidden();
  expect(submitted).toEqual([new URL("/api/consult", url).href]);
});

test("unreadable notes stay untouched and settings work with the keyboard", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.fulfill({ contentType: "text/css", body: "" }));
  await page.goto(url);
  await page.evaluate(key => localStorage.setItem(key, "{broken"), CONSULT_NOTES_KEY);
  await page.locator("#settings").press("Enter");
  const settings = page.getByRole("dialog", { name: "设置与存档" });
  await expect(settings).toBeVisible();
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 720 });
    expect(await settings.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
  await page.locator("#export-notes").press("Enter");
  await expect(page.locator("#notes-export-status")).toContainText("无法导出");
  expect(await page.evaluate(key => localStorage.getItem(key), CONSULT_NOTES_KEY)).toBe("{broken");
  await page.keyboard.press("Escape");
  await expect(page.locator("#settings")).toBeFocused();
});

test("town saves, separate notes and reset match the privacy notice", async ({ page }) => {
  await page.route("https://fonts.googleapis.com/**", route => route.fulfill({ contentType: "text/css", body: "" }));
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto(url);
  const chat = "测试私聊 7301";
  const question = "测试便签 9408 怎么开始？";
  const stored = key => page.evaluate(name => localStorage.getItem(name), key);
  async function exported(button, filename) {
    const ready = page.waitForEvent("download");
    await page.click(button);
    const download = await ready;
    expect(download.suggestedFilename()).toBe(filename);
    return readJson(await download.createReadStream());
  }

  await page.getByRole("button", { name: /和张三聊聊/ }).click();
  await page.getByLabel("说点什么吧").fill(chat);
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.locator("#messages").getByText(chat, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "结束对话" }).click();
  await page.click("#open-consult");
  await page.fill("#consult-question", question);
  await page.click("#consult-send");
  await page.click("#consult-save");
  await expect(page.locator("#consult-step-status")).toHaveText("待完成");
  await page.click("#close-consult");
  await page.click("#open-focus");
  await page.click("#focus-primary");
  await expect(page.locator("#focus-phase")).toHaveText("专注中");
  await page.click("#close-focus");

  const notes = await stored(CONSULT_NOTES_KEY);
  const timer = await stored(FOCUS_KEY);
  expect(JSON.parse(timer).mode).toBe("focus");
  await page.click("#settings");
  await expect(page.locator("#export-save")).toHaveAccessibleDescription(/私聊.*会诊便签.*番茄钟.*不随存档/);
  await expect(page.locator("#reset")).toHaveAccessibleDescription(/清空.*番茄钟.*保留.*会诊便签/);
  const save = await exported("#export-save", "cyber-town-save.json");
  expect(save.residents.engineer.history).toEqual(expect.arrayContaining([expect.objectContaining({ content: chat })]));
  expect(JSON.stringify(save)).not.toContain(question);
  expect(Object.keys(save).sort()).toEqual(Object.keys(freshState()).sort());
  const separate = await exported("#export-notes", "cyber-town-consult-notes.json");
  expect(separate).toEqual(JSON.parse(notes));
  expect(separate.notes[0].question).toBe(question);
  expect(JSON.stringify(separate)).not.toContain(chat);

  const original = await stored(STORAGE_KEY);
  const dismissed = page.waitForEvent("dialog");
  const click = page.click("#reset");
  const warning = await dismissed;
  const text = warning.message();
  await warning.dismiss();
  await click;
  expect(text).toMatch(/私聊.*番茄钟.*清空.*会诊便签会保留/);
  expect(await stored(STORAGE_KEY)).toBe(original);
  expect(await stored(FOCUS_KEY)).toBe(timer);
  expect(await stored(CONSULT_NOTES_KEY)).toBe(notes);

  page.once("dialog", dialog => dialog.accept());
  await Promise.all([page.waitForEvent("load"), page.click("#reset")]);
  expect(await stored(STORAGE_KEY)).not.toContain(chat);
  expect(await stored(FOCUS_KEY)).toBeNull();
  expect(await stored(CONSULT_NOTES_KEY)).toBe(notes);
  await page.click("#open-consult");
  await page.click("#consult-saved-summary");
  await page.getByRole("button", { name: question, exact: true }).click();
  await page.click("#consult-remove");
  await expect.poll(() => stored(CONSULT_NOTES_KEY)).toBeNull();
  await page.click("#close-consult");
  await page.click("#settings");
  await page.click("#export-notes");
  await expect(page.locator("#notes-export-status")).toContainText("还没有可导出");
});

test("saves a consultation note explicitly and keeps its completion state after reload", async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 390, height: 844 });
  let consultRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === "/api/consult") consultRequests++;
  });
  await page.goto(url);

  const open = page.getByRole("button", { name: "三人会诊", exact: true });
  const list = page.locator("#consult-saved-list");
  const savedSummary = page.locator("#consult-saved-summary");
  const question = "预约表的入口应该放在哪里？";
  const savedQuestion = list.getByRole("button", { name: question, exact: true });
  const stepStatus = page.locator("#consult-step-status");
  const stored = (key) => page.evaluate((name) => localStorage.getItem(name), key);
  const mainSaveBefore = await stored(STORAGE_KEY);

  await open.click();
  await page.getByLabel("你卡在哪一步？").fill(question);
  await page.getByRole("button", { name: "请大家给建议" }).click();
  await expect(page.getByRole("heading", { name: "行动便签" })).toBeVisible();
  const nextStepText = await page.locator("#consult-next-step").textContent();
  expect(await stored(CONSULT_NOTES_KEY)).toBeNull();

  const save = page.getByRole("button", { name: "保存到本机" });
  await expect(save).toBeVisible();
  await save.evaluate((button) => {
    button.click();
    button.click();
  });
  await expect(stepStatus).toHaveText("待完成");
  await savedSummary.click();
  await expect(savedQuestion).toHaveCount(1);

  await page.reload();
  await open.click();
  await savedSummary.click();
  await savedQuestion.click();
  await expect(page.locator("#consult-next-step")).toHaveText(nextStepText);
  await page.getByRole("button", { name: "复制行动便签" }).click();
  const copyStatus = page.locator("#consult-copy-status");
  await expect(copyStatus).toHaveText(/已复制行动便签|已选中便签/);
  const copied = await page.evaluate(() =>
    document.querySelector("#consult-copy-status").textContent.startsWith("已复制")
      ? navigator.clipboard.readText()
      : window.getSelection().toString(),
  );
  expect(copied).toContain(question);
  expect(copied).toContain(nextStepText);
  await page.getByRole("button", { name: "标为已完成" }).click();
  await expect(stepStatus).toHaveText("已完成");

  await page.reload();
  await open.click();
  await savedSummary.click();
  await savedQuestion.click();
  await expect(stepStatus).toHaveText("已完成");
  await page.getByRole("button", { name: "改为待完成" }).click();
  await expect(stepStatus).toHaveText("待完成");
  await page.getByRole("button", { name: "删除本机便签" }).click();
  await expect(savedQuestion).toHaveCount(0);
  expect(await stored(CONSULT_NOTES_KEY)).toBeNull();
  expect(await stored(STORAGE_KEY)).toBe(mainSaveBefore);
  expect(consultRequests).toBe(1);
});
