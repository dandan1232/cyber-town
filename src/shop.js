import { NPCS } from "../lib/world.js";
import { precipitation } from "./weather.js";

export const SHOP_START = { x: 420, y: 440 };
export const SHOP_EXIT = { x: 92, y: 270, label: "回办公室", hint: "玻璃门外就是办公楼。" };
export const SHOP_CLERK = { x: 430, y: 308, label: "找小灯", hint: "店员小灯留了一锅热牛奶。" };
export const SHOP_GUEST = { x: 688, y: 316, label: "打个招呼", hint: "窗边坐着一位熟悉的同事。" };
const snacks = { x: 144, y: 444, label: "挑零食", hint: "烤饭团还热着。", item: "rice" };
const drinks = { x: 696, y: 444, label: "挑热饮", hint: "这排小瓶子可以拿去柜台加热。", item: "milk" };

export function shopGuest({ day, phase }) {
  if (phase.label === "夜晚") return NPCS[((day % NPCS.length) + NPCS.length) % NPCS.length];
}

export function shopTarget(x, y, visit) {
  if (Math.abs(x - 92) <= 66 && y >= 70 && y < 340) return SHOP_EXIT;
  if (Math.abs(x - 430) <= 125 && y >= 132 && y < 374) return SHOP_CLERK;
  if (Math.abs(x - 688) <= 62 && y >= 228 && y < 376 && shopGuest(visit)) return SHOP_GUEST;
  if (y >= 380 && y <= 534) {
    if (x < 302) return snacks;
    if (x > 538) return drinks;
  }
}

export function canWalkShop(x, y) {
  if (!(x >= 28 && x <= 812 && y >= 280 && y <= 530)) return false;
  if (x > 302 && x < 562 && y < 320) return false;
  if (x > 578 && x < 808 && y < 328) return false;
  return (x >= 284 && x <= 556) || y <= 398 || y >= 508;
}

const items = {
  milk: {
    title: "热牛奶", question: "给你温了一瓶牛奶。瓶盖上的小月亮可以换一颗糖，要换吗？",
    choices: [
      ["换颗糖", "小灯从抽屉里摸出一颗星星糖。「集齐一整片夜空，今晚就不用数羊了。」"],
      ["留住月亮", "小灯替你把瓶盖擦干净。「明天太阳出来，你口袋里还有一轮月亮。」"],
    ],
  },
  rice: {
    title: "烤饭团", question: "刚出炉的海苔饭团，最后一对了。怎么包？",
    choices: [
      ["两个放一起", "两只饭团刚好挤成一个方块。小灯在纸袋上画了两张睡得很挤的脸。"],
      ["分成两袋", "「另一袋要送人吧？」小灯多塞了一张餐巾纸，上面写着「今天也辛苦了」。"],
    ],
  },
  roll: {
    title: "栗子卷", question: "这卷蛋糕里藏了一整颗栗子。想从哪头开始吃？",
    choices: [
      ["从左边吃", "第一口就咬到了栗子！小灯在收银条上盖了一枚「开门红」的章。"],
      ["从右边吃", "栗子在最后一口。小灯笑眯眯地说，等好吃的东西，有时候也挺开心。"],
    ],
  },
};

const encounters = {
  engineer: {
    question: "你也来啦！我在数窗外经过的车。今天终于有件事不用写程序了。",
    choices: [
      ["一起数", "第七辆车是辆送面包的小货车。张三说，这是他今天最喜欢的测试结果。"],
      ["猜下一辆车的颜色", "你刚说完蓝色，一辆蓝色小货车就拐过街角。张三把这叫作「满分预测」。"],
    ],
  },
  product: {
    question: "我一直想给小灯提个建议。你说，窗边还缺点什么？",
    choices: [
      ["一张留言纸", "李四在杯套上写下第一句。「坐在这里的人，可以什么都不做。」"],
      ["一盆小绿植", "李四把橘子籽包进纸巾。「明天上天台，咱们去试试看。」"],
    ],
  },
  designer: {
    question: "看对面那块招牌，反光刚好落在玻璃上。给这个颜色取个名字吧？",
    choices: [
      ["汽水蓝", "王五在餐巾上点了几个小圆圈。「得给它留一点冒泡的地方。」"],
      ["午夜莓果", "王五把果酱盖子放在窗台比了比。「真像，我要把这个名字记下来。」"],
    ],
  },
};

