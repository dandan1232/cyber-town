import { portrait } from "./photo.js";

const choices = {
  hair: { short: "短发", bob: "齐肩", bun: "丸子头" },
  skin: { "#ebbc8a": "暖杏", "#ffdbb8": "浅桃", "#c98b61": "小麦", "#955c42": "栗棕" },
  color: { "#f39b79": "珊瑚", "#97c3af": "薄荷", "#88afe4": "海蓝", "#d2a3e1": "紫藤", "#eac967": "暖黄" },
};

export function normalizeAvatar(raw) {
  const name = typeof raw?.name === "string" ? raw.name.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, "").trim() : "";
  const avatar = { name: [...name].slice(0, 8).join("") || "你" };
  for (const [key, values] of Object.entries(choices)) {
    const value = raw?.[key];
    avatar[key] = typeof value === "string" && Object.hasOwn(values, value) ? value : Object.keys(values)[0];
  }
  return avatar;
}

function options(key, label) {
  return `<fieldset><legend>${label}</legend>${Object.entries(choices[key]).map(([id, title]) =>
    `<label><input type="radio" name="${key}" value="${id}" aria-label="${title}">
      <span title="${title}" ${key === "hair" ? "" : `style="--swatch:${id}"`}>${key === "hair" ? title : ""}</span></label>`
  ).join("")}</fieldset>`;
}

export const avatarMarkup = `
<dialog id="avatar-dialog" aria-labelledby="avatar-title">
  <div class="section-title"><h2 id="avatar-title">我的形象</h2><button class="quiet" type="button">取消</button></div>
  <form>
    <div class="avatar-card">
      <canvas width="120" height="136" aria-label="造型预览"></canvas>
      <label>小镇昵称<input type="text" name="name" id="avatar-name" maxlength="8" placeholder="你" autocomplete="off">
        <small>最多 8 个字，仅在本地显示。聊天里的称呼保持不变。</small></label>
    </div>
    ${options("hair", "发型")}${options("skin", "肤色")}${options("color", "上衣")}
    <button type="submit">保存形象</button>
  </form>
</dialog>`;

export function setupAvatar({ read, save, onToggle }) {
  const dialog = document.querySelector("#avatar-dialog");
  const form = dialog.querySelector("form");
  const submit = form.querySelector("button");
  const ctx = form.querySelector("canvas").getContext("2d");
  const draft = () => normalizeAvatar(Object.fromEntries(new FormData(form)));
  function preview() {
    const avatar = draft();
    ctx.clearRect(0, 0, 120, 136);
    portrait(ctx, 60, 120, { ...avatar, id: "you" });
  }
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.addEventListener("close", onToggle);
  form.oninput = preview;
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await save(draft());
      dialog.close();
    } finally {
      submit.disabled = false;
    }
  };
  return () => {
    for (const [key, value] of Object.entries(read())) form.elements.namedItem(key).value = value;
    preview();
    dialog.showModal();
    onToggle();
  };
}
