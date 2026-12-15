export const flowerNames = { sunflower: "向日葵", daisy: "白雏菊", tulip: "郁金香" };
const minute = 60_000;
const bloomTime = 3 * minute;
const isSeed = (id) => typeof id === "string" && Object.hasOwn(flowerNames, id);
const isTime = (at) => Number.isSafeInteger(at) && at >= 0 && at <= 8_640_000_000_000_000;
const rainy = (weather) => weather === "rain" || weather === "storm";

export function normalizeGarden(raw, now = Date.now()) {
  const harvested = Array.isArray(raw?.harvested) ? [...new Set(raw.harvested.filter(isSeed))] : [];
  const { id, plantedAt, wateredAt, viaRain } = raw?.plant ?? {};
  if (!isSeed(id) || !isTime(plantedAt)) return { plant: null, harvested };
  // An imported clock ahead of this device must not leave the box locked.
  const wet = isTime(wateredAt) && wateredAt >= plantedAt;
  return {
    plant: {
      id,
      plantedAt: Math.min(plantedAt, now),
      wateredAt: wet ? Math.min(wateredAt, now) : null,
      viaRain: wet && viaRain === true,
    },
    harvested,
  };
}

export function needsRain({ plant }, weather, now = Date.now()) {
  return rainy(weather) && plant?.wateredAt === null && now >= plant.plantedAt;
}

// Growth is derived from one timestamp, including time spent away from town.
export function gardenStage({ plant }, now = Date.now()) {
  if (!plant) return "empty";
  if (plant.wateredAt === null) return "dry";
  const elapsed = now - plant.wateredAt;
  if (elapsed < minute) return "sprout";
  if (elapsed < 2 * minute) return "leaves";
  return elapsed < bloomTime ? "bud" : "bloom";
}

export function advanceGarden(garden, action, weather, now = Date.now()) {
  const { plant, harvested } = garden;
  if (!isTime(now)) return garden;
  if (!plant) {
    if (action?.type !== "plant" || !isSeed(action.id)) return garden;
    const viaRain = rainy(weather);
    return {
      plant: { id: action.id, plantedAt: now, wateredAt: viaRain ? now : null, viaRain },
      harvested,
    };
  }
  // A manual action from another tab may refer to the previous planting.
  if (now < plant.plantedAt) return garden;
  if (action?.plantedAt !== undefined && action.plantedAt !== plant.plantedAt) return garden;
  if ((action?.type === "rain" && needsRain(garden, weather, now)) ||
      (action?.type === "water" && plant.wateredAt === null)) {
    return { plant: { ...plant, wateredAt: now, viaRain: rainy(weather) }, harvested };
  }
  if (action?.type === "harvest" && gardenStage(garden, now) === "bloom") {
    return { plant: null, harvested: [...new Set([...harvested, plant.id])] };
  }
  return garden;
}

const flowers = {
  sunflower: {
    colors: ["#ffe56b", "#efa133", "#83432b"],
    petals: [".11.1.11.", ".1111111.", "112222211", ".1233321.", "112333211", ".1233321.", "212222212", ".2211122.", ".2..2..2."],
  },
  daisy: {
    colors: ["#fff9df", "#d8d2e3", "#ffb63e"],
    petals: ["...111...", ".11.1.11.", ".1111111.", "1.13331.1", "111333111", "2.13331.2", ".1111111.", ".22.1.22.", "...222..."],
  },
  tulip: {
    colors: ["#ff978e", "#d34e64", "#ffcec0"],
    petals: ["....1....", ".1.111.1.", ".1111112.", ".1311122.", ".1311122.", ".1111222.", "..11222..", "...222...", "........."],
  },
};

function rect(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

export function flower(ctx, id, x, y) {
  const { colors, petals } = flowers[id];
  petals.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== ".") rect(ctx, x + i - 4, y + j - 4, 1, 1, colors[row[i] - 1]);
    }
  });
}

