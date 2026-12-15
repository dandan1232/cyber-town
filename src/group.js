import { NPCS } from "../lib/world.js";

const example = "今天的下午茶，大家想喝点什么？";
const hint = "Enter 发送 · Shift + Enter 换行";

export const groupMarkup = `
<dialog id="group-dialog" aria-labelledby="group-title">
  <header class="section-title">
    <h2 id="group-title" tabindex="-1" autofocus>同事群聊</h2>
    <span id="group-mode"></span>
    <button type="button" class="quiet" id="close-group" aria-label="关闭同事群聊">关闭 ×</button>
  </header>
  <div id="group-welcome">
    <div class="group-members">
      ${NPCS.map(({ color, name, role }) => `
        <div style="--resident-color:${color}">
          <span class="pixel-face" aria-hidden="true"></span>
          <strong>${name}</strong>
          <small>${role}</small>
        </div>`).join("")}
    </div>
    <p>发一句话，听听大家怎么接。</p>
    <button id="group-example" type="button" class="chat-starter">试试这句 · ${example}</button>
  </div>
  <div id="group-log" role="log" aria-label="群聊消息记录" tabindex="0" hidden></div>
  <form id="group-form">
    <p id="group-privacy" class="muted">群聊仅在本页保留，刷新即清空。AI 模式只向模型发送本条消息和最近 3 轮群聊，不带入私聊、记忆、好感度或玩家名。</p>
    <textarea id="group-message" maxlength="1000" rows="2" required aria-label="群聊消息" aria-describedby="group-privacy" placeholder="和大家聊聊…" autocomplete="off"></textarea>
    <div class="form-footer">
      <span id="group-status" role="status">${hint}</span>
      <button id="group-cancel" type="button" hidden>取消</button>
      <button id="group-send" type="submit">发送</button>
    </div>
  </form>
</dialog>`;

function bubble(content, npc) {
  const row = document.createElement("div");
  row.className = npc ? "message" : "message user";
  row.dataset.speaker = npc?.id ?? "user";
  const label = document.createElement("small");
  label.textContent = npc ? `${npc.name} · ${npc.role}` : "我";
  if (npc) label.style.color = npc.color;
  const text = document.createElement("p");
  text.textContent = content;
  row.append(label, text);
  return row;
}

export function setupGroup({ request, onToggle, onRound }) {
  const dialog = document.querySelector("#group-dialog");
  const $ = (selector) => dialog.querySelector(selector);
  const input = $("#group-message");
  const log = $("#group-log");
  const welcome = $("#group-welcome");
  const status = $("#group-status");
  const send = $("#group-send");
  const cancel = $("#group-cancel");
  const starter = $("#group-example");
  const viewport = window.visualViewport;
  let pending;
  let history = [];

  function updateViewport() {
    if (!dialog.open || !viewport) return;
    dialog.style.setProperty("--group-top", `${viewport.offsetTop}px`);
    dialog.style.setProperty("--group-height", `${viewport.height}px`);
  }
  viewport?.addEventListener("scroll", updateViewport);
  viewport?.addEventListener("resize", updateViewport);

  function setWaiting(waiting) {
    const focused = document.activeElement;
    input.readOnly = send.hidden = waiting;
    starter.disabled = waiting || !!input.value.trim();
    cancel.hidden = !waiting;
    if (focused === send || focused === cancel)
      (waiting ? cancel : send).focus({ preventScroll: true });
  }
  function cancelRequest() {
    if (!pending) return;
    pending.abort();
    pending = null;
    setWaiting(false);
    status.textContent = "已取消，消息仍在输入框里。";
  }
  function close() {
    cancelRequest();
    if (dialog.open) {
      dialog.close();
      onToggle();
    }
  }
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  $("#close-group").onclick = close;
  cancel.onclick = () => {
    cancelRequest();
    input.focus();
  };
  starter.onclick = () => {
    if (!input.value.trim()) input.value = example;
    starter.disabled = true;
    input.focus();
  };
  input.oninput = () => {
    starter.disabled = !!input.value.trim();
    send.textContent = "发送";
    if (status.textContent !== hint) status.textContent = hint;
  };
  input.onkeydown = (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $("#group-form").requestSubmit();
    }
  };

  $("#group-form").onsubmit = async (event) => {
    event.preventDefault();
    if (pending) return;
    const message = input.value.trim();
    if (!message) {
      status.textContent = "请先写一条消息。";
      input.focus();
      return;
    }
    const controller = new AbortController();
    pending = controller;
    setWaiting(true);
    status.textContent = "三位同事正在回复…";
    try {
      const result = await request({ message, history }, controller.signal);
      if (pending !== controller) return;
      if (!["demo", "ai"].includes(result?.mode))
        throw new Error("无法识别群聊模式，请重试。");
      const replies = {};
      for (const { id } of NPCS) {
        const reply = result.replies?.[id];
        if (typeof reply !== "string" || !reply.trim() || reply.length > 240)
          throw new Error("群聊回复不完整，请重试。");
        replies[id] = reply.trim();
      }
      history = [...history, { message, replies }].slice(-3);
      welcome.hidden = true;
      log.hidden = false;
      const lines = NPCS.map((npc) => bubble(replies[npc.id], npc));
      log.append(bubble(message), ...lines);
      // On small screens start with the first new speaker, even for long replies.
      log.scrollTop = lines[0].offsetTop - 8;
      $("#group-mode").textContent = result.mode === "ai" ? "AI 回复" : "规则演示";
      input.value = "";
      send.textContent = "发送";
      status.textContent = hint;
    } catch (error) {
      if (pending !== controller) return;
      status.textContent = error.name === "TimeoutError"
        ? "等待时间有点长，消息已保留。"
        : error.message || "发送失败，消息已保留。";
      send.textContent = "重试";
      return;
    } finally {
      if (pending === controller) {
        pending = null;
        setWaiting(false);
      }
    }
    onRound();
  };

  return {
    open() {
      if (dialog.open) return;
      dialog.showModal();
      updateViewport();
      onToggle();
    },
    reset() {
      close();
      history = [];
      log.replaceChildren();
      log.hidden = true;
      welcome.hidden = false;
      $("#group-mode").textContent = input.value = "";
      starter.disabled = false;
      send.textContent = "发送";
      status.textContent = hint;
    },
  };
}
