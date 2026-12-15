import { precipitation, weatherNames } from "./weather.js";

const messages = ["今天辛苦了。", "想听一件好事。", "有空来天台看云吗？"];
const neighbors = [
  {
    x: 60, name: "面包师小禾", room: "面包房",
    replies: ["这句话我贴在了烤箱旁。第一炉小面包，留一只给你。", "昨天忘了放闹钟，但面团准时涨到了盆口！", "等最后一盘饼干出炉，我带几块云朵形的来。"],
    stamp: "麦穗",
  },
  {
    x: 122, name: "书店老板阿岚", room: "旧书店",
    replies: ["谢谢你。合上最后一本书时，我也对自己说了一遍。", "失踪三年的书签，今天从一本旧诗集里掉了出来。", "留个位置吧，我带一本辨认云彩的书。"],
    stamp: "书签",
  },
  {
    x: 192, name: "观星员小望", room: "观星台",
    replies: ["收到。值夜班的灯还亮着，有人惦记的夜晚过得真快。", "我在望远镜里看到了月球上最小的一道影子。", "看完云，别急着走。今晚我教你认北斗七星。"],
    stamp: "星星",
  },
];
const gravity = { clear: 36, snow: 38, rain: 40, storm: 42 };
const validDay = day => Number.isInteger(day) && Math.abs(day) <= 100000000;
const validSky = sky => typeof sky === "string" && Object.hasOwn(gravity, sky);
const validAim = aim => Number.isInteger(aim?.angle) && aim.angle >= 5 && aim.angle <= 55 &&
  Number.isInteger(aim.power) && aim.power >= 10 && aim.power <= 100 &&
  Number.isInteger(aim.note) && aim.note >= 0 && aim.note < messages.length;

function cleanFlight(raw) {
  if (!validAim(raw) || !validDay(raw.day) || !validSky(raw.weather) ||
      !Number.isSafeInteger(raw.id) || raw.id < 1 || raw.id >= Number.MAX_SAFE_INTEGER) return null;
  const { angle, power, note, day, weather, id } = raw;
  return { angle, power, note, day, weather, id, read: raw.read === true };
}

export function normalizePlane(raw) {
  const sent = cleanFlight(raw?.sent);
  const prior = cleanFlight(raw?.prior);
  return { sent, prior: prior && sent && prior.day < sent.day && prior.id < sent.id ? prior : null };
}

// Coordinates are in the 240 by 122 pixel flight view. Launch from the left roof,
// slow down in air, and find the first crossing of the neighbors' windowsills.
export function planeFlight({ day, weather, angle, power }) {
  const radians = angle * Math.PI / 180;
  const wind = (day % 2 ? -1 : 1) * (3 + Math.abs(day * 7 % 5) + (weather === "storm" ? 2 : 0));
  const speed = 32 + power * 0.68;
  const vx = speed * Math.cos(radians) + wind;
  const vy = speed * Math.sin(radians) * 0.72;
  const g = gravity[weather];
  const duration = (vy + Math.sqrt(vy * vy + 2 * g * 26)) / g;
  const at = fraction => {
    const t = duration * fraction;
    return { x: Math.round(16 + vx * t / (1 + 0.07 * t)), y: Math.round(60 - vy * t + g * t * t / 2) };
  };
  const { x } = at(1);
  const recipient = neighbors[x < 91 ? 0 : x < 157 ? 1 : 2];
  return { at, duration, wind, recipient, direct: Math.abs(x - recipient.x) <= 10 };
}

function replyFor({ sent, prior }, day) {
  if (sent && sent.day < day) return sent;
  return prior && prior.day < day ? prior : null;
}
export function hasPlaneReply(plane, day) {
  return replyFor(plane, day)?.read === false;
}