// Both canvases use the same planter, anchored at its bottom centre.
function planter(ctx, garden, now) {
  const stage = gardenStage(garden, now);
  const box = (...args) => rect(ctx, ...args);
  box(-20, -2, 43, 4, "#14213766");
  box(-19, -10, 38, 10, "#703f3a");
  box(-18, -8, 33, 7, "#bd644a");
  box(-17, -7, 2, 5, "#de8660");
  box(-21, -13, 42, 5, "#814132");
  box(-21, -11, 42, 2, "#f1a66e");
  box(-20, -13, 40, 1, "#f9c884");
  box(-19, -14, 38, 3, ["empty", "dry"].includes(stage) ? "#805139" : "#503332");
  for (const x of [-16, -5, 7, 15]) box(x, -13, 2, 1, "#c18c66");
  box(-5, -7, 10, 5, "#ffe6a3");
  box(-2, -6, 2, 2, "#588d51");
  box(1, -6, 2, 2, "#588d51");
  box(0, -5, 1, 2, "#30654d");
  if (stage === "empty") {
    // A wooden seed marker.
    box(-1, -21, 3, 9, "#b67a45");
    box(-6, -25, 13, 8, "#945139");
    box(-6, -25, 12, 7, "#ffe6a3");
    box(-2, -22, 5, 1, "#5f7c48");
    box(0, -24, 1, 5, "#5f7c48");
    return;
  }
  if (stage === "dry") {
    for (const x of [-12, 0, 12]) {
      box(x - 3, -15, 7, 2, "#925a3b");
      box(x - 1, -16, 3, 1, "#f1c074");
    }
    box(0, -28, 1, 3, "#95eeff");
    box(-1, -26, 3, 7, "#50abdf");
    box(-2, -24, 5, 4, "#50abdf");
    box(-1, -24, 1, 2, "#d2fbff");
    return;
  }
  for (const x of [-12, 0, 12]) {
    const h = (stage === "sprout" ? 4 : stage === "leaves" ? 8 : 12) + (x ? 0 : 3);
    box(x - 1, -13 - h, 2, h, "#265448");
    box(x, -13 - h, 1, h, "#8ab850");
    for (const side of [-1, 1]) {
      const y = (stage === "sprout" ? -17 : -20) + side;
      box(x + side * 3 - 2, y, 5, 3, "#287054");
      box(x + side * 4 - 2, y - 1, 5, 2, "#95cb61");
      box(x + side, y + 2, 1, 2, "#458450");
    }
    if (stage === "bud") {
      box(x - 2, -15 - h, 5, 4, "#367550");
      box(x - 1, -16 - h, 3, 3, flowers[garden.plant.id].colors[0]);
    }
    if (stage === "bloom") flower(ctx, garden.plant.id, x, -13 - h);
  }
}

export function drawGarden(ctx, garden, now = Date.now()) {
  ctx.save();
  ctx.translate(248, 308);
  ctx.scale(2, 2);
  planter(ctx, garden, now);
  ctx.restore();
}

function drawCloseup(ctx, garden, weather, now) {
  const wet = rainy(weather);
  const snow = weather === "snow";
  const box = (...args) => rect(ctx, ...args);
  box(0, 0, 160, 40, wet ? "#768da3" : snow ? "#b0d3db" : "#f4be94");
  box(0, 19, 160, 21, wet ? "#859db0" : snow ? "#e1e7e1" : "#fad399");
  for (const x of [5, 43, 123]) {
    const y = x % 11 + 4;
    box(x, y, 24, 2, "#ffffff70");
    box(x + 7, y - 2, 12, 2, "#ffffff70");
  }
  for (let x = 0; x < 160; x += 12) {
    const y = 13 + (x * 7) % 19;
    box(x, y, 11, 40 - y, "#56647975");
    for (let j = y + 2; j < 36; j += 5) {
      box(x + 2, j, 2, 2, "#ffe5a5");
      box(x + 6, j, 2, 2, "#617882");
    }
  }
  for (let x = 6; x < 160; x += 16) box(x, 26, 2, 14, "#46565d");
  box(0, 26, 160, 2, "#46565d");
  box(0, 25, 160, 1, snow ? "#fff" : "#f3cf88");
  box(0, 40, 160, 14, wet ? "#596573" : "#927061");
  box(0, 40, 160, 2, snow ? "#fff" : "#ffffff3d");
  for (let x = 8; x < 160; x += 28) box(x, 42, 1, 12, "#43395050");
  if (wet || snow) {
    for (let i = 0; i < 40; i++)
      box((i * 37) % 160, (i * 17) % 42, snow ? 2 : 1, snow ? 2 : 4, "#ffffff8f");
  }
  ctx.save();
  ctx.translate(80, 48);
  planter(ctx, garden, now);
  ctx.restore();
}

