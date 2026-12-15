import { drawOfficeCat } from "./cat-art.js";
import { canCatMove, catPlayTarget, jumpCat } from "./cat-play.js";
import { daylightAt, drawDaylight, lampBulb } from "./daylight.js";
import { precipitation, weatherLine } from "./weather.js";
import { canWalkRoof, drawRooftop, roofTarget, ROOF_EXIT, ROOF_VIEW, GARDEN } from "./rooftop.js";
import { drawGarden } from "./garden.js";

export const WIDTH = 840,
  HEIGHT = 560;
export const FLOWCHART = { x: 385, y: 360 };
export const NOTICE_WALL = { x: 420, y: 72 };
export const PRINTER = { x: 71, y: 253 };
export const COFFEE = { x: 735, y: 382 };
const catSpots = [
  { x: 172, y: 151, place: "张三的桌上", pose: "sit", resident: "engineer", line: "用爪子按了一下回车键。" },
  { x: 674, y: 151, place: "李四的桌上", pose: "sleep", resident: "product", line: "往本子上又挪了两厘米。" },
  { x: 488, y: 361, place: "王五面前的共用桌上", pose: "sit", resident: "designer", line: "用尾巴尖扫了扫你的手心。" },
  { x: 103, y: 398, place: "休息区的沙发上", pose: "sleep", line: "翻了个身，给你让出半张沙发。" },
];

export function officeCat({ name, joinedDay }, day) {
  if (!name) return null;
  const first = ["回车", "饭团", "周五"].indexOf(name);
  const elapsed = day - (joinedDay ?? 0);
  // Each pair of days visits opposite groups of desks. Reloading never rerolls the spot.
  const pair = Math.floor(elapsed / 2);
  const offset = pair === 0 ? 0 : (Math.imul(pair, 0x9e3779b1) >>> 31) * 2;
  const index = (first + (elapsed & 1) + offset) % catSpots.length;
  return { ...catSpots[index], name };
}
export const OBSTACLES = [
  { x: 150, y: 120, w: 190, h: 48 },
  { x: 505, y: 120, w: 190, h: 48 },
  { x: 350, y: 330, w: 160, h: 45 },
  { x: 55, y: 350, w: 95, h: 90 },
  { x: 680, y: 355, w: 110, h: 65 },
  { x: 40, y: 110, w: 40, h: 50 },
  { x: 760, y: 110, w: 40, h: 50 },
  { x: 37, y: 222, w: 68, h: 31 },
];
export function canMove(x, y) {
  return (
    x >= 28 &&
    x <= 812 &&
    y >= 105 &&
    y <= 530 &&
    !OBSTACLES.some(
      (o) =>
        x + 10 > o.x && x - 10 < o.x + o.w && y > o.y && y - 10 < o.y + o.h,
    )
  );
}
export function nearestNPC(player, npcs) {
  return [...npcs]
    .sort(
      (a, b) =>
        Math.hypot(a.x - player.x, a.y - player.y) -
        Math.hypot(b.x - player.x, b.y - player.y),
    )
    .find((n) => Math.hypot(n.x - player.x, n.y - player.y) < 82);
}

export function nearestSceneTarget(player, npcs, hasFlowchart, cat) {
  let target = nearestNPC(player, npcs);
  if (Math.hypot(player.x - NOTICE_WALL.x, player.y - NOTICE_WALL.y) < 74)
    return NOTICE_WALL;
  let best = target ? Math.hypot(target.x - player.x, target.y - player.y) : Infinity;
  for (const item of [COFFEE, PRINTER, hasFlowchart && FLOWCHART, cat]) {
    if (!item) continue;
    const distance = Math.hypot(item.x - player.x, item.y - player.y);
    if (distance < (item === COFFEE ? 94 : 62) && distance < best) {
      best = distance;
      target = item;
    }
  }
  return target;
}

