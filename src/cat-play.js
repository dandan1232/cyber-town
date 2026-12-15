const tricks = [
  ["engineer", "踩键盘", "咦，测试怎么全跑起来了？"],
  ["product", "推走笔", "好，今天的需求是捡笔。"],
  ["designer", "盖爪印", "这枚签名，我可画不出来。"],
];

export function catPlayTarget(pos, obstacles, people) {
  if (pos.perch) return { label: "跳下来", hint: "桌面好暖和。走到边上也能跳下去。", drop: true };
  for (const [i, [id, label, line]] of tricks.entries()) {
    const desk = obstacles[i];
    if (!desk || pos.x < desk.x - 12 || pos.x > desk.x + desk.w + 12 ||
        pos.y < desk.y - 10 || pos.y > desk.y + desk.h + 36) continue;
    const under = pos.y <= desk.y + desk.h && pos.y >= desk.y;
    return {
      hint: under ? "藏在桌底，只有眼睛露了出来。" : "往桌底钻，或跳上工位。",
      label: "跳上桌" + label, desk, under,
      speaker: people.find(n => n.id === id), line,
    };
  }
  const friend = people.find(n => Math.hypot(pos.x - n.x, pos.y - n.y) < 75);
  if (friend) return { label: "勾裤脚", hint: friend.name + "就在旁边。", speaker: friend, line: "等等，我的裤脚被谁钩住了？" };
  return { label: "喵一声", hint: "去桌底探险，或靠近同事捣个小乱。" };
}

export function jumpCat(pos, target) {
  if (target.drop) {
    pos.y = pos.perch.y + pos.perch.h + 25;
    pos.perch = null;
  } else if (target.desk) {
    const d = target.desk;
    pos.x = Math.max(d.x + 18, Math.min(pos.x, d.x + d.w - 18));
    pos.y = d.y + 30;
    pos.perch = d;
  }
}

export function canCatMove(x, y, obstacles) {
  return x >= 28 && x <= 812 && y >= 105 && y <= 530 &&
    !obstacles.some((o, i) => i >= tricks.length &&
      x + 9 > o.x && x - 9 < o.x + o.w && y > o.y && y - 8 < o.y + o.h);
}
