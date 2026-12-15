import { drawOfficeCat } from "./cat-art.js";
import { createFocusAudio } from "./focus-audio.js";
import { flower, flowerNames } from "./garden.js";
import { daylightAt } from "./daylight.js";
import { drawRooftop } from "./rooftop.js";
import { precipitation } from "./weather.js";

export const HOME_START = { x: 420, y: 414 };
export const HOME_EXIT = { x: 76, y: 244, label: "回办公室", hint: "穿过这扇门就回到办公室了。" };

// Include the furniture itself for taps and a strip of floor for keyboard interaction.
const places = [
  [HOME_EXIT, 22, 74, 130, 290],
  [{ x: 198, y: 244, label: "挂合影", hint: "给墙上的相框挑张照片吧。" }, 132, 52, 262, 292],
  [{ x: 420, y: 272, label: "插花", hint: "花瓶里可以插上天台收获的花。" }, 320, 170, 520, 340],
  [{ x: 420, y: 238, label: "听雨声", hint: "透过窗户能看见熟悉的钟楼。" }, 264, 22, 560, 290],
  [{ x: 144, y: 414, label: "换家具", hint: "沙发和唱片柜，今天想摆哪个？" }, 22, 294, 246, 466],
  [{ x: 702, y: 408, label: "布置卧室", hint: "床边还留着一块给橘猫的小毯子。" }, 572, 160, 816, 462],
  [{ ...HOME_START, label: "布置公寓", hint: "换个配色，或把天台的花带回家。" }, 250, 342, 568, 486],
];

export function homeTarget(x, y) {
  return places.find(([, l, t, r, b]) => x >= l && x <= r && y >= t && y <= b)?.[0];
}

const furniture = [
  [38, 320, 224, 404], [326, 232, 514, 276],
  [600, 206, 804, 390], [24, 480, 104, 530],
];

export function canWalkHome(x, y) {
  return x >= 28 && x <= 812 && y >= 242 && y <= 530 &&
    !furniture.some(([l, t, r, b]) => x + 10 > l && x - 10 < r && y >= t && y - 9 < b);
}

const palettes = {
  sage: ["#427566", "#74ab87", "#abce91"],
  peach: ["#a54e4b", "#de7c64", "#ffb875"],
  blue: ["#3e5980", "#6d96bb", "#a8d5d2"],
};

export function normalizeHome(raw) {
  const valid = (values, id) => typeof id === "string" && Object.hasOwn(values, id);
  return {
    furniture: raw?.furniture === "vinyl" ? "vinyl" : "sofa",
    palette: valid(palettes, raw?.palette) ? raw.palette : "sage",
    flower: valid(flowerNames, raw?.flower) ? raw.flower : "",
    cat: raw?.cat !== false,
    photo: raw?.photo !== false,
  };
}