export function advancePlane(plane, action, day, weather) {
  if (!validDay(day)) return plane;
  const { sent } = plane;
  const letter = replyFor(plane, day);
  if (action?.type === "read" && letter && letter.id === action.id && !letter.read) {
    return { ...plane, [letter === sent ? "sent" : "prior"]: { ...letter, read: true } };
  }
  const previous = sent?.id ?? 0;
  if (action?.type !== "send" || !validAim(action) || action.previous !== previous ||
      action.day !== day || !validSky(weather) || weather !== action.weather || sent?.day > day) return plane;
  const { angle, power, note } = action;
  return {
    sent: { angle, power, note, day, weather, id: previous + 1, read: false },
    prior: letter,
  };
}

export const planeMarkup = `
<dialog id="plane-dialog" aria-labelledby="plane-title">
  <div class="section-title">
    <h2 id="plane-title">天台纸飞机</h2>
    <button type="button" class="quiet" id="close-plane" aria-label="关闭天台纸飞机">关闭 ×</button>
  </div>
  <canvas width="240" height="122" id="plane-view" aria-label="从左往右依次是面包房、旧书店、观星台。让纸飞机飞到亮窗前。"></canvas>
  <div class="plane-body">
    <div class="plane-sky"><span id="plane-weather"></span><span id="plane-wind"></span></div>
    <p id="plane-status" role="status"></p>
    <button id="plane-read" type="button" hidden>拆开回信</button>
    <article id="plane-letter" hidden><strong></strong><p></p><small></small></article>
    <label class="plane-note">便签
      <select id="plane-note">${messages.map((s, i) => `<option value="${i}">${s}</option>`).join("")}</select>
    </label>
    <label>仰角<input id="plane-angle" type="range" min="5" max="55" value="26"><output for="plane-angle"></output></label>
    <label>力度<input id="plane-power" type="range" min="10" max="100" value="64"><output for="plane-power"></output></label>
    <button type="button" id="plane-send">放飞纸飞机</button>
    <p class="plane-tip">每天最后一架会收到回信。次日来拆信，只保留最近一封。便签留在本机。</p>
    <p role="status" id="plane-notice"></p>
  </div>
</dialog>`;

