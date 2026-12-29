import "./style.css";
import "./avatar.css";
import { exploreMarkup } from "./explore.js";
import "./garden.css";
import "./elevator.css";
import "./group.css";
import "./books.css";
import "./memoir.css";
import { memoirMarkup, setupMemoir } from "./memoir.js";
import "./hello.css";
import { helloMarkup, helloStrip, setupHello } from "./hello.js";
import "./band.css";
import { bandMarkup, setupBand, normalizeBand } from "./band.js";
import "./mystery.css";
import { mysteryMarkup, setupMystery, advanceMystery } from "./mystery.js";
import "./plane.css";
import { setupPlane, planeMarkup, advancePlane, hasPlaneReply } from "./plane.js";
import "./shop.css";
import { setupShop, shopMarkup, shopTarget, shopGuest, canWalkShop, drawShop, SHOP_START, SHOP_EXIT, SHOP_CLERK, SHOP_GUEST } from "./shop.js";
import "./home.css";
import { homeMarkup, setupHome, drawHome, homeTarget, canWalkHome, normalizeHome, HOME_START, HOME_EXIT } from "./home.js";
import "./gifts.css";
import { addBouquet, advanceGifts, setupGifts, giftsMarkup } from "./gifts.js";
import { collectionMarkup, setupCollection } from "./collection.js";
import { achievementsMarkup, earned, isLateShift, setupAchievements } from "./achievements.js";
import { groupMarkup, setupGroup } from "./group.js";
import { elevatorMarkup, setupElevator, secretTarget, canWalkSecret, drawSecretRoom, SECRET_START, SECRET_EXIT } from "./elevator.js";
import { setupGarden, gardenMarkup, advanceGarden, needsRain } from "./garden.js";
import { avatarMarkup, setupAvatar } from "./avatar.js";
import "./coffee.css";
import "./focus.css";
import "./letters.css";
import "./photo.css";
import { setupPhoto, photoMarkup } from "./photo.js";
import { letterFor, lettersMarkup, setupLetters } from "./letters.js";
import { focusMarkup, setupFocus } from "./focus.js";
import { coffeeMarkup, setupCoffee } from "./coffee.js";
import { daylightAt } from "./daylight.js";
import { weatherAt, weatherNames } from "./weather.js";
import { createRoutine } from "./routine.js";
import { roofTarget, ROOF_EXIT, ROOF_START, ROOF_GUEST, ROOF_VIEW, GARDEN } from "./rooftop.js";
import { BROWSER_SAVE_VERSION, NPCS, relationship } from "../lib/world.js";
import {
  identifyMemories,
  memoryLabels,
  MEMORY_LIMITS,
  mergeMemories,
  returnGreeting,
} from "../lib/memory.js";
import { createWorld, nearestSceneTarget, canMove, officeCat, FLOWCHART, NOTICE_WALL, COFFEE, PRINTER, OBSTACLES } from "./world.js";
import { advancePuzzle, puzzleMarkup, setupPuzzle } from "./cat-puzzle.js";
import { catPlayTarget } from "./cat-play.js";
import { consultMarkup, setupConsult } from "./consult.js";
import { readConsultNotes } from "./consult-notes.js";
import { friendshipStories, hasFriendshipStory } from "./friendship.js";
import {
  dailyDay,
  dailyLampFollowUp,
  dailyStory,
  normalizeDailyChoices,
  resolveDailyChoice,
} from "./daily.js";
import {
  freshState,
  readSave,
  mergePuzzleClues,
  updateSave,
  validateState,
  needsSaveMigration,
  STORAGE_KEY,
} from "./storage.js";

