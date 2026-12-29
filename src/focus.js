import { dailyDay } from "./daily.js";
import { createFocusAudio } from "./focus-audio.js";
import { CONSULT_NOTES_KEY, readConsultNotes, updateConsultNotes } from "./consult-notes.js";

export const FOCUS_KEY = "cyber-town:focus:v1";
const focusMs = 25 * 60000, breakMs = 5 * 60000;

// A running timer has a deadline. Paused timers only have a remaining duration.
export function advanceFocus(value, action = "tick", now = Date.now(), noteId) {
  const day = dailyDay(new Date(now));
  const count = value?.day === day && Number.isSafeInteger(value.count) &&
    value.count >= 0 && value.count <= 60 ? value.count : 0;
  const idle = { day, count, mode: "idle", until: 0, remaining: 0 };
  const linked = typeof value?.noteId === "string" && value.noteId.length <= 64 && value.noteId
    ? { noteId: value.noteId } : {};
  let state = idle;
  if (value?.mode === "ready" && count) state = { ...idle, mode: "ready", ...linked };
  if (value?.mode === "focus" || value?.mode === "break") {
    const { mode, until, remaining } = value;
    const duration = mode === "focus" ? focusMs : breakMs;
    if (Number.isSafeInteger(until) && until > 0 && until <= now + duration) {
      if (until <= now) {
        // A tab can wake up long after the session ended, even on a different date.
        if (mode === "break" || dailyDay(new Date(until)) !== day) return idle;
        return { ...idle, mode: "ready", count: Math.min(count + 1, 60), ...linked };
      }
      state = { ...idle, mode, until };
    } else if (until === 0 && Number.isSafeInteger(remaining) && remaining > 0 && remaining <= duration) {
      state = { ...idle, mode, remaining };
    }
  }
  if (state.mode === "focus") state = { ...state, ...linked };
  if (action === "dismiss-note" && state.mode === "ready" && state.noteId === noteId)
    return { ...idle, mode: "ready" };
  if (action === "start" && ["idle", "ready"].includes(state.mode) && !(noteId && state.noteId))
    return { ...idle, mode: "focus", until: now + focusMs, ...(noteId ? { noteId } : {}) };
  if (action === "rest" && state.mode === "ready")
    return { ...idle, mode: "break", until: now + breakMs };
  if (action === "pause" && state.until)
    return { ...state, remaining: state.until - now, until: 0 };
  if (action === "resume" && state.remaining)
    return { ...state, until: now + state.remaining, remaining: 0 };
  if (action === "stop") return idle;
  return state;
}

