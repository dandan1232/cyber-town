import { NPCS } from "../lib/world.js";
import {
  CONSULT_NOTES_KEY,
  normalizeConsultResult,
  readConsultNotes,
  updateConsultNotes,
} from "./consult-notes.js";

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
    <details class="consult-saved" id="consult-saved">
      <summary id="consult-saved-summary">已保存便签</summary>
      <p class="muted" id="consult-saved-empty">还没有保存便签。保存后，可以在这里继续查看。</p>
      <ul id="consult-saved-list" class="consult-saved-list"></ul>
    </details>
    <section id="consult-result" aria-labelledby="consult-result-title" hidden>
      <div class="consult-note" id="consult-note">
        <div class="section-title">
          <h3 id="consult-result-title" tabindex="-1">行动便签</h3>
          <span id="consult-mode"></span>
        </div>
        <p id="consult-result-question"></p>
        <dl id="consult-advice"></dl>
        <p class="consult-next"><strong>下一步</strong><span id="consult-next-step"></span></p>
        <p id="consult-step-status" hidden></p>
      </div>
      <div class="consult-actions consult-note-actions">
        <button type="button" class="quiet" id="consult-copy">复制行动便签</button>
        <button type="button" id="consult-save">保存到本机</button>
        <button type="button" id="consult-focus" hidden>专注做这一步</button>
        <button type="button" id="consult-toggle-complete" hidden>标为已完成</button>
        <button type="button" class="quiet" id="consult-remove" hidden>删除本机便签</button>
        <button type="button" class="quiet" id="consult-return-current" hidden>返回本次便签</button>
      </div>
      <p id="consult-copy-status" role="status"></p>
    </section>
    <p id="consult-saved-status" role="status"></p>
  </div>
