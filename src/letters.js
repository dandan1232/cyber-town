import { NPCS } from "../lib/world.js";
import { dailyDay } from "./daily.js";

const notes = {
  engineer: {
    topic: "后来跑通了吗？要是还卡着，带上最小的例子来找我。我把旁边的椅子腾出来了。",
    interest: "上次光顾着聊代码，忘了问你，最初是怎么喜欢上的？下回讲给我听听。",
    hello: "测试终于全绿了。我准备离开屏幕走两圈，你也起来伸个懒腰吧。",
  },
  product: {
    topic: "有人试过了吗？我最想听听他们用完说的第一句话。来找我时，记得讲讲。",
    interest: "如果我也想试试，你会建议我从哪儿入门？午休时我来听课。",
    hello: "上回聊得挺开心。今天给你留了五分钟，没议程，也不用带本子。",
  },
  designer: {
    topic: "现在最喜欢其中哪个细节？哪怕只有一张铅笔草稿，我也很想看看。",
    interest: "我想画一张小卡片送你。说起它，你脑海里最先浮现的是什么颜色？",
    hello: "刚才窗框在桌上投出一排小格子，正好能画一只像素猫。我给你留了支橘色的笔。",
  },
};

export function letterFor(id, resident, day = dailyDay()) {
  // The exchange dates decide delivery. Only current memories supply personal details.
  const reply = resident.history.findLast((message, index, history) => {
    const question = history[index - 1];
    return message.role === "assistant" && question?.role === "user" &&
      message.content.trim() && question.content.trim() &&
      dailyDay(new Date(message.at)) < day && dailyDay(new Date(question.at)) < day;
  });
  if (!reply) return null;

  const memory = (kind) => resident.memories.find((item) =>
    item.kind === kind && dailyDay(new Date(item.at)) <= day,
  )?.text;
  const name = memory("name");
  const topic = memory("topic");
  const interest = memory("interest");
  const lines = notes[id];
  const body = topic ? `上次提到的「${topic}」，${lines.topic}`
    : interest ? `记得你喜欢「${interest}」。${lines.interest}` : lines.hello;
  return {
    at: reply.at,
    unread: resident.letterReadAt !== reply.at,
    text: name ? `${name}，${body}` : body,
  };
}

export const lettersMarkup = `
<dialog id="letters-dialog" aria-labelledby="letters-title">
  <div class="section-title">
    <h2 id="letters-title">同事留言</h2>
    <button type="button" class="quiet" id="close-letters" aria-label="关闭留言" autofocus>关闭 ×</button>
  </div>
  <div class="letters-body">
    <button type="button" id="letter-plane" class="room-action">天台纸飞机 →</button>
    <p id="letters-empty">信箱还空着。今天找位同事聊两句，明天再来看看吧。</p>
    ${NPCS.map((npc) => `
      <details data-letter="${npc.id}" style="--resident-color:${npc.color}" hidden>
        <summary>
          <span class="pixel-face" aria-hidden="true"></span>
          <strong>${npc.name}</strong>
          <span class="letter-when"></span>
          <span class="letter-state"></span>
        </summary>
        <div class="letter-paper">
          <p class="letter-copy"></p>
          <button type="button">去找${npc.name}</button>
        </div>
      </details>`).join("")}
    <p id="letters-notice" role="status"></p>
    <small>每位同事保留最新一封。留言由本机根据这位同事的记忆写成。</small>
  </div>
</dialog>`;

export function setupLetters({ onToggle, onRead, onFind, onCount }) {
  const dialog = document.querySelector("#letters-dialog");
  const notice = dialog.querySelector("#letters-notice");
  const rows = NPCS.map(({ id }) => {
    const row = dialog.querySelector(`[data-letter="${id}"]`);
    let letter;
    row.ontoggle = async () => {
      if (!row.open || !letter?.unread) return;
      try {
        if (await onRead(id, letter.at) === false)
          notice.textContent = "已读状态只在本页保留。";
      } catch (error) {
        notice.textContent = error.message;
      }
    };
    row.querySelector("button").onclick = () => {
      dialog.close();
      onFind(id);
    };
    return {
      row,
      show(next) {
        if (letter?.at !== next?.at) row.open = false;
        letter = next;
        row.hidden = !letter;
        row.querySelector(".letter-copy").textContent = letter?.text ?? "";
        if (!letter) return;
        const date = new Date(letter.at);
        row.querySelector(".letter-when").textContent = `${date.getMonth() + 1}月${date.getDate()}日聊过`;
        row.querySelector(".letter-state").textContent = letter.unread ? "未读" : "已读";
        row.classList.toggle("unread", letter.unread);
      },
    };
  });
  dialog.querySelector("#close-letters").onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    for (const { row } of rows) row.open = false;
    onToggle();
  });
  return {
    open() {
      notice.textContent = "";
      dialog.showModal();
      onToggle();
    },
    render(residents, day) {
      const letters = NPCS.map(({ id }) => letterFor(id, residents[id], day));
      rows.forEach(({ show }, index) => show(letters[index]));
      dialog.querySelector("#letters-empty").hidden = letters.some(Boolean);
      onCount(letters.filter((letter) => letter?.unread).length);
    },
  };
}
