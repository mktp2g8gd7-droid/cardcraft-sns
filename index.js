import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

function extractJsonObject(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch (_) {
        return null;
      }
    }
    return null;
  }
}

function sanitizeHex(val, fallback) {
  const s = String(val || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : fallback;
}

function clampNum(val, min, max, fallback) {
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

async function requestGeminiModels(apiKey, payload) {
  const models = ["gemini-3.8-flash", "gemini-flash-latest", "gemini-3.5-flash-lite"];
  let lastStatus = 500;
  let lastMessage = "Gemini APIの呼び出しに失敗しました。";

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        return { ok: true, data };
      }

      lastStatus = response.status;
      lastMessage = data?.error?.message || `Gemini APIエラー (${response.status})`;

      const retryable =
        response.status === 503 ||
        response.status === 429 ||
        /high demand|overloaded|try again|unavailable/i.test(lastMessage);

      if (!retryable) {
        if (response.status === 404) break;
        return { ok: false, status: lastStatus, error: lastMessage };
      }

      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
    }
  }

  return { ok: false, status: lastStatus, error: lastMessage };
}

app.post("/api/generate-card", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Renderの環境変数 GEMINI_API_KEY が設定されていません。"
      });
    }

    const memo = String(req.body?.memo || "").trim();
    const styleNote = String(req.body?.styleNote || "").trim();
    const tone = String(req.body?.tone || "unique").trim();

    if (!memo) {
      return res.status(400).json({
        error: "プロフィールのもとになる文章やメモを入力してください。"
      });
    }

    const toneMap = {
      unique: "独自の美学・偏愛・視点が際立つエッジの効いた表現。「〜を作る人」「日常を少し楽しく」などの陳腐な定型句は厳禁",
      friendly: "温度感があり人間味あふれる親しみやすい表現。押し付けがましくなく魅力が伝わる文体",
      business: "輪郭と説得力があるプロフェッショナルな表現。実績・思想・強みを端的に言語化",
      editorial: "雑誌の特集記事やポートフォリオのような余白と余韻のある文体",
      noir: "静謐で大人びた世界観・美学を際立たせる洗練された文体"
    };

    const systemPrompt = [
      "あなたは世界トップクラスのSNSプロフィールカード／デジタル名刺のアートディレクター兼コピーライターです。",
      "入力されたメモとスタイル要望から、ありきたりなテンプレ文言を排し、唯一無二の空気感とデザイン設計をJSONのみで出力してください。",
      `トーン指示: ${toneMap[tone] || toneMap.unique}`,
      styleNote ? `デザイン・世界観の追加要望: ${styleNote}` : "",
      "JSONスキーマ（余計な文章・コードブロック記号は不要）:",
      "{",
      '  "badge": "短いバッジ文言（例: CRAFT & NIGHT / ISE BASE）",',
      '  "name": "名前・ブランド名（24文字以内）",',
      '  "role": "独自の肩書き・キャッチコピー（32文字以内）",',
      '  "quote": "心を掴む短いモットー・ひと言（36文字以内）",',
      '  "bio": "改行（\\n）を含む紹介文（最大3行・各行34文字以内）",',
      '  "tags": ["独自性のあるタグ1", "タグ2", "タグ3", "タグ4"],',
      '  "handle": "@handle_id",',
      '  "subInfo": "拠点・URL・一言補足（36文字以内）",',
      '  "avatarSymbol": "アイコン画像がない場合に丸枠へ出す絵文字1つまたは1〜2文字",',
      '  "stats": [',
      '    {"label": "指標1名（8文字以内）", "value": 90},',
      '    {"label": "指標2名（8文字以内）", "value": 85},',
      '    {"label": "指標3名（8文字以内）", "value": 88}',
      "  ],",
      '  "layout": "hero_left | editorial_split | centered_spotlight | magazine_poster",',
      '  "theme": "glass | aurora | tokyo_night | swiss_bauhaus | cyber | paper | sunset | gold | matcha_zen | velvet_noir",',
      '  "decoStyle": "orbs | grid | double_frame | geometric | dots | scanlines | contour_waves",',
      '  "textureStyle": "none | film_grain | paper_fiber | metal_brushed",',
      '  "fontStyle": "sans | serif | display",',
      '  "accentHex": "#RRGGBB",',
      '  "secondaryHex": "#RRGGBB"',
      "}"
    ].filter(Boolean).join("\n");

    const payload = {
      contents: [
        {
          parts: [
            { text: systemPrompt },
            { text: `入力メモ:\n${memo}` }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.95,
        responseMimeType: "application/json"
      }
    };

    const result = await requestGeminiModels(apiKey, payload);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }

    const parts = result.data?.candidates?.[0]?.content?.parts || [];
    const rawText = parts.map((p) => p?.text || "").join("\n");
    const parsed = extractJsonObject(rawText);

    if (!parsed) {
      return res.status(502).json({
        error: "AIの応答を解析できませんでした。もう一度お試しください。"
      });
    }

    const layouts = ["hero_left", "editorial_split", "centered_spotlight", "magazine_poster"];
    const themes = [
      "glass", "aurora", "tokyo_night", "swiss_bauhaus", "cyber",
      "paper", "sunset", "gold", "matcha_zen", "velvet_noir"
    ];
    const decos = ["orbs", "grid", "double_frame", "geometric", "dots", "scanlines", "contour_waves"];
    const textures = ["none", "film_grain", "paper_fiber", "metal_brushed"];
    const fonts = ["sans", "serif", "display"];

    const rawStats = Array.isArray(parsed.stats) ? parsed.stats : [];
    const stats = [0, 1, 2].map((idx) => {
      const item = rawStats[idx] || {};
      return {
        label: String(item.label || `TRAIT ${idx + 1}`).slice(0, 12),
        value: clampNum(item.value, 20, 100, 80 - idx * 5)
      };
    });

    const tags = Array.isArray(parsed.tags)
      ? parsed.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 4)
      : [];

    return res.json({
      badge: String(parsed.badge || "").slice(0, 42),
      name: String(parsed.name || "KENTO").slice(0, 36),
      role: String(parsed.role || "").slice(0, 50),
      quote: String(parsed.quote || "").slice(0, 55),
      bio: String(parsed.bio || "").slice(0, 240),
      tags,
      handle: String(parsed.handle || "").slice(0, 45),
      subInfo: String(parsed.subInfo || "").slice(0, 50),
      avatarSymbol: String(parsed.avatarSymbol || "").slice(0, 4),
      stats,
      layout: layouts.includes(parsed.layout) ? parsed.layout : "hero_left",
      theme: themes.includes(parsed.theme) ? parsed.theme : "glass",
      decoStyle: decos.includes(parsed.decoStyle) ? parsed.decoStyle : "orbs",
      textureStyle: textures.includes(parsed.textureStyle) ? parsed.textureStyle : "film_grain",
      fontStyle: fonts.includes(parsed.fontStyle) ? parsed.fontStyle : "sans",
      accentHex: sanitizeHex(parsed.accentHex, "#818cf8"),
      secondaryHex: sanitizeHex(parsed.secondaryHex, "#f472b6")
    });
  } catch (err) {
    console.error("Card generation error:", err);
    return res.status(500).json({ error: "サーバー処理中にエラーが発生しました。" });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`CardCraft Ultimate running on port ${PORT}`);
});