document.querySelector("#app").innerHTML = `
<header class="topbar"><a class="brand" href="/" aria-label="赛博小镇首页"><span class="brand-mark">▥</span><span>赛博小镇<small>CYBER TOWN</small></span></a><div class="top-actions"><span id="mode" class="mode">正在连接…</span><button id="access-entry" class="quiet" type="button" aria-haspopup="dialog" hidden>输入访问口令</button><button id="settings" class="quiet">设置与存档</button></div></header>
<main><section class="game-column"><div class="scene-heading">
  <div><span class="eyebrow">一个有记忆的小世界</span><h1>今天，和谁聊聊？</h1><p>走近一点，故事就开始了。</p></div>
  <div class="room-label">
    <span class="live-dot"></span><span id="room-name">共享办公室</span>
    <select id="weather" aria-label="小镇天气">
      <option value="auto">自动</option>
      ${Object.entries(weatherNames).map(([id, name]) => `<option value="${id}">${name}</option>`).join("")}
    </select>
  </div>
</div>
<div class="game-frame">
  <div class="game-chrome">
    <button type="button" class="quiet consult-entry" id="open-consult" aria-haspopup="dialog">三人会诊</button>
    <button type="button" class="quiet consult-entry" id="open-puzzle" aria-haspopup="dialog">便签墙谜题</button>
    <span id="clock"><span id="daylight"></span> <time></time></span>
    <button id="pause" class="quiet" aria-pressed="false">暂停移动</button>
  </div>
  <div class="scene-action"><span id="proximity">探索办公室，走近一位伙伴</span><button id="interact" disabled><span>开始交谈</span> <kbd>E</kbd></button></div>
  ${helloStrip}
  <details class="daily-board" id="daily-board">
    <summary><span class="daily-label">今日小事</span><strong id="daily-title"></strong><span id="daily-status"></span></summary>
    <div class="daily-body">
      <p id="daily-follow-up" class="daily-follow-up" hidden></p>
      <p id="daily-setup"></p>
      <ul id="daily-opinions" class="daily-opinions"></ul>
      <div id="daily-choices" class="daily-choices" role="group" aria-label="你来决定"></div>
      <div id="daily-result" class="daily-result" tabindex="-1" hidden>
        <strong id="daily-result-label"></strong>
        <p id="daily-result-text"></p>
      </div>
    </div>
  </details>
  <canvas id="world" width="840" height="560" tabindex="0" aria-label="办公室游戏场景。使用WASD或方向键移动，靠近后按E交谈或查看物件。也可使用下方方向按钮。右下角的咖啡机可以请同事喝咖啡。"></canvas>
  <div class="town-actions" role="group" aria-label="小镇活动">
    <button type="button" id="change-room">去天台</button>
    <button type="button" id="open-explore" aria-haspopup="dialog">探索</button>
    <button type="button" id="open-photo" aria-haspopup="dialog">合影</button>
    <button type="button" id="open-focus" aria-haspopup="dialog">专注</button>
    <button type="button" id="open-letters" aria-haspopup="dialog">留言<span id="unread" aria-live="polite"></span></button>
  </div>
</div>
<div class="under-scene"><p><kbd>W A S D</kbd> / <kbd>↑ ↓ ← →</kbd> 移动 <span>·</span> <kbd>E</kbd> 交谈或查看 <span>·</span> <kbd>Esc</kbd> 关闭</p><span>进度保存在此浏览器</span></div>
<div class="touch-pad" aria-label="移动控制"><button data-move="ArrowUp" aria-label="向上移动">↑</button><div><button data-move="ArrowLeft" aria-label="向左移动">←</button><button data-move="ArrowDown" aria-label="向下移动">↓</button><button data-move="ArrowRight" aria-label="向右移动">→</button></div></div>
<section class="journal"><div class="section-title"><h2>小镇动态</h2><button id="export-log" class="quiet">导出记录</button></div><div id="logs" role="log" aria-live="polite"></div></section></section>
<aside class="side-panel"><section id="residents-panel"><div class="section-title"><h2>办公室的伙伴</h2><span class="counter">03</span></div><p class="muted">每个人，都有自己的故事。</p><div id="residents"></div><div class="note"><span>小镇贴士</span><p>告诉伙伴你的称呼、兴趣或最近在做的事。下次见面，可以接着聊。</p></div></section>
<section id="conversation" aria-labelledby="chat-name" hidden>
  <div class="section-title"><div><span class="eyebrow">正在交谈</span><h2 id="chat-name" tabindex="-1"></h2></div><button id="close-chat" class="quiet" aria-label="结束对话">结束 ×</button></div>
  <p id="chat-role" class="muted"></p>
  <div class="relationship"><span id="relation-text"></span><progress id="affinity" max="100" value="0"></progress></div>
  <div class="tabs" role="tablist" aria-label="角色信息"><button id="tab-chat" role="tab" aria-selected="true">对话</button><button id="tab-memory" role="tab" aria-selected="false">记忆</button></div>
  <div id="messages" role="log" aria-live="polite">
    <div id="message-history"></div>
    <details id="friendship-story" class="message" hidden><summary></summary><p></p></details>
  </div>
  <div id="memories" hidden>
    <div id="memory-list"></div>
    <form id="memory-editor" hidden>
      <label id="memory-editor-label" for="memory-text"></label>
      <input id="memory-text" type="text" required>
      <div class="memory-actions"><button type="submit">保存更正</button><button class="quiet" id="cancel-memory-edit" type="button">取消</button></div>
    </form>
    <p id="memory-hint" class="muted" hidden>更正或删除后，接下来的聊天会从新消息开始。旧聊天仍可在本机查看。</p>
  </div>
  <form id="chat-form">
    <button id="starter" class="chat-starter" type="button" hidden>你今天在忙什么？</button>
    <label for="message">说点什么吧</label>
    <textarea id="message" placeholder="你好，很高兴认识你！" maxlength="1000" rows="3" aria-describedby="chat-privacy" required></textarea>
    <p id="chat-privacy" class="muted">AI 模式会把当前消息、近期对话和这位伙伴的记忆发给模型。</p>
    <div class="form-footer"><span id="send-status" aria-live="polite">Enter 发送 · Shift + Enter 换行</span><button id="send" type="submit">发送</button></div>
  </form>
</section>
</aside></main><footer><span>CYBER TOWN <span class="muted">/</span> 每一次交谈，都留下点什么。</span><span>慢一点，认识一个新朋友。</span></footer><div id="toast" role="status" hidden></div>
${consultMarkup}
${puzzleMarkup}
${coffeeMarkup}
${focusMarkup}
${lettersMarkup}
${photoMarkup}
${avatarMarkup}
${gardenMarkup}
${elevatorMarkup}
${groupMarkup}
${achievementsMarkup}
${collectionMarkup}
${memoirMarkup}
${helloMarkup}
${bandMarkup}
${mysteryMarkup}
${planeMarkup}
${shopMarkup}
${homeMarkup}
${giftsMarkup}
${exploreMarkup}
<dialog id="sky-dialog" aria-labelledby="sky-heading">
  <div class="section-title">
    <h2 id="sky-heading">望远镜里的小镇</h2>
    <button type="button" class="quiet" aria-label="收起望远镜">关闭 ×</button>
  </div>
  <canvas width="480" height="216" aria-label="天台对面的钟楼与街区"></canvas>
  <p></p>
</dialog>
<dialog id="flowchart-dialog" aria-labelledby="flowchart-title">
  <div class="section-title"><h2 id="flowchart-title">共用桌上的流程图</h2><button id="close-flowchart" type="button" class="quiet" aria-label="关闭流程图">关闭 ×</button></div>
  <figure class="flowchart-paper">
    <figcaption>李四的预约流程草稿</figcaption>
    <ol>
      <li>打开预约页</li>
      <li>找到「我要预约」 <span class="flowchart-mark" aria-hidden="true">？</span></li>
      <li>选一个时段</li>
    </ol>
    <p>李四在第二步旁画了个问号，写着「第一次来的人，会看到这个按钮吗？」</p>
  </figure>
</dialog>
<dialog id="access-dialog" aria-labelledby="access-title">
  <div class="section-title"><h2 id="access-title">访问口令</h2><button id="close-access" type="button" class="quiet" aria-label="关闭访问口令">关闭 ×</button></div>
  <p>输入口令后可以和伙伴交谈，也可以使用三人会诊和同事群聊。</p>
  <form id="access-form">
    <label for="access-key">小镇访问口令</label>
    <input id="access-key" type="password" autocomplete="off" required>
    <div class="form-footer"><span id="access-status" role="status"></span><button id="access-submit" type="submit">解锁</button></div>
  </form>
</dialog>
<dialog id="settings-dialog" aria-labelledby="settings-title">
  <div class="section-title">
    <h2 id="settings-title">设置与存档</h2>
    <button id="close-settings" class="quiet" aria-label="关闭设置">关闭 ×</button>
  </div>
  <section class="setting-row">
    <h3>我的小镇存档</h3>
    <p id="save-scope">含私聊、记忆、公寓合影和游玩进度，请妥善保管。会诊便签、番茄钟和工作日报不随存档导入或导出。</p>
    <button id="export-save" aria-describedby="save-scope">导出存档</button>
    <button id="choose-save" class="quiet" aria-describedby="save-scope">导入存档</button>
    <input id="import-save" type="file" accept="application/json,.json" hidden>
    <p id="import-status" role="status"></p>
  </section>
  <section class="setting-row">
    <h3>本机会诊便签</h3>
    <p id="notes-scope">单独下载已保存的问题、建议、下一步和完成状态。文件仅供查阅。要删除某张便签，请到「三人会诊 → 已保存便签」。</p>
    <button id="export-notes" aria-describedby="notes-scope">单独导出会诊便签</button>
    <p id="notes-export-status" role="status"></p>
  </section>
  <section class="setting-row">
    <h3>重置小镇</h3>
    <p id="reset-scope">清空私聊、记忆、游玩进度、番茄钟和工作日报，保留已保存的会诊便签。导入或重置都会清空本页群聊与草稿，并关闭主动问候。</p>
    <button id="reset" class="danger" aria-describedby="reset-scope">重置此浏览器的小镇</button>
  </section>
</dialog>`;

const $ = (s) => document.querySelector(s);
const mobileChat = matchMedia("(max-width: 740px)");
const viewport = window.visualViewport;
function syncChatViewport() {
  if (!viewport || !document.body.classList.contains("chat-open")) return;
  document.body.style.setProperty("--chat-viewport-top", `${viewport.offsetTop}px`);
  document.body.style.setProperty("--chat-viewport-height", `${viewport.height}px`);
}
viewport?.addEventListener("resize", syncChatViewport);
viewport?.addEventListener("scroll", syncChatViewport);
let currentSave;
let storageProblem = "";
try {
  currentSave = readSave(localStorage);
} catch {
  currentSave = { generation: "unavailable", revision: 0, state: freshState() };
  storageProblem = "存档无法读取。本页可以继续游玩，进度可手动导出。";
}
const player = { ...currentSave.state.player };
const routine = createRoutine(NPCS);
const people = routine.people;
let roof = null;
let room = null, wallPhoto = null;
let focusing = false;
if (!canMove(player.x, player.y)) Object.assign(player, freshState().player);
let state = { ...currentSave.state, player };
let lastPosition = { ...player };
let positionTimer;
let selected = null,
  busy = false,
  paused = false,
  mode = "connecting";
let accessRequired = false;
let accessKey = "";
let accessVerification = null;
let statusPending = false;
const greetedResidents = new Map();
const chatDrafts = new Map();
let greetFromMemory = false;
let editingMemory = null;
let savingMemory = false;
let boardDay;
let choosingDaily = false;
let toastTimer;
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 5000);
}
class SaveConflict extends Error {}

function syncSave(next) {
  const previous = state;
  const replaced = next.generation !== currentSave.generation;
  const contentChanged = replaced || next.revision !== currentSave.revision;
  const dailyChanged =
    JSON.stringify(next.state.dailyChoices) !== JSON.stringify(state.dailyChoices);
  const puzzleChanged =
    JSON.stringify(next.state.catPuzzle) !== JSON.stringify(state.catPuzzle);
  if (replaced) {
    clearTimeout(positionTimer);
    positionTimer = undefined;
    const position = next.state.player;
    Object.assign(
      player,
      canMove(position.x, position.y) ? position : freshState().player,
    );
    lastPosition = { ...player };
    if (selected && !busy) closeChat();
    $("#cat-puzzle").close();
    $("#letters-dialog").close();
    $("#avatar-dialog").close();
    $("#garden-dialog").close();
    $("#plane-dialog").close();
    $("#mystery-dialog").close();
    $("#gifts-dialog").close();
    home.leave();
    $("#shop-dialog").close();
    $("#elevator-dialog").close();
    $("#cinema-dialog").close();
    group.reset();
    memoir.reset();
    hello.reset();
    band.reset();
    $("#achievements-dialog").close();
    $("#collection-dialog").close();
    $("#open-explore").classList.remove("has-new");
    petCount = 0;
  }
  currentSave = next;
  state = { ...next.state, player };
  if (replaced && (room || playing)) changeRoom();
  if (previous.frame !== state.frame) loadFrame();
  home.render();
  world.setAvatar(state.avatar);
  world.setGarden(state.garden);
  garden.render();
  if (contentChanged) {
    achievements.render();
    collection.render();
    gifts.render();
    plane.render();
    mystery.render();
    if (!replaced) {
      const before = earned(previous);
      const badge = earned(state).find(item => !before.includes(item));
      if (badge) {
        $("#open-explore").classList.add("has-new");
        if ($("#toast").hidden && !document.querySelector("dialog[open]"))
          toast("解锁成就 · " + badge[1]);
      }
    }
    renderLogs();
    renderResidents();
    renderChat();
    letters.render(state.residents, dailyDay());
  }
  if (dailyChanged && !contentChanged) renderLogs();
  if (dailyChanged || puzzleChanged) renderDailyBoard();
  if (puzzleChanged) puzzle.render();
}