export const shopMarkup = `
<dialog id="shop-dialog" aria-labelledby="shop-title">
  <div class="section-title">
    <h2 id="shop-title">深夜便利店</h2>
    <button id="close-shop" type="button" class="quiet" aria-label="离开柜台">关闭 ×</button>
  </div>
  <canvas width="208" height="54" aria-hidden="true"></canvas>
  <div class="shop-counter" aria-live="polite">
    <strong id="shop-item"></strong><p id="shop-line"></p>
  </div>
  <div id="shop-items">
    ${Object.entries(items).map(([id, item]) =>
      `<button type="button" data-shop-item="${id}">${item.title}</button>`).join("")}
  </div>
  <div id="shop-choices">
    <button type="button" data-shop-choice="0"></button>
    <button type="button" data-shop-choice="1"></button>
  </div>
  <button type="button" id="shop-again">再挑一次</button>
</dialog>`;

export function setupShop({ read, onToggle }) {
  const dialog = document.querySelector("#shop-dialog");
  const find = selector => dialog.querySelector(selector);
  const choices = dialog.querySelectorAll("[data-shop-choice]");
  const products = find("#shop-items");
  const again = find("#shop-again");
  let guest, item, reply;
  function paint() {
    const scene = guest ? encounters[guest.id] : items[item];
    find("#shop-title").textContent = guest ? "窗边的" + guest.name : "店员小灯";
    find("#shop-item").textContent = guest ? "下班以后的偶遇" : scene?.title ?? "今夜也亮着灯";
    find("#shop-line").textContent = reply ?? scene?.question ??
      "欢迎光临！来点热的，还是给自己挑份小点心？";
    products.hidden = !!scene;
    find("#shop-choices").hidden = !scene || !!reply;
    again.hidden = !reply;
    again.textContent = guest ? "再聊几句" : "再挑一次";
    for (const [i, button] of choices.entries()) {
      button.textContent = scene?.choices[i][0] ?? "";
      button.onclick = () => {
        reply = scene.choices[i][1];
        paint();
        again.focus();
      };
    }
    drawCounter(find("canvas").getContext("2d"), item, guest);
  }
  for (const button of products.children) {
    button.onclick = () => {
      item = button.dataset.shopItem;
      paint();
      choices[0].focus();
    };
  }
  again.onclick = () => {
    item = reply = null;
    paint();
    (guest ? choices[0] : products.firstElementChild).focus();
  };
  find("#close-shop").onclick = () => dialog.close();
  dialog.addEventListener("close", onToggle);
  return {
    open(target = SHOP_CLERK) {
      guest = target === SHOP_GUEST && shopGuest(read());
      if (target === SHOP_GUEST && !guest) return;
      item = target.item;
      reply = null;
      paint();
      dialog.showModal();
      onToggle();
    },
    render() {
      if (dialog.open && guest && guest !== shopGuest(read())) dialog.close();
    },
  };
}

