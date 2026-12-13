
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(
  fileURLToPath(import.meta.url)
);

const app = express();
const PORT = process.env.PORT || 3000;
const BASE =
  "https://generativelanguage.googleapis.com/v1beta";

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  next();
});

const THEMES = [
  "editorial", "noir", "neon", "zen",
  "aurora", "gold", "pop", "mono",
  "indigo", "tokyo", "bauhaus", "cyber",
  "ocean", "rose", "forest", "sand",
  "lavender", "ink", "sunset", "mint"
];

const LAYOUTS = [
  "split", "center", "poster", "side"
];

const TONES = {
  unique: "個性的で印象的。陳腐な表現を避ける。",
  friendly: "自然で親しみやすい。",
  business: "簡潔で信頼感のある表現。",
  editorial: "雑誌のように洗練された表現。",
  noir: "静かで知的な世界観。",
  gaming: "ゲーム文化に馴染む個性的な表現。"
};

const sleep = ms =>
  new Promise(resolve => setTimeout(resolve, ms));

function text(value, max = 100) {
  return typeof value === "string"
    ? Array.from(value.trim()).slice(0, max).join("")
    : "";
}

function choice(value, list, fallback) {
  return list.includes(value) ? value : fallback;
}

function hex(value, fallback = "") {
  return /^#[0-9a-f]{6}$/i.test(value || "")
    ? value.toLowerCase()
    : fallback;
}

function number(value, fallback = 80) {
  if (value === null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n)
    ? Math.max(0, Math.min(100, Math.round(n)))
    : fallback;
}

function parseJSON(raw) {
  const cleaned = String(raw || "")
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");

    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }

    throw new Error("AIのJSON応答を解析できませんでした。");
  }
}

class ApiError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

async function geminiFetch(endpoint, payload, timeout = 20000) {
  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    throw new ApiError(
      "RenderにGEMINI_API_KEYが設定されていません。",
      503
    );
  }

  let response;

  try {
    response = await fetch(`${BASE}/${endpoint}`, {
      method: payload ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key
      },
      body: payload ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(timeout)
    });
  } catch (error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new ApiError("Gemini APIがタイムアウトしました。", 504);
    }

    throw new ApiError("Gemini APIとの通信に失敗しました。", 502);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const status = response.status;

    const messages = {
      400: "Gemini APIのリクエストまたはAPIキーが無効です。",
      401: "Gemini APIの認証に失敗しました。",
      403: "APIキーの権限または利用制限を確認してください。",
      404: "指定したGeminiモデルが利用できません。",
      429: "Gemini APIの利用上限に達しました。",
      500: "Gemini API内部でエラーが発生しました。",
      503: "Gemini APIが混雑しています。"
    };

    console.error(
      "Gemini response:",
      status,
      data?.error?.status || ""
    );

    throw new ApiError(
      messages[status] || `Gemini APIエラー: ${status}`,
      status
    );
  }

  return data;
}

let modelCache = null;
let modelCacheTime = 0;

