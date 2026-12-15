import { drawOfficeCat } from "./cat-art.js";

export const SECRET_START = { x: 420, y: 460 };
export const SECRET_EXIT = { x: 98, y: 278, label: "乘电梯", hint: "电梯还停在半层。" };
const projector = { x: 420, y: 340, label: "换胶片", hint: "放映机里还藏着一卷胶片。" };
const booth = { x: 734, y: 314, find: "ticket", label: "取电影票", hint: "取票口露出了一张票根。" };

// The hit boxes include the tops of the sprites for taps. Walking uses the feet.
export function secretTarget(x, y) {
  for (const [spot, top] of [[SECRET_EXIT, 114], [projector, 234], [booth, 154]]) {
    if ((Math.abs(x - spot.x) <= 54 && y >= top && y <= spot.y) ||
      Math.hypot(x - spot.x, y - spot.y) < 68) return spot;
  }
}

const fixtures = [
  [380, 286, 460, 340], [692, 260, 776, 314],
  [26, 476, 332, 546], [508, 476, 814, 546],
];
export function canWalkSecret(x, y) {
  return x >= 28 && x <= 812 && y >= 290 && y <= 530 &&
    !fixtures.some(([left, top, right, bottom]) =>
      x + 10 > left && x - 10 < right && y > top && y - 10 < bottom);
}

export function secretFloorVisible(minute, presses, unlocked) {
  return unlocked || presses >= 3 || minute % 10 === 5;
}

export const elevatorMarkup = `
<dialog id="elevator-dialog" aria-labelledby="elevator-title">
  <div class="section-title">
    <h2 id="elevator-title">小镇电梯</h2>
    <button id="close-elevator" type="button" class="quiet" aria-label="关闭电梯">关闭 ×</button>
  </div>
  <div class="elevator-panel">
    <button id="elevator-star" type="button" aria-label="点亮星星" aria-describedby="elevator-hint">
      <span aria-hidden="true">★</span><i></i><i></i><i></i>
    </button>
    <p id="elevator-hint" role="status"></p>
  </div>
  <div class="elevator-floors">
    <button type="button" data-floor="roof"><b>R</b>天台</button>
    <button type="button" data-floor="home"><b>8</b>私人公寓</button>
    <button type="button" data-floor="secret" hidden><b>1½</b>星空放映室</button>
    <button type="button" data-floor="office"><b>1</b>共享办公室</button>
    <button type="button" data-floor="shop"><b>B1</b>深夜便利店</button>
  </div>
</dialog>
<dialog id="cinema-dialog" aria-labelledby="cinema-title">
  <div class="section-title">
    <h2 id="cinema-title"></h2>
    <button id="close-cinema" type="button" class="quiet" aria-label="关闭放映室物件">关闭 ×</button>
  </div>
  <canvas width="224" height="100" aria-hidden="true"></canvas>
  <div class="cinema-ticket" hidden><b>星空放映室</b><span></span><strong>1½</strong></div>
  <p id="cinema-line" role="status"></p>
  <button id="cinema-action" type="button"></button>
</dialog>`;

const films = [
  { title: "《月亮值夜班》", line: "楼顶的橘猫接过夜班，月亮终于能打个盹了。", note: "票背有一行小字「散场后请替我关一下月亮。」" },
  { title: "《云朵特快》", line: "列车经过第七朵云。乘客睡着了，尾巴还在摇。", note: "票背盖着一个爪印「凭此票可携带一朵云上车。」" },
];
let reel = 0;