const ink = "#272942", cream = "#fff1c9", neon = "#83f4dc", rose = "#ec6681";
function brush(ctx) {
  return (x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
}

function face(rect, x, y, guest) {
  const hair = guest ? "#384139" : "#8a4245";
  const color = guest ? guest.color : "#3aa696";
  rect(x - 8, y - 23, 16, 12, hair);
  rect(x - 6, y - 25, 12, 3, hair);
  rect(x - 6, y - 20, 12, 9, "#ffc78e");
  rect(x - 6, y - 21, 5, 3, hair);
  for (const dx of [-4, 2]) rect(x + dx, y - 17, 2, 2, ink);
  rect(x - 1, y - 13, 2, 1, "#af4d44");
  rect(x - 8, y - 10, 16, 10, color);
  rect(x - 4, y - 10, 8, 2, cream);
  rect(x - 11, y - 8, 3, 7, "#ffc78e");
  rect(x + 8, y - 8, 3, 7, "#ffc78e");
  if (!guest) {
    rect(x - 8, y - 26, 16, 5, "#329486");
    rect(x - 10, y - 23, 20, 2, neon);
    rect(x - 1, y - 26, 3, 3, cream);
    rect(x, y - 6, 6, 3, cream);
  } else if (guest.id === "engineer") {
    rect(x - 6, y - 18, 12, 1, ink);
    for (const dx of [-6, 1]) rect(x + dx, y - 15, 5, 1, ink);
  } else if (guest.id === "designer") rect(x + 3, y - 23, 4, 3, "#ffd06d");
}

function product(rect, x, y, kind) {
  if (kind === "milk") {
    rect(x - 5, y - 13, 10, 13, cream);
    rect(x - 3, y - 16, 6, 4, cream);
    rect(x - 4, y - 17, 8, 2, "#63c7c5");
    rect(x - 5, y - 9, 10, 6, "#6ea9dd");
    rect(x - 2, y - 8, 3, 3, cream);
  } else if (kind === "rice") {
    for (let i = 0; i < 6; i++) rect(x - i - 3, y - 12 + i * 2, 6 + i * 2, 2, cream);
    rect(x - 4, y - 7, 8, 7, "#364941");
    rect(x - 1, y - 10, 2, 1, "#c7754f");
  } else {
    rect(x - 7, y - 11, 14, 11, "#da8654");
    rect(x - 5, y - 13, 10, 12, "#ffd47b");
    rect(x - 4, y - 10, 8, 8, cream);
    rect(x - 2, y - 8, 4, 4, "#bb6150");
  }
}

function drawCounter(ctx, item, guest) {
  const rect = brush(ctx);
  rect(0, 0, 208, 54, "#363759");
  rect(0, 4, 208, 2, neon);
  for (let i = 0; i < 14; i++) {
    const h = 10 + i * 17 % 23;
    rect(i * 16, 44 - h, 14, h, "#21263f");
    for (let j = 0; j < h - 4; j += 6)
      rect(i * 16 + 4, 46 - h + j, 5, 3, (i + j) % 3 ? "#596184" : "#ffbd78");
  }
  for (const x of [27, 180]) {
    rect(x, 0, 2, 12, ink);
    rect(x - 5, 12, 12, 4, rose);
    rect(x - 8, 16, 18, 3, "#ffac77");
    rect(x - 4, 19, 10, 2, cream);
  }
  face(rect, 71, 44, guest);
  rect(0, 42, 208, 12, "#b46b55");
  rect(0, 42, 208, 4, "#ffd39e");
  rect(0, 46, 208, 2, "#8e5050");
  if (item) {
    rect(113, 43, 28, 2, cream);
    product(rect, 127, 43, item);
  } else {
    product(rect, 106, 43, "milk");
    product(rect, 126, 43, "rice");
    product(rect, 149, 43, "roll");
  }
}

const packages = ["#f07f67", "#f1bc59", "#9987bf", "#51aa96", "#e7c7a2"];
function shelf(rect, x, bottles) {
  rect(x, 200, 140, 52, "#44345177");
  rect(x, 195, 137, 50, ink);
  rect(x + 2, 197, 133, 46, "#845364");
  rect(x, 190, 137, 9, bottles ? "#287374" : "#b84c63");
  rect(x, 190, 137, 2, bottles ? neon : "#ffad7e");
  for (const top of [204, 225]) {
    rect(x + 5, top - 4, 127, 17, "#51384b");
    for (let i = 0; i < 10; i++) {
      const left = x + 8 + i * 12;
      const shade = packages[(Math.floor(i / 2) + top) % packages.length];
      if (bottles) {
        rect(left + 2, top - 2, 5, 4, cream);
        rect(left + 2, top - 3, 5, 2, shade);
        rect(left, top + 1, 9, 12, cream);
        rect(left, top + 4, 9, 6, shade);
        rect(left + 3, top + 5, 3, 3, cream);
      } else {
        rect(left, top, 10, 13, shade);
        rect(left, top, 10, 2, "#ffe6a5");
        rect(left + 2, top + 4, 5, 5, cream);
        rect(left + 1, top + 10, 7, 1, ink);
      }
    }
    rect(x + 3, top + 13, 130, 3, "#df9d73");
    for (const dx of [13, 49, 83, 111]) rect(x + dx, top + 13, 10, 3, cream);
  }
  for (const dx of [9, 19, 109, 119]) rect(x + dx, 194, 6, 2, cream);
}

function paintShop(ctx, phase, guest, weather) {
  const rect = brush(ctx);
  const night = phase.label === "夜晚";
  function label(text, x, y, color, size = 8) {
    ctx.fillStyle = color;
    ctx.font = 'bold ' + size + 'px "Microsoft YaHei", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(text, x, y);
  }

  // Long windows, a skyline, and the opposite side of the street.
  rect(0, 0, 420, 280, ink);
  rect(0, 26, 420, 64, phase.sky);
  rect(0, 76, 420, 50, phase.horizon);
  if (night && weather === "clear") {
    for (let i = 0; i < 38; i++) rect((i * 113) % 420, 28 + i * 7 % 40, 1, 1, cream);
    rect(358, 34, 12, 12, cream);
    rect(356, 36, 16, 8, cream);
    rect(361, 33, 11, 10, phase.sky);
  }
  for (let i = 0; i < 22; i++) {
    const left = i * 20;
    const top = 50 + i * 137 % 31;
    rect(left, top, 19, 104 - top, phase.city);
    for (let y = top + 3; y < 96; y += 6)
      for (let x = left + 3; x < left + 17; x += 6)
        rect(x, y, 3, 3, night && (y + x) % 5 < 2 ? "#ffc779" : "#616691");
  }
  if (weather !== "clear") rect(0, 26, 420, 76, "#3d508b61");
  rect(0, 102, 420, 4, "#8c7594");
  rect(0, 108, 420, 17, "#534f7b");
  for (let i = 0; i < 12; i++) rect(8 + i * 36, 115, 18, 2, "#98869e");
  for (const x of [0, 12, 78, 161, 274, 321, 385, 415]) {
    rect(x, 25, 6, 100, ink);
    rect(x, 25, 2, 100, "#637089");
  }
  rect(0, 126, 420, 5, "#39928d");
  rect(0, 126, 420, 1, neon);

  // Peach and indigo tiles under the shop lights.
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 14; i++) {
      const left = i * 32, top = 131 + j * 20;
      rect(left, top, 32, 20, "#927584");
      rect(left, top, 31, 19, (i + j) % 2 ? "#c09591" : "#d3aa99");
      rect(left, top, 31, 1, "#ebbe9d");
    }
  }
  for (const x of [48, 214, 347]) {
    for (let j = 0; j < 13; j++)
      rect(x - 21 - j, 134 + j * 4, 42 + 2 * j, 4, "#ffdf962c");
  }
  rect(154, 201, 112, 49, "#74455b");
  rect(155, 202, 110, 44, "#336b71");
  rect(158, 205, 104, 38, "#458382");
  for (let j = 0; j < 5; j++) {
    rect(183 - j * 3, 214 + j * 3, 3, 3, neon);
    rect(234 + j * 3, 214 + j * 3, 3, 3, neon);
  }
  label("24 H", 210, 225, "#abdebd", 12);

  // Left glass door, drinks cooler and a striped canopy.
  rect(14, 28, 63, 108, ink);
  rect(18, 36, 54, 95, "#396181");
  rect(20, 38, 50, 87, night ? "#324562" : "#719ca4");
  for (let i = 0; i < 6; i++) {
    rect(21 + i * 8, 82 + i * 3, 7, 35, "#4c6180");
    rect(22 + i * 8, 98, 4, 3, i % 2 ? rose : neon);
  }
  rect(23, 55, 44, 16, ink);
  rect(25, 57, 40, 12, "#754358");
  label("出 口", 45, 66, cream);
  rect(62, 82, 4, 22, "#ffc384");
  rect(17, 129, 57, 3, "#70b9b8");
  rect(17, 136, 57, 3, "#684763");
  rect(87, 38, 68, 101, ink);
  rect(90, 41, 62, 12, "#36878a");
  rect(92, 43, 58, 7, neon);
  rect(91, 54, 60, 75, "#377283");
  for (let y = 60; y <= 110; y += 24) {
    for (let i = 0; i < 6; i++) {
      const x = 93 + i * 10;
      rect(x + 1, y, 5, 4, cream);
      rect(x, y + 3, 8, 12, "#ffe3be");
      rect(x, y + 6, 8, 7, packages[(i + y) % 5]);
    }
    rect(91, y + 15, 60, 2, neon);
  }
  rect(119, 53, 3, 77, ink);
  rect(92, 54, 58, 74, "#a5f8ff30");
  rect(115, 79, 2, 16, cream);
  rect(124, 79, 2, 16, cream);

  // A warm counter with a register, a pot and the clerk in a mint cap.
  rect(161, 32, 118, 84, "#764259");
  rect(166, 40, 108, 69, "#a7585d");
  for (let i = 0; i < 12; i++) rect(168 + i * 9, 42, 2, 62, "#b86764");
  rect(174, 47, 86, 24, "#6a3753");
  rect(176, 49, 82, 20, "#332b48");
  label("夜 灯 便 利 店", 217, 63, "#ffc281", 10);
  face(rect, 215, 109, null);
  rect(156, 108, 120, 47, "#6a3c55");
  rect(158, 118, 116, 31, "#b84960");
  rect(158, 122, 116, 3, "#f38b73");
  rect(154, 105, 124, 12, "#e89369");
  rect(154, 106, 124, 5, "#ffdc9b");
  rect(158, 145, 116, 3, "#e66e63");
  label("小 灯", 215, 139, cream, 10);
  rect(168, 85, 28, 21, ink);
  rect(171, 88, 22, 11, "#34888a");
  rect(175, 91, 14, 2, neon);
  rect(166, 104, 32, 5, "#64536a");
  rect(236, 94, 29, 15, "#724255");
  rect(238, 96, 25, 9, "#ffba65");
  for (let x = 242; x < 265; x += 8) {
    rect(x, 88, 1, 13, "#60334c");
    rect(x - 2, 97, 5, 5, cream);
  }

  // Window seats stay in place when the last visitor goes home.
  rect(288, 100, 120, 31, "#7b4458");
  rect(292, 107, 112, 22, "#ab615c");
  rect(287, 97, 122, 7, "#efa36e");
  rect(287, 97, 122, 2, "#ffd49a");
  for (const x of [304, 344, 384]) {
    rect(x - 11, 155, 22, 3, "#70506a");
    rect(x - 2, 137, 4, 19, ink);
    rect(x - 12, 131, 24, 8, "#923850");
    rect(x - 11, 131, 22, 4, rose);
  }
  if (guest) {
    rect(328, 78, 32, 13, ink);
    label(guest.name, 344, 88, cream);
    face(rect, 344, 132, guest);
    rect(339, 132, 4, 11, ink);
    rect(346, 132, 4, 11, ink);
    product(rect, 366, 100, "milk");
  }
  for (const x of [302, 383]) {
    rect(x, 22, 2, 17, ink);
    rect(x - 6, 39, 14, 4, "#eb665c");
    rect(x - 10, 43, 22, 6, "#f69658");
    rect(x - 7, 49, 16, 3, "#ffe9a6");
    for (let i = 0; i < 10; i++) rect(x - 8 - i, 52 + i * 4, 16 + 2 * i, 4, "#ffcf6733");
  }
  shelf(rect, 0, false);
  shelf(rect, 282, true);
  for (const x of [146, 264]) {
    rect(x, 244, 10, 6, "#763d5a");
    rect(x - 1, 242, 12, 3, "#e28063");
    rect(x + 4, 235, 3, 7, "#346758");
    rect(x - 2, 235, 7, 4, "#539b67");
    rect(x + 5, 231, 7, 5, "#7ab568");
  }

  rect(0, 0, 420, 25, "#252644");
  rect(0, 4, 420, 5, rose);
  rect(0, 12, 420, 3, "#299791");
  rect(0, 13, 420, 1, neon);
  for (let i = 0; i < 35; i++) {
    rect(i * 12, 21, 12, 7, i % 2 ? "#a33753" : "#308a88");
    rect(i * 12 + 1, 21, 10, 4, i % 2 ? "#ea6968" : "#76c0a5");
  }
  rect(180, 0, 74, 32, ink);
  rect(182, 1, 70, 28, "#356573");
  rect(184, 3, 66, 24, "#1c354f");
  label("24 H", 217, 21, neon, 15);
}

