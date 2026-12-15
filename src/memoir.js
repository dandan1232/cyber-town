import { NPCS } from "../lib/world.js";
import { earned } from "./achievements.js";
import { normalizeAvatar } from "./avatar.js";
import { drawOfficeCat } from "./cat-art.js";
import { normalizePuzzle } from "./cat-puzzle.js";
import { hasFriendshipStory } from "./friendship.js";
import { flower, flowerNames } from "./garden.js";
import { normalizeFrame, portrait } from "./photo.js";
import { drawRooftop } from "./rooftop.js";

// Compose from milestones only. Never pass a conversation, log, nickname or memory to the renderer.
export function memoirScenes(state) {
  const scenes = [];
  const first = NPCS.map(npc => ({
    npc, at: state.residents[npc.id].history.find(m => m.role === "user")?.at,
  })).filter(entry => entry.at).sort((a, b) => a.at - b.at)[0];
  if (first) scenes.push({ id: "meet", npc: first.npc.id, line: "曾经，和" + first.npc.name + "聊了起来。" });
  const friends = NPCS.filter(npc => hasFriendshipStory(state.residents[npc.id]));
  if (friends.length) scenes.push({
    id: "story", people: friends.map(npc => npc.id),
    line: friends.map(npc => npc.name).join("、") + "讲起了自己的往事。",
  });
  const cat = normalizePuzzle(state.catPuzzle);
  if (cat.name) scenes.push({ id: "cat", line: "从这天起，橘猫有了名字，叫「" + cat.name + "」。" });
  else if (cat.solved) scenes.push({ id: "puzzle", line: "便签墙上的谜题，终于解开了。" });
  const flowers = Object.keys(flowerNames).filter(id => state.garden.harvested.includes(id));
  if (flowers.length) scenes.push({
    id: "bloom", flowers, line: "在天台收获了" + flowers.map(id => flowerNames[id]).join("、") + "。",
  });
  for (const npc of NPCS) {
    const gift = state.gifts.sent[npc.id];
    if (gift && flowers.includes(gift.flower))
      scenes.push({ id: "gift", npc: npc.id, flower: gift.flower, line: "把" + flowerNames[gift.flower] + "送给了" + npc.name + "。" });
  }
  if (state.plane?.sent) scenes.push({ id: "plane", line: "一架纸飞机，把心意带去了对面。" });
  if (normalizeFrame(state.frame)) scenes.push({ id: "photo", line: "公寓的相框里，留住了这一刻。" });
  else if (state.finds.includes("photo")) scenes.push({ id: "camera", line: "留下一张属于小镇的合影。" });
  const badges = earned(state);
  if (badges.length) scenes.push({
    id: "stars", count: badges.length, line: "悄悄点亮了 " + badges.length + " 项隐藏成就。",
  });
  if (scenes.length) scenes.push({ id: "end", line: "故事还在继续，下次回小镇见。" });
  scenes.unshift({ id: "opening", line: scenes.length ? "人生回忆录 · 在赛博小镇的日子" : "和同事聊聊天，或种一朵花，等它开花再来。" });
  return scenes;
}

export const memoirMarkup = `
<dialog id="memoir-dialog" aria-labelledby="memoir-title">
  <div class="section-title">
    <h2 id="memoir-title">人生回忆录</h2>
    <button id="close-memoir" class="quiet" type="button">关闭 ×</button>
  </div>
  <canvas id="memoir-view" width="840" height="480" role="img" aria-describedby="memoir-scene"></canvas>
  <div class="memoir-body">
    <div class="memoir-info">
      <span id="memoir-count"></span>
      <span id="memoir-scene" aria-live="polite"></span>
    </div>
    <input type="range" id="memoir-progress" aria-label="短片进度" value="0" min="0" step="10">
    <div class="memoir-controls">
      <button id="memoir-prev" type="button">上一幕</button>
      <button id="memoir-toggle" type="button">暂停</button>
      <button id="memoir-next" type="button">下一幕</button>
      <button id="memoir-replay" type="button">重播</button>
    </div>
    <div class="memoir-save">
      <button type="button" id="memoir-export">生成短片</button>
      <a id="memoir-download" hidden>下载短片</a>
      <span id="memoir-status" role="status"></span>
    </div>
    <p class="muted">短片在本机生成，可能包含挂到公寓的合影，不包含昵称、私聊和记忆内容。</p>
  </div>
</dialog>`;

