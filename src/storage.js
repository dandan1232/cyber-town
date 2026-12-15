import { BROWSER_SAVE_VERSION, NPCS } from "../lib/world.js";
import { mergeMemories } from "../lib/memory.js";
import { normalizeDailyChoices } from "./daily.js";
import { hasFriendshipStory } from "./friendship.js";
import { normalizePuzzle } from "./cat-puzzle.js";
import { canMove } from "./world.js";
import { normalizeAvatar } from "./avatar.js";
import { normalizeGarden } from "./garden.js";
import { normalizeBadges } from "./achievements.js";
import { normalizeFinds } from "./collection.js";
import { normalizeBand } from "./band.js";
import { normalizeMystery } from "./mystery.js";
import { normalizePlane } from "./plane.js";
import { normalizeHome } from "./home.js";
import { normalizeFrame } from "./photo.js";
import { normalizeGifts } from "./gifts.js";
export const STORAGE_KEY = `cyber-town:save:v${BROWSER_SAVE_VERSION}`;
export const PREVIOUS_STORAGE_KEYS = ["cyber-town:save:v2", "cyber-town:save"];
export const LEGACY_STORAGE_KEY = "cyber-town:v1";
const maxDateTimestamp = 8_640_000_000_000_000;

export function freshState() {
  return {
    version: 1,
    player: { x: 310, y: 245 },
    avatar: normalizeAvatar(),
    garden: normalizeGarden(),
    secretUnlocked: false,
    badges: [],
    finds: [],
    band: normalizeBand(),
    mystery: normalizeMystery(),
    plane: normalizePlane(),
    home: normalizeHome(),
    frame: "",
    gifts: normalizeGifts(),
    residents: Object.fromEntries(
      NPCS.map((n) => [n.id, { affinity: 0, history: [], memories: [] }]),
    ),
    dailyChoices: [],
    catPuzzle: normalizePuzzle(),
    logs: [],
  };
}
export function validateState(value) {
  if (!value || value.version !== 1) throw new Error("存档版本不支持");
  const validTime = (at) => Number.isFinite(at) && at > 0 && at <= maxDateTimestamp;
  const state = freshState();
  state.avatar = normalizeAvatar(value.avatar);
  state.garden = normalizeGarden(value.garden);
  state.secretUnlocked = value.secretUnlocked === true;
  state.badges = normalizeBadges(value.badges);
  state.finds = normalizeFinds(value.finds);
  state.band = normalizeBand(value.band);
  state.mystery = normalizeMystery(value.mystery);
  state.plane = normalizePlane(value.plane);
  state.home = normalizeHome(value.home);
  state.frame = normalizeFrame(value.frame);
  state.gifts = normalizeGifts(value.gifts, state.garden.harvested);
  for (const npc of NPCS) {
    const record = value.residents?.[npc.id];
    if (!record || !Number.isFinite(record.affinity))
      throw new Error("角色存档不完整");
    state.residents[npc.id] = {
      affinity: Math.max(0, Math.min(100, record.affinity)),
      ...(hasFriendshipStory(record) ? { storyUnlocked: true } : {}),
      ...(validTime(record.letterReadAt) ? { letterReadAt: record.letterReadAt } : {}),
      history: (Array.isArray(record.history) ? record.history : [])
        .filter(
          (m) =>
            m &&
            ["user", "assistant"].includes(m.role) &&
            typeof m.content === "string" &&
            validTime(m.at),
        )
        .slice(-50)
        .map((m) => ({
          role: m.role,
          content: m.content.slice(0, 2000),
          at: m.at,
          ...(m.localOnly === true ? { localOnly: true } : {}),
        })),
      memories: mergeMemories(
        (Array.isArray(record.memories) ? record.memories : [])
          .filter((m) => validTime(m?.at))
          .slice(-200),
      ),
    };
  }
  state.dailyChoices = normalizeDailyChoices(value.dailyChoices);
  state.catPuzzle = normalizePuzzle(value.catPuzzle);
  state.logs = (Array.isArray(value.logs) ? value.logs : [])
    .filter((l) => l && typeof l.text === "string" && validTime(l.at))
    .slice(-100)
    .map((l) => ({ text: l.text.slice(0, 1000), at: l.at }));
  const { x, y } = value.player ?? {};
  if (Number.isFinite(x) && Number.isFinite(y) && canMove(x, y))
    state.player = { x, y };
  return state;
}
function priorSnapshot(storage) {
  for (const key of PREVIOUS_STORAGE_KEYS) {
    const raw = storage.getItem(key);
    if (raw !== null) return raw;
  }
  return null;
}

export function needsSaveMigration(storage) {
  return (
    storage.getItem(STORAGE_KEY) === null &&
    (priorSnapshot(storage) !== null || storage.getItem(LEGACY_STORAGE_KEY) !== null)
  );
}

export function readSave(storage) {
  const raw = storage.getItem(STORAGE_KEY) ?? priorSnapshot(storage);
  if (raw === null) {
    const legacy = storage.getItem(LEGACY_STORAGE_KEY);
    return {
      generation: "legacy",
      revision: 0,
      state: legacy === null ? freshState() : validateState(JSON.parse(legacy)),
    };
  }
  const save = JSON.parse(raw);
  if (
    typeof save?.generation !== "string" ||
    !Number.isSafeInteger(save.revision) ||
    save.revision < 0
  ) {
    throw new Error("存档信息不完整");
  }
  return { ...save, state: validateState(save.state) };
}

// Two renderers can briefly read different localStorage snapshots even with Web Locks.
// Clues only accumulate until import/reset changes the generation.
export function mergePuzzleClues(save, incoming) {
  if (save.generation !== incoming?.generation) return save;
  const current = save.state.catPuzzle;
  const seen = normalizePuzzle(incoming.state?.catPuzzle);
  if (!seen.asked.some(id => !current.asked.includes(id))) return save;
  const catPuzzle = normalizePuzzle({ ...current, asked: [...current.asked, ...seen.asked] });
  return {
    ...save, revision: save.revision + 1,
    state: { ...save.state, catPuzzle },
  };
}

export function updateSave(storage, locks, update, { replace = false } = {}) {
  if (!locks) throw new Error("浏览器不支持安全保存");
  return locks.request(STORAGE_KEY, async () => {
    const previous = replace ? null : readSave(storage);
    const next = update(previous);
    if (next !== previous) {
      storage.setItem(STORAGE_KEY, JSON.stringify(next));
      if (replace) {
        for (const key of PREVIOUS_STORAGE_KEYS) storage.removeItem(key);
        storage.removeItem(LEGACY_STORAGE_KEY);
      }
      // Give storage notifications a chance to reach other tabs before handing off the lock.
      await new Promise((resolve) => {
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = () => {
          port1.close();
          port2.close();
          resolve();
        };
        port2.postMessage(null);
      });
    }
    return next;
  });
}