// A 420 × 280 backdrop shares its skyline and flowers with the rooftop.
function paintRoom(ctx, { home, phase, weather, cat, photo, harvested }) {
  const night = phase.label === "夜晚";
  const evening = night || phase.label === "黄昏";
  const [deep, cloth, trim] = palettes[home.palette];
  const ink = "#483339", shadow = "#321d3455", timber = "#97573e", oak = "#d89258";
  const cream = "#f8d89d", milk = "#fff1c9";
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  function disc(x, y, r, color) {
    for (let i = -r; i <= r; i++) {
      const span = Math.round(Math.sqrt(r * r - i * i));
      rect(x - span, y + i, span * 2 + 1, 1, color);
    }
  }
  function sparkle(x, y, color) {
    rect(x, y - 2, 1, 5, color);
    rect(x - 2, y, 5, 1, color);
  }
  function plant(x, y) {
    rect(x - 7, y - 9, 14, 9, timber);
    rect(x - 6, y - 8, 10, 7, "#e48256");
    rect(x - 8, y - 10, 16, 3, cream);
    for (const [dx, h, tint] of [[-9, 8, "#457254"], [0, 15, "#648147"], [8, 11, "#3a654c"], [2, 4, "#76a455"]]) {
      rect(x + Math.round(dx / 2), y - 10 - h, 2, h, "#39624a");
      rect(x + dx - 5, y - h - 14, 11, 8, tint);
      rect(x + dx - 3, y - h - 16, 7, 5, "#95ad64");
      rect(x + dx, y - h - 12, 2, 5, "#b1ca75");
    }
  }

  rect(0, 0, 420, 116, "#e6ad7d");
  for (let x = 0; x < 420; x += 10) rect(x, 0, 3, 116, "#fff3be31");
  rect(0, 0, 420, 6, timber);
  rect(0, 6, 420, 2, cream);
  rect(0, 88, 420, 33, timber);
  for (let x = 1; x < 420; x += 18) rect(x, 93, 16, 21, "#b47551");
  rect(0, 88, 420, 3, oak);
  rect(0, 117, 420, 4, ink);
  for (let row = 0; row < 14; row++) {
    const y = 121 + 12 * row;
    rect(0, y, 420, 12, "#9e6249");
    for (let x = -(row % 3) * 19; x < 420; x += 61) {
      rect(x, y, 60, 11, (x + row) % 4 ? "#c47f57" : "#d18c5e");
      rect(x, y, 60, 1, "#eca269");
      rect(x + 6, y + 4 + (row % 4), 23, 1, "#ffcf8540");
      rect(x + 33, y + 8, 21, 1, "#64314b30");
    }
  }
  rect(0, 121, 420, 6, shadow);
  for (const x of [0, 414]) rect(x, 6, 6, 274, shadow);
  rect(0, 274, 420, 6, shadow);

  // Door, brass arrow plaque and the photo wall.
  rect(11, 33, 53, 88, ink);
  rect(13, 35, 49, 83, "#87523b");
  rect(16, 39, 43, 78, "#50786f");
  rect(19, 42, 37, 38, "#344c4b");
  rect(21, 44, 33, 33, "#8dbaa2");
  for (let i = 0; i < 7; i++) rect(31 + i, 59 - i, 2, 3 + i * 2, "#355252");
  rect(38, 59, 8, 3, "#355252");
  rect(19, 85, 37, 28, "#406158");
  rect(49, 88, 7, 4, cream);
  rect(15, 124, 45, 12, deep);
  for (let x = 18; x <= 54; x += 4) rect(x, 126, 2, 8, trim);
  rect(72, 35, 57, 44, shadow);
  rect(70, 32, 57, 44, ink);
  rect(72, 34, 53, 40, milk);
  if (home.photo && photo) {
    ctx.drawImage(photo, 75, 36, 48, 36);
  } else {
    rect(75, 36, 48, 36, "#ee935f");
    disc(106, 49, 8, milk);
    for (let x = 75; x < 123; x++) {
      const y = 51 + Math.floor((x - 75) / 3);
      rect(x, y, 1, 72 - y, "#9c5870");
      rect(x, 52 + 122 - x, 1, Math.max(0, x - 102), "#555078");
    }
  }

  // Reuse the view of the clock tower, framed by a tall sash and tied curtains.
  rect(132, 14, 156, 82, ink);
  ctx.save();
  ctx.beginPath();
  ctx.rect(136, 18, 148, 72);
  ctx.clip();
  ctx.translate(evening ? 65 : 92, 18);
  ctx.scale(0.33, 0.33);
  drawRooftop(ctx, phase, weather, 0, true);
  ctx.restore();
  for (const x of [183, 234]) {
    rect(x, 16, 4, 76, ink);
    rect(x, 16, 1, 76, "#ba7347");
  }
  rect(136, 37, 148, 3, ink);
  rect(125, 92, 169, 5, timber);
  rect(125, 91, 169, 3, cream);
  rect(120, 12, 180, 3, ink);
  for (const left of [true, false]) {
    ctx.save();
    if (!left) { ctx.translate(420, 0); ctx.scale(-1, 1); }
    rect(126, 14, 13, 86, deep);
    for (let y = 15; y < 98; y += 2) {
      const w = 9 + Math.floor(Math.abs(68 - y) * 0.35);
      rect(128, y, w, 2, cloth);
      rect(128 + Math.round(w * 0.3), y, 2, 2, trim);
      rect(128 + Math.round(w * 0.7), y, 2, 2, deep);
    }
    rect(124, 66, 16, 4, cream);
    ctx.restore();
  }
  // Golden light falling on the dresser and the centre rug.
  if (weather === "clear" && !night) {
    for (let i = 0; i < 36; i++) {
      for (let x = 0; x < 3; x++)
        rect(141 + i + x * 48, 99 + i * 2, 43, 2, "#ffe8a23b");
    }
  }
  rect(160, 125, 106, 16, shadow);
  for (const x of [165, 246]) rect(x, 127, 6, 12, ink);
  rect(162, 110, 94, 24, ink);
  for (let x = 164; x < 252; x += 30) {
    rect(x, 116, 29, 15, timber);
    rect(x, 116, 29, 2, oak);
    rect(x + 12, 119, 5, 2, cream);
  }
  rect(159, 108, 100, 7, timber);
  rect(159, 108, 100, 4, oak);
  rect(159, 108, 100, 1, cream);
  plant(175, 109);
  for (let i = 0; i < 3; i++) {
    rect(232 + (i % 2) * 2, 107 - i * 4, 16, 4, [deep, "#923c46", cream][i]);
    rect(234 + (i % 2) * 2, 108 - i * 4, 14, 2, milk);
  }
  if (harvested.includes(home.flower)) {
    for (const dx of [-7, 0, 7]) {
      const height = dx ? 18 : 24;
      rect(209 + dx, 99 - height, 2, height, "#37634c");
      rect(207 + dx, 102 - height, 6, 2, "#7b934e");
      flower(ctx, home.flower, 210 + dx, 99 - height);
    }
  }
  rect(203, 92, 14, 7, "#f0bd7a");
  rect(200, 98, 20, 9, cream);
  rect(202, 106, 16, 4, "#dd9353");
  rect(200, 101, 20, 2, "#478478");
  rect(202, 99, 2, 5, milk);

  // Braided rug, with matching fringe and a pattern of woven diamonds.
  for (const x of [125, 288])
    for (let y = 175; y < 241; y += 4) rect(x, y, 10, 2, cream);
  rect(131, 170, 161, 75, deep);
  rect(134, 173, 155, 69, trim);
  rect(136, 175, 151, 65, cloth);
  rect(142, 181, 139, 53, deep);
  rect(144, 183, 135, 49, cloth);
  for (const x of [158, 184, 210, 236, 262]) {
    for (const y of [190, 223]) {
      for (let i = -5; i <= 5; i++)
        rect(x - 5 + Math.abs(i), y + i, 11 - 2 * Math.abs(i), 1, trim);
      sparkle(x, y, deep);
    }
  }

  rect(17, 184, 96, 22, shadow);
  for (const x of [25, 97]) rect(x, 192, 7, 10, ink);
  if (home.furniture === "vinyl") {
    rect(19, 145, 91, 51, ink);
    rect(18, 143, 93, 11, oak);
    rect(20, 154, 89, 3, timber);
    for (const start of [22, 82]) {
      rect(start, 158, 24, 34, "#75483e");
      disc(start + 11, 181, 9, ink);
      disc(start + 11, 181, 4, "#ac7655");
      disc(start + 11, 165, 4, ink);
    }
    for (let i = 0; i < 8; i++) rect(48 + 4 * i, 166 - i % 4, 3, 26 + i % 4, [cloth, cream, "#b04e45", oak][i % 4]);
    rect(40, 128, 50, 19, deep);
    rect(43, 129, 44, 16, trim);
    disc(60, 137, 11, ink);
    disc(60, 137, 3, "#e08355");
    rect(67, 132, 13, 2, milk);
    rect(78, 132, 2, 9, milk);
    sparkle(73, 116, milk);
  } else {
    rect(22, 143, 85, 55, deep);
    rect(27, 139, 75, 32, cloth);
    rect(29, 139, 71, 2, trim);
    for (const x of [31, 65]) {
      rect(x, 167, 33, 21, cloth);
      rect(x, 167, 33, 3, trim);
      rect(x + 14, 151, 3, 3, deep);
    }
    for (const x of [18, 99]) {
      rect(x, 158, 12, 33, deep);
      rect(x, 156, 12, 9, trim);
    }
    rect(34, 157, 18, 17, "#ffb573");
    rect(36, 159, 14, 13, "#c45b45");
    sparkle(43, 165, cream);
    rect(77, 164, 17, 27, "#f1cf94");
    for (const x of [79, 88]) rect(x, 164, 3, 27, "#d78458");
  }
  rect(14, 250, 40, 13, shadow);
  ctx.save();
  ctx.translate(33, 256);
  ctx.scale(1.6, 1.6);
  plant(0, 0);
  ctx.restore();

  // Books on a floating shelf, a reading lamp and a quilted bed.
  rect(313, 61, 85, 6, shadow);
  rect(310, 59, 86, 5, timber);
  rect(310, 58, 86, 2, cream);
  for (let i = 0; i < 8; i++) {
    const h = 12 + i * 7 % 9;
    rect(316 + 5 * i, 58 - h, 4, h, [ink, deep, "#b04e45", milk][i % 4]);
    rect(316 + 5 * i, 61 - h, 4, 1, oak);
  }
  plant(378, 59);
  rect(315, 109, 88, 89, shadow);
  rect(310, 90, 88, 100, ink);
  rect(312, 92, 84, 35, timber);
  rect(314, 95, 80, 26, oak);
  rect(307, 111, 90, 70, "#c27252");
  rect(307, 111, 90, 61, cream);
  for (const x of [313, 354]) {
    rect(x, 106, 35, 20, "#de9e6a");
    rect(x, 104, 35, 19, milk);
    rect(x + 3, 106, 2, 14, cream);
    rect(x + 30, 106, 2, 14, cream);
  }
  rect(304, 129, 96, 49, deep);
  rect(306, 129, 91, 40, cloth);
  for (let x = 309; x < 397; x += 12) {
    rect(x, 132, 2, 37, "#fff5b62f");
    rect(x, 169, 2, 9, cloth);
  }
  for (const y of [144, 156]) rect(306, y, 91, 2, "#fff5b62f");
  rect(304, 128, 96, 9, trim);
  rect(304, 128, 96, 2, milk);
  rect(305, 179, 95, 9, timber);
  rect(305, 179, 95, 2, oak);
  rect(315, 158, 31, 10, "#cc8866");
  rect(316, 155, 29, 10, cream);
  rect(320, 157, 21, 6, milk);
  rect(277, 122, 27, 26, timber);
  rect(276, 120, 29, 6, oak);
  rect(281, 129, 18, 14, ink);
  rect(284, 135, 13, 5, trim);
  rect(289, 94, 3, 28, ink);
  rect(283, 119, 15, 3, ink);
  rect(282, 86, 17, 15, "#f19757");
  rect(279, 92, 23, 10, "#f9b958");
  rect(277, 100, 27, 4, milk);

  if (evening || weather !== "clear") {
    rect(0, 0, 420, 280, night ? "#24184670" : "#7234562b");
    const glow = ctx.createRadialGradient(291, 105, 6, 291, 105, 93);
    glow.addColorStop(0, "#ffda819e");
    glow.addColorStop(1, "#ffad6000");
    rect(194, 10, 194, 190, glow);
    rect(277, 100, 27, 4, milk);
    for (let i = 0; i <= 13; i++) {
      const x = 12 + 30 * i;
      const y = 11 + (i % 2) * 8;
      rect(x, 5, 1, y - 4, ink);
      disc(x, y, 6, "#ffdc6738");
      disc(x, y, 2, "#ffe09c");
      rect(x - 1, y, 2, 1, milk);
    }
  }
  if (cat && home.cat) drawOfficeCat(ctx, 329, 161, night ? "sleep" : "sit");
}

