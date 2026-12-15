const ink = "#382d32", fur = "#ee9942", stripe = "#ca6333", cream = "#ffedbc";

function pixels(ctx) {
  return (x, y, w, h, color = ink) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
}

function heart(rect, x, y) {
  rect(x, y, 3, 3, "#f57158");
  rect(x + 4, y, 3, 3, "#f57158");
  rect(x + 1, y + 2, 5, 3, "#f57158");
  rect(x + 2, y + 5, 3, 1, "#f57158");
  rect(x + 3, y + 6, 1, 1, "#f57158");
}

// Anchor the sprite at the bottom center of its 40 × 36 footprint.
export function drawOfficeCat(ctx, x, y, pose = "sit") {
  const rect = pixels(ctx);
  const asleep = pose === "sleep", happy = pose === "happy";
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  rect(-15, -3, 33, 3, "#33262650");

  // White-tipped tail, curled up behind the ears when nestled down.
  rect(2, -7, 16, 6);
  rect(13, -16, 6, 13);
  rect(11, -18, 7, 6);
  rect(4, -5, 13, 2, fur);
  rect(15, -14, 2, 11, fur);
  rect(13, -16, 4, 2, cream);
  if (asleep) {
    rect(-5, -15, 22, 14);
    rect(-5, -13, 20, 10, fur);
    rect(9, -13, 2, 5, stripe);
  } else {
    rect(-12, -16, 20, 15);
    rect(-10, -14, 16, 11, fur);
    rect(-7, -11, 10, 8, cream);
    rect(-9, -14, 2, 5);
    rect(3, -14, 2, 5);
    rect(-7, -11, 10, 7);
    rect(-6, -10, 8, 5, "#7cbaa6");
    rect(-5, -9, 2, 2, cream);
    rect(-2, -9, 3, 1, cream);
  }
  rect(-9, -4, 5, 2, cream);
  rect(0, -4, 5, 2, cream);
  if (happy) heart(rect, 11, -36);

  ctx.translate(asleep ? -4 : -2, asleep ? -4 : -13);
  rect(-12, -16, 24, 14);
  rect(-10, -18, 20, 18);
  for (const left of [-11, 5]) {
    rect(left, -22, 6, 9);
    rect(left + 1, -20, 4, 5, fur);
    rect(left + 2, -19, 2, 3, "#ed896c");
  }
  rect(-10, -14, 20, 10, fur);
  rect(-9, -16, 18, 14, fur);
  rect(-9, -7, 18, 5, cream);
  rect(-5, -9, 10, 5, cream);
  for (const left of [-5, -1, 3]) rect(left, -16, 2, left === -1 ? 5 : 3, stripe);
  for (const left of [-7, 4]) {
    if (happy) {
      rect(left - 1, -10, 5, 2);
      rect(left, -11, 3, 2);
      rect(left, -9, 3, 1, fur);
    } else if (asleep) {
      rect(left - 1, -9, 5, 1);
    } else {
      rect(left, -12, 3, 4);
      rect(left, -12, 1, 1, cream);
    }
    rect(left, -6, 3, 2, "#f58b65");
  }
  rect(-1, -8, 2, 2, "#a74f41");
  rect(-1, -6, 2, 1);
  rect(-3, -5, 2, 1);
  rect(1, -5, 2, 1);
  for (const top of [-10, -7, -4]) {
    rect(-16, top, 7, 1);
    rect(9, top, 7, 1);
  }
  ctx.restore();
}

