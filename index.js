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

app.post("/api/generate-card", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Renderの環境変数 GEMINI_API_KEY が設定されていません。"
      });
    }

    const memo = String(req.body?.memo || "").trim();
    const tone = String(req.body?.tone || "friendly").trim();

    if (!memo) {
      return res.status(400).json({
        error: "自動生成のもとになる文章やキーワードを入力してください。"
      });
    }

    const toneInstructionMap = {
      friendly: "親しみやすくキャッチーで、SNSでフォローされやすいトーン",
      business: "信頼感・専門性・実績が伝わる洗練されたビジネス／クリエイター向けトーン",
      unique: "独自のこだわりや熱量が伝わる少し尖った個性派トーン"
    };
    const toneGuide = toneInstructionMap[tone] || toneInstructionMap.friendly;

    const systemPrompt = [
      "あなたはSNSプロフィールカード（1200x675pxの横長名刺画像）のコピーライター兼アートディレクターです。",
      "ユーザーの雑なメモやキーワードから、魅力的で視認性の高いプロフィールカード項目を作成してください。",
      `トーン指針: ${toneGuide}`,
      "必ず以下のJSON形式のみを出力してください（説明文やマークダウンは不要）:",
      "{",
      '  "badge": "右上バッジ用（半角英大文字・スラッシュ区切りで短く15〜28文字程度 例: CREATOR / OPEN TO CONNECT）",',
      '  "name": "名前や肩書きの短い組み合わせ（22文字以内）",',
      '  "role": "キャッチコピー・肩書き（28文字以内）",',
      '  "bio": "改行（\\n）を含む自己紹介文。1行あたり28〜34文字程度で最大2〜3行",',
      '  "tags": ["タグ1", "タグ2", "タグ3", "タグ4"],',
      '  "handle": "@username_style（入力にIDやURLがあれば活かし、なければそれらしいハンドル案）",',
      '  "theme": "glass | cyber | paper | sunset | gold のいずれか1つ"',
      "}",
      "制約: tagsは文字列配列で最大4つ、各タグは2〜10文字程度にしてください。"
    ].join("\n");

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

    const apiResponse = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: systemPrompt },
              { text: `ユーザーメモ:\n${memo}` }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.75,
          responseMimeType: "application/json"
        }
      })
    });

    const data = await apiResponse.json().catch(() => ({}));

    if (!apiResponse.ok) {
      const msg = data?.error?.message || `Gemini APIエラー (${apiResponse.status})`;
      return res.status(apiResponse.status).json({ error: msg });
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = parts.map((p) => p?.text || "").join("\n");
    const parsed = extractJsonObject(rawText);

    if (!parsed) {
      return res.status(502).json({
        error: "AIの応答をカード形式に変換できませんでした。もう一度お試しください。"
      });
    }

    const allowedThemes = ["glass", "cyber", "paper", "sunset", "gold"];
    const safeTheme = allowedThemes.includes(parsed.theme) ? parsed.theme : "glass";
    const safeTags = Array.isArray(parsed.tags)
      ? parsed.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 4)
      : ["個人開発", "クリエイター", "SNS"];

    return res.json({
      badge: String(parsed.badge || "CREATOR / CONNECT").slice(0, 36),
      name: String(parsed.name || "Your Name").slice(0, 32),
      role: String(parsed.role || "").slice(0, 45),
      bio: String(parsed.bio || "").slice(0, 160),
      tags: safeTags,
      handle: String(parsed.handle || "@your_handle").slice(0, 40),
      theme: safeTheme
    });
  } catch (err) {
    console.error("Generate card error:", err);
    return res.status(500).json({
      error: "サーバー側でAI生成処理中にエラーが発生しました。"
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
