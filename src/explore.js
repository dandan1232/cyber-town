const activities = [
  ["avatar", "我的形象", "昵称、发型和衣服",
    '<path fill="#ffca98" d="M3 3h6v5H3z"/><path fill="#ba7d59" d="M3 1h6v1h1v4H8V4H4v2H2V2h1z"/><path fill="#443e39" d="M4 5h1v1H4zm3 0h1v1H7z"/><path fill="#f29b7d" d="M2 8h8v1h1v3H1V9h1z"/>'],
  ["cat", "橘猫视角", "钻桌底、踩键盘",
    '<path fill="#ffb459" d="M1 1h2v1h1v1h4V2h1V1h2v8h-1v1H2V9H1z"/><path fill="#ffdfad" d="M4 7h4v1h1v2H3V8h1z"/><path fill="#56463c" d="M3 5h1v2H3zm5 0h1v2H8zM5 7h2v1H5z"/>'],
  ["garden", "天台花箱", "播种、浇水和收花",
    '<path fill="#93c682" d="M5 5h2v6H5zM2 6h3v2H2zm5 1h3v2H7z"/><path fill="#ffcb66" d="M4 1h4v1h2v3H8v1H4V5H2V2h2z"/><path fill="#ad6c42" d="M5 2h2v3H5z"/><path fill="#e88b68" d="M3 9h6v3H3z"/>'],
  ["elevator", "神秘电梯", "楼层之间有颗星",
    '<path fill="#9bbcb7" d="M1 4h10v8H1z"/><path fill="#39515c" d="M3 5h2v7H3zm4 0h2v7H7z"/><path fill="#ffd99a" d="M3 1h1v1h1v1H2V2h1zM7 1h3v1H9v1H8V2H7z"/>'],
  ["achievements", "隐藏成就", "看看线索",
    '<path fill="#e7785b" d="M2 1h3v5H2zm5 0h3v5H7z"/><path fill="#f9ca66" d="M4 4h4v1h2v5H8v1H4v-1H2V5h2z"/><path fill="#fff2b9" d="M5 6h2v1h1v1H7v1H5V8H4V7h1z"/>'],
  ["collection", "收藏图鉴", "天气、物件和故事",
    '<path fill="#7cb5d3" d="M1 2h10v9H1z"/><path fill="#ffe5ae" d="M2 1h3v1h1v8H5V9H2zm5 1h3v7H7z"/><path fill="#cd795a" d="M7 1h1v5H7z"/>'],
  ["group", "同事群聊", "一起聊，随时接话",
    '<path fill="#efa787" d="M5 5h7v6h-1v1h-1v-1H5z"/><path fill="#fbebc3" d="M0 1h10v7H3v1H1V8H0z"/><path fill="#40594d" d="M2 4h1v1H2zm2 0h1v1H4zm2 0h1v1H6z"/>'],
  ["gifts", "花束与回礼", "把花送给同事",
    '<path fill="#d68568" d="M1 5h10v6H1z"/><path fill="#f5c773" d="M0 4h12v2H0zM5 4h2v7H5zM2 1h2v1h2v2H3V3H2zm6 0h2v2H9v1H6V2h2z"/>'],
  ["home", "私人公寓", "回家布置房间",
    '<path fill="#f1b778" d="M1 5h10v6H1z"/><path fill="#b65c4e" d="M0 5h2V3h2V1h4v2h2v2h2v1H0z"/><path fill="#576372" d="M3 7h3v4H3z"/><path fill="#ffefb5" d="M7 7h3v2H7z"/>'],
  ["shop", "深夜便利店", "找小灯吃宵夜",
    '<path fill="#abcddd" d="M1 4h10v7H1z"/><path fill="#b95854" d="M0 1h12v4H0z"/><path fill="#ffe8b2" d="M2 1h2v4H2zm4 0h2v4H6zm4 0h2v4h-2z"/><path fill="#376263" d="M2 6h4v4H2zm5 0h3v5H7z"/>'],
  ["plane", "天台纸飞机", "借风寄出问候",
    '<path fill="#fce6af" d="M0 5h2V4h2V3h2V2h3V1h3v3h-1v3h-1v3H7V9H4V8H2V7H0z"/><path fill="#80acc1" d="M3 7h2V6h2V5h2V4h1v2H8v1H7v2H6v2H4V8H3z"/>'],
  ["mystery", "凌晨两点", "调查神秘打印机",
    '<path fill="#f7dbaf" d="M3 1h6v5H3z"/><path fill="#99bcb5" d="M0 4h12v6H0z"/><path fill="#304658" d="M2 7h8v2H2z"/><path fill="#ffedce" d="M3 8h6v4H3z"/><path fill="#c86349" d="M9 5h2v1H9z"/>'],
  ["band", "办公室乐队", "四个声部，八拍循环",
    '<path fill="#fbc686" d="M3 2h7V1h1v8H9V5H5v5H3z"/><path fill="#eb917c" d="M1 8h4v3H1zm6-1h4v3H7z"/>'],
  ["hello", "主动问候", "未开启",
    '<path fill="#f9c580" d="M2 0h7v1h2v7H7v2H5V8H1V7H0V2h2z"/><path fill="#604636" d="M3 3h1v1H3zm4 0h1v1H7zM4 5h3v1H4z"/>'],
  ["memoir", "人生回忆录", "放映自己的故事",
    '<path fill="#91babc" d="M0 1h12v10H0z"/><path fill="#30354c" d="M1 2h2v1H1zm4 0h2v1H5zm4 0h2v1H9zM1 9h2v1H1zm4 0h2v1H5zm4 0h2v1H9zM1 4h10v4H1z"/><path fill="#ffc275" d="M5 4v4l4-2z"/>'],
];

export const exploreMarkup = `
<dialog id="explore-dialog" aria-labelledby="explore-title">
  <div class="section-title"><h2 id="explore-title">探索小镇</h2><button class="quiet">关闭 ×</button></div>
  <div id="explore-grid">
    ${activities.map(([id, title, hint, icon]) => `
      <button id="open-${id}" type="button">
        <svg aria-hidden="true" viewBox="0 0 12 12" shape-rendering="crispEdges">${icon}</svg>
        <strong>${title}</strong><small>${hint}</small>
      </button>`).join("")}
  </div>
</dialog>`;