export function drawPaperCat(canvas, name) {
  const ctx = canvas.getContext("2d");
  const rect = pixels(ctx);
  const wood = "#855034";
  ctx.save();
  rect(0, 0, 280, 82, "#d8aa6c");
  for (let x = 0; x < 280; x += 14) rect(x, 0, 1, 72, "#c59763");

  // Window, skyline and sill.
  rect(0, 0, 64, 60, wood);
  rect(0, 0, 61, 57, cream);
  rect(0, 0, 59, 55, name ? "#94d9dc" : "#f5a277");
  rect(0, 20, 59, 35, name ? "#bfe3d0" : "#ffc480");
  rect(40, 9, 10, 14, "#fff5bd");
  rect(38, 11, 14, 10, "#fff5bd");
  for (let i = 0; i < 7; i++) {
    const y = 27 + ((i * 11) % 18), x = i * 9;
    rect(x, y, 8, 55 - y, name ? "#799b98" : "#ad7370");
    rect(x + 1, y - 2, 4, 2, "#795c60");
    for (let j = y + 3; j < 52; j += 5) {
      rect(x + 1, j, 2, 3, cream);
      rect(x + 5, j, 2, 3, j % 3 ? cream : "#6e5d67");
    }
  }
  rect(22, 0, 4, 56, cream);
  rect(0, 18, 59, 3, cream);
  rect(0, 55, 65, 4, "#ffe7aa");
  rect(0, 59, 65, 3, wood);

  function note(x, y, paper) {
    rect(x + 2, y + 2, 18, 16, "#995736");
    rect(x, y, 18, 16, paper);
    rect(x + 8, y, 3, 3, "#ad4837");
    rect(x + 3, y + 6, 12, 1, "#96755b");
    rect(x + 3, y + 9, 9, 1, "#96755b");
  }
  rect(72, 0, 136, 66, wood);
  rect(74, 0, 132, 63, "#f8cd81");
  rect(76, 0, 128, 61, "#ab653d");
  rect(77, 0, 126, 59, "#c4834d");
  note(81, 5, "#ffe28a");
  note(85, 31, "#93c7b0");
  note(178, 8, "#f0a080");
  note(172, 36, "#f3d778");
  rect(108, 9, 65, 50, "#985335");
  rect(106, 6, 65, 51, "#fff6d5");
  rect(127, 3, 23, 6, "#e7c178");
  rect(165, 54, 6, 3, "#cc9862");
  rect(168, 51, 3, 4, "#dfb371");

  rect(212, 25, 68, 4, wood);
  rect(212, 25, 68, 1, "#ffd594");
  ["#556f68", "#be6447", "#807799", "#e9b458", "#708865", "#ad5744", "#739b8a"].forEach((c, i) => {
    const h = 12 + i * 5 % 12, x = 217 + i * 7;
    rect(x, 25 - h, 6, h, c);
    rect(x + 1, 27 - h, 4, 2, cream);
    rect(x + 1, 21, 4, 1, cream);
  });
  rect(0, 69, 280, 13, "#a96c46");
  rect(0, 69, 280, 3, "#f7c581");
  rect(0, 72, 280, 5, "#d99157");
  rect(0, 80, 280, 2, wood);
  rect(232, 63, 14, 11, "#b95d3a");
  rect(230, 61, 18, 4, "#f29e5d");
  rect(238, 37, 2, 24, "#41654d");
  rect(227, 43, 12, 6, "#437459");
  rect(239, 38, 13, 8, "#678a4b");
  rect(225, 51, 14, 6, "#6c974e");
  rect(239, 49, 12, 8, "#376856");
  rect(31, 72, 25, 2, wood);
  rect(47, 60, 8, 10, "#eed7a4");
  rect(47, 62, 6, 6, "#aa774a");
  rect(33, 58, 16, 14, cream);
  rect(35, 59, 12, 1, "#634539");
  rect(43, 61, 6, 11, "#ebc28d");
  rect(36, 64, 5, 4, "#c26547");
  for (let i = 0; i < 3; i++) rect(37 + (i % 2) * 2, 54 - i * 4, 2, 4, "#fff3bf");

  if (name === "回车") {
    rect(103, 67, 68, 8, "#384d47");
    for (let i = 0; i < 12; i++) rect(106 + i * 5, 69, 4, 3, "#dedbb5");
  } else if (name === "饭团") {
    rect(159, 72, 22, 2, wood);
    rect(161, 64, 17, 8, cream);
    rect(164, 60, 11, 4, cream);
    rect(167, 58, 5, 2, cream);
    rect(166, 66, 7, 6, "#254438");
  } else if (name === "周五") {
    note(165, 55, "#ffc18b");
    rect(167, 60, 14, 6, "#ffc18b");
    heart(rect, 170, 60);
  }
  drawOfficeCat(ctx, 138, name ? 72 : 50, name ? "happy" : "sit");
  ctx.restore();
}
