import { drawOfficeCat } from "./cat-art.js";

const pads = [
  ["cup", "咖啡杯", "#f6c681"],
  ["keys", "键盘", "#95cbbd"],
  ["printer", "打印机", "#aeb9f1"],
  ["cat", "橘猫", "#ffa784"],
];
const steps = 8;

// An eight-bit row stores exactly one loop of eighth notes for each sound.
export function normalizeBand(raw) {
  const bpm = Number.isInteger(raw?.bpm) && raw.bpm >= 60 && raw.bpm <= 160 ? raw.bpm : 100;
  const tracks = pads.map((_, i) => {
    const bits = Array.isArray(raw?.tracks) && raw.tracks[i];
    return Number.isInteger(bits) && bits >= 0 && bits < 1 << steps ? bits : 0;
  });
  return { bpm, tracks };
}
export function editBeat(band, row, beat, overdub = false) {
  if (!Number.isInteger(row) || row < 0 || row >= pads.length ||
      !Number.isInteger(beat) || beat < 0 || beat >= steps) return band;
  const bit = 1 << beat;
  if (overdub && (band.tracks[row] & bit)) return band;
  const tracks = [...band.tracks];
  tracks[row] ^= bit;
  return { ...band, tracks };
}

export function nearestBeat(step, elapsed, bpm) {
  return (step + Math.round(elapsed * bpm / 30000)) % steps;
}

export const bandMarkup = `
<dialog id="band-dialog" aria-labelledby="band-title">
  <div class="section-title">
    <h2 id="band-title">办公室乐队</h2>
    <button id="close-band" class="quiet" type="button" aria-label="关闭办公室乐队">关闭 ×</button>
  </div>
  <div class="band-pads">
    ${pads.map(([id, title, color], i) => `
      <button type="button" data-band-pad="${id}" aria-label="${title}" aria-keyshortcuts="${i + 1}" style="--pad:${color}">
        <canvas width="54" height="44" aria-hidden="true"></canvas>
        <span><kbd>${i + 1}</kbd>${title}</span>
      </button>`).join("")}
  </div>
  <div class="band-desk">
    <p class="band-hint" id="band-help">点乐器或按 1 到 4 试音。开启叠录，敲出循环。点方格加拍或删拍。</p>
    <div class="band-loop" role="group" aria-label="循环节拍" aria-describedby="band-help">
      <div class="band-head" aria-hidden="true"><span></span>${Array.from({length:steps}, (_, i) => `<span>${i % 2 ? "·" : i / 2 + 1}</span>`).join("")}</div>
      ${pads.map(([id, title, color]) => `
        <div data-track="${id}" style="--pad:${color}">
          <span>${title}</span>
          ${Array.from({length:steps}, (_, i) => `<button type="button" data-beat="${i}" aria-label="${title} 第${i + 1}格" aria-pressed="false"></button>`).join("")}
        </div>`).join("")}
    </div>
    <label class="band-tempo">速度<input type="range" min="60" max="160" id="band-bpm" value="100"><output for="band-bpm"></output></label>
    <div class="band-buttons">
      <button type="button" id="band-play">播放</button>
      <button type="button" id="band-record" aria-pressed="false">叠录</button>
      <button type="button" id="band-example">示范</button>
      <button type="button" class="quiet" id="band-clear">重置</button>
    </div>
    <p id="band-status" role="status"></p>
    <p id="band-warning" role="status" hidden>声音暂不可用，仍可编辑节拍、跟随亮格练习。</p>
    <p id="band-save" role="status"></p>
  </div>
</dialog>`;

