import { precipitation } from "./weather.js";

const morning = {
  label: "清晨", sky: "#89cbd1", horizon: "#ffe1a5", city: "#8caaa1",
  tint: "#ffdb7914", light: "#fff4be32",
};
const day = {
  label: "白天", sky: "#93c5cd", horizon: "#c8ded0", city: "#83a99e",
};
const dusk = {
  label: "黄昏", sky: "#d47b79", horizon: "#ffbc72", city: "#896475",
  tint: "#a339532e", light: "#ffb55f4d",
};
const night = {
  label: "夜晚", sky: "#223657", horizon: "#415679", city: "#1b2c42",
  tint: "#10244570",
};

export function daylightAt(date) {
  const hour = date.getHours();
  if (hour < 6 || hour >= 19) return night;
  if (hour < 10) return morning;
  if (hour < 17) return day;
  return dusk;
}

// Both windows look out on the same skyline. Keep the existing sash and sill.
const skyline = [8, 11, 6, 14, 9, 7, 13, 6, 10, 15, 7, 9];
function drawWindow(ctx, x, phase, left, weather, time, reduced) {
  const clear = weather === "clear";
  ctx.fillStyle = clear || phase === night ? phase.sky
    : weather === "snow" ? "#b4c9d5" : weather === "storm" ? "#465977" : "#73929e";
  ctx.fillRect(x, 21, 128, 20);
  ctx.fillStyle = phase.horizon;
  ctx.fillRect(x, 45, 128, 19);
  if (!clear) {
    ctx.fillStyle = "#43587555";
    ctx.fillRect(x, 45, 128, 19);
  } else if (phase === night) {
    ctx.fillStyle = "#fff2bd";
    for (const offset of [8, 22, 53, 74, 91, 119])
      ctx.fillRect(x + offset, 24 + (offset * (left ? 3 : 5)) % 14, 2, 2);
    if (!left) {
      ctx.fillRect(x + 33, 24, 9, 14);
      ctx.fillRect(x + 30, 27, 15, 8);
      ctx.fillStyle = phase.sky;
      ctx.fillRect(x + 36, 24, 11, 10);
    }
  } else {
    ctx.fillStyle = "#fff3cb";
    const cloud = x + (left ? 81 : 15);
    ctx.fillRect(cloud, 32, 32, 3);
    ctx.fillRect(cloud + 7, 29, 17, 3);
    if ((left && phase === morning) || (!left && phase === dusk)) {
      const sun = x + (left ? 23 : 87);
      ctx.fillRect(sun + 3, 26, 12, 15);
      ctx.fillRect(sun, 29, 18, 10);
    }
  }
  for (let i = 0; i < skyline.length; i++) {
    const h = skyline[(i + (left ? 0 : 5)) % skyline.length];
    const start = x + i * 11;
    ctx.fillStyle = phase.city;
    ctx.fillRect(start, 64 - h, 7, h);
    if (phase === night && h > 8) {
      ctx.fillStyle = "#fcc681";
      ctx.fillRect(start + 2, 66 - h, 3, 3);
    }
  }
  if (!clear) {
    ctx.save();
    ctx.translate(x, 21);
    ctx.beginPath();
    ctx.rect(0, 0, 128, 43);
    ctx.clip();
    precipitation(ctx, weather, time + (left ? 0 : 2200), reduced, 128, 43);
    ctx.restore();
  }
  ctx.fillStyle = phase === night ? "#78847f" : "#e1dbb5";
  ctx.fillRect(x, 41, 128, 4);
  ctx.fillRect(x + 62, 21, 5, 43);
  if (weather === "snow") {
    ctx.fillStyle = "#e3f5ff";
    ctx.fillRect(x, 63, 128, 4);
  }
}

function drawSunlight(ctx, x, phase) {
  const step = phase === morning ? 4 : -5;
  ctx.fillStyle = phase.light;
  // Leave a narrow gap across both beams for the shadow of the crossbar.
  for (let i = 0; i < 23; i++) {
    if (i === 11) continue;
    const start = x + i * step;
    ctx.fillRect(start, 75 + i * 8, 59, 8);
    ctx.fillRect(start + 70, 75 + i * 8, 58, 8);
  }
}

export function lampBulb(placement) {
  return placement === "writing-desk" ? { x: 377, y: 344 } :
    { x: 641, y: placement === "angle-lamp" ? 148 : 135 };
}

function drawLamplight(ctx, placement) {
  const lowered = placement === "angle-lamp";
  const { x, y } = lampBulb(placement);
  const radius = lowered ? 50 : 78;
  const glow = ctx.createRadialGradient(x, y + 10, 4, x, y + 10, radius);
  glow.addColorStop(0, "#ffdb846b");
  glow.addColorStop(1, "#ffb85600");
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y + 10 - radius, radius * 2, radius * 2);
  ctx.fillStyle = "#ffeb9d42";
  for (let i = 0; i < (lowered ? 2 : 5); i++)
    ctx.fillRect(x - 7 - i * 2, y + 2 + i * 3, 14 + i * 4, 3);
  ctx.fillStyle = "#fff1ab";
  ctx.fillRect(x - 6, y, 12, 2);
}

export function drawDaylight(ctx, phase, lampPlacement, weather = "clear", time = 0, reduced = false) {
  ctx.save();
  if (phase.tint) {
    ctx.fillStyle = phase.tint;
    ctx.fillRect(0, 0, 840, 560);
  }
  for (const x of [136, 571]) {
    drawWindow(ctx, x, phase, x === 136, weather, time, reduced);
    if (phase.light && weather === "clear") drawSunlight(ctx, x, phase);
  }
  if (phase === dusk || phase === night) drawLamplight(ctx, lampPlacement);
  ctx.restore();
}
