import { NPCS } from "../lib/world.js";

export const CONSULT_NOTES_KEY = "cyber-town:consult-notes:v1";
export const CONSULT_NOTES_LIMIT = 12;

function boundedText(value, limit) {
  return typeof value === "string" && value.length <= limit ? value.trim() : "";
}

export function normalizeConsultResult(question, response) {
  const prompt = boundedText(question, 1000);
  const mode = response?.mode;
  const nextStep = boundedText(response?.nextStep, 240);
  if (!prompt || !["demo", "ai"].includes(mode) || !nextStep) return null;
  const advice = {};
  for (const { id } of NPCS) {
    const text = boundedText(response.advice?.[id], 240);
    if (!text) return null;
    advice[id] = text;
  }
  return { question: prompt, mode, advice, nextStep };
}

export function readConsultNotes(storage) {
  const raw = storage.getItem(CONSULT_NOTES_KEY);
  if (raw === null) return [];
  const saved = JSON.parse(raw);
  if (saved?.version !== 1 || !Array.isArray(saved.notes))
    throw new Error("本机便签格式无法读取。");

  const notes = [];
  const ids = new Set();
  for (const value of saved.notes) {
    if (notes.length >= CONSULT_NOTES_LIMIT) break;
    const id = boundedText(value?.id, 64);
    if (!id || ids.has(id) || typeof value.completed !== "boolean") continue;
    const note = normalizeConsultResult(value.question, value);
    if (!note) continue;
    ids.add(id);
    notes.push({ ...note, id, completed: value.completed });
  }
  return notes;
}

export function updateConsultNotes(storage, locks, update) {
  if (!locks) throw new Error("当前浏览器无法安全保存本机便签。");
  return locks.request(CONSULT_NOTES_KEY, () => {
    const previous = readConsultNotes(storage);
    const next = update(previous);
    if (next.length > CONSULT_NOTES_LIMIT)
      throw new Error(`最多保存 ${CONSULT_NOTES_LIMIT} 张便签，请先删除一张。`);
    if (next !== previous) {
      if (next.length) storage.setItem(CONSULT_NOTES_KEY, JSON.stringify({ version: 1, notes: next }));
      else storage.removeItem(CONSULT_NOTES_KEY);
    }
    return next;
  });
}
