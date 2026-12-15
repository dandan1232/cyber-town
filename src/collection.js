import { NPCS } from "../lib/world.js";
import { friendshipStories, hasFriendshipStory } from "./friendship.js";
import { flowerNames } from "./garden.js";
import { weatherNames } from "./weather.js";

const skies = {
  clear: "天台的影子晒得发烫，远处的窗户像一排小镜子。",
  rain: "雨点轻轻敲着办公室的窗，听起来像有人在打字。",
  storm: "闪电照亮了半座小镇，连钟楼也眨了眨眼。",
  snow: "第一片雪停在窗框上，第二片落在了猫的鼻尖。",
};
const treasures = {
  scope: ["天台望远镜", "从天台望远镜能看见钟楼。换个时段再看，风景也会变。", "站到天台中间，往远处看。"],
  chart: ["手绘流程图", "李四在第二步画了一个问号，提醒自己从第一次来的人看起。", "留意共用桌上的那盏灯。"],
  ticket: ["半层电影票", "猫爪专座，一号。票背面有放映员留下的一句话。", "有个放映厅藏在两层楼之间。"],
  photo: ["像素相纸", "相纸上印着日期、天气和小镇里同行的人。", "把一张合影下载到设备里。"],
};
const petals = {
  sunflower: "花盘朝着日光。风一吹，像是在跟楼下的人点头。",
  daisy: "一朵小小的白雏菊，花瓣间还藏着几滴水。",
  tulip: "一只盛满阳光的小杯子，傍晚会慢慢合上。",
};

export function normalizeFinds(raw) {
  if (!Array.isArray(raw)) return [];
  return [...Object.keys(skies), ...Object.keys(treasures)].filter(id => raw.includes(id));
}

export function album(state) {
  const seen = id => state.finds.includes(id);
  return {
    天气: Object.entries(skies).map(([id, note]) =>
      [seen(id), weatherNames[id], note, "遇见不同天气，或试试切换天气。"]),
    物件: Object.entries(treasures).map(([id, item]) => [seen(id), ...item]),
    花草: Object.entries(flowerNames).map(([id, title]) =>
      [state.garden.harvested.includes(id), title, petals[id], "在天台花箱收获一朵" + title + "。"]),
    故事: NPCS.map(({ id, name }) => {
      const story = friendshipStories[id];
      return [hasFriendshipStory(state.residents[id]), name + " · " + story.title, story.text, "多和" + name + "聊聊，听听过去的事。"];
    }),
    奇遇: [
      [!!state.catPuzzle.name, "橘猫的工牌", "一张拼好的便签，背面写着橘猫的名字。", "便签墙上的猫还差几笔。"],
      [state.secretUnlocked, "星空放映室", "一楼半的银幕上，橘猫会替月亮值夜班。", "听说电梯有时会多一层。"],
      [state.badges.includes("trick"), "桌上的爪印", "今天，办公室来了位毛茸茸的新同事。", "换个视角看看工位。"],
    ],
  };
}

export const collectionMarkup = `
<dialog id="collection-dialog" class="town-book" aria-labelledby="collection-title">
  <div class="section-title"><h2 id="collection-title">收藏图鉴</h2><button type="button" class="quiet">关闭 ×</button></div>
  <p class="book-count"></p>
  <div id="collection-tabs" role="group" aria-label="图鉴分类"></div>
  <ul class="book-pages"></ul>
</dialog>`;

export function setupCollection({ read, onToggle }) {
  const dialog = document.querySelector("#collection-dialog");
  const tabs = dialog.querySelector("#collection-tabs");
  let section = "天气";
  for (const name of Object.keys(album(read()))) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.onclick = () => {
      section = name;
      render();
    };
    tabs.append(button);
  }
  function render() {
    const pages = album(read());
    const all = Object.values(pages).flat();
    const count = `已收集 ${all.filter(item => item[0]).length} / ${all.length}`;
    document.querySelector("#open-collection small").textContent = count;
    if (!dialog.open) return;
    dialog.querySelector(".book-count").textContent = count;
    for (const button of tabs.children)
      button.setAttribute("aria-pressed", String(button.textContent === section));
    const cards = pages[section].map(([found, title, note, clue], i) => {
      const card = document.createElement("li");
      card.innerHTML = "<span aria-hidden='true'></span><div><strong></strong><p></p></div>";
      card.classList.toggle("found", found);
      card.querySelector("span").textContent = found ? String(i + 1).padStart(2, "0") : "?";
      card.querySelector("strong").textContent = found ? title : "未发现";
      card.querySelector("p").textContent = found ? note : clue;
      return card;
    });
    dialog.querySelector("ul").replaceChildren(...cards);
  }
  dialog.querySelector(".quiet").onclick = () => dialog.close();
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
