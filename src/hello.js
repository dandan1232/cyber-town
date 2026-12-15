import { dailyDay } from "./daily.js";
import { NPCS } from "../lib/world.js";
import { canMove } from "./world.js";

// Consent belongs to this browser, never to an imported town.
const key = "cyber-town:hello:v1";

export function visitTopic(residents, day) {
  let choice;
  for (const { id } of NPCS) {
    for (const { kind, text, at } of residents[id].memories) {
      if (!["interest", "topic"].includes(kind) || dailyDay(new Date(at)) >= day) continue;
      if (!choice || at > choice.at) choice = { npcId: id, at, memory: { kind, text } };
    }
  }
  return choice;
}

// Walk the same aisles as the player, then retrace the route back to the desk.
export function visitPath(npc, player) {
  const start = { x: npc.x, y: npc.y };
  const queue = [start];
  const seen = new Set([start.x + "," + start.y]);
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    if (Math.hypot(point.x - player.x, point.y - player.y) <= 64) {
      const path = [];
      for (let p = point; p; p = p.prev) path.push({ x:p.x, y:p.y });
      return path.reverse();
    }
    for (const [dx, dy] of [[16,0],[-16,0],[0,16],[0,-16]]) {
      const x = point.x + dx, y = point.y + dy;
      const id = x + "," + y;
      if (seen.has(id) || !canMove(x, y)) continue;
      seen.add(id);
      queue.push({ x, y, prev: point });
    }
  }
  return [];
}

export const helloMarkup = `
<dialog id="hello-dialog" aria-labelledby="hello-title">
  <div class="section-title"><h2 id="hello-title">同事主动问候</h2><button class="quiet" type="button">关闭 ×</button></div>
  <p>开启后，回到办公室时，一位同事会走过来，问问以前聊过的事。你可以接话，也可以稍后再聊。</p>
  <p class="muted">本浏览器每天最多主动请求一次。AI 模式只发送同事编号和一条往日的兴趣或待续话题给模型，不发送私聊记录。演示模式使用固定句式。</p>
  <button type="button" id="hello-switch" role="switch" aria-checked="false">开启主动问候</button>
  <p id="hello-status" role="status"></p>
</dialog>`;
export const helloStrip = `
<div id="hello-strip" hidden>
  <div role="status"><strong></strong><span></span></div>
  <button id="hello-answer" type="button">接话</button>
  <button id="hello-pass" class="quiet" type="button">先忙啦</button>
</div>`;

function preferences() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    return { enabled: data?.enabled === true, day: Number.isInteger(data?.day) ? data.day : null };
  } catch { return { enabled: false, day: null }; }
}