const duration = 3400;
const full = n => Math.max(0, Math.min(1, n));
const ease = n => 1 - (1 - full(n)) ** 3;
const cream = "#fff0bf", gold = "#ffc974", plum = "#251d39";

function paint(ctx, scene, progress, avatar, photo, reduced) {
  const p = reduced ? 0.67 : progress;
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  function label(text, y, size, fill = cream) {
    ctx.textAlign = "center";
    ctx.font = `bold ${size}px "Microsoft YaHei", sans-serif`;
    ctx.fillStyle = fill;
    ctx.fillText(text, 420, y, 774);
  }
  function star(x, y, r, fill) {
    rect(x - 2, y - r, 4, r * 2, fill);
    rect(x - r, y - 2, r * 2, 4, fill);
    rect(x - r / 3, y - r / 3, r * 2 / 3, r * 2 / 3, fill);
  }
  function actor(id, x, y, scale = 1.5) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(scale, scale);
    portrait(ctx, 0, 0, id === "you" ? avatar : NPCS.find(npc => npc.id === id));
    ctx.restore();
  }
  function blossoms(ids, x, y, step, petalSize) {
    ids.forEach((id, i) => {
      const dx = x + step * (i - (ids.length - 1) / 2);
      const height = Math.round((68 + 15 * (i % 2)) * ease(2.1 * p - 0.12 * i));
      rect(dx - 4, y - height, 8, height, "#3d7758");
      if (height > 35) {
        rect(dx - 20, y - 28, 20, 10, "#48754e");
        rect(dx + 2, y - 38, 15, 10, "#82bc5c");
      }
      if (height < 10) return;
      ctx.save();
      ctx.translate(Math.round(dx), y - height);
      ctx.scale(petalSize, petalSize);
      flower(ctx, id, 0, 0);
      ctx.restore();
    });
  }
  const { id } = scene;
  const opening = id === "opening", ending = id === "end";
  const office = ["meet", "story", "puzzle", "cat", "gift"].includes(id);
  const light = office ? "白天" : id === "bloom" ? "清晨" : opening || id === "plane" ? "黄昏" : "夜晚";
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  rect(0, 0, 840, 480, plum);
  // The camera takes in the clock tower before cutting to the office.
  ctx.save();
  if (opening || ending) {
    ctx.translate(-Math.round(54 * p), 0);
    ctx.scale(1.08, 1.08);
  }
  drawRooftop(ctx, { label: light }, "clear", p * duration, reduced);
  ctx.restore();
  if (opening || ending) {
    rect(0, 0, 840, 480, "#18162d57");
    rect(0, 104, 840, 147, "#271a32bf");
    label("C Y B E R    T O W N", 144, 21, gold);
    label(opening ? "人生回忆录" : "未完待续", 215, 53);
    for (const x of [221, 619]) star(x, 193, 11, gold);
    actor("you", 420, 386, 1.1);
  } else if (office) {
    rect(0, 0, 840, 36, "#ac6944");
    rect(0, 36, 840, 5, cream);
    rect(0, 40, 840, 172, "#e6ab782e");
    for (const x of [0, 194, 410, 626, 818]) {
      rect(x, 36, 22, 180, "#86513c");
      rect(x + 12, 36, 5, 180, "#bc7750");
    }
    rect(0, 203, 840, 15, "#834635");
    rect(0, 203, 840, 5, cream);
    rect(0, 218, 840, 117, "#cf8d60");
    for (let x = 0; x < 840; x += 35) rect(x, 218, 3, 117, "#72483447");
    rect(0, 329, 840, 16, "#6c4241");
    rect(0, 345, 840, 135, "#916048");
    for (let y = 350; y < 450; y += 28) rect(0, y, 840, 3, "#b77b51");
    for (const x of [70, 730]) {
      rect(x, 168, 50, 35, "#a14e41");
      for (let i = 0; i < 3; i++) {
        const dx = x + 20 * i;
        rect(dx, 127, 5, 41, "#415e46");
        rect(dx - 11, 119 - i % 2 * 27, 28, 36, "#72934d");
        rect(dx - 7, 119 - i % 2 * 27, 19, 10, "#a8c464");
      }
    }
    if (id === "meet" || id === "story") {
      const people = [avatar.id, ...(scene.people ?? [scene.npc])];
      const speaker = Math.min(people.length - 1, Math.floor(p * people.length));
      for (const [i, person] of people.entries()) {
        const x = 420 + (i - (people.length - 1) / 2) * 154;
        const speaking = i === speaker;
        actor(person, x, 378 - (speaking ? 5 * Math.sin(Math.PI * (p * people.length % 1)) : 0));
        if (!speaking) continue;
        rect(x - 51, 105, 102, 50, plum);
        rect(x - 46, 110, 92, 40, cream);
        rect(x - 9, 150, 18, 11, cream);
        for (let j = -1; j <= 1; j++)
          rect(x + 22 * j - 5, 125 + Math.round(4 * Math.sin(p * 17 + j)), 10, 10, "#845447");
      }
    } else if (id === "gift") {
      actor("you", 257, 378);
      actor(scene.npc, 578, 378);
      const dx = 339 + 151 * ease((p - 0.12) / 0.68);
      const y = Math.round(333 - 14 * Math.sin(p * Math.PI));
      blossoms(Array(3).fill(scene.flower), dx, y, 26, 4);
      rect(dx - 32, y - 10, 64, 18, cream);
      rect(dx - 19, y - 13, 38, 9, "#ca5560");
      if (p > 0.53) star(535, 201, 15, cream);
    } else {
      actor("you", 245, 378);
      rect(403, 88, 232, 152, "#633d34");
      rect(410, 95, 218, 138, "#cc8e53");
      for (let i = 0; i < 3; i++) {
        const x = 430 + 65 * i;
        const y = 126 + 6 * (i % 2) - 26 * (1 - ease(p * 3 - i * 0.4));
        rect(x, y, 47, 59, [cream, "#f1b6ac", "#b8d9bd"][i]);
        rect(x + 20, y + 2, 6, 6, "#ac4746");
        rect(x + 7, y + 20, 29, 4, "#674d41");
        rect(x + 7, y + 32, 19, 4, "#674d41");
      }
      if (id === "cat") {
        const u = full((p - 0.12) / 0.43);
        ctx.save();
        ctx.translate(Math.round(631 - 139 * u), Math.round(381 - 186 * u * (1 - u)));
        ctx.scale(3, 3);
        drawOfficeCat(ctx, 0, 0, p > 0.58 ? "happy" : "sit");
        ctx.restore();
      }
    }
  } else if (id === "bloom") {
    actor("you", 268, 386);
    rect(399, 342, 218, 40, "#723843");
    rect(406, 347, 204, 31, "#c96842");
    blossoms(scene.flowers, 508, 335, 64, 6);
    rect(392, 330, 232, 19, "#864134");
    rect(392, 330, 232, 7, "#ffc284");
  } else if (id === "plane") {
    actor("you", 190, 382);
    const x = Math.round(210 + 552 * p);
    const y = Math.round(236 - 647 * p + 671 * p * p);
    for (let j = 0; j < 20; j++) {
      rect(x + j * 3, y - 14 + j, 3, 28 - j, j < 3 ? "#b1cfd6" : "#ffefc7");
    }
    rect(x + 6, y + 5, 18, 13, "#dcc8c4");
  } else if (id === "stars") {
    rect(0, 0, 840, 420, "#12152e60");
    actor("you", 420, 386);
    for (let i = 0; i < scene.count; i++) {
      const x = 420 + 91 * (i - (scene.count - 1) / 2);
      const y = 121 + Math.round((420 - x) ** 2 / 1200);
      const lit = p > (i + 1) / (scene.count + 1) * 0.58;
      star(x, y, lit ? 22 : 7, lit ? gold : "#9d99c5");
      if (lit) star(x, y, 12, cream);
    }
  } else {
    rect(0, 0, 840, 420, "#231b345c");
    if (id === "photo" && photo?.naturalWidth) {
      const y = Math.round(36 - (1 - ease(p * 2.5)) * 62);
      rect(181, y, 478, 366, cream);
      ctx.drawImage(photo, 198, y + 14, 444, 334);
    } else {
      rect(316, 103, 203, 78, "#93bdb7");
      rect(270, 150, 300, 168, "#453547");
      rect(276, 157, 288, 41, cream);
      for (const [r, color] of [[75, "#292644"], [60, "#cfbfae"], [48, "#21627a"], [36, plum]])
        for (let dy = -r; dy <= r; dy += 4) {
          const w = Math.round(Math.sqrt(r * r - dy * dy));
          rect(420 - w, 227 + dy, w * 2, 4, color);
        }
      star(435, 209, 13, cream);
      star(527, 162, 8 + Math.round(9 * Math.sin(Math.PI * p)), gold);
    }
  }
  // Burn captions and film markings into the local recording.
  rect(0, 414, 840, 66, plum);
  label(scene.line, 457, 28);
  for (let x = 9; x < 840; x += 31) {
    rect(x, 7, 15, 8, "#f4dca966");
    rect(x, 471, 15, 6, "#f4dca966");
  }
  if (!reduced && !(opening && p < 0.5) && !(ending && p > 0.5)) {
    const margin = Math.round(420 * (1 - ease(Math.min(p, 1 - p) * 10)));
    if (margin > 0) {
      rect(0, 0, margin, 414, plum);
      rect(840 - margin, 0, margin, 414, plum);
    }
  }
  ctx.restore();
}

