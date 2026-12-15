export const ROOF_START = { x: 276, y: 402 };
export const ROOF_EXIT = { x: 100, y: 390 };
export const ROOF_GUEST = { x: 550, y: 350 };
export const ROOF_VIEW = { x: 420, y: 294 };
export const GARDEN = { x: 248, y: 300 };

export function roofTarget({ player, guest }) {
  for (const spot of [ROOF_EXIT, ROOF_VIEW, GARDEN, guest]) {
    const distance = Math.hypot(spot.x - player.x, spot.y - player.y);
    if (distance < (spot === guest ? 82 : 65)) return spot;
  }
}

// Footprints in world coordinates. The doorway and telescope are approached from below.
const fixtures = [
  [28, 280, 170, 390], [398, 270, 442, 300], [612, 362, 738, 420],
  [206, 266, 290, 308], [706, 260, 802, 310],
  [30, 456, 138, 492], [700, 468, 810, 504],
];
export function canWalkRoof(x, y) {
  return x >= 28 && x <= 812 && y >= 300 && y <= 530 &&
    !fixtures.some(([left, top, right, bottom]) =>
      x + 10 > left && x - 10 < right && y > top && y - 10 < bottom);
}

// Zenith, horizon, distant buildings, middle distance, nearby towers, shadow, deck.
const palettes = {
  清晨: ["#719cb8", "#ffe0a6", "#ccaa98", "#9c8d8f", "#637983", "#415666", "#93a698"],
  白天: ["#508cb8", "#c7e7de", "#94c3c4", "#68a1ae", "#4e788c", "#314f66", "#97afa4"],
  黄昏: ["#614b91", "#ffb36e", "#d57077", "#99536c", "#56466b", "#323457", "#937c77"],
  夜晚: ["#0f1938", "#585690", "#404675", "#2b385d", "#1d2b4e", "#101e38", "#445263"],
};

function mix(from, to, ratio) {
  const a = parseInt(from.slice(1), 16), b = parseInt(to.slice(1), 16);
  const rgb = [16, 8, 0].map(shift => {
    const first = (a >> shift) & 255, second = (b >> shift) & 255;
    return Math.round(first + (second - first) * ratio);
  });
  return `rgb(${rgb.join(",")})`;
}