export function setupElevator({ onToggle, onFloor, read, onDiscover }) {
  const lift = document.querySelector("#elevator-dialog");
  const star = lift.querySelector("#elevator-star");
  const hint = lift.querySelector("#elevator-hint");
  const floors = lift.querySelectorAll("[data-floor]");
  const secret = lift.querySelector('[data-floor="secret"]');
  const cinema = document.querySelector("#cinema-dialog");
  for (const dialog of [lift, cinema]) {
    dialog.querySelector(".quiet").onclick = () => dialog.close();
    dialog.addEventListener("close", onToggle);
  }

  let presses, minute, visit = 0, pending = false;
  function updatePanel() {
    const { floor, unlocked } = read();
    const visible = floor === "secret" || secretFloorVisible(minute, presses, unlocked);
    secret.hidden = !visible;
    star.disabled = pending || visible;
    star.querySelectorAll("i").forEach((light, i) => light.classList.toggle("lit", visible || i < presses));
    hint.textContent = pending ? "正在点亮半层的按钮…" :
      unlocked ? "半层已常亮。放映室随时为你留座。" :
      visible ? "叮！两层之间多了一个按钮。" :
      presses ? `再按 ${3 - presses} 次星星，听听门后的声音。` : "按三次星星，看看两层之间有什么。";
    for (const button of floors) {
      const current = button.dataset.floor === floor;
      button.disabled = pending || current;
      button.setAttribute("aria-current", current ? "location" : "false");
    }
  }
  star.onclick = () => {
    presses++;
    updatePanel();
    if (!secret.hidden) secret.focus();
  };
  for (const button of floors) {
    button.onclick = async () => {
      if (pending) return;
      const next = button.dataset.floor;
      if (next === "secret" && !read().unlocked) {
        const selection = visit;
        let failed = false;
        pending = true;
        updatePanel();
        try {
          await onDiscover();
        } catch {
          failed = true;
        }
        pending = false;
        if (!lift.open) return;
        updatePanel();
        // Escape and reopening during a save must not send the player to a stale selection.
        if (selection !== visit) return;
        if (failed) {
          hint.textContent = "半层没能记下来，再按一次试试。";
          return;
        }
      }
      lift.close();
      onFloor(next);
    };
  }

  function inspect(target) {
    const preview = cinema.querySelector("canvas");
    const ticket = cinema.querySelector(".cinema-ticket");
    const action = cinema.querySelector("#cinema-action");
    const showing = target === projector;
    let flipped = false;
    cinema.querySelector("h2").textContent = showing ? "老放映机" : "半层取票机";
    preview.hidden = !showing;
    ticket.hidden = showing;
    function render() {
      const film = films[reel];
      if (showing) paintFilm(preview.getContext("2d"), reel);
      else ticket.querySelector("span").textContent = flipped ? "猫爪专座 · 01" : film.title;
      cinema.querySelector("#cinema-line").textContent = showing ? film.title + film.line :
        flipped ? film.note : "咔哒。票还热着，背面好像有字。";
      action.textContent = showing ? "换一卷胶片" : flipped ? "翻回正面" : "翻到背面";
    }
    action.onclick = () => {
      if (showing) reel = (reel + 1) % films.length;
      else flipped = !flipped;
      render();
    };
    render();
    cinema.showModal();
    onToggle();
  }
  return {
    open() {
      visit++;
      minute = new Date().getMinutes();
      presses = 0;
      updatePanel();
      lift.showModal();
      onToggle();
    },
    inspect,
  };
}

function pixels(ctx) {
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function disc(x, y, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      const dx = Math.round(Math.sqrt(r * r - dy * dy));
      rect(x - dx, y + dy, 2 * dx + 1, 1, color);
    }
  }
  return { rect, disc };
}

// A frame of film, shared between the projector preview and the big screen.
function paintFilm(ctx, film) {
  const { rect, disc } = pixels(ctx);
  const sky = film ? ["#4c447e", "#695595", "#98699f", "#ce809e", "#fa9f88", "#ffbf90"] :
    ["#192651", "#203367", "#304883", "#465c9b", "#786eac", "#b883ae"];
  sky.forEach((color, i) => rect(0, i * 14, 224, 100 - i * 14, color));
  for (let i = 1; i < 72; i++) {
    const x = (i * 83) % 223, y = (i * i * 13 + i * 7) % 61;
    rect(x, y, 1, 1, i % 4 ? "#fff3d3" : "#96dae7");
  }
  const moonX = film ? 170 : 55;
  disc(moonX, 37, 31, "#ffcd8a1a");
  disc(moonX, 37, 24, "#ffedb325");
  disc(moonX, 37, 19, "#ffedb3");
  if (film) {
    for (let i = 0; i < 20; i++) {
      const x = i * 12, y = 67 + Math.round(8 * Math.sin(i));
      disc(x, y, 13, "#ffe2b5");
      disc(x, y + 4, 14, "#f5a494");
    }
    rect(0, 74, 224, 26, "#f5a494");
    rect(0, 88, 224, 4, "#553153");
    for (const x of [-42, 34, 110, 186]) {
      rect(x + 4, 58, 64, 30, "#432947");
      rect(x, 61, 72, 23, "#b74450");
      rect(x, 61, 72, 3, "#fc8260");
      for (let i = 0; i < 4; i++) {
        rect(x + 5 + i * 16, 66, 12, 10, "#613052");
        rect(x + 7 + i * 16, 67, 8, 8, "#ffda86");
      }
      rect(x, 79, 72, 2, "#ffbf72");
    }
    drawOfficeCat(ctx, 79, 59, "sleep");
  } else {
    rect(45, 29, 6, 3, "#f9d290");
    rect(63, 40, 5, 4, "#f9d290");
    for (const x of [14, 122, 188]) {
      rect(x, 45, 31, 2, "#fff0e85e");
      rect(x + 6, 43, 16, 2, "#fff0e85e");
    }
    for (let i = 0; i < 19; i++) {
      const top = 57 + (i * 17) % 25;
      rect(i * 12, top, 13, 100 - top, i % 2 ? "#313960" : "#39446d");
      for (let y = top + 4; y < 99; y += 6) {
        rect(i * 12 + 2, y, 3, 3, y % 3 ? "#6778a2" : "#ffc786");
        rect(i * 12 + 8, y, 2, 3, y % 4 ? "#475688" : "#9cdece");
      }
    }
    rect(107, 78, 117, 22, "#1b2244");
    rect(103, 75, 121, 5, "#111735");
    rect(103, 75, 121, 1, "#8baed7");
    drawOfficeCat(ctx, 146, 76);
  }
}