export function setupHello({ people, player, read, ready, talk, request, onToggle }) {
  const dialog = document.querySelector("#hello-dialog");
  const toggle = document.querySelector("#hello-switch");
  const status = document.querySelector("#hello-status");
  const strip = document.querySelector("#hello-strip");
  let prefs = preferences(), pending, visit, paused = false;
  const today = () => visitTopic(read(), dailyDay());
  function render() {
    const done = prefs.day === dailyDay();
    document.querySelector("#open-hello small").textContent = !prefs.enabled ? "未开启" : done ? "今天已问候" : "每天一次";
    toggle.setAttribute("aria-checked", String(prefs.enabled));
    toggle.textContent = prefs.enabled ? "关闭主动问候" : "开启主动问候";
    status.textContent = !navigator.locks ? "当前浏览器不支持跨页面同步，无法开启。" :
      !prefs.enabled ? "当前已关闭。设置只在此浏览器生效。" :
      done ? "今天的问候已安排，明天再见。" :
      !today() ? "和同事说说你的兴趣或在做的事，明天再来看看。" :
      "已有可聊的话题。解锁后，回办公室等一会儿吧。";
    toggle.disabled = !navigator.locks;
  }
  function restore() {
    if (visit) Object.assign(visit.npc, visit.original);
    visit = null;
    strip.hidden = true;
  }
  // A change of scene should not consume an unanswered invitation or make a second request.
  function suspend() {
    if (!visit) return;
    const { npc, topic, day, result, returning, answered } = visit;
    restore();
    if (!returning && !answered) visit = { npc, topic, day, result, elapsed: 0 };
  }
  function cancel() {
    pending?.abort();
    pending = null;
    restore();
  }
  function goBack() {
    if (!visit?.path || visit.returning) return;
    strip.hidden = true;
    visit.returning = true;
    visit.npc.line = visit.original.line;
    visit.npc.activity = "回工位";
    visit.path = visit.path.slice(0, visit.index).reverse();
    visit.index = 0;
  }
  function valid(topic) {
    const choice = today();
    return choice?.npcId === topic.npcId && choice.at === topic.at &&
      choice.memory.kind === topic.memory.kind && choice.memory.text === topic.memory.text;
  }
  async function invite(topic, day) {
    const controller = new AbortController();
    pending = controller;
    try {
      const claimed = await navigator.locks.request(key, () => {
        prefs = preferences();
        if (!prefs.enabled || prefs.day === day || controller.signal.aborted || !ready() || !valid(topic)) return false;
        localStorage.setItem(key, JSON.stringify({ ...prefs, day }));
        prefs.day = day;
        return true;
      });
      render();
      if (!claimed || controller.signal.aborted) return;
      let result;
      try {
        result = await request({ npcId: topic.npcId, memory: topic.memory }, controller.signal);
      } catch {
        result = { mode: "local", greeting: "上次聊到的「" + topic.memory.text + "」，后来怎么样了？" };
      }
      if (controller.signal.aborted || day !== dailyDay() || !valid(topic) || !prefs.enabled) return;
      const npc = people.find(n => n.id === topic.npcId);
      visit = { npc, topic, day, result, elapsed:0 };
    } catch {
      paused = true;
      status.textContent = "无法保存今天的问候次数，本页已暂停主动问候。";
    } finally {
      if (pending === controller) pending = null;
    }
  }
  function check() {
    if (!prefs.enabled || paused || !navigator.locks || pending) return;
    const day = dailyDay();
    if (visit) {
      if (visit.day !== day || !valid(visit.topic)) return restore();
      if (!visit.path && ready()) {
        const { npc } = visit;
        const path = visitPath(npc, player);
        if (!path.length) return restore();
        const { x, y, activity, line } = npc;
        Object.assign(visit, { path, original: { x, y, activity, line }, index: 1 });
        npc.activity = "来打招呼";
      }
    } else if (prefs.day !== day && ready()) {
      const topic = today();
      if (topic) void invite(topic, day);
    }
  }
  function step(dt) {
    if (!visit?.path) return false;
    const { npc, path, index, result } = visit;
    const point = path[index];
    if (point) {
      const dx = point.x - npc.x, dy = point.y - npc.y;
      const length = Math.hypot(dx, dy);
      const speed = Math.min(dt, 0.1) * 126;
      if (length <= speed) { Object.assign(npc, point); visit.index++; }
      else { npc.x += speed * dx / length; npc.y += speed * dy / length; }
    } else if (visit.returning) restore();
    else {
      if (strip.hidden) {
        visit.shown = true;
        npc.line = result.greeting;
        strip.querySelector("strong").textContent = npc.name + " · " +
          (result.mode === "ai" ? "AI 问候" : "本地问候");
        strip.querySelector("span").textContent = result.greeting;
        strip.hidden = false;
      }
      visit.elapsed += dt;
      if (visit.elapsed > 45) goBack();
    }
    return true;
  }
  document.querySelector("#hello-answer").onclick = () => { if (visit) talk(visit.npc); };
  document.querySelector("#hello-pass").onclick = goBack;
  toggle.onclick = async () => {
    toggle.disabled = true;
    const enabled = !prefs.enabled;
    try {
      await navigator.locks.request(key, () => {
        const next = { ...preferences(), enabled };
        localStorage.setItem(key, JSON.stringify(next));
        prefs = next;
      });
      if (!enabled) cancel();
      paused = false;
      render();
    } catch {
      toggle.disabled = false;
      status.textContent = "浏览器无法保存设置。";
    }
  };
  dialog.querySelector(".quiet").onclick = () => dialog.close();
  dialog.addEventListener("close", onToggle);
  addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    prefs = preferences();
    if (!prefs.enabled) cancel();
    render();
  });
  render();
  return {
    check, step, suspend, goBack,
    greeting(id) {
      return visit?.npc.id === id && visit.shown && !visit.returning && valid(visit.topic)
        ? visit.result.greeting : "";
    },
    hide(id) {
      if (visit?.npc.id !== id || !visit.shown) return suspend();
      visit.answered = true;
      strip.hidden = true;
    },
    reset() {
      dialog.close();
      cancel();
      prefs = { ...preferences(), enabled: false };
      try { localStorage.setItem(key, JSON.stringify(prefs)); } catch { /* Session disabled. */ }
      render();
    },
    open() { render(); dialog.showModal(); onToggle(); },
  };
}