function recordingType(canvas) {
  if (!canvas.captureStream || !globalThis.MediaRecorder?.isTypeSupported) return "";
  return ["video/webm;codecs=vp8", "video/webm", "video/mp4"]
    .find(mime => MediaRecorder.isTypeSupported(mime)) || "";
}

export function setupMemoir({ read, onToggle }) {
  const dialog = document.querySelector("#memoir-dialog");
  const find = key => dialog.querySelector("#memoir-" + key);
  const canvas = find("view");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const toggle = find("toggle"), timeline = find("progress"), status = find("status");
  const previous = find("prev"), next = find("next"), replay = find("replay");
  const startExport = find("export"), download = find("download");
  const mime = recordingType(canvas);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let scenes, avatar, photo, recorder;
  let time = 0, length = 0, index = 0, frame = 0, last = 0;
  let playing = false;

  function render() {
    const scene = Math.min(scenes.length - 1, Math.floor(time / duration));
    if (index !== scene) {
      index = scene;
      find("count").textContent = (index + 1) + " / " + scenes.length;
      find("scene").textContent = scenes[index].line;
      canvas.setAttribute("aria-label", "第 " + (index + 1) + " 幕");
    }
    const progress = time / duration - index;
    paint(ctx, scenes[index], playing ? progress : Math.min(0.88, Math.max(0.12, progress)),
      avatar, photo, reduced.matches);
    recorder?.stream.getVideoTracks()[0]?.requestFrame?.();
    timeline.value = time;
    if (!recorder) {
      previous.disabled = !index;
      next.disabled = index === scenes.length - 1;
    }
  }

  function stopTracks(source) {
    for (const track of source.stream.getTracks()) track.stop();
  }
  function unlink() {
    if (download.hasAttribute("href")) URL.revokeObjectURL(download.href);
    download.removeAttribute("href");
    download.hidden = true;
  }
  function setRecording(value) {
    recorder = value;
    for (const button of [previous, toggle, next, replay, timeline]) button.disabled = !!recorder;
    startExport.textContent = recorder ? "取消生成" : "生成短片";
    startExport.disabled = false;
  }
  function setPlayback(active, position = time) {
    cancelAnimationFrame(frame);
    playing = active;
    time = Math.max(0, Math.min(length, position));
    toggle.textContent = playing ? "暂停" : time >= length ? "重播" : "继续";
    render();
    if (playing) {
      last = performance.now();
      frame = requestAnimationFrame(step);
    }
  }
  function step(now) {
    if (!playing) return;
    if (now - last >= 1000 / 30) {
      // On slow devices still capture every scene rather than skipping to the end.
      time = Math.min(length, time + (recorder ? Math.min(200, now - last) : now - last));
      last = now;
      if (time === length) {
        setPlayback(false);
        if (recorder?.state === "recording") {
          startExport.disabled = true;
          recorder.stop();
        }
        return;
      }
      render();
    }
    frame = requestAnimationFrame(step);
  }
  function cancelExport() {
    if (!recorder) return;
    const source = recorder;
    setRecording(null);
    if (source.state !== "inactive") source.stop();
    stopTracks(source);
    setPlayback(false);
    status.textContent = "已取消，仍可继续播放。";
  }
  startExport.onclick = () => {
    if (recorder) return cancelExport();
    unlink();
    let stream;
    try {
      stream = canvas.captureStream(25);
      const source = new MediaRecorder(stream, { mimeType: mime });
      const chunks = [];
      source.ondataavailable = event => {
        if (event.data.size && source === recorder) chunks.push(event.data);
      };
      source.onerror = () => {
        if (source !== recorder) return;
        cancelExport();
        status.textContent = "当前浏览器录制失败，仍可在这里播放。";
      };
      source.onstop = () => {
        stopTracks(source);
        if (source !== recorder) return;
        setRecording(null);
        setPlayback(false);
        if (!chunks.length || time !== length) {
          status.textContent = "没有录完，请重新生成。";
          return;
        }
        const extension = mime.startsWith("video/mp4") ? "mp4" : "webm";
        const url = URL.createObjectURL(new Blob(chunks, { type: mime }));
        download.href = url;
        download.download = "cyber-town-memoir." + extension;
        // A browser may report a valid MIME type but emit a header with no video frames.
        const preview = document.createElement("video");
        preview.muted = true;
        preview.preload = "auto";
        preview.onloadeddata = () => {
          if (download.href !== url) return;
          download.hidden = false;
          status.textContent = "短片已就绪。";
        };
        preview.onerror = () => {
          if (download.href !== url) return;
          unlink();
          status.textContent = "无法生成可播放的短片，请换个浏览器重试。";
        };
        status.textContent = "正在检查画面…";
        preview.src = url;
      };
      source.start();
      setRecording(source);
      setPlayback(true, 0);
      status.textContent = "正在生成，请保持这个窗口打开。";
    } catch {
      if (stream) stream.getTracks().forEach(track => track.stop());
      cancelExport();
      status.textContent = "当前浏览器不支持生成短片，仍可在这里播放。";
    }
  };
  previous.onclick = () => setPlayback(false, (index - 1) * duration + duration * 0.67);
  next.onclick = () => setPlayback(false, (index + 1) * duration + duration * 0.67);
  toggle.onclick = () => setPlayback(!playing, time === length ? 0 : time);
  replay.onclick = () => setPlayback(true, 0);
  timeline.oninput = () => setPlayback(false, timeline.valueAsNumber);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden || !dialog.open) return;
    if (recorder) cancelExport();
    else if (playing) setPlayback(false);
  });
  function reset() {
    cancelExport();
    cancelAnimationFrame(frame);
    playing = false;
    unlink();
    if (dialog.open) dialog.close();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    scenes = avatar = photo = null;
    find("scene").textContent = status.textContent = "";
  }
  dialog.querySelector("#close-memoir").onclick = reset;
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      reset();
      onToggle();
    }
  });
  return {
    open() {
      if (dialog.open) return;
      const state = read();
      scenes = memoirScenes(state);
      const { color, skin, hair } = state.avatar;
      avatar = { ...normalizeAvatar({ color, skin, hair }), id: "you" };
      index = -1;
      length = scenes.length * duration;
      timeline.max = length;
      startExport.hidden = !mime;
      status.textContent = mime ? `片长约 ${Math.ceil(length / 1000)} 秒。` : "当前浏览器仅支持播放。";
      if (normalizeFrame(state.frame)) {
        const image = new Image();
        photo = image;
        image.onload = () => { if (photo === image && dialog.open) render(); };
        image.onerror = () => { if (photo === image) photo = null; };
        image.src = state.frame;
      }
      dialog.showModal();
      setPlayback(!reduced.matches && scenes.length > 1, 0);
      onToggle();
    },
    reset,
  };
}