// Cache the hundreds of small shelf and window details. Only the steam and weather move.
let background, paintedPhase, paintedGuest, paintedWeather;
export function drawShop(ctx, visit, t = 0, reduced = false) {
  const { phase, weather } = visit;
  const guest = shopGuest(visit);
  if (!background) {
    background = document.createElement("canvas");
    background.width = 420;
    background.height = 280;
  }
  if (paintedPhase !== phase || guest !== paintedGuest || weather !== paintedWeather) {
    paintShop(background.getContext("2d"), phase, guest, weather);
    paintedPhase = phase;
    paintedGuest = guest;
    paintedWeather = weather;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(background, 0, 0, 840, 560);
  const time = reduced ? 0 : t;
  ctx.fillStyle = "#fff7d477";
  for (let i = 0; i < 8; i++) {
    const rise = Math.floor(time / 110 + i * 3) % 19;
    ctx.fillRect(486 + i % 3 * 14 + Math.round(Math.sin(rise / 4) * 2), 172 - rise, 4, 3);
  }
  if (weather !== "clear") {
    ctx.translate(560, 58);
    ctx.beginPath();
    ctx.rect(0, 0, 268, 134);
    ctx.clip();
    precipitation(ctx, weather, t, reduced, 268, 134);
  }
  ctx.restore();
}