async function writeProgress(change) {
  let latest = currentSave;
  if (!storageProblem) {
    try {
      const next = await updateSave(localStorage, navigator.locks, (stored) => {
        latest = stored;
        return change(stored);
      });
      syncSave(next);
      return true;
    } catch (error) {
      if (error instanceof SaveConflict) {
        syncSave(latest);
        throw error;
      }
      storageProblem = "浏览器无法自动保存进度，请导出存档备份。";
      toast(storageProblem);
    }
  }
  syncSave(change(latest));
  return false;
}

function updateTown(change) {
  const generation = currentSave.generation;
  return writeProgress((latest) => {
    if (latest.generation !== generation) throw new SaveConflict("存档已更换，请重新操作。");
    const next = change(latest.state);
    if (next === latest.state) return latest;
    return { ...latest, revision: latest.revision + 1, state: next };
  });
}

function savePosition() {
  clearTimeout(positionTimer);
  positionTimer = undefined;
  if (
    storageProblem ||
    (player.x === lastPosition.x && player.y === lastPosition.y)
  )
    return;
  const position = { ...player };
  const generation = currentSave.generation;
  lastPosition = position;
  void writeProgress((latest) =>
    latest.generation === generation
      ? { ...latest, state: { ...latest.state, player: position } }
      : latest,
  );
}

function queuePositionSave() {
  if (
    !positionTimer &&
    !storageProblem &&
    (player.x !== lastPosition.x || player.y !== lastPosition.y)
  ) {
    discover(currentWeather());
    positionTimer = setTimeout(savePosition, 500);
  }
}

let cat = null;
let playing = null;
function renderDailyBoard(day = dailyDay()) {
  if (day !== boardDay) letters.render(state.residents, day);
  if (day !== boardDay) gifts.render();
  boardDay = day;
  const lamp = dailyLampFollowUp(state.dailyChoices, day);
  world.setLamp(lamp?.placement ?? null);
  cat = officeCat(state.catPuzzle, day);
  world.setCat(cat);
  const catHint = cat ? `${cat.name}今天在${cat.place}，点它或走近按 E 摸摸它。` : "";
  $("#cat-location").textContent = catHint;
  $("#open-cat small").textContent = playing ? "回到原来的位置" : cat ? "扮演" + cat.name + "去捣乱" : "先解开便签墙谜题";
  if (playing && !cat) setCatView(false);
  if (lamp?.placement !== "writing-desk" && flowchartDialog.open) flowchartDialog.close();
  scene.setAttribute("aria-label", room ? room.label + "。" + room.hint :
    roof ? `天台。左边的门通往办公室，左侧有花箱，中间有望远镜，${roof.guest.name}在右边等你。` :
    playing ? "橘猫视角。用方向键钻到桌下，按 E 跳上桌，按 Esc 变回自己。" : sceneLabel + (lamp?.description ?? "") + catHint);
  const today = resolveDailyChoice(state.dailyChoices.find((entry) => entry.day === day));
  const previous = resolveDailyChoice(state.dailyChoices.findLast((entry) => entry.day < day));
  const story = today?.story ?? dailyStory(day);
  const choices = $("#daily-choices");
  const wasChoosing = choices.contains(document.activeElement);

  $("#daily-title").textContent = story.title;
  $("#daily-status").textContent = today ? "已参与" : "";
  $("#daily-setup").textContent = story.setup;
  const followUp = $("#daily-follow-up");
  followUp.hidden = !previous;
  if (previous) followUp.textContent = `上次的回音 · ${previous.choice.followUp}`;

  $("#daily-opinions").replaceChildren(...story.opinions.map(({ npcId, text }) => {
    const item = document.createElement("li");
    const name = document.createElement("strong");
    name.textContent = NPCS.find((npc) => npc.id === npcId).name;
    item.append(name, document.createTextNode(text));
    return item;
  }));

  choices.replaceChildren();
  choices.hidden = Boolean(today);
  if (!today) {
    for (const choice of story.choices) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = choice.label;
      button.disabled = choosingDaily;
      button.onclick = () => chooseDaily(day, story, choice);
      choices.append(button);
    }
  }
  const result = $("#daily-result");
  result.hidden = !today;
  if (today) {
    $("#daily-result-label").textContent = `你选了「${today.choice.label}」`;
    $("#daily-result-text").textContent = today.choice.result;
    if (wasChoosing) result.focus();
  }
}

async function chooseDaily(day, story, choice) {
  if (choosingDaily) return;
  choosingDaily = true;
  const generation = currentSave.generation;
  let recordedElsewhere = false;
  try {
    const persisted = await writeProgress((latest) => {
      if (latest.generation !== generation)
        throw new SaveConflict("存档已更新，请重新查看今日小事。");
      if (day !== dailyDay())
        throw new SaveConflict("新的一天开始了，今天有另一件小事。");
      recordedElsewhere = latest.state.dailyChoices.some((entry) => entry.day === day);
      if (recordedElsewhere) return latest;
      return {
        ...latest,
        revision: latest.revision + 1,
        state: {
          ...latest.state,
          dailyChoices: normalizeDailyChoices([
            ...latest.state.dailyChoices,
            { day, storyId: story.id, choiceId: choice.id },
          ]),
          logs: [
            ...latest.state.logs,
            { text: `小事有了结果 · ${story.title} · ${choice.label}`, at: Date.now() },
          ].slice(-100),
        },
      };
    });
    if (recordedElsewhere) toast("今天的选择已经记下了。");
    else if (!persisted) toast("这次选择留在当前页面，可通过导出保存。");
  } catch (error) {
    toast(error.message);
  } finally {
    choosingDaily = false;
    renderDailyBoard();
  }
}

function renderLogs() {
  $("#logs").replaceChildren();
  for (const l of state.logs.slice(-4).reverse()) {
    const row = document.createElement("p");
    const time = document.createElement("time");
    time.textContent = new Date(l.at).toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });
    row.append(time, document.createTextNode(l.text));
    $("#logs").append(row);
  }
  if (!state.logs.length)
    $("#logs").textContent = "你来到了小镇。找到一位伙伴，打个招呼吧。";
}
function renderResidents() {
  $("#residents-panel h2").textContent = room?.label ?? (roof ? "天台上的伙伴" : "办公室的伙伴");
  $("#residents-panel .muted").textContent = room?.intro ?? "每个人，都有自己的故事。";
  $("#residents-panel .note").hidden = !!room;
  if (room) {
    $("#residents-panel .counter").textContent = room.number;
    $("#residents").textContent = room.hint;
    for (const [label, action] of room.buttons?.() ?? []) {
      const button = document.createElement("button");
      button.className = "room-action";
      button.textContent = label;
      button.onclick = action;
      $("#residents").append(button);
    }
    return;
  }
  $("#residents-panel .counter").textContent = roof ? "01" : "03";
  $("#residents").replaceChildren();
  for (const n of roof ? [roof.guest] : people) {
    const r = state.residents[n.id];
    const button = document.createElement("button");
    button.className = "resident";
    button.style.setProperty("--resident-color", n.color || "#86b5ae");
    button.innerHTML =
      '<span class="pixel-face" aria-hidden="true"></span><span class="resident-info"><strong></strong><small></small><span class="resident-relation"></span></span><span class="resident-action">交谈</span>';
    button.querySelector("strong").textContent = n.name;
    button.querySelector("small").textContent = n.role;
    const status = document.createElement("span");
    status.id = "activity-" + n.id;
    status.textContent = " · " + n.activity;
    button.querySelector("small").append(status);
    button.querySelector(".resident-relation").textContent =
      `${relationship(r.affinity)} · ${r.affinity}/100`;
    button.onclick = () => openChat(n);
    $("#residents").append(button);
  }
}
function appendChatMessage(role, text) {
  const message = document.createElement("div");
  message.className = `message ${role}`;
  const label = document.createElement("small");
  label.textContent = role === "user" ? "你" : selected.name;
  const content = document.createElement("p");
  content.textContent = text;
  message.append(label, content);
  $("#message-history").append(message);
}