let backdrop, lastKey, lastPhoto;
export function drawHome(ctx, data, t = 0, reduced = false) {
  const { home, harvested, weather, phase, cat, photo } = data;
  const key = [phase.label, weather, home.furniture, home.palette, home.flower,
    harvested.includes(home.flower), home.cat && !!cat, home.photo].join("|");
  if (!backdrop) {
    backdrop = document.createElement("canvas");
    backdrop.width = 420;
    backdrop.height = 280;
  }
  if (key !== lastKey || photo !== lastPhoto) {
    const context = backdrop.getContext("2d");
    context.imageSmoothingEnabled = false;
    paintRoom(context, data);
    lastKey = key;
    lastPhoto = photo;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(backdrop, 0, 0, 840, 560);
  if (weather !== "clear") {
    ctx.translate(300, 36);
    ctx.beginPath();
    for (const [x, w] of [[8, 57], [74, 94], [176, 58]]) {
      ctx.rect(x, 0, w, 38);
      ctx.rect(x, 44, w, 99);
    }
    ctx.clip();
    precipitation(ctx, weather, t, reduced, 240, 144);
  }
  ctx.restore();
}

export const homeMarkup = `
<dialog id="home-dialog" aria-labelledby="home-title">
  <div class="section-title">
    <h2 id="home-title">布置公寓</h2>
    <button id="close-home" type="button" class="quiet">完成 ×</button>
  </div>
  <canvas id="home-view" width="420" height="280" aria-label="我的公寓预览"></canvas>
  <p id="home-status" role="status"></p>
  <div class="home-options">
    <fieldset><legend>布艺配色</legend>
      <button data-home-palette="sage">竹青</button>
      <button data-home-palette="peach">杏桃</button>
      <button data-home-palette="blue">海蓝</button>
    </fieldset>
    <fieldset><legend>客厅</legend>
      <button data-home-furniture="sofa">阅读沙发</button>
      <button data-home-furniture="vinyl">唱片柜</button>
    </fieldset>
    <fieldset><legend>窗台花瓶</legend>
      <button data-home-flower="">空瓶</button>
      ${Object.entries(flowerNames).map(([id, label]) =>
        `<button data-home-flower="${id}">${label}</button>`).join("")}
    </fieldset>
    <p class="muted" id="home-grow">在天台收获过的花都能放进花瓶。</p>
    <div class="home-switches">
      <button id="home-photo">挂上合影</button>
      <button id="home-cat">带猫回家</button>
      <button id="home-rain">听雨声</button>
    </div>
    <p class="muted" id="home-tip"></p>
  </div>
</dialog>`;

export function setupHome({ read, save, onToggle }) {
  const dialog = document.querySelector("#home-dialog");
  const find = selector => dialog.querySelector(selector);
  const ctx = find("#home-view").getContext("2d");
  const status = find("#home-status");
  const buttons = [...dialog.querySelectorAll("fieldset button")];
  const rain = find("#home-rain");
  let busy = false, playing = false;
  const play = createFocusAudio(() => {
    playing = false;
    rain.setAttribute("aria-pressed", "false");
    status.textContent = "雨声暂时无法播放。";
  });
  function toggleRain(active) {
    playing = active;
    rain.setAttribute("aria-pressed", String(active));
    void play(active ? "rain" : "");
  }
  function render() {
    if (!dialog.open) return;
    const data = read();
    const { home, harvested, cat, photo } = data;
    ctx.save();
    ctx.scale(0.5, 0.5);
    drawHome(ctx, { ...data, phase: daylightAt(new Date()) }, 0, true);
    ctx.restore();
    for (const button of buttons) {
      const name = button.getAttributeNames().find(key => key.startsWith("data-home-"));
      const key = name.slice(10);
      const value = button.getAttribute(name);
      button.disabled = key === "flower" && !!value && !harvested.includes(value);
      button.setAttribute("aria-pressed", String(home[key] === value && !button.disabled));
    }
    find("#home-grow").hidden = harvested.length === Object.keys(flowerNames).length;
    const tips = [];
    for (const [key, item, tip] of [
      ["photo", photo, "在合影窗口点「挂到公寓」就能换上照片。"],
      ["cat", cat, "给橘猫取名后就能带它回家。"],
    ]) {
      const button = find("#home-" + key);
      button.disabled = !item;
      button.setAttribute("aria-pressed", String(!!item && home[key]));
      if (!item) tips.push(tip);
    }
    const hint = tips.join("") || "天黑了，橘猫会在床边睡着。离家时雨声会停下。";
    if (find("#home-tip").textContent !== hint) find("#home-tip").textContent = hint;
    rain.setAttribute("aria-pressed", String(playing));
  }
  async function choose(patch) {
    if (busy) return;
    busy = true;
    try {
      const persisted = await save(patch);
      status.textContent = persisted === false ? "已摆好，本次布置仅在本页保留。" : "已摆好，回家时还会在这里。";
    } catch (error) {
      status.textContent = error.message || "布置没能保存，请再试一次。";
    } finally {
      busy = false;
      render();
    }
  }
  for (const key of ["palette", "furniture", "flower"]) {
    const name = "data-home-" + key;
    for (const button of dialog.querySelectorAll("[" + name + "]"))
      button.onclick = () => choose({ [key]: button.getAttribute(name) });
  }
  for (const key of ["photo", "cat"]) {
    find("#home-" + key).onclick = () => choose({ [key]: !read().home[key] });
  }
  rain.onclick = () => toggleRain(!playing);
  find("#close-home").onclick = () => dialog.close();
  dialog.addEventListener("close", onToggle);
  return {
    open(target) {
      if (dialog.open) return;
      status.textContent = target?.hint || "家具摆好就会自动保存。";
      dialog.showModal();
      render();
      onToggle();
    },
    render,
    leave() {
      if (playing) toggleRain(false);
      dialog.close();
    },
  };
}
