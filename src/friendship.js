const storyAffinity = 41;

export const friendshipStories = {
  engineer: {
    title: "两张同名访客证",
    text: "我刚来时写了个脚本给访客名单排序，顺手把重名的人删掉了。前台拿着两张不同的访客证来找我。从那以后，每次改那段代码，我都让两个同名的「林晓」在测试里一起进门。",
  },
  product: {
    title: "门后的交接表",
    text: "我曾想每天提醒大家登记钥匙。值班的老周带我走了一遍交接流程，我才发现登记表挂在门后，开着门就看不见。我们把表挪到开关旁边。现在他每次交班，还会在表格空白处给接班人留一句天气预报。",
  },
  designer: {
    title: "门牌上的一点夕阳",
    text: "去年冬天，窗边那盏灯坏了。夕阳照进来，刚好把桌角的废纸分成三块颜色。我描下那三块，贴进了样册。后来办公室换门牌，我又把它翻了出来。门牌右下角那一点橘色，就是那天下班前的太阳。",
  },
};

export function hasFriendshipStory(resident) {
  return (
    resident?.storyUnlocked === true ||
    (Number.isFinite(resident?.affinity) && resident.affinity >= storyAffinity)
  );
}
