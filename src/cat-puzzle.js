import { NPCS } from "../lib/world.js";
import { dailyDay } from "./daily.js";
import { drawPaperCat } from "./cat-art.js";

const clues = {
  engineer: "我给它添了六根胡子。左边三根，右边三根，数过了。",
  product: "工牌是我画的。怕挡住胡子，我把挂绳画长了一点。",
  designer: "我画了那条卷尾巴。当时它脸上光溜溜的，一根胡子都没有。",
};
const hints = {
  engineer: "张三画完胡子后，还有人怕把胡子挡住了。再猜猜？",
  designer: "王五画尾巴时，胡子还没出现。再猜猜？",
};
const endings = {
  回车: "张三揉了揉眼睛。“我说怎么老是多出一行。回车，你能从那个键上挪挪吗？”",
  饭团: "李四把午饭摆在它旁边。“老板说第二个饭团半价，我就把你的也买了。”",
  周五: "王五在它旁边贴了张纸条。“今天才周一。谁想见周五，来我桌上。”",
};
const names = Object.keys(endings);

export function normalizePuzzle(value) {
  const asked = NPCS.map((n) => n.id).filter(
    (id) => Array.isArray(value?.asked) && value.asked.includes(id),
  );
  const solved = asked.length === NPCS.length && value?.solved === true;
  const name = solved && names.includes(value.name) ? value.name : null;
  const joinedDay = name && Number.isInteger(value.joinedDay) && Math.abs(value.joinedDay) <= 1e8
    ? value.joinedDay : null;
  return { asked, solved, name, joinedDay };
}

export function advancePuzzle(puzzle, action) {
  if (puzzle.name) return puzzle;
  if (puzzle.solved) {
    if (!names.includes(action.name)) return puzzle;
    return { ...puzzle, name: action.name, joinedDay: dailyDay() };
  }
  if (puzzle.asked.length === NPCS.length)
    return action.guess === "product" ? { ...puzzle, solved: true } : puzzle;
  if (!Object.hasOwn(clues, action.ask) || puzzle.asked.includes(action.ask)) return puzzle;
  return normalizePuzzle({ asked: [...puzzle.asked, action.ask] });
}

export const puzzleMarkup = `
<dialog id="cat-puzzle" aria-labelledby="puzzle-title">
  <div class="section-title">
    <h2 id="puzzle-title">谁把猫画完了？</h2>
    <button type="button" class="quiet" aria-label="关闭谜题" autofocus>关闭 ×</button>
  </div>
  <canvas width="280" height="82" role="img" aria-label="便签上的橘猫翘着尾巴，长着六根胡子，胸前挂着工牌。"></canvas>
  <div class="puzzle-content">
    <p id="puzzle-lead"></p>
    <p id="cat-location"></p>
    <div id="witnesses" aria-live="polite">${NPCS.map(n => `
      <button type="button" data-ask="${n.id}" style="--resident-color:${n.color}">
        <span class="pixel-face" aria-hidden="true"></span>
        <strong>${n.name}</strong><span class="clue"></span>
      </button>`).join("")}
    </div>
    <p id="puzzle-prompt" role="status"></p>
    <div class="puzzle-actions" id="guesses">${NPCS.map(n =>
      `<button type="button" data-guess="${n.id}">${n.name}</button>`).join("")}
    </div>
    <div class="puzzle-actions" id="cat-names">${names.map(name =>
      `<button type="button" data-name="${name}">${name}</button>`).join("")}
    </div>
    <p id="puzzle-notice" role="alert"></p>
  </div>
</dialog>`;

export function setupPuzzle({ read, save, onToggle }) {
  const dialog = document.querySelector("#cat-puzzle");
  const $ = (selector) => dialog.querySelector(selector);
  const prompt = $("#puzzle-prompt");
  const notice = $("#puzzle-notice");
  const wrong = new Set();
  let saving = false;
  function render() {
    if (!dialog.open) return;
    const { asked, solved, name } = read();
    const collected = asked.length === NPCS.length;
    $("#puzzle-title").textContent = name ? `你好，${name}！` : solved ? "还差一个名字" : "谁把猫画完了？";
    drawPaperCat($("canvas"), name);
    $("#puzzle-lead").textContent = name ? endings[name] : solved
      ? "猜对了！王五先画尾巴，张三添了胡子，最后李四才挂上工牌。他把笔递给你。"
      : "昨晚墙上还只有半只猫。今早，尾巴、胡子和工牌都齐了。三人各添了一样，谁画了最后一笔？";
    $("#witnesses").hidden = solved;
    for (const n of NPCS) {
      const row = $(`[data-ask="${n.id}"]`);
      row.disabled = asked.includes(n.id);
      row.querySelector(".clue").textContent = row.disabled ? clues[n.id] : "问问看 ›";
      $(`[data-guess="${n.id}"]`).disabled = wrong.has(n.id);
    }
    $("#guesses").hidden = !collected || solved;
    $("#cat-names").hidden = !solved || !!name;
    prompt.textContent = name ? "王五画尾巴，张三添胡子，李四挂工牌。最后，你给了它名字。"
      : solved ? "给它取个名字，写上工牌吧。"
      : collected ? "最后动笔的人是……" : `已问过 ${asked.length} / ${NPCS.length} 位同事`;
  }
  dialog.addEventListener("click", async (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.matches(".quiet")) return dialog.close();
    if (saving) return;
    const { ask, guess, name } = button.dataset;
    if (guess && hints[guess]) {
      wrong.add(guess);
      button.disabled = true;
      prompt.textContent = hints[guess];
      $("#guesses button:enabled").focus();
      return;
    }
    saving = true;
    try {
      notice.textContent = await save({ ask, guess, name }) ? "" : "本次进度只在当前页面保留，可导出存档备份。";
      if (!dialog.open) return;
      const next = $(".puzzle-content > div:not([hidden]) button:enabled");
      if (read().name) $(".quiet").focus();
      else next?.focus();
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      saving = false;
    }
  });
  dialog.addEventListener("close", onToggle);
  return {
    render,
    open() {
      wrong.clear();
      notice.textContent = "";
      dialog.showModal();
      render();
      onToggle();
    },
  };
}
