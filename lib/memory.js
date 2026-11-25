export const memoryLabels = { name: "称呼", interest: "兴趣", topic: "待续话题" };
export const MEMORY_LIMITS = { name: 40, interest: 100, topic: 140 };

const personalStatements = {
  name: /^(?:我叫|我的(?:名字|称呼)是|(?:以后|可以|请)叫我|你(?:以后)?可以叫我)\s*[:：]?\s*(.+)$/u,
  interest: /^(?:我(?:平时|最近|现在|最|很|更|特别|也|一直)?喜欢|我的(?:爱好|兴趣)是)\s*[:：]?\s*(.+)$/u,
  topic: /^(?:(?:这周|最近|这几天|今天|这阵子)?我(?:这周|最近|这几天|这阵子|现在|目前)?(?:正在|在|想|准备|打算|计划)(?:做|开发|设计|写|研究|学习?|改进|筹备|搭建)|(?:我的|我手上的|我在做的)(?:项目|课题)(?:是|叫))\s*[:：]?\s*(.+)$/u,
};
const skipMemory = /(?:别|不要|不用|不必|无需|请勿|不想让你|不需要你)(?:再|帮我|替我|把.{1,15})?\s*(?:记(?:住|下|录|这|它|我|$)|存(?:下|起来|储)|保留|保存)/u;
const stoppedTopic = /^(?:但(?:是)?|不过|可是|后来)?\s*(?:我|(?:这个)?项目|这项工作|这件事)?\s*(?:(?:现在|目前|已经|暂时|准备|打算|决定|先|就|也)\s*)*(?:不再(?:做|继续|研究|考虑|聊)|不(?:继续|想继续|准备做|打算做|做(?:了|这个|这项))|停(?:了|下|掉|止|做)|搁置|放弃|终止)/u;

function memoryText(kind, value) {
  const text = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  return text.length > 0 && text.length <= MEMORY_LIMITS[kind] ? text : "";
}

export function identifyMemories(message, at) {
  const clauses = message
    .split(/[，。！？；,!?;\n]|(?=(?:但(?:是)?|不过|可是)(?:我|这个项目|现在|已|暂时|决定))/u)
    .map((clause) => clause.trim());
  if (clauses.some((clause) => skipMemory.test(clause))) return [];

  const identified = {};
  for (const clause of clauses) {
    if (stoppedTopic.test(clause)) delete identified.topic;
    for (const [kind, pattern] of Object.entries(personalStatements)) {
      const candidate = clause.match(pattern)?.[1];
      const text = memoryText(kind, candidate);
      if (!text || /^(?:什么|啥|谁|哪个)|(?:吗|来着)$/u.test(text)) continue;
      if (kind === "name" && /^(?:的|了|醒|过|住|不动|起来)/u.test(text)) continue;
      identified[kind] = { kind, text, at };
    }
  }
  return Object.values(identified);
}

export function mergeMemories(memories = [], updates = []) {
  const latest = {};
  for (const entry of [...memories, ...updates]) {
    if (
      !entry ||
      typeof entry.text !== "string" ||
      !Number.isFinite(entry.at) ||
      entry.at <= 0 ||
      entry.at > Number.MAX_SAFE_INTEGER
    )
      continue;
    if (entry.kind !== undefined && !Object.hasOwn(MEMORY_LIMITS, entry.kind)) continue;
    const candidates = entry.kind === undefined ? identifyMemories(entry.text, entry.at) : [entry];
    for (const { kind, text: value, at } of candidates) {
      const text = memoryText(kind, value);
      if (text && (latest[kind]?.at ?? 0) <= at) latest[kind] = { kind, text, at };
    }
  }
  return Object.values(latest).sort((a, b) => b.at - a.at);
}

export function returnGreeting(memories) {
  const items = mergeMemories(memories);
  const topic = items.find((m) => m.kind === "topic")?.text;
  if (topic) return `你上次提到「${topic}」，后来进展怎么样？`;
  const interest = items.find((m) => m.kind === "interest")?.text;
  if (interest) return `记得你喜欢${interest}。最近有新的发现吗？`;
  const name = items.find((m) => m.kind === "name")?.text;
  return name ? `${name}，又见面了。今天想聊些什么？` : "";
}
