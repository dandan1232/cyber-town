const dayInMilliseconds = 24 * 60 * 60 * 1000;

const stories = [
  {
    id: "coffee-corner",
    title: "咖啡角的杯架",
    setup: "咖啡机旁多了三个常用杯。杯子放得顺手，冲咖啡时却没地方放滤纸。",
    opinions: [
      { npcId: "engineer", text: "常用杯放机器边，单手就能拿。滤纸可以往后挪半格。" },
      { npcId: "product", text: "早上有人泡茶，也要穿过咖啡角。最好留一块谁都能用的台面。" },
      { npcId: "designer", text: "窗边有个矮架，和台面一样高。杯把朝外，一眼就能选到自己的杯子。" },
    ],
    choices: [
      {
        id: "beside-machine",
        label: "把常用杯留在咖啡机旁",
        result: "张三找出一个窄托盘收拢三个杯子，王五把滤纸夹到了机器后侧。",
        followUp: "张三说，今天第一杯咖啡少走了几步。李四给泡茶的人留了一个空托盘。",
      },
      {
        id: "by-window",
        label: "把杯子移到窗边矮架",
        result: "王五把杯把转向外侧。台面腾出来后，李四刚好能摊开一包茶。",
        followUp: "李四说，早上两个人同时冲饮料也有地方放东西。张三在矮架旁补了一叠杯垫。",
      },
    ],
  },
  {
    id: "quiet-lunch",
    title: "午休的声音",
    setup: "午休时，有人想在沙发上眯一会儿，有人想趁大家在场聊几句。",
    opinions: [
      { npcId: "engineer", text: "给我二十分钟安静时间就行，我想把刚才卡住的思路理一下。" },
      { npcId: "product", text: "有些同事一天就午饭这会儿有空，我想留一个能随口聊几句的地方。" },
      { npcId: "designer", text: "沙发靠墙，咖啡角离得够远。可以用一块小牌子让两边各忙各的。" },
    ],
    choices: [
      {
        id: "quiet-time",
        label: "约定前二十分钟轻声",
        result: "李四把小牌翻到「轻声」。张三闭眼歇了一会儿，时间到了大家再围过来聊天。",
        followUp: "张三说这几分钟歇得挺踏实。李四打算吃过午饭再把上回的话聊完。",
      },
      {
        id: "separate-spots",
        label: "沙发休息，咖啡角聊天",
        result: "王五把小牌搬到沙发边。李四端着杯子去咖啡角，路过时顺手把椅子往里收了收。",
        followUp: "王五发现咖啡角的杯勺比说话声还响，今天在托盘下垫了一块软布。",
      },
    ],
  },
  {
    id: "umbrella-stand",
    title: "门口的湿雨伞",
    setup: "雨下了一上午，门口站着四把颜色差不多的伞。有人拿错过一把。",
    opinions: [
      { npcId: "engineer", text: "给伞柄夹个记号，拿错的问题马上就能解决。" },
      { npcId: "product", text: "进门的人忙着收伞，最好不用空出手写字。固定格子也可以。" },
      { npcId: "designer", text: "门边就拿得到夹子会更顺手。我有几枚摸起来也不一样的小木夹。" },
    ],
    choices: [
      {
        id: "umbrella-clips",
        label: "给伞柄夹上不同的木夹",
        result: "王五把木夹搁在门边，大家进门就夹了一枚。张三挑了带一道凹槽的那只。",
        followUp: "张三说，上次摸黑下楼也认出了自己的伞。王五把剩下的木夹装进了浅碟。",
      },
      {
        id: "individual-slots",
        label: "把伞架分成几个固定格",
        result: "李四拿来几块小隔板，给每人留一格，最外面一格留给来访的人。",
        followUp: "李四发现今天的来访同事也直接找到了放伞的位置。张三把松了的隔板重新卡紧了。",
      },
    ],
  },
  {
    id: "notice-wall",
    title: "快贴满的便签墙",
    setup: "墙上有待办、外卖菜单和一张画了一半的猫。有人找半天才找到自己的便签。",
    opinions: [
      { npcId: "engineer", text: "先给本周要做的事留固定位置。着急的时候，我只想扫一眼就找到。" },
      { npcId: "product", text: "有些旧便签正在等别人回话。整理前最好让写便签的人还有机会认领。" },
      { npcId: "designer", text: "我想留一角给随手画和菜单。那只没画完的猫还挺招人喜欢。" },
    ],
    choices: [
      {
        id: "sort-wall",
        label: "分出本周待办和随手记",
        result: "王五用纸胶带在墙上划了两块。那只猫连同外卖菜单一起搬到了右下角。",
        followUp: "张三说今天一眼就找到了待办。李四在待办区留了一个空位，专门放等别人回复的便签。",
      },
      {
        id: "clear-table",
        label: "旧便签放到桌上，留一天认领",
        result: "李四把旧便签整齐摆在桌边。张三抽出了自己的两张，王五在猫旁边补了条尾巴。",
        followUp: "李四说多数便签都有人取走。还有几张等回复的纸条，今早又贴回了墙上。",
      },
    ],
  },
  {
    id: "office-visit",
    title: "五分钟的办公室参观",
    setup: "隔壁团队下午会来串门，只能停留五分钟。大家想让客人也参与进来。",
    opinions: [
      { npcId: "engineer", text: "可以让他们亲手试一条预约路径。卡在哪里，我们当场就知道了。" },
      { npcId: "product", text: "先听一句他们平时怎么预约，也许连我们用的词都和他们不一样。" },
      { npcId: "designer", text: "我能把起点标在纸上交给客人。等他们自己动手，我在旁边记哪一步没看懂。" },
    ],
    choices: [
      {
        id: "try-it",
        label: "请客人亲手试用一次",
        result: "王五把起点交给客人。对方在两个相似的入口前停了几秒，张三把按钮上的字记了下来。",
        followUp: "张三把上次让客人犹豫的按钮改了个名字，李四请隔壁同事又试了一遍。",
      },
      {
        id: "hear-them",
        label: "先听客人讲一次真实经历",
        result: "客人说隔壁每周都有人忘记归还物品。李四在纸上圈出「提醒归还」，留作下一次讨论。",
        followUp: "李四带着那张纸去隔壁多问了两个人，发现归还地点也常说不清。今天有了可以一起查的小问题。",
      },
    ],
  },
  {
    id: "desk-lamp",
    title: "靠窗的台灯",
    setup: "阴天里，有人看不清本子，另一边的屏幕又刚好反着台灯的光。",
    opinions: [
      { npcId: "engineer", text: "我愿意把屏幕转一点，但现在的灯头没法对准纸面。" },
      { npcId: "product", text: "中午也有人来借桌写东西，最好把能看清纸的地方留给大家。" },
      { npcId: "designer", text: "把台灯压低一点试试。再看看光刚好照到哪儿，可能不用换桌。" },
    ],
    choices: [
      {
        id: "angle-lamp",
        label: "把灯压低，照向写字的一侧",
        result: "王五托住灯座，张三把屏幕转开一点。光落在本子上，屏幕里的亮斑也消失了。",
        followUp: "窗边的台灯压低了，照着摊开的本子。王五在灯座旁贴了一小段纸胶带，标记调好的位置。",
        lampFollowUp: { npcId: "designer", line: "胶带贴好了，灯照得到本子。" },
      },
      {
        id: "writing-desk",
        label: "把台灯移到共用写字桌",
        result: "李四把灯搬到小桌上，顺手留了几张空白便签。靠窗的屏幕旁只剩窗光。",
        followUp: "台灯搬到了共用写字桌，照着一张手画的流程图。张三在桌边留了个装铅笔的杯子。",
        lampFollowUp: { npcId: "product", line: "写字桌有灯了，来看看流程图。" },
      },
    ],
  },
];