export function createWorld(canvas, npcs, player, { avatar, garden, onInteract, onTalk, onMove, onTick }) {
  const ctx = canvas.getContext("2d");
  const keys = new Set();
  let last = 0,
    frame = 0,
    enabled = true,
    reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ambient = {};
  let focusId = null;
  let lampPlacement = null;
  let phase = daylightAt(new Date());
  let weather = "clear";
  let roof = null, room = null;
  let working = false;
  let cat = null;
  let playing = null, trick = null, jump = null;
  const catWalk = (x, y) => canCatMove(x, y, OBSTACLES);
  let happyUntil = 0;
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const text = (s, x, y, c = "#e9ecda", size = 13) => {
    ctx.font = `${size}px "Microsoft YaHei", sans-serif`;
    ctx.fillStyle = c;
    ctx.textAlign = "center";
    ctx.fillText(s, x, y);
  };
  function plant(x, y) {
    rect(x - 12, y, 24, 18, "#b36c52");
    rect(x - 9, y + 18, 18, 5, "#784c3c");
    rect(x - 3, y - 27, 6, 30, "#396544");
    rect(x - 20, y - 18, 20, 12, "#578356");
    rect(x, y - 29, 20, 12, "#75a262");
    rect(x + 3, y - 8, 16, 10, "#446c4a");
  }
  function noticeWall() {
    rect(363, 12, 114, 62, "#72523b");
    rect(366, 15, 108, 56, "#f0c783");
    rect(369, 18, 102, 50, "#b27b52");
    for (const [x, y, color] of [[375, 23, "#f8da88"], [379, 47, "#a7cfb5"], [443, 31, "#f3a783"]]) {
      rect(x, y, 20, 16, color);
      rect(x + 8, y, 4, 3, "#9e573a");
      rect(x + 3, y + 6, 12, 2, "#917456");
      rect(x + 3, y + 10, 8, 2, "#917456");
    }
    rect(402, 24, 36, 38, "#fff3cb");
    rect(413, 21, 14, 6, "#ffda86");
    rect(409, 32, 5, 6, "#d88346");
    rect(426, 32, 5, 6, "#d88346");
    rect(409, 37, 22, 14, "#e79b49");
    rect(413, 40, 3, 4, "#3d3b2f");
    rect(424, 40, 3, 4, "#3d3b2f");
    rect(418, 45, 4, 2, "#703e36");
    rect(415, 51, 10, 5, "#79a99c");
  }
  function desk(x, y, w) {
    rect(x + 5, y + 8, w, 44, "#6d503d");
    rect(x, y, w, 35, "#c8a076");
    rect(x, y, w, 5, "#edc995");
    rect(x + 12, y + 35, 8, 15, "#654e3e");
    rect(x + w - 20, y + 35, 8, 15, "#654e3e");
    rect(x + 35, y - 26, 55, 32, "#263f3d");
    rect(x + 40, y - 22, 45, 22, "#86a8a0");
    rect(x + 45, y - 18, 24, 3, "#d0e4c9");
    rect(x + 45, y - 11, 33, 3, "#4d807c");
    rect(x + 58, y + 6, 10, 8, "#364a40");
    rect(x + 45, y + 18, 55, 8, "#e0d6b3");
    rect(x + w - 34, y + 8, 12, 13, "#e9d9b6");
    rect(x + w - 20, y + 10, 5, 7, "#b68767");
  }
  function lamp(x, y, lowered = false) {
    const shadeY = y - (lowered ? 14 : 27);
    rect(x - 2, shadeY + 4, 4, y - shadeY - 4, "#445f51");
    rect(x, shadeY + 2, 9, 4, "#445f51");
    rect(x + 8, shadeY, 10, 4, "#73908a");
    rect(x + 6, shadeY + 4, 14, 5, "#73908a");
    rect(x + 4, shadeY + 9, 18, 3, "#445f51");
    rect(x + 7, shadeY + 12, 12, 2, "#ffe3a6");
    rect(x - 9, y, 18, 4, "#445f51");
    rect(x - 7, y, 14, 2, "#73908a");
  }
  function drawDeskLamp() {
    const lowered = lampPlacement === "angle-lamp";
    if (lowered) {
      rect(639, 146, 13, 3, "#e8bd7d");
      rect(637, 149, 18, 5, "#e8bd7d");
      rect(609, 151, 12, 3, "#ffe3a6");
    }
    rect(642, 146, 16, 8, lowered ? "#ffe3a6" : "#d0ba91");
    rect(649, 146, 1, 8, "#b69370");
    if (lampPlacement === "writing-desk") {
      // The paper sits beside the keyboard on the shared table.
      const { x, y } = FLOWCHART;
      rect(x - 9, y - 4, 18, 13, "#aa835e");
      rect(x - 9, y - 6, 18, 13, "#f3e5be");
      rect(x - 7, y - 3, 5, 3, "#587963");
      rect(x - 2, y - 2, 4, 1, "#587963");
      rect(x + 1, y - 1, 1, 3, "#587963");
      rect(x, y + 2, 6, 3, "#587963");
      rect(479, 333, 2, 6, "#ae765b");
      rect(483, 335, 2, 4, "#536d60");
      lamp(364, 359);
    } else {
      lamp(628, 150, lowered);
    }
  }
  function person(x, y, color, name, isPlayer = false) {
    const bob =
      !reduced && isPlayer && !playing && keys.size ? Math.sin(frame / 70) * 2 : 0;
    y += bob;
    ctx.globalAlpha = 0.25;
    rect(x - 14, y + 1, 28, 7, "#182d29");
    ctx.globalAlpha = 1;
    rect(x - 10, y - 21, 20, 22, color);
    const skin = isPlayer ? avatar.skin : "#ebbc8a";
    rect(x - 9, y - 44, 18, 20, skin);
    rect(x - 11, y - 46, 22, 9, isPlayer ? "#a66a42" : "#39443a");
    rect(x - 11, y - 39, 5, 7, isPlayer ? "#a66a42" : "#39443a");
    if (isPlayer && avatar.hair === "bob") rect(x - 12, y - 39, 7, 18, "#a66a42");
    if (isPlayer && avatar.hair === "bun") rect(x - 8, y - 52, 11, 8, "#a66a42");
    rect(x + 3, y - 34, 3, 3, "#26342f");
    rect(x - 14, y - 18, 5, 13, skin);
    rect(x + 9, y - 18, 5, 13, skin);
    rect(x - 9, y + 1, 7, 8, "#243c3b");
    rect(x + 3, y + 1, 7, 8, "#243c3b");
    if (isPlayer && !playing) {
      text("▼", x, y - 54, "#f39b79", 15);
    }
    text(name, x + 1, y + 27, "#314438", 14);
    text(name, x, y + 26, isPlayer ? "#faf3d6" : "#eef0d7", 14);
  }
  function draw(t) {
    const elapsed = last ? (t - last) / 1000 : 0;
    const dt = Math.min(elapsed, 0.04);
    last = t;
    frame = t;
    if (enabled && !roof && !room) onTick(elapsed);
    if (enabled && !working) {
      let dx =
          Number(keys.has("d") || keys.has("ArrowRight")) -
          Number(keys.has("a") || keys.has("ArrowLeft")),
        dy =
          Number(keys.has("s") || keys.has("ArrowDown")) -
          Number(keys.has("w") || keys.has("ArrowUp"));
      const len = Math.hypot(dx, dy) || 1;
      dx = (dx / len) * 150 * dt;
      dy = (dy / len) * 150 * dt;
      const pos = playing ?? room ?? roof?.player ?? player;
      const walkable = playing ? catWalk : room?.walk ?? (roof ? canWalkRoof : canMove);
      if (walkable(pos.x + dx, pos.y)) pos.x += dx;
      if (walkable(pos.x, pos.y + dy)) pos.y += dy;
      if (playing?.perch) {
        const d = playing.perch;
        if (pos.x < d.x || pos.x > d.x + d.w || pos.y < d.y || pos.y > d.y + d.h)
          playing.perch = null;
      }
      if (!playing && !roof && !room && (dx || dy)) onMove();
    }
    drawBackground(t);
    drawVisitors(t);
    requestAnimationFrame(draw);
  }
  function drawBackground(t, photo = false) {
    if (room) return room.draw(ctx, t, reduced, phase, weather, photo);
    if (roof) {
      drawRooftop(ctx, phase, weather, t, reduced);
      drawGarden(ctx, garden);
      precipitation(ctx, weather, t, reduced, WIDTH, HEIGHT);
      return;
    }
    rect(0, 0, 840, 560, "#a4ac88");
    rect(0, 0, 840, 85, "#d7d1ad");
    rect(0, 80, 840, 15, "#7f856b");
    for (let y = 100; y < 560; y += 40)
      for (let x = 0; x < 840; x += 40) {
        rect(x, y, 39, 39, ((x + y) / 40) % 2 ? "#a2a88a" : "#a9af90");
        rect(x, y, 39, 1, "#959e80");
      }
    for (const x of [130, 565]) {
      rect(x, 15, 140, 55, "#4e6d63");
      rect(x + 6, 21, 128, 43, "#a9c9bf");
      rect(x + 68, 21, 5, 43, "#e1dbb5");
      rect(x + 6, 41, 128, 4, "#e1dbb5");
      rect(x - 5, 68, 150, 6, "#f1dab1");
    }
    noticeWall();
    rect(210, 270, 430, 28, "#869a7b");
    rect(210, 295, 430, 7, "#7f9274");
    for (const o of OBSTACLES.slice(0, 3)) desk(o.x, o.y, o.w);
    drawDeskLamp();
    // Printer by the west aisle, with a second page still in the tray.
    rect(37, 223, 68, 31, "#354a4a");
    rect(53, 198, 36, 29, "#fff2cb");
    rect(60, 205, 22, 3, "#a0987b");
    rect(60, 211, 11, 3, "#a0987b");
    rect(37, 219, 68, 17, "#c5ceb6");
    rect(41, 221, 58, 4, "#e9e3c9");
    rect(92, 228, 6, 5, "#ce684a");
    rect(48, 239, 46, 6, "#152e33");
    rect(53, 242, 36, 16, "#f6e5b9");
    text("02:00", 71, 254, "#714036", 10);
    rect(55, 350, 95, 90, "#647f69");
    rect(48, 360, 108, 25, "#829c7c");
    rect(48, 400, 108, 25, "#829c7c");
    rect(55, 440, 12, 10, "#4d604f");
    rect(132, 440, 12, 10, "#4d604f");
    rect(680, 355, 110, 65, "#ad8261");
    rect(685, 360, 100, 8, "#dbb78c");
    rect(700, 327, 33, 29, "#384f45");
    rect(708, 333, 17, 10, "#a5c0a4");
    rect(746, 340, 17, 15, "#ead9ae");
    rect(748, 340, 13, 3, "#714d39");
    rect(763, 343, 5, 9, "#ead9ae");
    rect(763, 345, 3, 5, "#a9af90");
    for (let i = 0; i < 3; i++)
      rect(752 + i % 2 * 4, 333 - i * 5, 3, 5, "#fff2cc");
    plant(60, 133);
    plant(780, 133);
    plant(770, 489);
    plant(70, 493);
    drawDaylight(ctx, phase, lampPlacement, weather, t, reduced);
    const labelColor = phase.label === "夜晚" ? "#f4efcb" : "#354937";
    text("休 息 区", 102, 474, labelColor, 13);
    text("咖 啡 角", 735, 445, labelColor, 13);
  }
  function drawWorking(t) {
    // The office position in the save stays untouched while the player is seated.
    const y = !reduced && Math.floor(t / 330) % 2 ? 1 : 0;
    rect(197, 189, 34, 6, "#445543");
    rect(202, 159, 24, 25, avatar.color);
    rect(197, 155 + y, 6, 13, avatar.skin);
    rect(225, 156 - y, 6, 13, avatar.skin);
    rect(203, 138, 22, 21, "#a66a42");
    rect(206, 135, 16, 6, "#c08046");
    rect(205, 157, 18, 4, avatar.skin);
    if (avatar.hair === "bob") rect(202, 152, 24, 11, "#a66a42");
    if (avatar.hair === "bun") rect(209, 129, 10, 8, "#a66a42");
    rect(199, 168, 30, 18, "#394d45");
    rect(201, 169, 26, 13, "#648375");
    text(avatar.name + " · 专注中", 214, 211, "#203c2f", 13);
    text(avatar.name + " · 专注中", 213, 210, "#fff5cd", 13);
  }
  function drawPlayableCat(t) {
    const { x, y } = playing;
    const target = catPlayTarget(playing, OBSTACLES, npcs);
    const flight = jump && !reduced ? Math.max(0, 1 - (t - jump.at) / 320) : 0;
    const bob = !reduced && keys.size ? Math.abs(Math.sin(t / 85)) * 3 : 0;
    const top = y - bob + (flight ? (jump.y - y) * flight - Math.sin(flight * Math.PI) * 33 : 0);
    if (!flight && target.under) {
      rect(x - 14, y - 12, 28, 14, "#493f34");
      for (const off of [-8, 3]) rect(x + off, y - 9, 5, 4, "#ffe5a0");
    } else {
      drawOfficeCat(ctx, x, top, t < happyUntil ? "happy" : "sit");
    }
    text("▼", x, top - (target.under && !flight ? 16 : 46), "#ffeea9", 16);
  }
  function drawVisitors(t) {
    if (room) {
      person(room.x, room.y, avatar.color, avatar.name, true);
      const item = room.target(room.x, room.y);
      if (item) text("▼", item.x, item.y - 68, "#ffe8a2", 18);
      return;
    }
    const present = roof ? [roof.guest] : npcs;
    const visiting = working && !reduced && Math.floor(t / 30000) % 2 === 0;
    if (!playing && !roof && cat) drawOfficeCat(ctx, visiting ? 309 : cat.x, visiting ? 148 : cat.y,
      t < happyUntil ? "happy" : visiting ? "sleep" : cat.pose);
    if (working && !roof) {
      drawWorking(t);
      for (const n of present) person(n.x, n.y, n.color, n.name);
      return;
    }
    const nearby = roof ? roofTarget(roof) : nearestSceneTarget(player, npcs, lampPlacement === "writing-desk", cat);
    if (!playing && nearby) {
      ctx.strokeStyle = "#f9e6ba";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      if (nearby === ROOF_EXIT) ctx.strokeRect(57, 284, 86, 114);
      else if (nearby === ROOF_VIEW) ctx.strokeRect(389, 235, 62, 65);
      else if (nearby === GARDEN) ctx.strokeRect(201, 248, 94, 67);
      else if (nearby === NOTICE_WALL) ctx.strokeRect(359, 8, 122, 70);
      else if (nearby === COFFEE) ctx.strokeRect(675, 314, 120, 111);
      else if (nearby === cat) ctx.strokeRect(cat.x - 24, cat.y - 40, 48, 45);
      else if (nearby === PRINTER) ctx.strokeRect(32, 193, 78, 70);
      else if (nearby === FLOWCHART) ctx.strokeRect(nearby.x - 13, nearby.y - 10, 26, 21);
      else ctx.strokeRect(nearby.x - 27, nearby.y - 52, 54, 66);
      ctx.setLineDash([]);
    }
    for (const n of [
      ...present,
      { ...(roof?.player ?? player), color: avatar.color, name: avatar.name, player: true },
    ].sort((a, b) => a.y - b.y))
      person(n.x, n.y, n.color || "#83abb1", n.name, n.player);
    const reaction = playing && trick && t < happyUntil ? trick : null;
    for (const n of present) {
      if (reaction ? n === reaction.speaker : (
        n.id === focusId ||
        (!focusId && Math.floor(t / 5000) % present.length === present.indexOf(n))
      )) {
        const words = (
          reaction?.line ||
          n.line ||
          ((roof || Math.floor(t / 15000) % 2 === 0) && weatherLine(weather, npcs.findIndex(p => p.id === n.id), phase)) ||
          ambient?.[n.id] ||
          n.greeting ||
          "今天也有新鲜事发生。"
        ).slice(0, 19);
        const w = Math.min(280, words.length * 13 + 24);
        let left = n.x - w / 2;
        let top = n.y - 93;
        if (!roof) {
          const bulb = lampBulb(lampPlacement);
          const nearLamp = Math.abs(bulb.y - (top + 14)) < 35;
          if (nearLamp)
            left = bulb.x < n.x ? Math.max(left, bulb.x + 24) : Math.min(left, bulb.x - 24 - w);
          if (!playing && cat && Math.abs(cat.y - (n.y - 70)) < 45) {
            left = cat.x < n.x ? Math.max(left, cat.x + 26) : Math.min(left, cat.x - 26 - w);
            // When the cat and the lamp flank the speaker, place the bubble above both.
            if (nearLamp && left < bulb.x + 24 && left + w > bulb.x - 24) {
              left = n.x - w / 2;
              top = Math.min(bulb.y - 52, cat.y - 74);
            }
          }
        }
        left = Math.min(WIDTH - w - 6, Math.max(6, left));
        rect(left, top, w, 28, "#f5edce");
        text(words, left + w / 2, top + 19, "#334c41", 12);
        rect(n.x - 3, top + 28, 6, 5, "#f5edce");
      }
    }
    if (playing) drawPlayableCat(t);
  }
  addEventListener("keydown", (e) => {
    const active = document.activeElement;
    if (
      !enabled ||
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      active?.isContentEditable ||
      active?.closest(".daily-board") ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(active?.tagName)
    )
      return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (
      [
        "w",
        "a",
        "s",
        "d",
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "e",
      ].includes(key)
    ) {
      e.preventDefault();
      keys.add(key);
      if (key === "e" && !e.repeat) onInteract();
    }
  });
  addEventListener("keyup", (e) =>
    keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key),
  );
  addEventListener("blur", () => keys.clear());
  canvas.addEventListener("click", (e) => {
    canvas.focus();
    if (working) return onInteract();
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) * 840) / r.width,
      y = ((e.clientY - r.top) * 560) / r.height;
    if (room) {
      const item = room.target(x, y);
      if (item) onInteract(item);
      return;
    }
    if (roof) {
      if (x >= 55 && x <= 145 && y >= 275 && y <= 400) return onInteract(ROOF_EXIT);
      if (x >= 202 && x <= 294 && y >= 235 && y <= 316) return onInteract(GARDEN);
      if (x >= 378 && x <= 460 && y >= 225 && y <= 312) return onInteract(ROOF_VIEW);
      if (Math.hypot(roof.guest.x - x, roof.guest.y - 18 - y) < 42) onTalk(roof.guest);
      return;
    }
    if (x >= 29 && x <= 113 && y >= 191 && y <= 268) return onInteract(PRINTER);
    if (playing) return onInteract();
    if (x >= 355 && x <= 485 && y < 84) return onInteract(NOTICE_WALL);
    if (cat && Math.hypot(cat.x - x, cat.y - 18 - y) < 38) return onInteract(cat);
    const n = npcs.find((n) => Math.hypot(n.x - x, n.y - 18 - y) < 39);
    if (n) return onTalk(n);
    if (x >= 670 && x <= 800 && y >= 312 && y <= 452) return onInteract(COFFEE);
  });
  requestAnimationFrame(draw);
  return {
    keys,
    capture(target) {
      // Only copy the scenery. Chat, speech bubbles and interaction cues stay out.
      drawBackground(frame, true);
      target.drawImage(canvas, 24, 24);
      drawVisitors(frame);
      const place = room?.label ?? (roof ? "楼顶天台" : "共享办公室");
      return { place, weather, daylight: phase.label, cat, avatar };
    },
    setGarden(next) {
      garden = next;
    },
    setAvatar(next) {
      avatar = next;
    },
    setFloor(nextRoof, nextRoom) {
      roof = nextRoof;
      room = nextRoom;
      focusId = null;
      keys.clear();
    },
    setWorking(value) {
      working = value;
      keys.clear();
    },
    setEnabled(v) {
      enabled = v;
      keys.clear();
    },
    setAmbient(v) {
      ambient = v;
    },
    setLamp(placement) {
      lampPlacement = placement;
    },
    setDaylight(next, nextWeather) {
      phase = next;
      weather = nextWeather;
    },
    playCat(pos) {
      playing = pos;
      focusId = trick = jump = null;
      keys.clear();
    },
    catAction(target) {
      jump = { at: frame, y: playing.y };
      jumpCat(playing, target);
      trick = target;
      happyUntil = frame + 3000;
    },
    setCat(next) {
      cat = next;
      happyUntil = 0;
    },
    pet() {
      happyUntil = frame + 2400;
    },
    focus(id) {
      focusId = id;
    },
  };
}