function renderChat() {
  if (!selected) return;
  const r = state.residents[selected.id];
  $("#chat-name").textContent = selected.name;
  $("#chat-role").textContent = selected.role || selected.profession;
  $("#relation-text").textContent =
    `${relationship(r.affinity)} · 好感度 ${r.affinity}/100`;
  $("#affinity").value = r.affinity;
  $("#message-history").replaceChildren();
  $("#starter").hidden = r.history.length > 0;
  const greeting = greetFromMemory ? hello.greeting(selected.id) || returnGreeting(r.memories) : "";
  if (!r.history.length && !greeting)
    appendChatMessage("assistant", selected.greeting);
  for (const m of r.history) appendChatMessage(m.role, m.content);
  if (greeting) appendChatMessage("assistant", greeting);
  const lamp = greetFromMemory && dailyLampFollowUp(state.dailyChoices);
  if (lamp?.npcId === selected.id) appendChatMessage("assistant", lamp.line);
  const story = hasFriendshipStory(r) ? friendshipStories[selected.id] : null;
  $("#friendship-story").hidden = !story;
  if (story) {
    $("#friendship-story summary").textContent = `${selected.name}的小故事 · ${story.title}`;
    $("#friendship-story p").textContent = story.text;
  }
  $("#messages").scrollTop = $("#messages").scrollHeight;
  renderMemories(r.memories);
}

function renderMemories(memories) {
  const list = $("#memory-list");
  list.replaceChildren();
  for (const memory of memories) {
    const label = memoryLabels[memory.kind];
    const item = document.createElement("article");
    item.className = "memory";
    const title = document.createElement("h3");
    title.textContent = label;
    const text = document.createElement("p");
    text.textContent = memory.text;
    const actions = document.createElement("div");
    actions.className = "memory-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "quiet";
    edit.textContent = "更正";
    edit.setAttribute("aria-label", `更正${label}`);
    edit.onclick = () => openMemoryEditor(memory);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "quiet";
    remove.textContent = "删除";
    remove.setAttribute("aria-label", `删除${label}`);
    remove.onclick = () => forgetMemory(memory);
    actions.append(edit, remove);
    item.append(title, text, actions);
    list.append(item);
  }
  $("#memory-hint").hidden = !memories.length;
  if (!memories.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "还没有共同记忆。可以聊聊你的兴趣，或最近在做的事。";
    list.append(empty);
  }
}

function closeMemoryEditor() {
  editingMemory = null;
  $("#memory-editor").hidden = true;
}

function memorySelection(memory) {
  if (busy || savingMemory || !selected) {
    toast("请等当前操作完成，再修改记忆。");
    return null;
  }
  return { memory, npcId: selected.id, generation: currentSave.generation };
}

function openMemoryEditor(memory) {
  const selection = memorySelection(memory);
  if (!selection) return;
  editingMemory = selection;
  $("#memory-editor-label").textContent = `更正${memoryLabels[memory.kind]}`;
  const input = $("#memory-text");
  input.maxLength = MEMORY_LIMITS[memory.kind];
  input.value = memory.text;
  $("#memory-editor").hidden = false;
  input.focus();
}

function keepHistoryLocally(history) {
  return history.map((message) => ({ ...message, localOnly: true }));
}

async function saveMemory({ memory, npcId, generation }, text) {
  savingMemory = true;
  try {
    const persisted = await writeProgress((latest) => {
      if (latest.generation !== generation)
        throw new SaveConflict("存档已替换，请重新打开记忆。");
      const resident = latest.state.residents[npcId];
      const present = resident.memories.find((item) => item.kind === memory.kind);
      if (present?.at !== memory.at || present?.text !== memory.text)
        throw new SaveConflict("这条记忆已经更新，请重新查看。");
      const memories = resident.memories.filter((item) => item.kind !== memory.kind);
      const nextResident = {
        ...resident,
        history: keepHistoryLocally(resident.history),
        memories: text
          ? mergeMemories(memories, [{ kind: memory.kind, text, at: Date.now() }])
          : memories,
      };
      return {
        ...latest,
        revision: latest.revision + 1,
        state: {
          ...latest.state,
          residents: { ...latest.state.residents, [npcId]: nextResident },
        },
      };
    });
    closeMemoryEditor();
    if (selected && !$("#memories").hidden)
      $("#tab-memory").focus({ preventScroll: true });
    if (persisted) toast(text ? "记忆已更正。" : "记忆已删除。");
  } catch (error) {
    toast(error.message);
  } finally {
    savingMemory = false;
  }
}

function forgetMemory(memory) {
  const selection = memorySelection(memory);
  if (selection && confirm(`删除这位伙伴的${memoryLabels[memory.kind]}记忆？`))
    void saveMemory(selection, "");
}

$("#memory-editor").onsubmit = (event) => {
  event.preventDefault();
  if (!editingMemory || savingMemory) return;
  const text = $("#memory-text").value.trim();
  if (!text) {
    toast("请输入新的记忆内容。");
    return;
  }
  if (text === editingMemory.memory.text) closeMemoryEditor();
  else void saveMemory(editingMemory, text);
};
$("#cancel-memory-edit").onclick = () => {
  closeMemoryEditor();
  $("#tab-memory").focus({ preventScroll: true });
};

