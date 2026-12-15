import { NPCS } from "../lib/world.js";
import { drawOfficeCat } from "./cat-art.js";

// The first characters form a second message when read in desk order.
const statements = {
  engineer: "走之前我查过队列。那份文件有两页，设了凌晨两点打印，按时开机就行。",
  product: "楼道里有十七颗纸星星。最后一颗是我贴的，就在天台门口。",
  designer: "梯子还在墙边，借来挂灯的。对了，我做的领路员工牌，上面怎么全是牙印？",
};

const routes = {
  stairs: {
    choice: "沿着纸星星走楼梯",
    title: "第十八颗星",
    text: "每一颗星背后，都写着一件你随手帮过的小忙。推开天台的门，三个人把最后一颗星交给你。上面只有一句话，「总是最后走的那位，今天我们陪你一起下班。」",
  },
  lift: {
    choice: "坐电梯先去天台",
    title: "提前到场的主角",
    text: "你从电梯里出来时，三位同事正背对着你，紧张地盯着楼梯口。你轻轻喊了声「惊喜！」王五吓得把彩带撒了自己一头。原来那张纸是请柬，大家想让你沿路拆开星星里的感谢信。",
  },
  cat: {
    choice: "把第二页交给领路员",
    title: "猫爪签收",
    text: "橘猫闻了闻纸，绕过电梯，叼回一颗被风吹落的星星。上面写着「谢谢你每天给我留一盏灯」。你和它一起走完十七级星光，天台上早就摆好了四碗面和一小碟鱼干。",
  },
};
const ids = NPCS.map(n => n.id);
const routeIds = Object.keys(routes);
function known(raw, allowed) {
  return allowed.filter(id => Array.isArray(raw) && raw.includes(id));
}

export function normalizeMystery(raw) {
  const paw = raw?.paw === true;
  const inspected = paw || raw?.inspected === true;
  const asked = inspected ? known(raw?.asked, ids) : [];
  const ending = asked.length === ids.length && routeIds.includes(raw?.ending) &&
    (raw.ending !== "cat" || paw) ? raw.ending : null;
  const endings = known(raw?.endings, routeIds);
  if (ending && !endings.includes(ending)) endings.push(ending);
  return { inspected, paw, asked, ending, endings };
}

export function advanceMystery(current, action) {
  if (current.ending) {
    if (action?.type === "replay") return normalizeMystery({ endings: current.endings });
    return current;
  }
  if (action?.type === "inspect" && !current.inspected) return { ...current, inspected: true };
  if (action?.type === "paw" && !current.paw) return { ...current, inspected: true, paw: true };
  if (!current.inspected) return current;
  if (action?.type === "ask" && ids.includes(action.id) && !current.asked.includes(action.id))
    return normalizeMystery({ ...current, asked: [...current.asked, action.id] });
  if (action?.type === "end" && current.asked.length === ids.length && routeIds.includes(action.id) &&
      (action.id !== "cat" || current.paw))
    return normalizeMystery({ ...current, ending: action.id });
  return current;
}

export const mysteryMarkup = `
<dialog id="mystery-dialog" aria-labelledby="mystery-title">
  <div class="section-title">
    <h2 id="mystery-title">凌晨两点的打印机</h2>
    <button id="close-mystery" type="button" class="quiet" aria-label="合上调查簿">关闭 ×</button>
  </div>
  <canvas width="240" height="64" aria-hidden="true"></canvas>
  <div class="mystery-pages">
    <div id="mystery-case">
      <p id="mystery-lead">凌晨两点，办公室空无一人。打印机突然亮了，吐出一张纸。</p>
      <blockquote>明天，别坐电梯。</blockquote>
      <button type="button" id="mystery-inspect">检查出纸槽</button>
      <div id="mystery-notes" hidden>
        <p>页脚印着「1 / 2」。第二页不见了，出纸槽里夹着一根橘色的毛。</p>
        <p id="mystery-paw" hidden>你钻到机器底下，找到了第二页。「领路员请在楼梯口等最后下班的人。报酬，鱼干一碟。」落款是一枚小爪印。</p>
        <strong id="mystery-progress" role="status"></strong>
        ${NPCS.map(({ id, name }) => `
          <button type="button" data-witness="${id}">
            <strong>${name}</strong><span>问问看 ›</span>
          </button>`).join("")}
        <div id="mystery-routes" hidden>
          <p>按上面的顺序，把三位同事说的第一个字连起来。你打算怎么走？</p>
          ${routeIds.map(id => `<button type="button" data-ending="${id}">${routes[id].choice}</button>`).join("")}
          <small id="mystery-hint">还有一条路。解开便签墙谜题后，切到橘猫视角，点办公室里的打印机。</small>
        </div>
      </div>
    </div>
    <div id="mystery-outcome" hidden>
      <h3 tabindex="-1"></h3><p></p>
      <button type="button" id="mystery-replay">重新调查</button>
    </div>
    <p id="mystery-endings"></p>
    <p id="mystery-error" role="alert"></p>
  </div>
</dialog>`;

