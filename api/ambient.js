import { createHash } from "node:crypto";
import { NPCS } from "../lib/world.js";
import {
  ApiError,
  authorize,
  mode,
  completion,
  json,
  fail,
} from "../lib/server.js";

const cacheDurationMs = 5 * 60 * 1000;
let ambientCache;

async function generateAmbient() {
  const dialogues = await completion([
    {
      role: "system",
      content:
        "为像素办公室中的三位居民分别写一句20至40字的自言自语，可以相互呼应。只返回JSON对象，键为居民id，值为台词。",
    },
    {
      role: "user",
      content: JSON.stringify(
        NPCS.map(({ id, role, personality }) => ({ id, role, personality })),
      ),
    },
  ]);
  if (
    NPCS.some(
      ({ id }) =>
        typeof dialogues[id] !== "string" ||
        !dialogues[id].trim() ||
        dialogues[id].length > 200,
    )
  )
    throw new ApiError(502, "背景对话格式不完整，请重试。");
  return {
    mode: "ai",
    dialogues: Object.fromEntries(NPCS.map(({ id }) => [id, dialogues[id]])),
    generatedAt: Date.now(),
  };
}

function cachedAmbient(accessKey) {
  const config = createHash("sha256")
    .update(JSON.stringify([
      process.env.LLM_API_KEY,
      process.env.LLM_BASE_URL,
      process.env.LLM_MODEL,
      accessKey,
    ]))
    .digest("hex");
  if (ambientCache?.config === config && Date.now() < ambientCache.expiresAt)
    return ambientCache.promise;

  const entry = { config, expiresAt: Infinity };
  ambientCache = entry;
  entry.promise = generateAmbient().then(
    (result) => {
      entry.expiresAt = result.generatedAt + cacheDurationMs;
      return result;
    },
    (error) => {
      if (ambientCache === entry) ambientCache = undefined;
      throw error;
    },
  );
  return entry.promise;
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return json(res, 405, { error: "请使用 GET 或 POST 请求。" });
  }
  try {
    authorize(req);
    if (mode() === "demo") {
      return json(res, 200, {
        mode: "demo",
        dialogues: Object.fromEntries(NPCS.map(({ id, ambient }) => [id, ambient])),
        generatedAt: Date.now(),
      });
    }

    const accessKey = process.env.APP_ACCESS_KEY;
    const result = await cachedAmbient(accessKey);
    if (req.method === "GET" && !accessKey && process.env.VERCEL_ENV === "production") {
      const remainingSeconds = Math.floor(
        (result.generatedAt + cacheDurationMs - Date.now()) / 1000,
      );
      if (remainingSeconds > 0) {
        res.setHeader("Vercel-CDN-Cache-Control", `public, s-maxage=${remainingSeconds}`);
        res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
        return res.status(200).json(result);
      }
    }
    return json(res, 200, result);
  } catch (error) {
    return fail(res, error);
  }
}
