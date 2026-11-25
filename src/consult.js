import { NPCS } from "../lib/world.js";

const example = "我做了一个预约网页，长辈找不到入口。今天先改哪里？";

export const consultMarkup = `
<dialog id="consult-dialog" class="consult-dialog" aria-labelledby="consult-title">
  <header class="section-title consult-header">
    <h2 id="consult-title" tabindex="-1">三人会诊</h2>
    <button type="button" class="quiet" id="close-consult" aria-label="关闭三人会诊">关闭 ×</button>
  </header>
  <div class="consult-content">
    <form id="consult-form">
      <label for="consult-question">你卡在哪一步？</label>
      <textarea id="consult-question" rows="3" maxlength="1000" required aria-describedby="consult-privacy" placeholder="说说你在做什么，以及现在卡在哪里"></textarea>
      <p id="consult-privacy" class="muted">AI 模式会把这次填写的问题发给模型。</p>
      <div class="consult-actions">
        <button type="button" class="quiet" id="consult-example">用示例试试</button>
        <button type="submit" id="consult-send">请大家给建议</button>
      </div>
      <p id="consult-status" role="status"></p>
    </form>
    <section id="consult-result" aria-labelledby="consult-result-title" hidden>
      <div class="consult-note" id="consult-note">
        <div class="section-title">
          <h3 id="consult-result-title" tabindex="-1">行动便签</h3>
          <span id="consult-mode"></span>
        </div>
        <p id="consult-result-question"></p>
        <dl id="consult-advice"></dl>
        <p class="consult-next"><strong>下一步</strong><span id="consult-next-step"></span></p>
      </div>
      <div class="consult-actions consult-copy-actions">
        <p id="consult-copy-status" role="status"></p>
        <button type="button" id="consult-copy">复制行动便签</button>
      </div>
    </section>
  </div>
</dialog>`;

export function setupConsult({ request, onToggle, canOpen }) {
  const dialog = document.querySelector("#consult-dialog");
  const entry = document.querySelector("#open-consult");
  const $ = (selector) => dialog.querySelector(selector);
  const question = $("#consult-question");
  const send = $("#consult-send");
  const status = $("#consult-status");
  const viewport = window.visualViewport;
  let pending;
  let noteText = "";

  function updateViewport() {
    if (!dialog.open || !viewport) return;
    dialog.style.setProperty("--consult-top", `${viewport.offsetTop}px`);
    dialog.style.setProperty("--consult-height", `${viewport.height}px`);
  }
  viewport?.addEventListener("scroll", updateViewport);
  viewport?.addEventListener("resize", updateViewport);
  entry.onclick = () => {
    if (!canOpen()) return;
    dialog.showModal();
    updateViewport();
    onToggle();
    $("#consult-title").focus({ preventScroll: true });
  };

  function setWaiting(waiting) {
    question.readOnly = waiting;
    send.disabled = waiting;
    $("#consult-example").disabled = waiting;
  }

  function cancelRequest() {
    if (!pending) return;
    pending.abort();
    pending = null;
    setWaiting(false);
    status.textContent = "已取消，问题仍在输入框里。";
  }
  function closeConsult() {
    cancelRequest();
    dialog.close();
    onToggle();
  }
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeConsult();
  });
  $("#close-consult").onclick = closeConsult;
  $("#consult-example").onclick = () => {
    question.value = example;
    question.focus();
  };

  function showNote(prompt, response) {
    const modeLabel = response.mode === "demo" ? "规则演示" : "AI 建议";
    const advice = $("#consult-advice");
    advice.replaceChildren();
    for (const resident of NPCS) {
      const name = document.createElement("dt");
      name.textContent = `${resident.name} · ${resident.role}`;
      const text = document.createElement("dd");
      text.textContent = response.advice[resident.id];
      advice.append(name, text);
    }
    $("#consult-mode").textContent = modeLabel;
    $("#consult-result-question").textContent = prompt;
    $("#consult-next-step").textContent = response.nextStep;
    $("#consult-copy-status").textContent = "";
    noteText = [
      `三人会诊 · ${modeLabel}`,
      prompt,
      ...NPCS.map((n) => `${n.name} · ${n.role}\n${response.advice[n.id]}`),
      `下一步\n${response.nextStep}`,
    ].join("\n\n");
    $("#consult-result").hidden = false;
    $("#consult-result-title").focus();
  }

  $("#consult-form").onsubmit = async (event) => {
    event.preventDefault();
    if (pending) return;
    const prompt = question.value.trim();
    if (!prompt) {
      status.textContent = "请先写下你的问题。";
      question.focus();
      return;
    }
    const controller = new AbortController();
    pending = controller;
    setWaiting(true);
    status.textContent = "三位同事正在看你的问题…";
    try {
      const response = await request(prompt, controller.signal);
      if (pending !== controller) return;
      if (
        !["demo", "ai"].includes(response?.mode) ||
        typeof response.nextStep !== "string" ||
        !response.nextStep.trim() ||
        NPCS.some(({ id }) =>
          typeof response.advice?.[id] !== "string" || !response.advice[id].trim(),
        )
      )
        throw new Error("建议格式不完整，请再试一次。");
      showNote(prompt, response);
      status.textContent = "行动便签已生成。";
    } catch (error) {
      if (pending !== controller) return;
      status.textContent =
        error.name === "TimeoutError"
          ? "等待时间有点长，问题已保留，可以重试。"
          : error.message || "暂时没能拿到建议，请重试。";
    } finally {
      if (pending === controller) {
        pending = null;
        setWaiting(false);
      }
    }
  };
  $("#consult-copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(noteText);
      $("#consult-copy-status").textContent = "已复制行动便签。";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents($("#consult-note"));
      selection.removeAllRanges();
      selection.addRange(range);
      $("#consult-copy-status").textContent = "已选中便签，可以手动复制。";
    }
  };
}
