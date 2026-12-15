import { dailyDay } from "./daily.js";

export const weatherNames = { clear: "晴天", rain: "小雨", storm: "雷雨", snow: "下雪" };
const forecast = ["clear", "rain", "clear", "storm", "rain", "clear", "snow", "clear", "rain", "snow", "rain"];
const lines = {
  night: ["月亮出来了，去走两步？", "数一数，还有几家亮着灯？", "今晚的天空像深蓝色绒布。"],
  clear: ["太阳出来了，去走两步？", "晒过太阳的椅子真暖和。", "云朵今天像一排小面包。"],
  rain: ["雨滴敲玻璃，像键盘声。", "我在门边多放了一把伞。", "雨把对面的招牌揉开了。"],
  storm: ["这声雷比我的闹铃管用。", "等雨小点，我们一起走。", "刚才的闪电像棵倒着的树。"],
  snow: ["窗台上的雪攒了两厘米。", "楼下有人堆了只雪猫！", "今天的天台像一张白纸。"],
};

export function weatherAt(now) {
  const slot = dailyDay(now) * 8 + Math.floor(now.getHours() / 3);
  return forecast[((slot % forecast.length) + forecast.length) % forecast.length];
}

export function weatherLine(weather, index, phase) {
  return lines[weather === "clear" && phase.label === "夜晚" ? "night" : weather][index];
}

// A small, repeatable particle field. The office clips this to its window panes.
export function precipitation(ctx, weather, time, reduced, width, height) {
  if (weather === "clear") return;
  const snow = weather === "snow";
  const storm = weather === "storm";
  const t = reduced ? 0 : time / 1000;
  const count = (width > 200 ? 150 : 20) * (storm ? 2 : 1);
  ctx.fillStyle = snow ? "#fffef1e0" : "#d9f2ffad";
  for (let i = 0; i < count; i++) {
    const speed = (snow ? 20 : storm ? 190 : 120) + (i % 7) * 4;
    const y = Math.floor((i * 137 + t * speed) % (height + 12)) - 6;
    const drift = snow ? 7 * Math.sin(t + i) : -y * (storm ? 0.4 : 0.16);
    const x = Math.floor((i * 73 + drift + width) % width);
    if (snow) {
      const size = 2 + (i % 3);
      ctx.fillRect(x, y, size, size);
    } else {
      for (let j = 0; j < (storm ? 3 : 2); j++) ctx.fillRect(x - j, y + j * 3, 1, 3);
    }
  }
  // Draw a distant bolt, without flashing the whole scene.
  if (storm && (reduced || t % 8 < 1.2)) {
    ctx.fillStyle = "#fff7cd";
    const step = width > 200 ? 6 : 2;
    for (let i = 0; i < 12; i++) {
      const dx = 5 - (i % 6) - (i >= 6 ? 2 : 0);
      ctx.fillRect(Math.floor(width * 0.72) + dx * step, i * step, step + 1, step);
    }
  }
}