// Static art is painted once at 2× pixel size. A fixed seed keeps the same buildings
// and windows when the weather or time changes.
function paintBackdrop(ctx, label, weather) {
  const [top, horizon, far, mid, front, shade, floor] = palettes[label];
  const night = label === "夜晚", dusk = label === "黄昏", clear = weather === "clear";
  const snow = weather === "snow", lit = night || dusk || weather === "storm";
  const rect = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  function disc(x, y, radius, fill) {
    for (let dy = -radius; dy <= radius; dy++) {
      const dx = Math.round(Math.sqrt(radius * radius - dy * dy));
      rect(x - dx, y + dy, 2 * dx + 1, 1, fill);
    }
  }
  let seed = 273;
  const random = max => {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed / 2147483647) * max);
  };
  const overcast = snow ? "#cedde8" : weather === "storm" ? "#334560" : "#698699";
  for (let y = 0; y <= 132; y += 4) {
    const band = Math.min(1, y / 80);
    const sky = clear ? mix(top, horizon, band)
      : mix(night ? top : overcast, night ? "#485473" : snow ? "#f0eee6" : "#a1b1b9", band);
    rect(0, y, 420, 4, sky);
  }
  if (clear && night) {
    for (let i = 1; i < 95; i++) {
      const x = i * 157 % 420, y = i * i * 7 % 67;
      rect(x, y, 1, 1, i % 3 ? "#f7e6c0" : "#8db7db");
      if (i % 12 === 0) {
        rect(x - 1, y, 3, 1, "#fff0ba");
        rect(x, y - 1, 1, 3, "#fff0ba");
      }
    }
    disc(297, 36, 22, "#fff5c40c");
    disc(297, 36, 16, "#fff5c419");
    disc(297, 36, 12, "#fff2ba");
    rect(289, 37, 3, 3, "#f6dca2");
    rect(293, 41, 5, 2, "#f6dca2");
  } else if (clear) {
    const x = dusk ? 285 : 94, y = label === "白天" ? 25 : 56;
    disc(x, y, 32, "#ffef9f34");
    disc(x, y, 24, "#ffdf8b77");
    disc(x, y, 16, "#fff6bc");
  }
  for (const [x, y, w] of [[-14, 34, 84], [68, 52, 76], [145, 24, 67], [245, 58, 64], [341, 39, 106]]) {
    const cloud = night ? "#7783b533" : !clear ? "#24324231" : dusk ? "#ff956972" : "#fffae897";
    rect(x, y, w, 2, cloud);
    rect(x + 10, y - 3, w - 27, 3, cloud);
    rect(x + 22, y - 6, 15, 3, cloud);
    rect(x + 40, y + 4, 29, 1, cloud);
  }

  for (let layer = 0; layer < 3; layer++) {
    const color = [far, mid, front][layer];
    for (let x = -4; x < 420;) {
      const width = 10 + random(15) + layer * 4;
      const y = 68 + layer * 12 + random(22) - random(14);
      rect(x, y, width + 1, 72, color);
      rect(x + 3, y - 3, width - 8, 3, color);
      if (x % 2) rect(x + 6, y - 8, 1, 5, color);
      rect(x + width - 5, y, 5, 64, "#11253d39");
      if (layer) {
        for (let i = x + 2; i < x + width - 6; i += 4)
          for (let j = y + 3; j < 128; j += 5) {
            const n = random(8);
            rect(i, j, 2, 2, lit && n < 3 ? (n ? "#ffd28a" : "#8bd3db") : "#172b4644");
          }
      }
      x += width;
    }
  }
  // Clock tower and local radio mast.
  rect(158, 43, 22, 82, front);
  rect(163, 36, 12, 7, front);
  rect(167, 29, 4, 7, front);
  rect(168, 14, 2, 17, shade);
  rect(167, 13, 4, 3, "#ff785f");
  rect(175, 43, 5, 75, shade);
  disc(167, 52, 6, shade);
  disc(167, 52, 4, "#ffe49f");
  rect(167, 49, 1, 4, shade);
  rect(167, 52, 3, 1, shade);
  for (let y = 62; y < 110; y += 6)
    rect(161, y, 11, 2, lit ? "#f6aa78" : shade);
  if (!clear) rect(0, 0, 420, 140, snow ? "#c5def447" : "#30466550");

  // A staggered tile pattern leaves the central aisle clear for group photos.
  rect(0, 136, 420, 144, floor);
  for (let y = 136; y < 280; y += 14) {
    rect(0, y, 420, 1, "#192d3f32");
    for (let x = ((y / 14) | 0) % 2 * 16 - 32; x < 420; x += 32) {
      rect(x, y + 1, 1, 13, "#192d3f2b");
      rect(x + 1, y + 1, 31, 13, random(2) ? "#ffefbf08" : "#27334408");
      rect(x + 1, y + 1, 31, 1, "#ffebba22");
    }
  }
  if (!clear) {
    rect(0, 136, 420, 144, snow ? "#d8eafa40" : "#1c365947");
    for (let i = 0; i < 30; i++) {
      const x = random(420), y = 150 + random(120);
      rect(x, y, 4 + random(13), snow ? 3 : 1, "#d3edff46");
      rect(x + 4, y - 1, 9, 1, "#d3edff46");
    }
  }
  const rail = night ? "#233143" : "#42575c";
  const trim = snow ? "#f2f7ff" : night ? "#7889a2" : "#edc489";
  rect(0, 133, 420, 9, shade);
  rect(0, 132, 420, 2, trim);
  rect(0, 142, 420, 5, "#16284132");
  for (let x = 4; x < 420; x += 14) rect(x, 113, x % 56 === 4 ? 3 : 2, 22, rail);
  rect(0, 113, 420, 3, rail);
  rect(0, 112, 420, 1, trim);
  rect(0, 124, 420, 2, rail);

  // A string of bulbs hangs between the stairwell and the garden.
  rect(389, 80, 3, 67, rail);
  for (let x = 50; x < 392; x++) {
    const u = (x - 50) / 341;
    const y = Math.round(80 + 21 * 4 * u * (1 - u));
    rect(x, y, 1, 1, shade);
    if ((x - 60) % 20 === 0) {
      rect(x - 1, y + 1, 3, 3, shade);
      if (lit) disc(x, y + 5, 6, "#ffb66140");
      disc(x, y + 5, 2, lit ? "#ffde83" : "#efcb8e");
      rect(x - 1, y + 4, 2, 2, "#fff8ca");
    }
  }
  rect(49, 80, 3, 45, rail);
  rect(18, 141, 73, 58, "#17223255");
  rect(14, 125, 71, 70, night ? "#4b5866" : "#b19d81");
  rect(14, 125, 71, 8, "#192e4352");
  rect(10, 120, 79, 8, rail);
  rect(10, 120, 79, 2, trim);
  rect(31, 141, 38, 54, shade);
  rect(34, 144, 32, 51, "#417265");
  rect(37, 148, 26, 22, lit ? "#ffde9a" : "#a7d4c1");
  rect(48, 152, 4, 10, rail);
  for (let i = 0; i < 6; i++) rect(44 + i, 159 + i, 12 - i * 2, 1, rail);
  rect(58, 175, 6, 2, trim);
  rect(42, 134, 16, 4, shade);
  rect(44, 135, 12, 3, "#ffeda1");
  if (lit) {
    disc(50, 137, 15, "#ffd38029");
    rect(32, 195, 36, 7, "#ffd38028");
  }

  function planter(x, y, width) {
    rect(x + 3, y - 3, width + 1, 6, "#17273850");
    rect(x, y - 13, width, 13, night ? "#884e47" : "#bb7051");
    rect(x + width - 6, y - 13, 6, 13, "#47253956");
    for (let dx = 0; dx < width; dx += 5) {
      const h = 5 + random(12);
      rect(x + dx, y - 14 - h, 5, h, "#285849");
      rect(x + dx - 2, y - 14 - h, 8, 6, night ? "#3f7962" : "#58935b");
      rect(x + dx, y - 16 - h, 4, 3, snow ? trim : "#9eb963");
      if (dx % 3 === 0) rect(x + dx, y - 12 - h, 3, 3, dx % 2 ? "#ffd180" : "#fd9782");
    }
    rect(x - 1, y - 15, width + 2, 4, snow ? trim : "#d59366");
  }
  planter(353, 155, 48);
  planter(15, 246, 54);
  planter(350, 252, 55);
  rect(306, 204, 69, 9, "#17273850");
  for (const x of [310, 362]) rect(x, 172, 4, 38, rail);
  for (const y of [170, 177, 184, 193, 198]) {
    rect(306, y, 63, 6, night ? "#99604d" : "#b7724a");
    rect(306, y, 63, 1, snow ? trim : "#eab375");
  }
  // Brass coin telescope, with its eyepiece facing the aisle.
  for (const dir of [-1, 1])
    for (let i = 0; i < 8; i++) rect(209 + dir * i, 139 + i, 3, 3, shade);
  rect(208, 129, 5, 13, rail);
  rect(209, 129, 1, 12, trim);
  for (let i = 0; i < 7; i++) rect(200 + i * 3, 131 - i, 4, 7, "#e2a15e");
  rect(217, 123, 5, 11, shade);
  rect(219, 124, 2, 8, "#91dad3");
  rect(198, 132, 5, 7, shade);
  rect(205, 131, 9, 2, "#ffe29e");
}

let backdrop, backdropKey;
export function drawRooftop(ctx, phase, weather = "clear", t = 0, reduced = false) {
  const key = phase.label + weather;
  if (!backdrop) {
    backdrop = document.createElement("canvas");
    backdrop.width = 420;
    backdrop.height = 280;
  }
  if (key !== backdropKey) {
    paintBackdrop(backdrop.getContext("2d"), phase.label, weather);
    backdropKey = key;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(backdrop, 0, 0, 840, 560);
  if (!reduced && phase.label === "夜晚" && weather === "clear") {
    ctx.fillStyle = "#ffddb8";
    for (const [x, y] of [[166, 56], [412, 102], [712, 39]]) {
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t / 950 + x);
      ctx.fillRect(x, y - 4, 2, 10);
      ctx.fillRect(x - 4, y, 10, 2);
    }
  }
  ctx.restore();
}