function paint(ctx, flight, weather, fraction, reduced) {
  const box = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  const colors = weather === "clear" ? ["#545b98", "#997aad", "#e49898", "#fbb88f"] :
    ["#324467", "#5a6388", "#8688a5", "#b1a3af"];
  for (const [i, color] of colors.entries()) box(0, i * 18, 240, 18, color);
  for (let i = 0; i < 27; i++) box(i * 73 % 240, (i * 29 + 4) % 36, 1, 1, "#f4d5c8");
  box(179, 10, 16, 20, "#ffe6a3");
  box(177, 13, 20, 14, "#ffe6a3");
  for (const [x, y] of [[8, 27], [142, 15], [184, 33], [66, 35]]) {
    box(x, y, 35, 2, "#fbc7bf80");
    box(x + 6, y - 2, 15, 2, "#fbc7bf80");
    box(x + 10, y - 4, 7, 2, "#fbc7bf80");
  }
  for (let i = 0; i < 25; i++) {
    const y = 34 + i * 19 % 29;
    const x = i * 10;
    const color = i % 3 ? "#6e6180" : "#8f748d";
    box(x, y, 13, 38, color);
    box(x + 2, y - 3, 7, 4, color);
    for (let j = 0; j < 5; j++) box(x + 3 + j % 2 * 4, y + j * 4, 2, 2, "#eab89c");
  }
  box(0, 65, 240, 57, "#332f4c");
  for (const [i, { x }] of neighbors.entries()) {
    const left = [28, 91, 157][i];
    const w = [61, 64, 83][i];
    const wall = ["#9d5b59", "#466a72", "#4b5280"][i];
    box(left, 62, w, 60, wall);
    box(left, 61, w, 3, "#e9a994");
    box(left, 64, w, 3, "#372e4e");
    box(left + 3, 67, 2, 55, "#2825435f");
    for (let k = 0; k < w - 12; k += 10) {
      box(left + 6 + k, 95, 6, 10, "#3d3657");
      box(left + 6 + k, 109, 6, 10, k % 3 ? "#3d3657" : "#c28467");
      box(left + 6 + k, 95, 6, 2, "#2f304a");
    }
    box(x - 14, 68, 28, 20, "#3e3049");
    box(x - 12, 70, 24, 16, "#ffc976");
    box(x - 11, 71, 20, 10, "#ffe6a5");
    box(x - 1, 69, 2, 17, "#795054");
    box(x - 12, 74, 24, 2, "#795054");
    box(x - 16, 86, 32, 3, "#eaae84");
    box(x - 14, 89, 28, 2, "#3a304e");
    if (i === 0) {
      for (let k = -15; k < 15; k += 5) box(x + k, 67, 5, 5, k % 2 ? "#eb7259" : "#ffe1a2");
      box(x - 9, 81, 6, 5, "#b46345");
      box(x - 8, 80, 4, 2, "#da8d4b");
    } else if (i === 1) {
      for (let k = 0; k < 4; k++) box(x - 11 + k * 2, 79 + k % 3, 2, 7 - k % 3, ["#667d77", "#bd6c59", "#86805a", "#935158"][k]);
    } else {
      box(x - 6, 81, 2, 5, "#5a4956");
      box(x - 9, 79, 7, 3, "#53617c");
      box(x - 10, 78, 2, 5, "#34384e");
      box(x - 8, 55, 16, 6, "#343851");
      box(x - 5, 52, 10, 3, "#343851");
    }
    // Faces at the lit windows watch for the final approach.
    box(x + 4, 78, 6, 5, "#d58964");
    box(x + 3, 77, 8, 2, "#47354a");
    box(x + 5, 80, 1, 1, "#47354a");
    box(x + 3, 83, 8, 3, ["#f9efca", "#6c8580", "#8d6391"][i]);
    if (fraction === 1 && flight.recipient === neighbors[i]) {
      box(x + 7, 67, 1, 3, "#ffe996");
      box(x + 6, 68, 3, 1, "#ffe996");
    }
  }
  box(0, 67, 28, 55, "#292941");
  box(0, 67, 28, 3, "#ffc18c");
  box(5, 38, 2, 29, "#534964");
  box(5, 36, 2, 2, "#fabe8c");
  box(flight.wind > 0 ? 7 : 0, 39, 6, 4, "#ff8266");
  if (flight.wind > 0) box(13, 40, 5, 2, "#fff7b9");
  precipitation(ctx, weather, fraction === null ? 0 : fraction * 1500, reduced, 240, 122);
  const progress = fraction ?? 0;
  for (let i = 0; i < 24 * (fraction ?? 0.52); i++) {
    const { x, y } = flight.at(i / 24);
    box(x, y, 2, 2, "#ffecab");
  }
  const { x, y } = flight.at(progress);
  ctx.save();
  ctx.translate(x, y);
  if (progress < 1) {
    const ahead = flight.at(progress + 0.05);
    ctx.rotate(Math.atan2(ahead.y - y, ahead.x - x));
  }
  box(-7, -4, 4, 2, "#fffbda");
  box(-6, -3, 7, 2, "#fffbda");
  box(-5, -2, 10, 2, "#fffbda");
  box(-4, 0, 12, 1, "#fffdf6");
  box(-5, 1, 8, 2, "#c5d7f7");
  box(-6, 3, 4, 2, "#dceaf9");
  box(-4, 0, 2, 2, "#627398");
  ctx.restore();
}