</dialog>`;

export function setupConsult({ request, onToggle, canOpen, startFocus }) {
  const dialog = document.querySelector("#consult-dialog");
  const entry = document.querySelector("#open-consult");
  const $ = (selector) => dialog.querySelector(selector);
  const question = $("#consult-question");
  const send = $("#consult-send");
  const status = $("#consult-status");
  const savedStatus = $("#consult-saved-status");
  const savedSummary = $("#consult-saved-summary");
  const save = $("#consult-save");
  const toggle = $("#consult-toggle-complete");
  const focusStep = $("#consult-focus");
  const remove = $("#consult-remove");
  const viewport = window.visualViewport;
  let pending;
  let currentNote;
  let selectedNoteId;
  let savedNotes = [];
  let writingNotes = false;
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
    refreshSavedNotes();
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

  function selectedNote() {
    return savedNotes.find(({ id }) => id === selectedNoteId);
  }

  function showNote(focus = false) {
    const savedNote = selectedNote();
    const note = savedNote ?? currentNote;
    const result = $("#consult-result");
    const advice = $("#consult-advice");
    const prompt = $("#consult-result-question");
    const nextStep = $("#consult-next-step");
    const stepStatus = $("#consult-step-status");
    result.hidden = !note;
    save.hidden = !!savedNote;
    focusStep.hidden = !savedNote || savedNote.completed;
    toggle.hidden = remove.hidden = stepStatus.hidden = !savedNote;
    $("#consult-return-current").hidden = !savedNote || !currentNote;
    advice.replaceChildren();
    if (!note) {
      noteText = "";
      prompt.textContent = nextStep.textContent = stepStatus.textContent = "";
      return;
    }
    const modeLabel = note.mode === "demo" ? "规则演示" : "AI 建议";
    for (const resident of NPCS) {
      const name = document.createElement("dt");
      name.textContent = `${resident.name} · ${resident.role}`;
      const text = document.createElement("dd");
      text.textContent = note.advice[resident.id];
      advice.append(name, text);
    }
    $("#consult-mode").textContent = modeLabel;
    prompt.textContent = note.question;
    nextStep.textContent = note.nextStep;
    stepStatus.textContent = savedNote?.completed ? "已完成" : "待完成";
    toggle.textContent = savedNote?.completed ? "改为待完成" : "标为已完成";
    noteText = [
      `三人会诊 · ${modeLabel}`,
      note.question,
      ...NPCS.map((n) => `${n.name} · ${n.role}\n${note.advice[n.id]}`),
      `下一步\n${note.nextStep}`,
    ].join("\n\n");
    if (focus) {
      $("#consult-copy-status").textContent = "";
      $("#consult-result-title").focus();
    }
  }

  function renderSavedList() {
    const activeId = document.activeElement?.dataset.consultNoteId;
    const list = $("#consult-saved-list");
    let activeButton;
    list.replaceChildren(...savedNotes.map((note) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      const step = document.createElement("span");
      button.className = "quiet";
      button.type = "button";
      button.dataset.consultNoteId = note.id;
      button.textContent = note.question;
      button.onclick = () => {
        selectedNoteId = note.id;
        savedStatus.textContent = "";
        showNote(true);
      };
      step.textContent = note.completed ? "已完成" : "待完成";
      item.append(button, step);
      if (activeId === note.id) activeButton = button;
      return item;
    }));
    $("#consult-saved-empty").hidden = savedNotes.length > 0;
    if (activeId) (activeButton ?? savedSummary).focus({ preventScroll: true });
  }

  function refreshSavedNotes() {
    const wasViewingSaved = !!selectedNoteId;
    try {
      savedNotes = readConsultNotes(localStorage);
    } catch {
      savedStatus.textContent = "暂时无法读取本机便签。";
      return;
    }
    if (!selectedNote()) selectedNoteId = undefined;
    renderSavedList();
    if (wasViewingSaved) {
      if (!selectedNoteId && $("#consult-result").contains(document.activeElement))
        savedSummary.focus({ preventScroll: true });
      showNote();
    }
  }

  addEventListener("storage", (event) => {
    if (dialog.open && (event.key === CONSULT_NOTES_KEY || event.key === null))
      refreshSavedNotes();
  });

  async function changeSavedNotes(update, feedback) {
    if (writingNotes) return false;
    writingNotes = true;
    for (const button of [save, toggle, remove, focusStep]) button.disabled = true;
    try {
      savedNotes = await updateConsultNotes(localStorage, navigator.locks, update);
      renderSavedList();
      savedStatus.textContent = feedback;
      return true;
    } catch (error) {
      savedStatus.textContent = error instanceof DOMException || error instanceof SyntaxError
        ? "暂时无法更改本机便签，仍可以复制行动便签。"
        : error.message;
      return false;
    } finally {
      writingNotes = false;
      for (const button of [save, toggle, remove, focusStep]) button.disabled = false;
    }
  }

  save.onclick = async () => {
    const note = currentNote;
    if (!note || selectedNoteId) return;
    const id = globalThis.crypto?.randomUUID?.();
    if (!id) {
      savedStatus.textContent = "当前浏览器无法安全保存本机便签。";
      return;
    }
    const saved = await changeSavedNotes(
      (notes) => [{ ...note, id, completed: false }, ...notes],
      "已保存到本机。",
    );
    if (!saved || note !== currentNote) return;
    currentNote = undefined;
    if (!selectedNoteId) selectedNoteId = id;
    showNote();
    if (dialog.open && selectedNoteId === id) toggle.focus({ preventScroll: true });
  };

  focusStep.onclick = async () => {
    const note = selectedNote();
    if (!note || note.completed || writingNotes) return;
    focusStep.disabled = true;
    try {
      if (!await startFocus(note.id)) {
        savedStatus.textContent = "请先在番茄钟中结束当前计时，或处理上一轮的便签。";
        return;
      }
      closeConsult();
    } finally {
      focusStep.disabled = false;
    }
  };

  toggle.onclick = async () => {
    const note = selectedNote();
    if (!note) return;
    const completed = !note.completed;
    const saved = await changeSavedNotes((notes) => {
      if (!notes.some(({ id }) => id === note.id)) return notes;
      return notes.map((item) => item.id === note.id ? { ...item, completed } : item);
    }, completed ? "下一步已标为完成。" : "下一步已改为待完成。");
    if (!saved || selectedNoteId !== note.id) return;
    if (!selectedNote()) {
      selectedNoteId = undefined;
      showNote();
      savedStatus.textContent = "便签已在其他页面删除。";
      if (dialog.open) savedSummary.focus();
    } else {
      showNote();
      if (dialog.open) toggle.focus({ preventScroll: true });
    }
  };

  remove.onclick = async () => {
    const note = selectedNote();
    if (!note) return;
    const saved = await changeSavedNotes(
      (notes) => notes.filter(({ id }) => id !== note.id),
      "已删除本机便签。",
    );
    if (!saved || selectedNoteId !== note.id) return;
    selectedNoteId = undefined;
    showNote();
    if (dialog.open) savedSummary.focus();
  };

  $("#consult-return-current").onclick = () => {
    selectedNoteId = undefined;
    savedStatus.textContent = "";
    showNote(true);
  };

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
      const note = normalizeConsultResult(prompt, response);
      if (!note) throw new Error("建议格式不完整，请再试一次。");
      currentNote = note;
      selectedNoteId = undefined;
      savedStatus.textContent = "";
      showNote(true);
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