export const gardenMarkup = `
<dialog id="garden-dialog" aria-labelledby="garden-title">
  <div class="section-title">
    <h2 id="garden-title">天台花箱</h2>
    <button type="button" class="quiet" id="close-garden" aria-label="关闭天台花箱">关闭 ×</button>
  </div>
  <canvas id="garden-view" width="160" height="54" aria-hidden="true"></canvas>
  <div class="garden-body">
    <div class="section-title">
      <strong id="garden-status" role="status"></strong>
      <span id="garden-count" class="counter"></span>
    </div>
    <p id="garden-hint"></p>
    <div id="garden-seeds">
      ${Object.entries(flowerNames).map(([id, name]) => `
        <button type="button" data-seed="${id}" aria-label="播种${name}">
          <canvas width="13" height="13" aria-hidden="true"></canvas>
          ${name}<small hidden>已收获</small>
        </button>`).join("")}
    </div>
    <div id="garden-growth" hidden>
      <progress max="${bloomTime}" aria-label="开花进度"></progress>
      <span id="garden-clock" role="timer"></span>
    </div>
    <button type="button" data-garden-action="water" hidden>浇水</button>
    <button type="button" data-garden-action="harvest" hidden>收获</button>
    <p id="garden-notice" role="status"></p>
  </div>
</dialog>`;

const stageNames = {
  dry: "等待浇水", sprout: "发芽了", leaves: "长出新叶", bud: "结了花苞", bloom: "开花了",
};

export function setupGarden({ read, save, onToggle }) {
  const dialog = document.querySelector("#garden-dialog");
  const find = (selector) => dialog.querySelector(selector);
  const seeds = dialog.querySelectorAll("[data-seed]");
  const notice = find("#garden-notice");
  const status = find("#garden-status");
  const hint = find("#garden-hint");
  const water = find('[data-garden-action="water"]');
  const harvest = find('[data-garden-action="harvest"]');
  let timer, busy = false;

  function render() {
    if (!dialog.open) return;
    const { garden, weather } = read();
    const { plant, harvested } = garden;
    const now = Date.now();
    const stage = gardenStage(garden, now);
    const growing = plant?.wateredAt != null && stage !== "bloom";
    drawCloseup(find("#garden-view").getContext("2d"), garden, weather, now);
    const title = plant ? `${flowerNames[plant.id]} · ${stageNames[stage]}` : "选一种花播种";
    if (status.textContent !== title) status.textContent = title;
    find("#garden-count").textContent = `已收获 ${harvested.length}/${seeds.length} 种`;
    find("#garden-seeds").hidden = !!plant;
    for (const button of seeds)
      button.querySelector("small").hidden = !harvested.includes(button.dataset.seed);
    water.hidden = stage !== "dry";
    harvest.hidden = stage !== "bloom";
    find("#garden-growth").hidden = !growing;
    if (!plant) {
      hint.textContent = rainy(weather) ? "雨水会浇花，播种后 3 分钟开花。" : "浇水后 3 分钟开花。下雨会自动浇水。";
    } else if (stage === "dry") {
      hint.textContent = "浇点水，3 分钟后回来收花吧。";
    } else if (growing) {
      hint.textContent = (plant.viaRain ? "雨水浇透了花箱。" : "水浇够了。") + "离开也会继续生长。";
      const elapsed = Math.max(0, now - plant.wateredAt);
      const seconds = Math.ceil((bloomTime - elapsed) / 1000);
      find("progress").value = elapsed;
      find("#garden-clock").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} 后开花`;
    } else {
      hint.textContent = "花会等你来摘。收获后能再种一盆。";
    }
  }

  async function act(action) {
    if (busy) return;
    busy = true;
    notice.textContent = "";
    const { plant } = read().garden;
    try {
      const persisted = await save({ ...action, plantedAt: plant?.plantedAt });
      if (persisted === false) notice.textContent = "种植进度只在本页保留。";
      else if (action.type === "harvest" && plant && !read().garden.plant)
        notice.textContent = `收获了${flowerNames[plant.id]}！`;
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      busy = false;
      render();
    }
  }

  for (const button of seeds) {
    const id = button.dataset.seed;
    flower(button.querySelector("canvas").getContext("2d"), id, 6, 6);
    button.onclick = () => act({ type: "plant", id });
  }
  water.onclick = () => act({ type: "water" });
  harvest.onclick = () => act({ type: "harvest" });
  find("#close-garden").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    clearInterval(timer);
    onToggle();
  });
  return {
    open() {
      if (dialog.open) return;
      notice.textContent = "";
      dialog.showModal();
      render();
      timer = setInterval(render, 1000);
      onToggle();
    },
    render,
  };
}
