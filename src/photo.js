import { NPCS } from "../lib/world.js";
import { drawOfficeCat } from "./cat-art.js";
import { weatherNames } from "./weather.js";

export const photoMarkup = `
<dialog id="photo-dialog" aria-labelledby="photo-heading">
  <div class="section-title">
    <h2 id="photo-heading">小镇合影</h2>
    <button type="button" class="quiet" aria-label="关闭合影">关闭 ×</button>
  </div>
  <canvas width="888" height="668" role="img" aria-label="合影预览"></canvas>
  <div class="photo-controls">
    <select aria-label="合影伙伴">
      <option value="all">全员合影</option>
      ${NPCS.map(n => `<option value="${n.id}">和${n.name}合影</option>`).join("")}
    </select>
    <label><input type="checkbox" checked>带上橘猫</label>
    <button id="hang-photo" type="button">挂到公寓</button>
    <a download>下载 PNG</a>
  </div>
  <small id="frame-status" role="status"></small>
  <small>照片只在本机生成，不含聊天、记忆和留言。挂到公寓会替换原来的照片。</small>
</dialog>`;

export function portrait(ctx, x, y, { id, color, skin = "#f5bf8e", hair: style }) {
  const hair = id === "you" ? "#a66a42" : "#37443d";
  const dark = "#253735";
  const rect = (a, b, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x + 3 * a, y + 3 * b, 3 * w, 3 * h);
  };
  rect(-12, -1, 24, 3, "#23332866");
  rect(-7, -8, 6, 8, dark);
  rect(1, -8, 6, 8, dark);
  rect(-8, -17, 16, 13, color);
  rect(-11, -15, 3, 9, skin);
  rect(8, -15, 3, 9, skin);
  rect(-4, -17, 8, 2, "#f2eadd");
  rect(-8, -31, 16, 14, skin);
  rect(-9, -32, 18, 6, hair);
  rect(-7, -34, 14, 2, hair);
  rect(-9, -26, 3, 4, hair);
  rect(6, -26, 3, 4, hair);
  if (style === "bun") rect(-4, -39, 8, 6, hair);
  if (style === "bob") {
    rect(-10, -28, 3, 12, hair);
    rect(7, -28, 3, 12, hair);
  }
  rect(-5, -24, 2, 2, dark);
  rect(3, -24, 2, 2, dark);
  rect(-7, -21, 3, 1, "#ee8968");
  rect(4, -21, 3, 1, "#ee8968");
  rect(-2, -20, 4, 1, "#974d43");
  if (id === "engineer") {
    rect(-7, -25, 14, 1, dark);
    for (const left of [-7, 1]) {
      rect(left, -24, 1, 3, dark);
      rect(left + 5, -24, 1, 3, dark);
      rect(left, -21, 6, 1, dark);
    }
  } else if (id === "designer") {
    rect(4, -30, 5, 2, color);
    rect(3, -12, 3, 3, "#fbda85");
  } else if (id === "product") {
    rect(-1, -15, 2, 8, "#4c7366");
    rect(-2, -8, 4, 2, "#4c7366");
  } else {
    rect(-13, -20, 3, 9, skin);
    rect(-14, -23, 2, 4, skin);
    rect(-11, -23, 2, 4, skin);
  }
}

// Accept only 222 × 167 PNG thumbnails in the save.
export function normalizeFrame(value) {
  return typeof value === "string" && value.length < 240000 &&
    /^data:image\/png;base64,iVBORw0KGgoAAAANSUhEUgAAAN4AAACn[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : "";
}
export function setupPhoto({ capture, onToggle, saveFrame }) {
  const dialog = document.querySelector("#photo-dialog");
  const canvas = dialog.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const picker = dialog.querySelector("select");
  const pet = dialog.querySelector("input");
  const link = dialog.querySelector("a");
  const hang = dialog.querySelector("#hang-photo");
  const status = dialog.querySelector("#frame-status");
  hang.onclick = async () => {
    const thumb = document.createElement("canvas");
    thumb.width = 222;
    thumb.height = 167;
    thumb.getContext("2d").drawImage(canvas, 0, 0, thumb.width, thumb.height);
    hang.disabled = true;
    try {
      const frame = normalizeFrame(thumb.toDataURL());
      if (!frame) throw new Error("照片未保存，请重试。");
      status.textContent = await saveFrame(frame) ? "照片已挂到公寓。" : "照片仅在本页显示。";
    } catch (error) { status.textContent = error.message; }
    finally { hang.disabled = false; }
  };
  function compose() {
    status.textContent = "";
    ctx.fillStyle = "#f9edca";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const { place, weather, daylight, cat, avatar } = capture(ctx);
    const now = new Date();
    const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(v => String(v).padStart(2, "0")).join(".");
    const group = NPCS.filter(n => picker.value === "all" || n.id === picker.value);
    group.splice(1, 0, { ...avatar, id: "you" });
    const includeCat = cat && pet.checked;
    pet.parentElement.hidden = !cat;
    const left = 444 - (group.length - 1) * 56 - (includeCat ? 48 : 0);
    group.forEach((n, i) => portrait(ctx, left + i * 112, 504, n));
    if (includeCat) {
      ctx.save();
      ctx.translate(left + group.length * 112 - 15, 512);
      ctx.scale(2, 2);
      drawOfficeCat(ctx, 0, 0, "happy");
      ctx.restore();
    }
    ctx.fillStyle = "#304d41";
    ctx.font = 'bold 26px "Microsoft YaHei", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText("赛博小镇   /   " + place, 30, 635);
    ctx.font = '22px "Microsoft YaHei", sans-serif';
    ctx.textAlign = "right";
    ctx.fillText(`${date}     ${daylight} · ${weatherNames[weather]}`, 854, 634);
    const names = group.map(n => n.name);
    if (includeCat) names.push(cat.name);
    canvas.setAttribute("aria-label", `${names.join("、")}在${place}的合影`);
    link.download = `cyber-town-${date}-${place}.png`;
    link.href = canvas.toDataURL("image/png");
  }
  picker.onchange = pet.onchange = compose;
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    link.removeAttribute("href");
    onToggle();
  });
  return () => {
    compose();
    dialog.showModal();
    onToggle();
  };
}