const scene = $("#world");
const sceneLabel = scene.getAttribute("aria-label");
const flowchartDialog = $("#flowchart-dialog");
const puzzle = setupPuzzle({
  read: () => state.catPuzzle,
  save(action) {
    const generation = currentSave.generation;
    return writeProgress((latest) => {
      if (latest.generation !== generation) throw new SaveConflict("存档已更换，请重新打开谜题。");
      const catPuzzle = advancePuzzle(latest.state.catPuzzle, action);
      if (catPuzzle === latest.state.catPuzzle) return latest;
      const logs = catPuzzle.name ? [
        ...latest.state.logs,
        { text: `解开了便签墙谜题，给橘猫取名「${catPuzzle.name}」。`, at: Date.now() },
      ].slice(-100) : latest.state.logs;
      return {
        ...latest, revision: latest.revision + 1,
        state: { ...latest.state, catPuzzle, logs },
      };
    });
  },
  onToggle: updateMovement,
});
function openPuzzle() {
  if (selected) return toast("结束交谈后，就可以查看便签墙了。");
  puzzle.open();
}
$("#open-puzzle").onclick = openPuzzle;
function investigate(action) {
  return updateTown(latest => {
    const mystery = advanceMystery(latest.mystery, action);
    return mystery === latest.mystery ? latest : { ...latest, mystery };
  });
}
const mystery = setupMystery({ read: () => state.mystery, save: investigate, onToggle: updateMovement });
const openCoffee = setupCoffee(updateMovement, () => state.avatar);
let petCount = 0, lastPet = 0;
function petCat() {
  if (selected || !cat) return;
  const now = performance.now();
  petCount = now - lastPet <= 5000 ? petCount + 1 : 1;
  lastPet = now;
  if (petCount >= 3) unlock("pet");
  world.pet();
  toast(`${cat.name}蹭了蹭你，${cat.line}`);
}
const world = createWorld(scene, people, player, {
  avatar: state.avatar,
  garden: state.garden,
  onInteract: interactNearby,
  onTalk: openChat,
  onMove: queuePositionSave,
  onTick(dt) { if (!hello.step(dt)) routine.step(dt); },
});
const explore = $("#explore-dialog");
$("#open-explore").onclick = () => {
  if (selected) return toast("结束交谈后，就可以探索小镇了。");
  discover(currentWeather());
  explore.showModal();
  updateMovement();
};
explore.querySelector(".quiet").onclick = () => explore.close();
explore.addEventListener("close", updateMovement);
function shortcut(id, action) {
  $(id).onclick = () => {
    explore.close();
    action();
  };
}
const hello = setupHello({
  people, player, read: () => state.residents, talk: openChat, onToggle: updateMovement,
  ready: () => !document.hidden && !storageProblem && !paused && !selected && !busy &&
    !roof && !room && !playing && !focusing && !document.querySelector("dialog[open]") &&
    (mode === "demo" || mode === "ai") && (!accessRequired || !!accessKey),
  request: (body, signal) => api("hello", { body, signal }),
});
shortcut("#open-hello", hello.open);
const collection = setupCollection({ read: () => state, onToggle: updateMovement });
shortcut("#open-collection", collection.open);
shortcut("#open-mystery", mystery.open);
function remember(field, id) {
  if (state[field].includes(id)) return;
  void updateTown(latest => latest[field].includes(id) ? latest :
    { ...latest, [field]: [...latest[field], id] }).catch(error => toast(error.message));
}
const discover = id => remember("finds", id);
const achievements = setupAchievements({ read: () => state, onToggle: updateMovement });
shortcut("#open-achievements", () => {
  $("#open-explore").classList.remove("has-new");
  achievements.open();
});
const unlock = id => remember("badges", id);
shortcut("#open-avatar", setupAvatar({
  read: () => state.avatar,
  onToggle: updateMovement,
  async save(avatar) {
    try {
      const saved = await updateTown(latest => ({ ...latest, avatar }));
      toast(saved ? "新形象已保存，去拍张合影吧。" : storageProblem);
    } catch (error) {
      toast(error.message);
    }
  },
}));
function rooftopVisit(day, position = { ...ROOF_START }) {
  const visitor = NPCS[((day % NPCS.length) + NPCS.length) % NPCS.length];
  return { day, player: position, guest: { ...visitor, ...ROOF_GUEST, activity: "看风景" } };
}
function setCatView(active) {
  if (active && focusing) return toast("先暂停专注，再来扮演橘猫吧。");
  if (active && !cat) return openPuzzle();
  if (active && (roof || room)) changeRoom();
  if (active) {
    hello.suspend();
    savePosition();
  }
  playing = active ? { ...player, perch: null } : null;
  world.playCat(playing);
  $("#room-name").textContent = playing ? "橘猫视角" : "共享办公室";
  $("#change-room").textContent = playing ? "变回自己" : "去天台";
  $("#open-cat strong").textContent = playing ? "变回自己" : "橘猫视角";
  renderDailyBoard();
  updateSceneStatus();
  scene.focus({ preventScroll: true });
}
shortcut("#open-cat", () => setCatView(!playing));
function changeRoom() {
  if (playing) return setCatView(false);
  if (selected) return toast("请先结束交谈。");
  if (focusing && !roof && !room) return toast("暂停专注后，就能去天台了。");
  visitFloor(roof || room ? "office" : "roof");
}
function visitFloor(floor) {
  if (playing) setCatView(false);
  if (focusing && floor !== "office") return toast("先暂停专注，再出发吧。");
  if (!roof && !room) savePosition();
  hello.suspend();
  room?.leave?.();
  roof = floor === "roof" ? rooftopVisit(dailyDay()) : null;
  if (roof) discover(currentWeather());
  if (roof && ["rain", "storm"].includes(currentWeather())) unlock("rain");
  const dest = rooms[floor];
  room = dest ? { ...dest, id: floor, ...dest.start } : null;
  world.setFloor(roof, room);
  $("#room-name").textContent = room?.label ?? (roof ? "楼顶天台" : "共享办公室");
  $("#change-room").textContent = roof || room ? "回办公室" : "去天台";
  $("#daily-board").hidden = !!(roof || room);
  $("#open-puzzle").hidden = !!(roof || room);
  renderResidents();
  renderDailyBoard();
  updateSceneStatus();
  scene.focus({ preventScroll: true });
}
const elevator = setupElevator({
  read: () => ({ floor: room?.id ?? (roof ? "roof" : "office"), unlocked: state.secretUnlocked }),
  onFloor: visitFloor,
  onToggle: updateMovement,
  onDiscover: () => updateTown(latest => latest.secretUnlocked ? latest : { ...latest, secretUnlocked: true }),
});
shortcut("#open-elevator", () => {
  if (focusing) return toast("先暂停专注，再去乘电梯吧。");
  elevator.open();
});
function loadFrame() {
  wallPhoto = null;
  if (!state.frame) return;
  const image = new Image();
  const src = state.frame;
  image.onload = () => {
    if (state.frame !== src) return;
    wallPhoto = image;
    home.render();
  };
  image.src = src;
}
const homeState = () => ({
  home: state.home, harvested: state.garden.harvested, cat, photo: wallPhoto, weather: currentWeather(),
});
const home = setupHome({
  read: homeState, onToggle: updateMovement,
  save: patch => updateTown(latest => ({ ...latest, home: normalizeHome({ ...latest.home, ...patch }) })),
});
loadFrame();
function shopVisit() {
  const now = new Date();
  return { day: dailyDay(now), phase: daylightAt(now), weather: currentWeather() };
}
const shop = setupShop({ read: shopVisit, onToggle: updateMovement });
const memoir = setupMemoir({ read: () => state, onToggle: updateMovement });
shortcut("#open-memoir", memoir.open);
const rooms = {
  shop: {
    label: "深夜便利店", number: "B1", intro: "欢迎光临！窗边还有空位。",
    hint: "点柜台找小灯选宵夜。夜里来，可能会遇到熟人。",
    start: SHOP_START, walk: canWalkShop,
    target: (x, y) => shopTarget(x, y, shopVisit()),
    draw: (ctx, t, reduced) => drawShop(ctx, shopVisit(), t, reduced),
    inspect: target => target === SHOP_EXIT ? changeRoom() : shop.open(target),
    buttons() {
      const actions = [["找店员小灯", () => shop.open(SHOP_CLERK)]];
      const guest = shopGuest(shopVisit());
      if (guest) actions.push(["和" + guest.name + "打个招呼", () => shop.open(SHOP_GUEST)]);
      return actions;
    },
  },
  secret: {
    label: "星空放映室", number: "1½", intro: "今晚，整座影院只为你放映。",
    hint: "点中间的放映机换一卷胶片，再去右边的取票机翻翻票根。左边的电梯可以回去。",
    buttons: () => [["放映我的人生回忆录", memoir.open]],
    start: SECRET_START, walk: canWalkSecret, target: secretTarget,
    draw: (ctx, t, reduced) => drawSecretRoom(ctx, t, reduced),
    inspect: target => target === SECRET_EXIT ? elevator.open() : elevator.inspect(target),
  },
  home: {
    label: "私人公寓", number: "8F", intro: "欢迎回家。今晚想听一会儿雨吗？",
    hint: "点家具布置房间，点窗户看夜景。左边的门通往办公室。",
    start: HOME_START, walk: canWalkHome, target: homeTarget, leave: home.leave,
    draw: (ctx, t, reduced, phase, weather, photo) =>
      drawHome(ctx, { ...homeState(), weather, phase, cat: photo ? null : cat }, t, reduced),
    inspect: target => target === HOME_EXIT ? changeRoom() : home.open(target),
    buttons: () => [["布置公寓", () => home.open(homeTarget(HOME_START.x, HOME_START.y))]],
  },
};
shortcut("#open-home", () => visitFloor("home"));
shortcut("#open-shop", () => visitFloor("shop"));
const openPhoto = setupPhoto({
  capture: world.capture, onToggle: updateMovement,
  saveFrame: frame => updateTown(latest => ({ ...latest, frame })),
});
$("#photo-dialog a[download]").onclick = () => discover("photo");
$("#open-photo").onclick = () => {
  if (selected) return toast("结束交谈后，就可以拍合影了。");
  openPhoto();
};
$("#change-room").onclick = changeRoom;
function currentWeather() {
  const value = $("#weather").value;
  return value === "auto" ? weatherAt(new Date()) : value;
}
function tendGarden(action) {
  const weather = currentWeather();
  return updateTown(latest => {
    const garden = advanceGarden(latest.garden, action, weather);
    if (garden === latest.garden) return latest;
    const gifts = action.type === "harvest" ? addBouquet(latest.gifts, latest.garden.plant.id) : latest.gifts;
    return { ...latest, garden, gifts };
  });
}
let watering = false;
const garden = setupGarden({
  read: () => ({ garden: state.garden, weather: currentWeather() }),
  save: tendGarden,
  onToggle: updateMovement,
});
function openGarden() {
  if (focusing) return toast("暂停专注后，就能去天台种花了。");
  if (!roof) visitFloor("roof");
  garden.open();
}
shortcut("#open-garden", openGarden);
const plane = setupPlane({
  read: () => ({ plane: state.plane, day: dailyDay(), weather: currentWeather() }),
  onToggle: updateMovement,
  save: action => updateTown(latest => {
    const plane = advancePlane(latest.plane, action, dailyDay(), currentWeather());
    return plane === latest.plane ? latest : { ...latest, plane };
  }),
});
function openPlane() {
  if (focusing) return toast("暂停专注后，就能去天台放纸飞机了。");
  if (!roof) visitFloor("roof");
  plane.open();
}
shortcut("#open-plane", openPlane);
$("#letter-plane").onclick = () => {
  $("#letters-dialog").close();
  openPlane();
};
const gifts = setupGifts({
  read: () => state.gifts,
  onToggle: updateMovement,
  onPlant: openGarden,
  async save(action) {
    let changed = false;
    const persisted = await updateTown(latest => {
      const gifts = advanceGifts(latest.gifts, action, dailyDay());
      changed = gifts !== latest.gifts;
      return changed ? { ...latest, gifts } : latest;
    });
    return { changed, persisted };
  },
});
shortcut("#open-gifts", gifts.open);
const skyDialog = $("#sky-dialog");
skyDialog.querySelector("button").onclick = () => skyDialog.close();
skyDialog.addEventListener("close", updateMovement);
function lookThroughScope() {
  discover("scope");
  const ctx = skyDialog.querySelector("canvas").getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scene, 218, 23, 240, 108, 0, 0, 480, 216);
  skyDialog.querySelector("p").textContent = ({
    清晨: "钟楼顶上的红灯还亮着。第一班电车正穿过楼群，去接第一批上班的人。",
    白天: "钟楼斜对面有家面包店。站在这里看，排队的人只有一粒芝麻那么大。",
    黄昏: "太阳快要落到屋顶后面了。再过一会儿，对面就会一扇窗、一扇窗地亮起来。",
    夜晚: "钟楼边有一扇窗，总在整点熄灯。张三说，那家人睡得比他的定时任务还准。",
  })[daylightAt(new Date()).label];
  skyDialog.showModal();
  updateMovement();
}
function updateMovement() {
  world.setEnabled(!paused && !selected && !document.querySelector("dialog[open]"));
}
function sceneTarget(day) {
  if (playing && Math.hypot(playing.x - PRINTER.x, playing.y - PRINTER.y) < 68) return PRINTER;
  if (playing) return catPlayTarget(playing, OBSTACLES, people);
  if (room) return room.target(room.x, room.y);
  if (roof) return roofTarget(roof);
  const lamp = dailyLampFollowUp(state.dailyChoices, day);
  return nearestSceneTarget(player, people, lamp?.placement === "writing-desk", cat);
}
function interactNearby(target = sceneTarget()) {
  if (selected) return toast("结束当前交谈后，就可以继续探索办公室。");
  if (focusing) return focusTimer.open();
  if (target === PRINTER) {
    mystery.open();
    void investigate({ type: playing ? "paw" : "inspect" }).catch(error => toast(error.message));
    return;
  }
  if (playing) {
    world.catAction(target);
    if (target.desk) unlock("trick");
    if (target.speaker) toast(`${target.speaker.name}说「${target.line}」`);
    else if (!target.drop) toast(`${cat.name}拖长声音，喵——`);
    updateSceneStatus();
    return;
  }
  if (room) {
    if (target?.find) discover(target.find);
    if (target) room.inspect(target);
    return;
  }
  if (target === ROOF_EXIT) return changeRoom();
  if (target === GARDEN) return garden.open();
  if (target === ROOF_VIEW) return lookThroughScope();
  if (target === COFFEE) return openCoffee();
  if (cat && target === cat) return petCat();
  if (target === NOTICE_WALL) return openPuzzle();
  if (target === FLOWCHART) {
    discover("chart");
    flowchartDialog.showModal();
    updateMovement();
  } else openChat(target);
}
$("#close-flowchart").onclick = () => flowchartDialog.close();
flowchartDialog.addEventListener("close", updateMovement);
const band = setupBand({
  read: () => state.band, onToggle: updateMovement,
  save: pattern => updateTown(latest => ({ ...latest, band: normalizeBand(pattern) })),
});
shortcut("#open-band", band.open);
const group = setupGroup({
  request: (body, signal) => api("group", { body, signal }),
  onToggle: updateMovement,
  onRound() {
    if (mode === "offline") void connect();
  },
});
shortcut("#open-group", group.open);
setupConsult({
  request: (question, signal) => api("consult", { body: { question }, signal }),
  async startFocus(id) {
    if (!await focusTimer.startForNote(id)) return false;
    focusTimer.open();
    return true;
  },
  onToggle: updateMovement,
  canOpen: () => {
    if (!selected) return true;
    toast("结束当前交谈后，就可以请三位同事一起出主意。");
    return false;
  },
});
function openChat(n) {
  if (selected || busy) return;
  if (playing) setCatView(false);
  if (focusing) return toast("暂停专注后，就能和同事聊天了。");
  if (!n) {
    toast("再靠近伙伴一点，就可以交谈。");
    return;
  }
  const pos = roof?.player ?? player;
  if (!hello.greeting(n.id) && Math.hypot(n.x - pos.x, n.y - pos.y) >= 82) {
    world.focus(n.id);
    $("#world").focus({ preventScroll: true });
    toast(`先走到${n.name}身边，再${mobileChat.matches ? "点击交谈按钮" : "按 E 或点击交谈"}。`);
    return;
  }
  selected = n;
  hello.hide(n.id);
  $("#friendship-story").open = false;
  $("#message").value = chatDrafts.get(n.id) ?? "";
  const today = new Date().toDateString();
  greetFromMemory = !!hello.greeting(n.id) || greetedResidents.get(n.id) !== today;
  greetedResidents.set(n.id, today);
  world.focus(n.id);
  $("#residents-panel").hidden = true;
  $("#conversation").hidden = false;
  document.body.classList.add("chat-open");
  syncChatViewport();
  showTab(false);
  $("#send-status").textContent = mobileChat.matches
    ? ""
    : "Enter 发送 · Shift + Enter 换行";
  renderChat();
  updateMovement();
  $(mobileChat.matches ? "#chat-name" : "#message").focus({ preventScroll: true });
}
function closeChat() {
  if (!selected) return;
  if (busy) {
    toast("伙伴正在回复，请稍等。");
    return;
  }
  hello.goBack();
  chatDrafts.set(selected.id, $("#message").value);
  selected = null;
  if (roof && focusing) changeRoom();
  closeMemoryEditor();
  world.focus(null);
  $("#conversation").hidden = true;
  document.body.classList.remove("chat-open");
  $("#residents-panel").hidden = false;
  updateMovement();
  $("#world").focus({ preventScroll: true });
}
function showTab(memory) {
  if (!memory) closeMemoryEditor();
  $("#messages").hidden = memory;
  $("#memories").hidden = !memory;
  $("#chat-form").hidden = memory;
  $("#tab-chat").setAttribute("aria-selected", String(!memory));
  $("#tab-memory").setAttribute("aria-selected", String(memory));
}
$("#tab-chat").onclick = () => showTab(false);
$("#tab-memory").onclick = () => showTab(true);
$("#starter").onclick = () => {
  const input = $("#message");
  if (!input.value.trim()) input.value = "你好，你今天在忙什么？";
  input.focus();
};
$("#close-chat").onclick = closeChat;
$("#interact").onclick = () => interactNearby();
$("#pause").onclick = () => {
  paused = !paused;
  $("#pause").textContent = paused ? "继续移动" : "暂停移动";
  $("#pause").setAttribute("aria-pressed", String(paused));
  updateMovement();
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && playing && !document.querySelector("dialog[open]")) setCatView(false);
  if (e.key === "Escape" && !$("#settings-dialog").open && !$("#access-dialog").open && selected)
    closeChat();
});
for (const button of document.querySelectorAll("[data-move]")) {
  button.onpointerdown = (e) => {
    if (selected || paused || focusing) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    world.keys.add(button.dataset.move);
  };
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    button.addEventListener(event, () =>
      world.keys.delete(button.dataset.move),
    );
}
function syncAccessEntry(required) {
  accessRequired = required;
  if (!required) accessKey = "";
  $("#access-entry").hidden = !required || Boolean(accessKey);
}
function openAccessDialog() {
  const dialog = $("#access-dialog");
  if (dialog.open) return;
  $("#access-status").textContent = "";
  dialog.showModal();
  updateMovement();
  $("#access-key").focus();
}
$("#access-entry").onclick = openAccessDialog;
$("#close-access").onclick = () => $("#access-dialog").close();
$("#access-dialog").addEventListener("close", () => {
  accessVerification?.abort();
  $("#access-key").value = "";
  updateMovement();
});
$("#access-form").onsubmit = async (event) => {
  event.preventDefault();
  const key = $("#access-key").value.trim();
  if (!key || accessVerification) return;
  const controller = new AbortController();
  accessVerification = controller;
  $("#access-submit").disabled = true;
  $("#access-status").textContent = "正在验证…";
  try {
    const status = await api("status", { signal: controller.signal, key });
    if (controller.signal.aborted || !$("#access-dialog").open) return;
    accessKey = key;
    displayStatus(status);
    $("#access-dialog").close();
    void refreshAmbient();
  } catch (error) {
    if (!controller.signal.aborted && $("#access-dialog").open) {
      $("#access-status").textContent = error.message;
      $("#access-key").select();
    }
  } finally {
    accessVerification = null;
    $("#access-submit").disabled = false;
  }
};