function formatClock(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

const tomato = `<svg viewBox="0 0 20 18" aria-hidden="true" shape-rendering="crispEdges">
  <path fill="#ba5343" d="M4 4h12v2h2v2h1v6h-2v2h-2v1H5v-1H3v-2H1V8h1V6h2z"/>
  <path fill="#fa8864" d="M4 4h11v1h2v8h-2v2H4v-1H2V7h2z"/>
  <path fill="#8dbc78" d="M4 2h4v1h1V0h3v3h2V2h3v2h-4v2h-2V5H8v1H6V4H4z"/>
  <path fill="#452f2b" d="M6 9h2v2H6zM12 9h2v2h-2zM9 12h2v1H9z"/>
  <path fill="#ffe4b1" d="M4 6h2v2H4zM3 8h1v1H3z"/>
</svg>`;

export const focusMarkup = `
<dialog id="focus-dialog" aria-labelledby="focus-title">
  <div class="section-title">
    <h2 id="focus-title">陪伴番茄钟</h2>
    <button type="button" id="close-focus" class="quiet" aria-label="关闭番茄钟">关闭 ×</button>
  </div>
  <div class="focus-display">
    ${tomato}
    <div>
      <span id="focus-phase" role="status"></span>
      <span id="focus-time" role="timer" aria-label="剩余时间"></span>
    </div>
  </div>
  <progress id="focus-progress" aria-label="本轮进度"></progress>
  <p id="focus-note" aria-live="polite"></p>
  <section id="focus-step" hidden>
    <strong>本轮行动</strong>
    <p id="focus-step-text"></p>
    <div id="focus-step-actions" class="focus-actions" hidden>
      <button type="button" id="focus-step-done">标为已完成</button>
      <button type="button" id="focus-step-later" class="quiet">稍后处理</button>
    </div>
  </section>
  <p id="focus-step-status" role="status"></p>
  <div class="focus-actions">
    <button type="button" id="focus-primary"></button>
    <button type="button" id="focus-stop" class="quiet">提前结束</button>
    <button type="button" id="focus-coffee" hidden>去喝咖啡</button>
    <button type="button" id="focus-again" class="quiet" hidden>再来一轮</button>
  </div>
  <fieldset>
    <legend>环境音<span>仅在专注时播放</span></legend>
    <div class="focus-sounds">${[["", "静音"], ["rain", "雨声"], ["keys", "键盘"], ["coffee", "咖啡机"]]
      .map(([sound, label]) => `<button type="button" data-sound="${sound}" aria-pressed="${!sound}">${label}</button>`).join("")}
    </div>
  </fieldset>
  <details id="focus-report">
    <summary>工作日报<span id="focus-total"></span></summary>
    <div class="focus-paper">
      <strong id="focus-date"></strong>
      <div id="focus-stamps" aria-hidden="true"></div>
      <p id="focus-review"></p>
    </div>
  </details>
  <p id="focus-warning" role="alert"></p>
  <p id="focus-audio-error" role="alert"></p>
</dialog>`;

export function setupFocus({ onToggle, onChange, onCoffee, onComplete }) {
  const dialog = document.querySelector("#focus-dialog");
  const $ = selector => dialog.querySelector(selector);
  const primary = $("#focus-primary");
  let state = advanceFocus();
  let memoryOnly = false;
  let updating = false;
  let reportKey, lastLabel, sound = "", playing = "";
  let stepKey;

  function renderStep() {
    const key = JSON.stringify([state.noteId, state.mode]);
    if (stepKey === key) return;
    stepKey = key;
    const section = $("#focus-step");
    const actions = $("#focus-step-actions");
    const text = $("#focus-step-text");
    section.hidden = !state.noteId;
    actions.hidden = true;
    text.textContent = $("#focus-step-status").textContent = "";
    if (!state.noteId) return;
    // 计时器只保存编号，显示时再从本机读取下一步，避免复制问题和建议。
    try {
      const note = readConsultNotes(localStorage).find(item => item.id === state.noteId);
      text.textContent = note ? note.nextStep : "这张便签已被删除。";
      if (note?.completed) text.textContent += "（已完成）";
      actions.hidden = state.mode !== "ready";
      $("#focus-step-done").hidden = !note || note.completed;
    } catch {
      text.textContent = "无法读取本机便签，请稍后在三人会诊中查看。";
      actions.hidden = state.mode !== "ready";
      $("#focus-step-done").hidden = true;
    }
  }

  function selectSound(next) {
    sound = next;
    for (const button of dialog.querySelectorAll("[data-sound]"))
      button.setAttribute("aria-pressed", String(button.dataset.sound === sound));
    syncAudio();
  }
  const play = createFocusAudio(() => {
    selectSound("");
    $("#focus-audio-error").textContent = "设备暂时无法播放环境音，计时仍会继续。";
  });
  function syncAudio() {
    const next = state.mode === "focus" && state.until ? sound : "";
    if (next !== playing) {
      playing = next;
      void play(next);
    }
  }

  function renderReport() {
    const { count, day } = state;
    const key = `${day}/${count}`;
    if (reportKey === key) return;
    reportKey = key;
    $("#focus-total").textContent = `${count} 轮 · ${count * 25} 分钟`;
    $("#focus-date").textContent = new Date().toLocaleDateString("zh-CN", { month: "long", day: "numeric" });
    $("#focus-stamps").innerHTML = tomato.repeat(count);
    $("#focus-review").textContent = count
      ? `今天专注了 ${count * 25} 分钟。王五在日历上给你盖了 ${count} 颗番茄印章。`
      : "完整专注 25 分钟，就能收下今天的第一颗番茄。";
  }

  function render() {
    const { mode, remaining, until } = state;
    const ready = mode === "ready", rest = mode === "break";
    const active = mode === "focus" && until > 0;
    const duration = rest ? breakMs : focusMs;
    const left = until ? until - Date.now() : mode === "idle" ? duration : remaining;
    const clock = formatClock(left);
    const invite = ready ? "张三说：“咖啡煮好了，过来一起喝一杯吧！”" : "";
    const label = ready ? "专注完成" : remaining ? "已暂停" : active ? clock : rest ? `休 ${clock}` : "专注";
    syncAudio();
    if (lastLabel !== label) {
      lastLabel = label;
      onChange({ active, label, invite });
    }
    if (!dialog.open) return;
    renderReport();
    renderStep();
    $("#focus-time").textContent = clock;
    $("#focus-progress").max = duration;
    $("#focus-progress").value = duration - left;
    const phase = ready ? "本轮完成" : mode === "idle" ? "准备专注" :
      (rest ? "休息" : "专注") + (remaining ? "已暂停" : "中");
    if ($("#focus-phase").textContent === phase) return;
    $("#focus-phase").textContent = phase;
    $("#focus-note").textContent = invite || (remaining ? "计时已暂停，准备好再继续。"
      : rest ? "起身活动一下，给眼睛放个假。"
      : active ? "关掉面板也会继续计时。"
      : "专注 25 分钟，休息 5 分钟。提前结束不计入日报。");
    primary.dataset.action = ready ? "rest" : remaining ? "resume" : until ? "pause" : "start";
    primary.textContent = ready ? "开始休息" : remaining ? "继续" : until ? "暂停" : "开始专注";
    $("#focus-stop").hidden = !until && !remaining;
    $("#focus-coffee").hidden = $("#focus-again").hidden = !ready;
  }

  function fallback() {
    memoryOnly = true;
    $("#focus-warning").textContent = "浏览器无法保存计时，本次进度仅在当前页面保留。";
  }
  function read() {
    if (memoryOnly) return state;
    try {
      return JSON.parse(localStorage.getItem(FOCUS_KEY));
    } catch {
      fallback();
      return state;
    }
  }

  async function change(action, noteId) {
    if (updating) return false;
    updating = true;
    let completedAt;
    const apply = () => {
      const latest = read();
      state = advanceFocus(latest, action, Date.now(), noteId);
      if (latest?.mode === "focus" && state.mode === "ready") completedAt = latest.until;
      if (!memoryOnly) {
        try {
          localStorage.setItem(FOCUS_KEY, JSON.stringify(state));
        } catch {
          fallback();
        }
      }
    };
    try {
      if (navigator.locks && !memoryOnly) await navigator.locks.request(FOCUS_KEY, apply);
      else apply();
    } catch {
      fallback();
      apply();
    } finally {
      updating = false;
    }
    render();
    if (completedAt) onComplete(completedAt);
    return true;
  }

  function sync() {
    const raw = read();
    state = advanceFocus(raw);
    render();
    if (raw?.until && raw.until <= Date.now()) void change("tick");
  }
  function tick() {
    if (state.until && Date.now() >= state.until) void change("tick");
    else if (state.day !== dailyDay()) sync();
    else if (state.until) render();
  }

  primary.onclick = () => change(primary.dataset.action);
  async function finishStep(done) {
    const id = state.noteId;
    if (state.mode !== "ready" || !id) return;
    const buttons = $("#focus-step-actions").querySelectorAll("button");
    buttons.forEach(button => { button.disabled = true; });
    try {
      if (done) {
        await updateConsultNotes(localStorage, navigator.locks, notes => {
          if (!notes.some(note => note.id === id)) throw new Error("便签已删除");
          return notes.map(note => note.id === id ? { ...note, completed: true } : note);
        });
      }
      await change("dismiss-note", id);
      $("#focus-step-status").textContent = done ? "便签已标为完成。" : "稍后可在三人会诊中查看便签。";
      primary.focus();
    } catch {
      $("#focus-step-status").textContent = "未能更新便签，请在三人会诊中确认。";
    } finally {
      buttons.forEach(button => { button.disabled = false; });
    }
  }
  $("#focus-step-done").onclick = () => finishStep(true);
  $("#focus-step-later").onclick = () => finishStep(false);
  $("#focus-again").onclick = () => change("start");
  $("#focus-stop").onclick = () => change("stop");
  $("#focus-coffee").onclick = async () => {
    await change("rest");
    dialog.close();
    onCoffee();
  };
  for (const button of dialog.querySelectorAll("[data-sound]")) {
    button.onclick = () => {
      $("#focus-audio-error").textContent = "";
      selectSound(button.dataset.sound);
    };
  }
  $("#close-focus").onclick = () => dialog.close();
  dialog.addEventListener("close", onToggle);
  addEventListener("storage", event => {
    if (event.key === CONSULT_NOTES_KEY || event.key === null) {
      stepKey = undefined;
      if (dialog.open) renderStep();
    }
    if (!memoryOnly && (event.key === FOCUS_KEY || event.key === null)) sync();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) sync();
  });
  setInterval(tick, 1000);
  sync();
  return {
    async startForNote(id) {
      return await change("start", id) && state.mode === "focus" && state.noteId === id;
    },
    open() {
      stepKey = undefined;
      dialog.showModal();
      sync();
      onToggle();
    },
    reset() {
      state = advanceFocus();
      selectSound("");
      try {
        localStorage.removeItem(FOCUS_KEY);
      } catch {
        fallback();
      }
      render();
    },
  };
}
