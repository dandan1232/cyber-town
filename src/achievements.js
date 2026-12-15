import { hasFriendshipStory } from "./friendship.js";

const badges = [
  ["night", "最后一盏灯", "深夜的工位，谁还没走？", "在晚上 11 点到清晨 5 点之间完成一轮专注。"],
  ["pet", "呼噜发动机", "它蹭过来，似乎还想再来一次。", "每次间隔不超过 5 秒，连续摸猫三次。"],
  ["rain", "雨中登顶", "带一把伞，去离云最近的地方。", "在小雨或雷雨中登上天台。"],
  ["trick", "键盘上有梅花", "四只爪子也想上班。", "扮演橘猫，跳上一张办公桌。"],
  ["garden", "口袋里的春天", "阳光、雨水，再加一点耐心。", "收获了全部三种花。", state => state.garden.harvested.length === 3],
  ["cinema", "半层的常客", "有颗星星在楼层之间闪烁。", "搭乘电梯进入星空放映室。", state => state.secretUnlocked],
  ["story", "愿意说给你听", "有些往事，只讲给熟悉的人听。", "解锁一位同事的往事。", state => Object.values(state.residents).some(hasFriendshipStory)],
];

export function normalizeBadges(raw) {
  return badges.filter(([id, , , , derived]) => !derived && Array.isArray(raw) && raw.includes(id))
    .map(([id]) => id);
}

export function earned(state) {
  return badges.filter(([id, , , , derived]) => derived ? derived(state) : state.badges.includes(id));
}

export function isLateShift(now) {
  return now.getHours() >= 23 || now.getHours() < 5;
}

export const achievementsMarkup = `
<dialog id="achievements-dialog" class="town-book" aria-labelledby="achievements-title">
  <div class="section-title">
    <h2 id="achievements-title">隐藏成就</h2>
    <button class="quiet" type="button">关闭 ×</button>
  </div>
  <p class="book-count"></p>
  <ul class="book-pages"></ul>
</dialog>`;

export function setupAchievements({ read, onToggle }) {
  const dialog = document.querySelector("#achievements-dialog");
  const button = document.querySelector("#open-achievements");
  function render() {
    const found = earned(read());
    const count = `已解锁 ${found.length} / ${badges.length}`;
    button.querySelector("small").textContent = count;
    if (!dialog.open) return;
    dialog.querySelector(".book-count").textContent = count;
    dialog.querySelector("ul").innerHTML = badges.map(badge => {
      const [, title, hint, detail] = badge;
      const unlocked = found.includes(badge);
      return `<li class="${unlocked ? "found" : ""}">
        <span aria-hidden="true">${unlocked ? "★" : "?"}</span>
        <div><strong>${unlocked ? title : "未解锁"}</strong>
        <p>${unlocked ? detail : hint}</p></div></li>`;
    }).join("");
  }
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.addEventListener("close", onToggle);
  render();
  return {
    render,
    open() {
      dialog.showModal();
      render();
      onToggle();
    },
  };
}
