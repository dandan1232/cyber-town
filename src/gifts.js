import { NPCS } from "../lib/world.js";
import { flower, flowerNames } from "./garden.js";
import { dailyDay } from "./daily.js";

const keepsakes = {
  engineer: ["机械键帽", "我把备用的回车键改成了挂件。希望你的每一次回车，都有好消息。", "这朵花刚好能挡住显示器上的报错。"],
  product: ["折角书签", "把那张写满问题的便签折成了书签。遇到好故事，记得留个记号。", "今天的会议，第一项改成给花找个瓶子。"],
  designer: ["晚霞色卡", "我照着花瓶里的倒影配出了傍晚的颜色，分你一张。", "等等，先让我记下这朵花的颜色！"],
};

export function normalizeGifts(raw, harvested = []) {
  const stock = {}, sent = {}, received = [];
  for (const id of harvested) {
    const n = raw?.stock?.[id];
    stock[id] = Number.isSafeInteger(n) && n >= 0 ? Math.min(n, 999) : 1;
  }
  for (const { id } of NPCS) {
    const entry = raw?.sent?.[id];
    if (Number.isInteger(entry?.day) && Math.abs(entry.day) <= 100000000 && harvested.includes(entry.flower))
      sent[id] = { day: entry.day, flower: entry.flower, taken: entry.taken === true };
    if (Array.isArray(raw?.received) && raw.received.includes(id)) received.push(id);
  }
  return { stock, sent, received };
}

export function addBouquet(gifts, id) {
  return { ...gifts, stock: { ...gifts.stock, [id]: Math.min(999, (gifts.stock[id] ?? 0) + 1) } };
}

export function advanceGifts(gifts, action, day) {
  const { id, type, flower } = action;
  if (!NPCS.some(n => n.id === id)) return gifts;
  const last = gifts.sent[id];
  if (type === "send" && gifts.stock[flower] > 0 && (!last || (last.taken && last.day < day))) {
    return { ...gifts, stock: { ...gifts.stock, [flower]: gifts.stock[flower] - 1 },
      sent: { ...gifts.sent, [id]: { day, flower, taken: false } } };
  }
  if (type === "take" && last && !last.taken && day > last.day && action.day === last.day) {
    return { ...gifts, sent: { ...gifts.sent, [id]: { ...last, taken: true } },
      received: [...new Set([...gifts.received, id])] };
  }
  return gifts;
}

export const giftsMarkup = `
<dialog id="gifts-dialog" aria-labelledby="gifts-heading">
  <div class="section-title"><h2 id="gifts-heading">花束与回礼</h2><button type="button" class="quiet">关闭 ×</button></div>
  <p class="muted">选一束花送给同事，明天再来拆回礼。</p>
  <div id="bouquets">${Object.keys(flowerNames).map(id =>
    `<button data-bouquet="${id}"><canvas aria-hidden="true" width="13" height="13"></canvas><span></span></button>`
  ).join("")}</div>
  <button id="gifts-plant" class="quiet">去天台种花 →</button>
  <div id="gift-people">${NPCS.map(n =>
    `<div style="--resident-color:${n.color}"><span class="pixel-face" aria-hidden="true"></span><strong>${n.name}</strong><button data-gift="${n.id}"></button></div>`
  ).join("")}</div>
  <p id="gift-status" role="status"></p>
  <div id="keepsakes"></div>
</dialog>`;

export function setupGifts({ read, save, onToggle, onPlant }) {
  const dialog = document.querySelector("#gifts-dialog");
  const status = dialog.querySelector("#gift-status");
  const select = [...dialog.querySelectorAll("[data-bouquet]")];
  let selected, busy = false;
  function render() {
    const { sent, stock, received } = read();
    const today = dailyDay();
    const waiting = Object.values(sent).some(entry => !entry.taken && today > entry.day);
    document.querySelector("#open-gifts small").textContent = waiting ? "有回礼待拆" : "把花送给同事";
    if (!dialog.open) return;
    if (!stock[selected]) selected = Object.keys(stock).find(id => stock[id]);
    for (const b of select) {
      const id = b.dataset.bouquet;
      b.disabled = !stock[id] || busy;
      b.setAttribute("aria-pressed", String(selected === id));
      b.querySelector("span").textContent = flowerNames[id] + " × " + (stock[id] || 0);
    }
    for (const b of dialog.querySelectorAll("[data-gift]")) {
      const id = b.dataset.gift;
      const last = sent[id];
      const ready = last && today > last.day && !last.taken;
      b.disabled = busy || (!ready && (!selected || last?.day >= today));
      b.textContent = ready ? "拆回礼" : last?.day >= today ? "明天收礼" : selected ? "送出" + flowerNames[selected] : "暂无花束";
      b.onclick = () => act(ready ? { type: "take", id, day: last.day } : { type: "send", id, flower: selected });
    }
    dialog.querySelector("#keepsakes").innerHTML = received.map(id =>
      `<details><summary>${NPCS.find(n => n.id === id).name}的${keepsakes[id][0]}</summary><p>${keepsakes[id][1]}</p></details>`
    ).join("");
  }
  async function act(action) {
    if (busy) return;
    busy = true;
    render();
    try {
      const { changed, persisted } = await save(action);
      const [item, , line] = keepsakes[action.id];
      status.textContent = (changed ? action.type === "take" ? "收到了" + item + "！展开下方纪念品看看吧。" :
        NPCS.find(n => n.id === action.id).name + "说「" + line + "」" : "花束或回礼已更新。") +
        (persisted ? "" : " 本次进度仅在本页保留。");
    } catch (error) { status.textContent = error.message; }
    finally { busy = false; render(); }
  }
  for (const b of select) {
    flower(b.querySelector("canvas").getContext("2d"), b.dataset.bouquet, 6, 6);
    b.onclick = () => { selected = b.dataset.bouquet; render(); };
  }
  dialog.querySelector(".quiet").onclick = () => dialog.close();
  dialog.querySelector("#gifts-plant").onclick = () => { dialog.close(); onPlant(); };
  dialog.addEventListener("close", onToggle);
  render();
  return { render, open() { status.textContent = ""; dialog.showModal(); render(); onToggle(); } };
}
