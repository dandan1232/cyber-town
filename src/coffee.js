import { NPCS } from "../lib/world.js";

const coffeeTalk = {
  engineer: {
    question: "我测了九杯，发现这台机器每到第三杯就多打一勺奶泡。要修吗？",
    choices: [
      ["先给我留第三杯。", "行。前两杯我去分。你坐这儿，听到第三声「滴」就来拿。"],
      ["贴个说明就好。", "写好了。「每三杯赠送一座雪山」。这下我可以把维修单撤了。"],
    ],
  },
  product: {
    question: "我想给咖啡角立个规矩。小牌子只够写一行，你挑哪条？",
    choices: [
      ["端起杯子不聊工作。", "好，那我把笔收起来。你猜我小时候最想当什么？恐龙。对，恐龙本身。"],
      ["最后一块饼干要分着吃。", "就等你这句话了。我在这块饼干旁边坐了十分钟，来，你挑大的那半。"],
    ],
  },
  designer: {
    question: "别急着搅，我刚才手一抖，倒出这么一团奶泡。你看它像什么？",
    choices: [
      ["一只打盹的猫。", "嘘，我拿牙签给它添两根胡子。好啦，现在可以挠它下巴了。"],
      ["一朵快下雨的云。", "稍等，借我一下那罐可可粉。看，咖啡角今天局部有巧克力雨。"],
    ],
  },
};

export const coffeeMarkup = `
<dialog id="coffee-dialog" aria-labelledby="coffee-title">
  <div class="section-title">
    <h2 id="coffee-title">咖啡角</h2>
    <button type="button" id="close-coffee" class="quiet" aria-label="关闭咖啡角">关闭 ×</button>
  </div>
  <canvas width="180" height="54" aria-hidden="true"></canvas>
  <div class="coffee-content">
    <div role="status">
      <p id="coffee-answer" class="muted"></p>
      <p><strong id="coffee-speaker"></strong><span id="coffee-line"></span></p>
    </div>
    <div id="coffee-actions"></div>
  </div>
</dialog>`;

export function setupCoffee(onToggle, getAvatar) {
  const dialog = document.querySelector("#coffee-dialog");
  const actions = dialog.querySelector("#coffee-actions");
  const close = () => dialog.close();
  dialog.querySelector("#close-coffee").onclick = close;
  dialog.addEventListener("close", onToggle);

  function render(guest, answer) {
    const story = guest && coffeeTalk[guest.id];
    drawCoffee(dialog.querySelector("canvas"), guest, !!answer, getAvatar());
    dialog.querySelector("#coffee-answer").textContent = answer ? `你说「${answer[0]}」` : "";
    dialog.querySelector("#coffee-speaker").textContent = guest?.name ?? "";
    dialog.querySelector("#coffee-line").textContent =
      answer?.[1] ?? story?.question ?? "咖啡刚煮好，想请谁一起喝一杯？";
    const choices = !guest
      ? NPCS.map((n) => [`邀请${n.name}`, () => render(n)])
      : answer
        ? [["再邀请一位", () => render()], ["回办公室", close]]
        : story.choices.map((choice) => [choice[0], () => render(guest, choice)]);
    actions.classList.toggle("coffee-invites", !guest);
    actions.replaceChildren(...choices.map(([label, action]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.onclick = action;
      return button;
    }));
    if (dialog.open) actions.firstElementChild.focus();
  }

  return function openCoffee() {
    render();
    dialog.showModal();
    onToggle();
    actions.firstElementChild.focus({ preventScroll: true });
  };
}

function drawCoffee(canvas, guest, smiling, avatar) {
  const ctx = canvas.getContext("2d");
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const dark = "#34473f", wood = "#80563f", cream = "#fff0c4";
  rect(0, 0, 180, 54, "#e6bf8d");
  for (let x = 0; x < 180; x += 12) rect(x, 0, 1, 45, "#d7ab74");
  // Window, shelf and coffee machine.
  rect(49, 0, 82, 31, wood);
  rect(51, 0, 78, 29, "#a2cfc1");
  for (const x of [56, 99, 110]) {
    rect(x, 9, 13, 2, cream);
    rect(x + 3, 7, 6, 2, cream);
  }
  rect(89, 0, 2, 29, cream);
  rect(51, 14, 78, 2, cream);
  rect(46, 29, 88, 3, "#f8dc9e");
  rect(7, 12, 31, 3, wood);
  for (const x of [9, 19, 29]) {
    rect(x, 4, 7, 8, "#965843");
    rect(x, 4, 7, 2, dark);
    rect(x + 1, 8, 5, 2, cream);
  }
  rect(10, 20, 26, 25, dark);
  rect(12, 22, 22, 6, "#64897a");
  rect(14, 24, 9, 2, cream);
  rect(29, 24, 3, 2, "#c8dd89");
  rect(13, 30, 20, 12, "#202e2a");
  rect(21, 30, 4, 3, "#adbb9d");
  rect(19, 36, 8, 6, cream);
  rect(154, 34, 13, 11, "#ab6048");
  rect(151, 33, 19, 3, "#d37b54");
  rect(159, 15, 3, 18, "#446245");
  rect(147, 20, 13, 7, "#608652");
  rect(160, 12, 12, 7, "#7b9d57");
  rect(160, 25, 10, 5, "#52734c");

  function person(x, color, hair, facing, skin = "#f6bd87", style) {
    rect(x - 9, 34, 18, 12, color);
    rect(x - 7, 18, 14, 16, skin);
    rect(x - 9, 15, 18, 7, hair);
    rect(x - facing * 7 - 2, 21, 4, style === "bob" ? 13 : 7, hair);
    if (style === "bun") rect(x - 6, 10, 8, 6, hair);
    rect(x + facing * 3 - 1, 25, smiling ? 4 : 2, smiling ? 1 : 3, dark);
    rect(x + facing - 1, 29, 3, 2, "#e58c6a");
  }
  person(63, avatar.color, "#a66a42", 1, avatar.skin, avatar.hair);
  if (guest) person(117, guest.color, dark, -1);
  rect(0, 45, 180, 9, wood);
  rect(0, 45, 180, 5, "#e5a868");
  rect(0, 45, 180, 1, cream);
  for (const x of [74, 97]) {
    rect(x - 2, 47, 15, 1, wood);
    rect(x, 38, 10, 9, cream);
    rect(x + 1, 39, 8, 1, wood);
    rect(x + 10, 40, 3, 5, cream);
    rect(x + 10, 41, 2, 3, "#e6bf8d");
    rect(x + 4, 34, 2, 3, cream);
    rect(x + 6, 31, 2, 3, cream);
  }
}