function drawPad(canvas, id, hit) {
  const ctx = canvas.getContext("2d");
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const ink = "#263943", ivory = "#fff1c9", shadow = "#604135";
  rect(0, 0, 54, 44, hit ? "#efb878" : "#ac7660");
  rect(0, 0, 54, 29, hit ? "#b5c6ac" : "#6c9089");
  rect(0, 29, 54, 3, hit ? "#fff1a2" : "#e1a66c");
  rect(0, 41, 54, 3, shadow);
  rect(0, 3, 54, 2, "#4e706d");
  for (let i = 0; i < 3; i++) rect(i * 19 + 8, 34 + i * 2, 10, 1, "#77483870");
  if (id === "cat") {
    drawOfficeCat(ctx, 26, 39, hit ? "happy" : "sit");
    return;
  }
  if (id === "cup") {
    rect(9, 36, 34, 3, shadow);
    rect(11, 33, 30, 3, "#ffd57d");
    rect(34, 19, 9, 12, ink);
    rect(35, 21, 6, 8, ivory);
    rect(36, 23, 3, 4, "#6c9089");
    rect(14, 16, 23, 19, ink);
    rect(16, 17, 19, 16, ivory);
    rect(17, 17, 17, 3, "#835642");
    rect(20, 17, 7, 1, "#edbe87");
    rect(30, 21, 5, 12, "#f4c37f");
    rect(21, 24, 8, 4, "#dd715a");
    rect(23, 28, 4, 2, "#dd715a");
    for (const x of [20, 26, 31]) {
      rect(x, 11, 2, 3, ivory);
      rect(x - 1, hit ? 6 : 9, 2, hit ? 5 : 2, ivory);
    }
  } else if (id === "keys") {
    rect(14, 5, 26, 17, ink);
    rect(16, 7, 22, 13, "#36545a");
    for (let i = 0; i < 3; i++) rect(18, 9 + i * 3, (hit ? 8 : 15) - i * 2, 1, "#b3e4c9");
    rect(23, 22, 8, 3, ink);
    rect(5, 25, 44, 13, ink);
    rect(7, 26, 40, 10, "#8aaba1");
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 10; i++) rect(8 + i * 4, 27 + j * 3, 3, 2, hit && i % 3 === j ? "#f4937d" : ivory);
    }
    rect(17, 33, 16, 2, ivory);
  } else {
    rect(14, 9, 26, 12, ink);
    rect(16, 10, 22, 11, ivory);
    rect(18, 12, 15, 1, "#6a8c88");
    rect(18, 15, 11, 1, "#6a8c88");
    rect(6, 17, 42, 19, ink);
    rect(8, 19, 38, 15, "#adbbd0");
    rect(8, 19, 38, 3, "#e2e3da");
    rect(37, 23, 6, 2, hit ? "#ffed8b" : "#627990");
    rect(13, 26, 28, 7, ink);
    rect(16, 29, 22, hit ? 11 : 6, ivory);
    rect(18, 31, 11, 1, "#567684");
    if (hit) rect(18, 35, 16, 1, "#567684");
  }
  if (hit) {
    rect(4, 10, 7, 1, ivory);
    rect(7, 7, 1, 7, ivory);
    rect(43, 7, 5, 1, ivory);
    rect(45, 5, 1, 5, ivory);
  }
}

// All four sounds are synthesized on demand. No microphone or samples.
function instrument(ctx, row, noise) {
  const now = ctx.currentTime;
  function voice(type, start, end, duration, volume, delay = 0) {
    const t = now + delay;
    const gain = ctx.createGain();
    const tone = type === "noise" ? ctx.createBufferSource() : ctx.createOscillator();
    if (type === "noise") tone.buffer = noise;
    else {
      tone.type = type;
      tone.frequency.setValueAtTime(start, t);
      tone.frequency.exponentialRampToValueAtTime(end, t + duration);
    }
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    tone.connect(gain);
    gain.connect(ctx.destination);
    tone.start(t);
    tone.stop(t + duration + 0.01);
  }
  if (row === 0) {
    voice("sine", 880, 880, 0.53, 0.15);
    voice("sine", 2140, 2070, 0.19, 0.04);
  } else if (row === 1) {
    voice("noise", 0, 0, 0.045, 0.17);
    voice("triangle", 940, 360, 0.04, 0.09);
    voice("noise", 0, 0, 0.03, 0.07, 0.045);
  } else if (row === 2) {
    voice("sine", 188, 54, 0.25, 0.32);
    voice("sawtooth", 112, 78, 0.18, 0.07);
    voice("noise", 0, 0, 0.08, 0.08, 0.065);
  } else {
    voice("triangle", 370, 682, 0.13, 0.14);
    voice("triangle", 682, 349, 0.37, 0.17, 0.075);
    voice("sine", 1364, 698, 0.31, 0.04, 0.075);
  }
}