export function setupMystery({ read, save, onToggle }) {
  const dialog = document.querySelector("#mystery-dialog");
  const find = selector => dialog.querySelector(selector);
  const notes = find("#mystery-notes");
  const inspect = find("#mystery-inspect");
  const outcome = find("#mystery-outcome");
  const error = find("#mystery-error");
  let saving = false, visit = 0;

  function render() {
    if (!dialog.open) return;
    const state = read();
    const { inspected, asked, paw, ending, endings } = state;
    const complete = asked.length === ids.length;
    paintCase(find("canvas").getContext("2d"), state);
    find("#mystery-case").hidden = !!ending;
    outcome.hidden = !ending;
    inspect.hidden = inspected;
    notes.hidden = !inspected;
    find("#mystery-paw").hidden = !paw;
    find("#mystery-hint").hidden = paw;
    find("#mystery-progress").textContent = `已问过 ${asked.length} / ${ids.length} 位同事`;
    for (const id of ids) {
      const button = find(`[data-witness="${id}"]`);
      button.disabled = asked.includes(id);
      button.querySelector("span").textContent = button.disabled ? statements[id] : "问问看 ›";
    }
    find("#mystery-routes").hidden = !complete;
    find('[data-ending="cat"]').hidden = !paw;
    if (ending) {
      outcome.querySelector("h3").textContent = "结局 · " + routes[ending].title;
      outcome.querySelector("p").textContent = routes[ending].text;
    }
    find("#mystery-endings").textContent = `结局 ${endings.length} / ${routeIds.length}　` +
      routeIds.map(id => endings.includes(id) ? routes[id].title : "？").join(" · ");
  }

  dialog.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.id === "close-mystery") return dialog.close();
    if (saving) return;
    const { witness, ending } = button.dataset;
    const action = witness ? { type: "ask", id: witness } :
      ending ? { type: "end", id: ending } :
      { type: button === inspect ? "inspect" : "replay" };
    const origin = visit;
    saving = true;
    try {
      const persisted = await save(action);
      if (!dialog.open || origin !== visit) return;
      render();
      error.textContent = persisted ? "" : "本次进度只在当前页面保留，可导出存档备份。";
      const state = read();
      if (state.ending) outcome.querySelector("h3").focus();
      else if (!state.inspected) inspect.focus();
      else find("[data-witness]:enabled, [data-ending]").focus();
    } catch (err) {
      if (dialog.open && origin === visit) error.textContent = err.message;
    } finally {
      saving = false;
    }
  });
  dialog.addEventListener("close", onToggle);
  return {
    open() {
      visit++;
      error.textContent = "";
      dialog.showModal();
      render();
      dialog.scrollTop = 0;
      onToggle();
    },
    render,
  };
}

function paintCase(ctx, { inspected, paw, ending }) {
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const ink = "#171f37", paper = "#fff2c4", amber = "#ffc678";
  function star(x, y) {
    rect(x - 3, y, 7, 1, amber);
    rect(x, y - 3, 1, 7, amber);
    rect(x - 1, y - 1, 3, 3, paper);
  }
  rect(0, 0, 240, 64, "#293152");
  for (let x = 0; x < 240; x += 12) rect(x, 0, 1, 48, "#202641");
  rect(0, 45, 240, 19, "#664556");
  rect(0, 48, 240, 2, "#a06b60");
  rect(0, 61, 240, 3, ink);
  rect(9, 0, 82, 42, ink);
  rect(12, 0, 76, 39, "#45497f");
  for (let x = 12; x < 88; x += 10) {
    const top = 14 + (x * 7 % 18);
    rect(x, top, 9, 39 - top, "#222949");
    for (let y = top + 2; y < 37; y += 5)
      rect(x + 3, y, 3, 2, y % 3 ? "#8675a1" : amber);
  }
  for (const x of [35, 60]) rect(x, 0, 3, 39, ink);
  star(25, 8);
  star(50, 14);
  star(79, 6);
  if (ending) {
    for (let i = 0; i < 9; i++) {
      rect(92 + i * 10, 50 - i * 4, 10, 11 + i * 4, "#41385b");
      rect(92 + i * 10, 50 - i * 4, 10, 2, "#b9736b");
      star(97 + i * 10, 43 - i * 4);
    }
    rect(182, 6, 42, 55, ink);
    rect(185, 9, 36, 51, amber);
    rect(188, 12, 30, 48, paper);
    drawOfficeCat(ctx, ending === "cat" ? 126 : 63, ending === "cat" ? 37 : 57, "happy");
    return;
  }
  rect(20, 37, 37, 16, ink);
  ctx.fillStyle = "#82deba";
  ctx.font = "bold 10px monospace";
  ctx.fillText("02:00", 23, 49);
  rect(104, 7, 39, 20, ink);
  rect(107, 3, 33, 25, "#b4c2d1");
  rect(89, 19, 69, 34, ink);
  rect(92, 21, 63, 27, "#6e8594");
  rect(92, 21, 63, 9, "#adc5bf");
  rect(139, 24, 8, 3, "#91edbc");
  rect(100, 33, 47, 8, ink);
  rect(106, 36, 35, inspected ? 6 : 19, paper);
  if (!inspected) {
    rect(109, 39, 18, 2, "#7d5c50");
    rect(109, 43, 25, 2, "#7d5c50");
  } else {
    rect(132, 46, 35, 12, paper);
    rect(136, 51, 22, 2, "#7d5c50");
  }
  if (paw) drawOfficeCat(ctx, 197, 53, "sit");
  else {
    rect(188, 48, 25, 4, ink);
    rect(198, 18, 4, 30, "#446879");
    rect(177, 14, 24, 4, "#446879");
    rect(172, 10, 12, 6, "#548783");
    rect(167, 15, 22, 6, "#68a08d");
    rect(169, 21, 18, 2, amber);
    for (let i = 0; i < 15; i++) rect(169 - i, 23 + i * 2, 18 + 2 * i, 2, "#ffda8c32");
  }
}