function paintRoom(ctx, film) {
  const { rect, disc } = pixels(ctx);
  const dark = "#14152d", gold = "#f6bb70", light = "#ffe8a2";
  rect(0, 0, 420, 280, dark);
  // Paneled walls, floorboards and a central runner between the rows of seats.
  for (let x = 0; x < 420; x += 21) {
    rect(x, 8, 20, 120, "#352c4d");
    rect(x, 8, 2, 120, "#453555");
    rect(x + 4, 89, 12, 35, "#28233f");
  }
  rect(0, 4, 420, 2, "#b0684e");
  rect(0, 130, 420, 2, "#97644d");
  for (let row = 0; row < 10; row++) {
    const y = 139 + row * 14;
    rect(0, y, 420, 13, row % 2 ? "#34304c" : "#383452");
    for (let x = (row % 2) * 30; x < 420; x += 60) {
      rect(x, y, 1, 14, "#26233f");
      rect(x + 9, y + 4, 24, 1, "#403854");
    }
  }
  rect(168, 139, 84, 141, "#4d2545");
  rect(172, 139, 76, 141, "#b86c59");
  rect(174, 139, 72, 141, "#762c49");
  for (let y = 144; y < 280; y += 14) {
    for (const x of [178, 241]) {
      rect(x, y, 1, 5, "#f0ac73");
      rect(x - 1, y + 2, 3, 1, "#f0ac73");
    }
    for (let x = 189; x < 240; x += 14) rect(x, y, 3, 2, "#88384d");
  }

  // Stage, brass marquee, and drawn velvet curtains.
  rect(88, 13, 244, 124, dark);
  rect(94, 20, 232, 108, "#b16a51");
  ctx.save();
  ctx.translate(98, 24);
  paintFilm(ctx, film);
  ctx.restore();
  for (const x of [78, 322]) {
    rect(x, 8, 20, 129, "#5b223f");
    for (let dx = 0; dx < 20; dx += 7) {
      rect(x + dx, 8, 5, 127, "#9b304b");
      rect(x + dx, 8, 2, 126, "#dc5354");
    }
    rect(x - 1, 86, 22, 6, "#b16349");
    rect(x - 1, 86, 22, 2, gold);
  }
  rect(74, 7, 272, 12, "#54263f");
  rect(74, 7, 272, 2, gold);
  for (let x = 80; x < 345; x += 10) {
    disc(x, 13, 4, "#ffe79925");
    rect(x - 1, 12, 3, 3, light);
  }
  for (const x of [49, 367]) {
    disc(x, 35, 24, "#ffbe6621");
    disc(x, 35, 15, "#ffbe6635");
    rect(x - 5, 25, 11, 21, dark);
    rect(x - 3, 27, 7, 17, light);
    rect(x - 6, 25, 13, 2, gold);
    rect(x - 6, 44, 13, 2, gold);
  }

  // Elevator doors and a lit pair of arrows.
  rect(21, 60, 56, 79, dark);
  rect(24, 63, 50, 76, "#a6715c");
  rect(26, 65, 46, 74, "#362939");
  for (const x of [28, 50]) {
    rect(x, 68, 20, 71, "#595c77");
    rect(x, 68, 3, 71, "#777d91");
    rect(x + 9, 68, 2, 71, "#696d89");
    rect(x + 13, 68, 4, 71, "#696d89");
  }
  rect(34, 54, 30, 12, dark);
  for (let i = 0; i < 5; i++) {
    rect(42 - i, 57 + i, 1 + 2 * i, 1, light);
    rect(55 - i, 61 - i, 1 + 2 * i, 1, "#8ee7d0");
  }
  rect(22, 139, 54, 3, "#c68b65");
  rect(24, 142, 50, 7, "#ffd48822");

  // Ticket dispenser with a paper stub poking out.
  rect(344, 151, 48, 8, "#14152d90");
  rect(346, 82, 42, 75, dark);
  rect(349, 84, 36, 69, "#23706e");
  rect(349, 84, 3, 69, "#6aac91");
  rect(354, 91, 26, 22, dark);
  rect(356, 93, 22, 18, "#132f42");
  disc(367, 104, 4, gold);
  for (const [x, y] of [[360, 101], [364, 97], [370, 97], [374, 101]]) disc(x, y, 1, gold);
  rect(344, 78, 46, 11, "#963856");
  for (let x = 344; x < 390; x += 10) rect(x, 78, 5, 11, light);
  rect(354, 119, 26, 6, dark);
  rect(359, 121, 16, 13, light);
  rect(362, 126, 10, 2, "#b56150");
  for (let x = 356; x < 380; x += 4) rect(x, 143, 2, 6, dark);

  // Twin reels, lens beam and a rolling projection table.
  for (let i = 0; i < 26; i++) rect(134 + 3 * i, 123 + i, 154 - 6 * i, 1, "#fff3c128");
  rect(188, 165, 45, 7, "#15152c99");
  rect(190, 150, 40, 20, dark);
  rect(193, 152, 34, 14, "#704054");
  rect(188, 148, 44, 4, gold);
  rect(194, 127, 32, 21, dark);
  rect(197, 137, 26, 9, "#607c8a");
  rect(201, 140, 9, 3, "#2c3654");
  rect(216, 140, 3, 3, "#88ffd1");
  for (const x of [199, 221]) {
    disc(x, 126, 11, dark);
    disc(x, 126, 9, "#80a9b4");
    disc(x, 126, 7, "#475375");
    for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) disc(x + dx, 126 + dy, 2, dark);
    rect(x - 1, 125, 3, 3, gold);
  }
  // Upholstered seats face the screen. A tiny tub of popcorn was left behind.
  for (const start of [13, 254]) {
    for (let x = start; x < start + 152; x += 38) {
      rect(x, 231, 39, 42, dark);
      rect(x + 3, 226, 32, 39, "#62223d");
      rect(x + 5, 223, 28, 37, "#9c314c");
      rect(x + 6, 224, 26, 3, "#ec685d");
      rect(x + 8, 229, 22, 26, "#ae3a50");
      rect(x + 18, 241, 3, 3, "#74233f");
      rect(x, 237, 5, 14, "#9f5b50");
      rect(x, 237, 5, 3, gold);
      rect(x + 11, 266, 16, 2, "#584359");
    }
  }
  for (let i = 0; i < 5; i++) rect(110 + 3 * i, 212, 3, 12, i % 2 ? light : "#e4534e");
  for (let i = 0; i < 6; i++) disc(110 + 3 * i, 211 - (i % 3), 2, i % 2 ? gold : light);
}

let backdrop, lastReel;
export function drawSecretRoom(ctx, t = 0, reduced = false) {
  if (!backdrop) {
    backdrop = document.createElement("canvas");
    backdrop.width = 420;
    backdrop.height = 280;
  }
  if (lastReel !== reel) {
    paintRoom(backdrop.getContext("2d"), reel);
    lastReel = reel;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(backdrop, 0, 0, 840, 560);
  if (!reduced) {
    ctx.fillStyle = "#fff5ce";
    for (const [x, y] of [[246, 98], [402, 126], [462, 76], [582, 100]]) {
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t / 680 + x);
      ctx.fillRect(x - 4, y, 10, 2);
      ctx.fillRect(x, y - 4, 2, 10);
    }
  }
  ctx.restore();
}