export function dailyDay(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / dayInMilliseconds;
}

export function dailyStory(day) {
  const index = ((day % stories.length) + stories.length) % stories.length;
  return stories[index];
}

export function resolveDailyChoice(entry) {
  if (!Number.isSafeInteger(entry?.day)) return null;
  const story = stories.find((item) => item.id === entry.storyId);
  const choice = story?.choices.find((item) => item.id === entry.choiceId);
  return choice ? { story, choice } : null;
}

export function dailyLampFollowUp(entries, day = dailyDay()) {
  if (!Array.isArray(entries)) return null;
  const yesterday = entries.find((entry) => entry?.day === day - 1);
  const resolved = resolveDailyChoice(yesterday);
  if (resolved?.story.id !== "desk-lamp") return null;
  const { choice } = resolved;
  return {
    placement: choice.id,
    description: choice.followUp,
    ...choice.lampFollowUp,
  };
}

export function normalizeDailyChoices(entries, throughDay = dailyDay() + 1) {
  if (!Array.isArray(entries)) return [];
  const byDay = new Map();
  for (const entry of entries) {
    if (!resolveDailyChoice(entry) || entry.day > throughDay || byDay.has(entry.day)) continue;
    const { day, storyId, choiceId } = entry;
    byDay.set(day, { day, storyId, choiceId });
  }
  return [...byDay.values()].sort((a, b) => a.day - b.day).slice(-2);
}