export function setupBand({ read, save, onToggle }) {
  const dialog = document.querySelector("#band-dialog");
  const find = q => dialog.querySelector(q);
  const rows = [...dialog.querySelectorAll("[data-track]")];
  const buttons = [...dialog.querySelectorAll("[data-band-pad]")];
  const play = find("#band-play"), record = find("#band-record");
  const tempo = find("#band-bpm"), status = find("#band-status"), warning = find("#band-warning");
  const storage = find("#band-save");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const fading = [];
  let ctx, noise;
  let band, recording = false, step = -1, beatAt = 0, timer = 0;
  let saving = false, queued = false, generation = 0;
  const interval = () => 30000 / band.bpm;
  function silence() {
    const old = ctx;
    ctx = noise = null;
    if (old && old.state !== "closed") old.close().catch(() => {});
  }
  function enableSound() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.1), ctx.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      warning.hidden = true;
      if (ctx.state === "suspended") {
        const current = ctx;
        ctx.resume().catch(() => { if (ctx === current) warning.hidden = false; });
      }
    } catch {
      warning.hidden = false;
      silence();
    }
  }
  function pulse(row) {
    const button = buttons[row];
    const canvas = button.querySelector("canvas");
    if (ctx && warning.hidden) {
      try {
        instrument(ctx, row, noise);
      } catch {
        warning.hidden = false;
        silence();
      }
    }
    if (reduced.matches) return;
    clearTimeout(fading[row]);
    drawPad(canvas, pads[row][0], true);
    button.classList.add("hit");
    fading[row] = setTimeout(() => {
      drawPad(canvas, pads[row][0], false);
      button.classList.remove("hit");
    }, 110);
  }
  function position() {
    [...find(".band-head").children].forEach((el, i) => el.classList.toggle("now", !!timer && i === step + 1));
    for (const row of rows)
      row.querySelectorAll("button").forEach((el, i) => el.classList.toggle("now", !!timer && i === step));
  }
  function render() {
    play.textContent = timer ? "暂停" : "播放";
    record.setAttribute("aria-pressed", String(recording));
    record.textContent = recording ? "停录" : "叠录";
    tempo.value = band.bpm;
    tempo.nextElementSibling.value = band.bpm + " BPM";
    for (const [row, el] of rows.entries())
      el.querySelectorAll("button").forEach((cell, i) =>
        cell.setAttribute("aria-pressed", String(!!(band.tracks[row] & (1 << i)))));
    status.textContent = recording ? "正在叠录，按键会对齐最近的格子。只记节拍，不使用麦克风。" :
      timer ? "正在循环播放。点叠录，随时加入新声音。" :
      band.tracks.some(Boolean) ? "已暂停。播放可继续，重置会清空所有节拍。" : "试试示范，或者直接开始叠录。";
    find("#band-example").disabled = band.tracks.some(Boolean);
    find("#band-clear").disabled = !band.tracks.some(Boolean) && !timer && band.bpm === 100;
    position();
  }
  // A quick series of taps must finish saving in the order the player entered them.
  async function flush() {
    const token = generation;
    saving = true;
    while (queued && token === generation) {
      queued = false;
      try {
        const persisted = await save(band);
        if (token === generation) storage.textContent = persisted === false ? "节拍只在本页保留。" : "";
      } catch (error) {
        if (token === generation) storage.textContent = error.message;
      }
    }
    if (token === generation) saving = false;
  }
  function change(next) {
    if (band === next) return;
    band = next;
    render();
    queued = true;
    if (!saving) void flush();
  }
  function tick() {
    // Skip missed beats after tab throttling rather than replaying them in a burst.
    const now = performance.now();
    const count = step < 0 ? 1 : Math.max(1, Math.floor((now - beatAt) / interval()));
    beatAt = step < 0 ? now : beatAt + count * interval();
    step = (step + count) % steps;
    for (let row = 0; row < pads.length; row++) {
      if (band.tracks[row] & (1 << step)) pulse(row);
    }
    timer = setTimeout(tick, Math.max(1, beatAt + interval() - now));
    position();
  }
  function start() {
    enableSound();
    if (step >= 0) beatAt = performance.now() - interval();
    tick();
    render();
  }
  function stop() {
    clearTimeout(timer);
    timer = 0;
    recording = false;
    silence();
    buttons.forEach((button, i) => {
      clearTimeout(fading[i]);
      button.classList.remove("hit");
      drawPad(button.querySelector("canvas"), pads[i][0], false);
    });
    render();
  }
  function hit(row) {
    enableSound();
    if (recording) {
      const nearest = nearestBeat(step, Math.max(0, performance.now() - beatAt), band.bpm);
      change(editBeat(band, row, nearest, true));
      if (nearest !== step) return; // A beat just ahead will sound on the next tick.
    }
    pulse(row);
  }
  buttons.forEach((button, i) => button.onclick = () => hit(i));
  for (const [row, el] of rows.entries()) {
    const cells = [...el.querySelectorAll("button")];
    cells.forEach((cell, i) => {
      cell.onclick = () => {
        change(editBeat(band, row, i));
        if (!timer && (band.tracks[row] & (1 << i))) hit(row);
      };
      cell.onkeydown = event => {
        const jump = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: steps, ArrowUp: -steps }[event.key];
        if (!jump) return;
        event.preventDefault();
        const count = steps * rows.length;
        const pos = (row * steps + i + jump + count) % count;
        rows[Math.floor(pos / steps)].querySelector(`[data-beat="${pos % steps}"]`).focus();
      };
    });
  }
  dialog.addEventListener("keydown", event => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || !/^[1-4]$/.test(event.key)) return;
    event.preventDefault();
    hit(Number(event.key) - 1);
  });
  play.onclick = () => timer ? stop() : start();
  record.onclick = () => {
    recording = !recording;
    if (!timer) start();
    else render();
  };
  tempo.oninput = () => {
    change({ ...band, bpm: +tempo.value });
    if (timer) {
      clearTimeout(timer);
      beatAt = performance.now();
      timer = setTimeout(tick, interval());
    }
  };
  find("#band-clear").onclick = () => {
    stop();
    step = -1;
    change(normalizeBand());
  };
  find("#band-example").onclick = () => {
    stop();
    step = -1;
    change({ bpm: band.bpm, tracks: [0x11, 0xaa, 0x45, 0x80] });
    start();
  };
  document.addEventListener("visibilitychange", () => {
    if (dialog.open && document.hidden) stop();
  });
  find("#close-band").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    stop();
    onToggle();
  });
  return {
    open() {
      if (dialog.open) return;
      if (!saving) band = normalizeBand(read());
      step = -1;
      warning.hidden = true;
      stop();
      dialog.showModal();
      onToggle();
    },
    reset() {
      generation++;
      saving = queued = false;
      storage.textContent = "";
      band = normalizeBand();
      stop();
      dialog.close();
    },
  };
}