async function api(path, { body, signal, key = accessKey } = {}) {
  const protectedRequest = path !== "status";
  if (protectedRequest && accessRequired && !key) {
    if (path !== "ambient") openAccessDialog();
    throw new Error("请先输入访问口令。");
  }
  const timeout = AbortSignal.timeout(29000);
  const response = await fetch(`/api/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(key ? { "X-Access-Key": key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
  });
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error("服务接口暂不可用，请稍后重试。");
  }
  if (!response.ok) {
    if (response.status === 401 && protectedRequest && accessKey === key) {
      accessKey = "";
      syncAccessEntry(true);
      if (path !== "ambient") openAccessDialog();
    }
    throw new Error(data.error || "服务暂不可用，请稍后重试。");
  }
  if (mode === "offline" && (path === "chat" || path === "consult"))
    void connect();
  return data;
}
function displayStatus(status) {
  mode = status.mode;
  $("#mode").textContent = mode === "ai"
    ? "AI 对话模式"
    : status.accessRequired ? "演示模式" : "演示模式 · 无需配置";
  $("#mode").title =
    mode === "ai" ? "对话由模型生成" : "规则回复，可体验移动、记忆和好感度";
  syncAccessEntry(Boolean(status.accessRequired));
}
function displayOffline() {
  mode = "offline";
  $("#mode").textContent = "服务未连接";
  $("#mode").title = "连接恢复后会自动更新";
}
async function connect({ announceFailure = false } = {}) {
  if (statusPending) return;
  statusPending = true;
  try {
    displayStatus(await api("status", { key: "" }));
    void refreshAmbient();
  } catch (error) {
    displayOffline();
    if (announceFailure) toast(error.message);
  } finally {
    statusPending = false;
  }
}
async function refreshAmbient() {
  if (accessRequired && !accessKey) return;
  try {
    const data = await api("ambient");
    world.setAmbient(data.dialogues);
  } catch (error) {
    toast(error.message);
  }
}
$("#chat-form").onsubmit = async (e) => {
  e.preventDefault();
  if (!selected || busy || savingMemory) return;
  const message = $("#message").value.trim();
  if (!message) return;
  if (!storageProblem) {
    try {
      syncSave(readSave(localStorage));
    } catch {
      toast("无法读取最新存档，请稍后重试。");
      return;
    }
  }
  if (!selected) {
    toast("存档已替换，请重新打开对话。");
    return;
  }
  const npc = selected,
    r = state.residents[npc.id];
  const correctedKinds = new Set(
    identifyMemories(message, Date.now())
      .filter((update) =>
        r.memories.some((item) => item.kind === update.kind && item.text !== update.text),
      )
      .map((item) => item.kind),
  );
  const generation = currentSave.generation;
  const chatSnapshot = ({ history, memories, affinity }) => JSON.stringify([history, memories, affinity]);
  const residentBeforeSend = chatSnapshot(r);
  const context = r.history.filter(entry => !entry.localOnly);
  const invitation = greetFromMemory && hello.greeting(npc.id);
  if (invitation) context.push({ role: "assistant", content: invitation, at: Date.now() });
  busy = true;
  $("#send").disabled = true;
  $("#message").disabled = true;
  $("#send-status").textContent = `${npc.name}正在想怎么回答…`;
  try {
    const result = await api("chat", {
      body: {
        npcId: npc.id,
        message,
        history: correctedKinds.size
          ? []
          : context.slice(-10),
        memories: r.memories.filter((item) => !correctedKinds.has(item.kind)),
        memoryVersion: 2,
        saveVersion: BROWSER_SAVE_VERSION,
        affinity: r.affinity,
      },
    });
    if (
      typeof result.reply !== "string" ||
      !Number.isFinite(result.affinity) ||
      !Array.isArray(result.memoryUpdates)
    )
      throw new Error("回复格式有误，请重试。");
    const now = Date.now();
    greetFromMemory = false;
    const persisted = await writeProgress((latest) => {
      if (latest.generation !== generation)
        throw new SaveConflict("存档已被替换，本次回复没有加入新存档。");
      const resident = latest.state.residents[npc.id];
      if (chatSnapshot(resident) !== residentBeforeSend)
        throw new SaveConflict("这个角色的对话在其他页面更新了，请重新发送。");
      const updates = mergeMemories(result.memoryUpdates);
      const corrections = new Set(
        updates.filter((item) => correctedKinds.has(item.kind)).map((item) => item.kind),
      );
      const memories = mergeMemories(
        resident.memories.filter((item) => !corrections.has(item.kind)),
        updates,
      );
      const nextResident = {
        ...resident,
        affinity: result.affinity,
        history: [
          ...(corrections.size ? keepHistoryLocally(resident.history) : resident.history),
          { role: "user", content: message, at: now },
          { role: "assistant", content: result.reply, at: now },
        ].slice(-50),
        memories,
      };
      if (hasFriendshipStory(nextResident)) nextResident.storyUnlocked = true;
      return {
        generation,
        revision: latest.revision + 1,
        state: {
          ...latest.state,
          player: roof ? latest.state.player : { ...player },
          residents: { ...latest.state.residents, [npc.id]: nextResident },
          logs: [
            ...latest.state.logs,
            { text: `你和${npc.name}聊了聊 · 好感度 ${result.delta >= 0 ? "+" : ""}${result.delta}（${result.reason}）`, at: now },
          ].slice(-100),
        },
      };
    });
    if (!hasFriendshipStory(r) && hasFriendshipStory(state.residents[npc.id])) {
      $("#friendship-story").open = true;
      $("#messages").scrollTop = $("#messages").scrollHeight;
    }
    lastPosition = { ...player };
    chatDrafts.delete(npc.id);
    $("#message").value = "";
    $("#send-status").textContent =
      !persisted
        ? "回复成功，但进度未保存，请导出存档"
        : result.mode === "demo"
        ? "演示回复 · 进度已保存在本浏览器"
        : "AI 回复 · 进度已保存在本浏览器";
  } catch (error) {
    $("#send-status").textContent = "发送未成功，内容已保留，可再次发送。";
    toast(
      error.name === "TimeoutError"
        ? "回复超时了，请稍后重试。"
        : error.message,
    );
  } finally {
    busy = false;
    $("#send").disabled = false;
    $("#message").disabled = false;
    $("#message").focus();
  }
};
$("#message").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("#chat-form").requestSubmit();
  }
};
$("#settings").onclick = () => {
  if (busy) {
    toast("请等待当前对话完成后打开设置。");
    return;
  }
  $("#notes-export-status").textContent = "";
  $("#import-status").textContent = "";
  $("#settings-dialog").showModal();
  updateMovement();
};
$("#close-settings").onclick = () => $("#settings-dialog").close();
$("#settings-dialog").addEventListener("close", updateMovement);
function download(name, value) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$("#export-save").onclick = () => download("cyber-town-save.json", state);
$("#choose-save").onclick = () => $("#import-save").click();
$("#export-notes").onclick = () => {
  const status = $("#notes-export-status");
  try {
    const notes = readConsultNotes(localStorage);
    if (!notes.length) {
      status.textContent = "还没有可导出的会诊便签，请先在三人会诊中保存。";
      return;
    }
    download("cyber-town-consult-notes.json", { version: 1, notes });
    status.textContent = `已请求下载 ${notes.length} 张便签，请妥善保管文件。`;
  } catch {
    status.textContent = "无法导出本机便签，请检查浏览器存储和下载权限。";
  }
};
$("#export-log").onclick = () =>
  download("cyber-town-journal.json", state.logs);
async function replaceProgress(state, resetFocus = false) {
  await updateSave(
    localStorage,
    navigator.locks,
    () => ({ generation: crypto.randomUUID(), revision: 0, state }),
    { replace: true },
  );
  hello.reset();
  if (resetFocus) focusTimer.reset();
  location.reload();
}
$("#import-save").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 2000000) throw new Error("存档超过2MB，无法导入。");
    const imported = validateState(JSON.parse(await file.text()));
    if (!confirm("导入会替换私聊、记忆和游玩进度，清空本页群聊与草稿，关闭主动问候。已保存的会诊便签、番茄钟和工作日报会保留。确定导入吗？")) return;
    try {
      await replaceProgress(imported);
    } catch {
      throw new Error("浏览器未能保存导入内容，原有进度已保留。");
    }
  } catch (error) {
    $("#import-status").textContent = `导入失败：${error.message}`;
  } finally {
    e.target.value = "";
  }
};
$("#reset").onclick = async () => {
  if (confirm("确定重置小镇吗？私聊、记忆、公寓合影、游玩进度、群聊、草稿、番茄钟和工作日报会清空，主动问候会关闭。已保存的会诊便签会保留，可在「三人会诊」中单独删除。")) {
    try {
      await replaceProgress(freshState(), true);
    } catch {
      toast("重置未成功：浏览器无法写入存档，原有进度已保留。");
    }
  }
};
let lastSky, lastShopGuest;
function updateSceneStatus() {
  const now = new Date();
  const day = dailyDay(now);
  if (roof && roof.day !== day && !selected) {
    roof = rooftopVisit(day, roof.player);
    world.setFloor(roof, null);
    renderResidents();
    renderDailyBoard(day);
  }
  for (const n of roof ? [roof.guest] : people) {
    const status = $("#activity-" + n.id);
    const text = " · " + n.activity;
    if (status && status.textContent !== text) status.textContent = text;
  }
  if (day !== boardDay) renderDailyBoard(day);
  hello.check();
  const target = sceneTarget(day);
  let hint = roof ? "走近同事聊天，或点望远镜看风景。" : "点右下角的咖啡机，请同事喝一杯。";
  let label = roof ? "看风景" : "开始交谈";
  if (selected) {
    hint = `正在与${selected.name}交谈`;
  } else if (focusing) {
    hint = "正在专注，计时结束后一起喝咖啡。";
    label = "查看计时";
  } else if (target === PRINTER) {
    hint = playing ? "纸缝里还有一页！" : "打印机昨晚两点吐出了一张纸。";
    label = playing ? "钻进机底" : "查打印机";
  } else if (room) {
    hint = target?.hint ?? room.intro;
    label = target?.label ?? "查看";
  } else if (playing) {
    hint = target.hint;
    label = target.label;
  } else if (target === ROOF_EXIT) {
    hint = "门后就是办公室。";
    label = "下楼";
  } else if (target === GARDEN) {
    hint = "天台的花箱里，今天长出了什么？";
    label = "照看花箱";
  } else if (target === ROOF_VIEW) {
    hint = "远处的钟楼清晰可见。";
    label = "看风景";
  } else if (target === COFFEE) {
    hint = "咖啡刚刚煮好，想邀请谁？";
    label = "请喝咖啡";
  } else if (cat && target === cat) {
    hint = `${cat.name}${cat.pose === "sleep" ? "正打着小呼噜" : "正朝你摇尾巴"}。`;
    label = `摸摸${cat.name}`;
  } else if (target === NOTICE_WALL) {
    hint = state.catPuzzle.name ? "便签墙上挂着橘猫的工牌。" : "谁把便签墙上的猫画完了？";
    label = "查看便签墙";
  } else if (target === FLOWCHART) {
    hint = "共用桌上有一张手画的流程图。";
    label = "查看流程图";
  } else if (target) {
    hint = !roof && target.id === "engineer" && !state.residents.engineer.history.length
      ? "张三在旁边，正向你打招呼。" : `${target.name}就在身边，打个招呼吧`;
    label = `和${target.name}聊聊`;
  }
  $("#proximity").textContent = hint;
  const action = $("#interact");
  action.disabled = !!selected || (!focusing && !target);
  action.setAttribute("aria-haspopup", focusing || room || [FLOWCHART, NOTICE_WALL, COFFEE, PRINTER, ROOF_VIEW, GARDEN].includes(target) ? "dialog" : "false");
  action.querySelector("span").textContent = label;
  const phase = daylightAt(now);
  const auto = weatherAt(now);
  const weather = $("#weather");
  const forecast = `自动 · ${weatherNames[auto]}`;
  if (weather.options[0].textContent !== forecast) weather.options[0].textContent = forecast;
  const sky = weather.value === "auto" ? auto : weather.value;
  if (lastSky && lastSky !== sky && !document.hidden) discover(sky);
  lastSky = sky;
  world.setDaylight(phase, sky);
  if (room?.id === "home") home.render();
  if (room?.id === "shop") {
    const guest = shopGuest({ day, phase });
    if (guest !== lastShopGuest) {
      lastShopGuest = guest;
      renderResidents();
    }
    shop.render();
  }
  if (!watering && needsRain(state.garden, sky)) {
    watering = true;
    void tendGarden({ type: "rain", plantedAt: state.garden.plant.plantedAt })
      .catch(error => toast(error.message))
      .finally(() => { watering = false; });
  }
  $("#daylight").textContent = phase.label;
  $("#clock time").textContent = now.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
const letters = setupLetters({
  onToggle: updateMovement,
  onCount(count) {
    const reply = hasPlaneReply(state.plane, dailyDay());
    $("#letter-plane").textContent = reply ? "纸飞机有新回信 →" : "天台纸飞机 →";
    $("#open-plane small").textContent = reply ? "有一封新回信" : "借风寄出问候";
    if (reply) {
      count++;
      $("#letters-empty").hidden = true;
    }
    $("#unread").textContent = count ? ` ${count}` : "";
  },
  onRead(id, at) {
    const generation = currentSave.generation;
    return writeProgress((latest) => {
      if (latest.generation !== generation) throw new SaveConflict("存档已更换，请重新查看留言。");
      const { residents } = latest.state;
      const sender = residents[id];
      if (sender.letterReadAt === at || letterFor(id, sender)?.at !== at) return latest;
      return {
        ...latest, revision: latest.revision + 1,
        state: {
          ...latest.state,
          residents: { ...residents, [id]: { ...sender, letterReadAt: at } },
        },
      };
    });
  },
  onFind(id) {
    if (room || (roof && roof.guest.id !== id)) changeRoom();
    openChat(roof?.guest ?? people.find(n => n.id === id));
  },
});
$("#open-letters").onclick = () => {
  if (selected) return toast("结束当前交谈后，就可以收信了。");
  letters.open();
};
const focusTimer = setupFocus({
  onToggle: updateMovement,
  onComplete(at) {
    if (isLateShift(new Date(at))) unlock("night");
  },
  onChange({ active, label, invite }) {
    $("#open-focus").textContent = label;
    $("#open-focus").classList.toggle("timing", active || !!invite);
    if (active !== focusing) {
      focusing = active;
      if (active) {
        hello.suspend();
        for (const id of ["elevator", "cinema", "garden", "sky", "shop", "plane"]) $("#" + id + "-dialog").close();
        if ((roof || playing || room) && !selected) changeRoom();
      }
      world.setWorking(active);
      updateSceneStatus();
    }
    if (invite && !$("#focus-dialog").open) toast(invite);
  },
  onCoffee() {
    if (roof || room || playing) changeRoom();
    openCoffee();
  },
});
$("#open-focus").onclick = () => {
  if (selected) return toast("结束交谈后，就可以打开番茄钟了。");
  focusTimer.open();
};
$("#weather").onchange = updateSceneStatus;
updateSceneStatus();
setInterval(updateSceneStatus, 300);
setInterval(() => {
  if (document.hidden) return;
  if (mode === "offline") void connect();
  else if (mode !== "connecting") void refreshAmbient();
}, 300000);
addEventListener("online", () => void connect());
addEventListener("offline", displayOffline);
addEventListener("storage", (event) => {
  if (storageProblem || (event.key !== STORAGE_KEY && event.key !== null)) return;
  try {
    const stored = readSave(localStorage);
    if (event.newValue) {
      const incoming = JSON.parse(event.newValue);
      const local = currentSave;
      const reconcile = (latest) => mergePuzzleClues(mergePuzzleClues(latest, local), incoming);
      if (reconcile(stored) !== stored) {
        void writeProgress(reconcile);
        return;
      }
    }
    syncSave(stored);
  } catch {
    toast("其他页面的存档无法读取。当前进度可以导出备份。");
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) savePosition();
  else if (mode === "offline") void connect();
});
addEventListener("pagehide", savePosition);
renderResidents();
renderLogs();
void connect({ announceFailure: true });
if (!navigator.locks && !storageProblem)
  storageProblem = "当前浏览器无法自动保存进度，请手动导出存档。";
if (storageProblem) {
  toast(storageProblem);
} else {
  try {
    if (needsSaveMigration(localStorage)) {
      void writeProgress((latest) => ({ ...latest }));
    }
  } catch {
    toast("旧存档无法迁移，请导出存档备份。");
  }
}