export function setupPlane({ read, save, onToggle }) {
  const dialog = document.querySelector("#plane-dialog");
  const find = selector => dialog.querySelector(selector);
  const ctx = find("canvas").getContext("2d");
  const status = find("#plane-status"), notice = find("#plane-notice");
  const angle = find("#plane-angle"), power = find("#plane-power"), note = find("#plane-note");
  const send = find("#plane-send"), openLetter = find("#plane-read");
  const letterArea = find("#plane-letter");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let busy = false, frame = 0, landed = false, visit = 0, timer;
  const aim = () => ({ angle: +angle.value, power: +power.value, note: +note.value });
  function lock(locked) {
    for (const input of [angle, power, note, send, openLetter]) input.disabled = locked;
  }
  function render() {
    if (!dialog.open || frame) return;
    const { plane, day, weather } = read();
    const { sent } = plane;
    const today = sent?.day === day;
    const flight = planeFlight({ ...aim(), day, weather });
    const showLanding = landed && today && sent.weather === weather;
    paint(ctx, showLanding ? planeFlight(sent) : flight, weather, showLanding ? 1 : null, reduced.matches);
    find("#plane-weather").textContent = weatherNames[weather];
    find("#plane-wind").textContent = (flight.wind > 0 ? "顺风 → " : "逆风 ← ") + Math.abs(flight.wind) + " 格";
    for (const control of [angle, power])
      control.nextElementSibling.value = control.value + (control === angle ? "°" : "%");
    const last = today && planeFlight(sent);
    const hint = today ?
      `${last.direct ? "正中亮窗！" : ""}飞到了${last.recipient.room}，明天等${last.recipient.name}的回信。` :
      "调好弧线，把便签送到对面的亮窗。正中窗户能收获特别邮戳。";
    if (status.textContent !== hint) status.textContent = hint;
    send.textContent = today ? "再飞一次，替换今天的便签" : "放飞纸飞机";
    const letter = replyFor(plane, day);
    openLetter.hidden = !letter || letter.read;
    letterArea.hidden = !letter?.read;
    if (letter?.read) {
      const { recipient, direct } = planeFlight(letter);
      find("#plane-letter strong").textContent = recipient.name + "的回信";
      find("#plane-letter p").textContent = recipient.replies[letter.note];
      find("#plane-letter small").textContent = `你写道「${messages[letter.note]}」` + (direct ? " · " + recipient.stamp + "邮戳" : "");
    }
    lock(busy);
  }
  function animate(flight, weather) {
    const start = performance.now();
    const step = now => {
      const fraction = Math.min(1, Math.max(0, (now - start) / (flight.duration * 460)));
      paint(ctx, flight, weather, fraction, reduced.matches);
      if (fraction < 1 && !reduced.matches) frame = requestAnimationFrame(step);
      else {
        frame = 0;
        render();
      }
    };
    status.textContent = "纸飞机乘风出发了…";
    lock(true);
    frame = requestAnimationFrame(step);
  }
  async function act(action) {
    if (busy || frame) return;
    const run = visit;
    busy = true;
    lock(true);
    notice.textContent = "";
    try {
      const persisted = await save(action);
      if (run !== visit || !dialog.open) return;
      if (action.type === "send") {
        const { sent } = read().plane;
        if (!sent || sent.id !== action.previous + 1 ||
            ["power", "angle", "note", "day", "weather"].some(key => sent[key] !== action[key])) {
          notice.textContent = "天气或便签已变，请重新放飞。";
          return;
        }
        landed = true;
        if (!reduced.matches) animate(planeFlight(sent), sent.weather);
      }
      if (persisted === false) notice.textContent = "投递进度只在本页保留。";
    } catch (error) {
      if (run === visit) notice.textContent = error.message;
    } finally {
      busy = false;
      render();
    }
  }
  for (const control of [angle, power, note]) control.oninput = () => {
    landed = false;
    render();
  };
  send.onclick = () => {
    const { plane, day, weather } = read();
    void act({ type: "send", day, weather, ...aim(), previous: plane.sent?.id ?? 0 });
  };
  openLetter.onclick = () => {
    const { plane, day } = read();
    const letter = replyFor(plane, day);
    if (letter) void act({ type: "read", id: letter.id });
  };
  find("#close-plane").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    visit++;
    cancelAnimationFrame(frame);
    frame = 0;
    clearInterval(timer);
    onToggle();
  });
  return {
    open() {
      if (dialog.open) return;
      visit++;
      const { sent } = read().plane;
      if (sent) {
        angle.value = sent.angle;
        power.value = sent.power;
        note.value = sent.note;
      }
      landed = !!sent;
      notice.textContent = "";
      dialog.showModal();
      render();
      let previous = read();
      timer = setInterval(() => {
        const next = read();
        if (next.day !== previous.day || next.weather !== previous.weather) render();
        previous = next;
      }, 1000);
      onToggle();
    },
    render,
  };
}