async function getModels(force = false) {
  if (
    !force &&
    modelCache &&
    Date.now() - modelCacheTime < 600000
  ) {
    return modelCache;
  }

  let models = [];
  let pageToken = "";

  for (let page = 0; page < 5; page++) {
    const query = new URLSearchParams({
      pageSize: "100"
    });

    if (pageToken) {
      query.set("pageToken", pageToken);
    }

    const data = await geminiFetch(
      `models?${query.toString()}`,
      null,
      10000
    );

    models.push(...(data.models || []));
    pageToken = data.nextPageToken || "";

    if (!pageToken) break;
  }

  const candidates = models
    .filter(model =>
      model.supportedGenerationMethods?.includes(
        "generateContent"
      )
    )
    .map(model => model.name.replace(/^models\//, ""))
    .filter(name =>
      /gemini/i.test(name) &&
      !/image|tts|audio|robotics|embedding|computer-use/i.test(name)
    );

  function score(name) {
    let result = 0;
    if (/flash/i.test(name)) result += 50;
    if (!/preview|experimental|exp-/i.test(name)) result += 30;
    if (/latest/i.test(name)) result += 15;
    if (/lite/i.test(name)) result -= 5;
    return result;
  }

  candidates.sort((a, b) => score(b) - score(a));

  const preferred = process.env.GEMINI_MODEL;

  if (preferred && candidates.includes(preferred)) {
    candidates.splice(candidates.indexOf(preferred), 1);
    candidates.unshift(preferred);
  }

  if (!candidates.length) {
    throw new ApiError(
      "利用可能なGeminiモデルが見つかりません。",
      503
    );
  }

  modelCache = candidates;
  modelCacheTime = Date.now();

  return candidates;
}

function sanitizeCard(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ApiError("AIの応答形式が正しくありません。");
  }

  const name = text(raw.name, 40);

  if (!name) {
    throw new ApiError("AIが名前を生成できませんでした。");
  }

  return {
    name,
    badge: text(raw.badge, 40),
    role: text(raw.role, 65),
    quote: text(raw.quote, 80),
    bio: text(raw.bio, 240),
    handle: text(raw.handle, 45),
    subInfo: text(raw.subInfo, 65),
    avatarSymbol: text(raw.avatarSymbol, 4) || "✦",

    tags: Array.isArray(raw.tags)
      ? raw.tags
          .map(t => text(t, 20))
          .filter(Boolean)
          .slice(0, 4)
      : [],

    stats: [0, 1, 2].map(i => ({
      label: text(raw.stats?.[i]?.label, 12) ||
        `TRAIT ${i + 1}`,
      value: number(raw.stats?.[i]?.value)
    })),

    theme: choice(raw.theme, THEMES, "editorial"),
    layout: choice(raw.layout, LAYOUTS, "split"),
    font: choice(raw.font, ["sans", "serif", "display"], "sans"),
    deco: choice(raw.deco, ["lines", "grid", "dots", "none"], "lines"),
    texture: choice(raw.texture, ["grain", "none"], "grain"),
    accent: hex(raw.accent),
    secondary: hex(raw.secondary)
  };
}

async function generateCard(memo, styleNote, tone) {
  const models = await getModels();

  const schema = {
    name: "名前またはニックネーム",
    badge: "短い識別タイトル",
    role: "個性的な肩書き",
    quote: "短いモットー",
    bio: "簡潔な自己紹介",
    tags: ["タグ1", "タグ2", "タグ3"],
    handle: "",
    subInfo: "",
    avatarSymbol: "✦",
    stats: [
      { label: "STYLE", value: 80 },
      { label: "ENERGY", value: 80 },
      { label: "FOCUS", value: 80 }
    ],
    theme: "editorial",
    layout: "split",
    font: "sans",
    deco: "lines",
    texture: "grain",
    accent: "#8b5037",
    secondary: "#b9a58e"
  };

  const prompt = `
あなたはSNSプロフィールカード専門の
アートディレクター兼コピーライターです。

ユーザーの入力をもとに、
個性的で完成度の高いカードを設計してください。

文体：${TONES[tone] || TONES.unique}

ルール：
・日本語を中心に自然な文章を作る。
・実績、職業、年齢、SNS IDを捏造しない。
・名前が不明なら匿名の創作ニックネームを使用。
・指標は演出用の架空パラメータであり、
  実際の能力評価ではない。
・短くても入力の個性を尊重する。
・JSONオブジェクトのみ返す。

theme: ${THEMES.join(", ")}
layout: ${LAYOUTS.join(", ")}
font: sans, serif, display
deco: lines, grid, dots, none
texture: grain, none

出力形式：
${JSON.stringify(schema)}
`;

  const payload = {
    systemInstruction: {
      parts: [{ text: prompt }]
    },
    contents: [{
      role: "user",
      parts: [{
        text: JSON.stringify({ memo, styleNote })
      }]
    }],
    generationConfig: {
      temperature: 0.8,
      maxOutputTokens: 4096,
      responseMimeType: "application/json"
    }
  };

  let lastError;
  const started = Date.now();

  for (const model of models.slice(0, 3)) {
    if (Date.now() - started > 35000) break;

    try {
      const remaining = Math.max(
        1000,
        35000 - (Date.now() - started)
      );

      const result = await geminiFetch(
        `models/${model}:generateContent`,
        payload,
        Math.min(18000, remaining)
      );

      const candidate = result.candidates?.[0];

      if (!candidate) {
        throw new ApiError(
          "Geminiから生成結果が返されませんでした。"
        );
      }

      const raw = (candidate.content?.parts || [])
        .filter(part => !part.thought)
        .map(part => part.text || "")
        .join("");

      const card = sanitizeCard(parseJSON(raw));

      return { ...card, model };

    } catch (error) {
      lastError = error;

      if ([401, 403, 429].includes(error.status)) {
        throw error;
      }

      if (error.status === 404) {
        modelCache = null;
      }

      await sleep(300);
    }
  }

  throw lastError || new ApiError("AI生成に失敗しました。");
}

// API連打・利用量の簡易制限
const limits = new Map();
let activeRequests = 0;

function rateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip;

  for (const [ip, entry] of limits) {
    if (now > entry.until) limits.delete(ip);
  }

  let entry = limits.get(key);

  if (!entry) {
    entry = { count: 0, until: now + 60000 };
    limits.set(key, entry);
  }

  if (entry.count >= 6 || activeRequests >= 3) {
    return res.status(429).json({
      error: "生成回数が多いため、少し時間をおいてください。"
    });
  }

  entry.count++;
  next();
}

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    version: "4.0.0",
    aiConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.get("/api/diagnostics", async (req, res) => {
  try {
    const models = await getModels();

    res.json({
      ok: true,
      aiConfigured: true,
      availableModels: models.slice(0, 5)
    });
  } catch (error) {
    res.status(error.status || 502).json({
      ok: false,
      error: error.message
    });
  }
});

app.post("/api/generate-card", rateLimit, async (req, res) => {
  const memo = text(req.body?.memo, 1500);
  const styleNote = text(req.body?.styleNote, 500);
  const tone = text(req.body?.tone, 30);

  if (!memo) {
    return res.status(400).json({
      error: "プロフィールメモを入力してください。"
    });
  }

  activeRequests++;

  try {
    const card = await generateCard(memo, styleNote, tone);
    res.json(card);
  } catch (error) {
    console.error("Generation failed:", error.message);

    res.status(error.status || 502).json({
      error: error.message || "AI生成処理に失敗しました。"
    });
  } finally {
    activeRequests--;
  }
});

app.use("/api", (req, res) => {
  res.status(404).json({
    error: "APIが見つかりません。"
  });
});

app.use(express.static(path.join(__dirname, "public"), {
  etag: true,
  maxAge: 0
}));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.use((error, req, res, next) => {
  res.status(error.status || 500).json({
    error: "サーバーがリクエストを処理できませんでした。"
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`CardCraft Studio 4.0 running on ${PORT}`);
});
