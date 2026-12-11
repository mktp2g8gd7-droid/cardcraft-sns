import express from "express";

const app = express();
const PORT = process.env.PORT || 3000;

const htmlContent = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>CardCraft | SNSプロフィールカード生成</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=Noto+Sans+JP:wght@400;500;700;900&family=Shippori+Mincho:wght@600;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #0f1115;
      --surface: #181b22;
      --surface-2: #222631;
      --border: rgba(255, 255, 255, 0.08);
      --text: #f3f4f6;
      --text-muted: #9ca3af;
      --accent: #6366f1;
      --accent-hover: #4f46e5;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      font-family: 'Inter', 'Noto Sans JP', sans-serif;
      background-color: var(--bg);
      color: var(--text);
      display: flex;
      flex-direction: column;
      height: 100dvh;
      overflow: hidden;
    }
    /* App Header */
    header {
      height: 52px;
      padding: 0 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: rgba(24, 27, 34, 0.85);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      flex-shrink: 0;
    }
    .logo {
      font-weight: 800;
      font-size: 16px;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .logo-badge {
      background: linear-gradient(135deg, #6366f1, #ec4899);
      color: #fff;
      font-size: 10px;
      padding: 2px 6px;
      border-radius: 6px;
      font-weight: 700;
    }
    .export-btn-top {
      background: var(--accent);
      color: #fff;
      border: none;
      padding: 7px 14px;
      border-radius: 20px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
      box-shadow: 0 4px 12px rgba(99, 102, 241, 0.35);
      transition: transform 0.15s, background 0.15s;
    }
    .export-btn-top:active { transform: scale(0.95); }

    /* Preview Stage */
    .preview-stage {
      flex: 0 0 auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at top, #1e222d 0%, #0f1115 100%);
      border-bottom: 1px solid var(--border);
    }
    .canvas-wrapper {
      width: 100%;
      max-width: 480px;
      aspect-ratio: 16 / 9;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255,255,255,0.1);
      position: relative;
    }
    canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
    .preview-hint {
      font-size: 11px;
      color: var(--text-muted);
      margin-top: 8px;
    }

    /* Controls Area */
    .controls-container {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      padding-bottom: 84px;
      max-width: 600px;
      width: 100%;
      margin: 0 auto;
    }
    .tab-panel { display: none; animation: fadeIn 0.2s ease; }
    .tab-panel.active { display: block; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }

    .form-group { margin-bottom: 14px; }
    label {
      display: block;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      margin-bottom: 6px;
    }
    input[type="text"], textarea {
      width: 100%;
      background: var(--surface);
      border: 1px solid var(--border);
      color: var(--text);
      padding: 11px 12px;
      border-radius: 10px;
      font-size: 14px;
      font-family: inherit;
      outline: none;
      transition: border-color 0.2s;
    }
    input[type="text"]:focus, textarea:focus {
      border-color: var(--accent);
    }
    textarea { resize: none; height: 68px; line-height: 1.4; }

    /* Theme Grid */
    .theme-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .theme-card {
      background: var(--surface);
      border: 2px solid var(--border);
      border-radius: 12px;
      padding: 12px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: all 0.15s;
    }
    .theme-card.selected {
      border-color: var(--accent);
      background: rgba(99, 102, 241, 0.12);
    }
    .theme-swatch {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      flex-shrink: 0;
    }
    .theme-info { font-size: 13px; font-weight: 700; }
    .theme-sub { font-size: 11px; color: var(--text-muted); font-weight: 400; }

    /* Avatar Upload */
    .file-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      padding: 11px;
      background: var(--surface-2);
      border: 1px dashed rgba(255,255,255,0.2);
      border-radius: 10px;
      color: var(--text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    /* Action Card */
    .action-box {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      text-align: center;
    }
    .primary-download {
      width: 100%;
      padding: 14px;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: #fff;
      border: none;
      border-radius: 12px;
      font-size: 15px;
      font-weight: 800;
      cursor: pointer;
      margin-bottom: 10px;
      box-shadow: 0 8px 20px rgba(99, 102, 241, 0.3);
    }
    .secondary-btn {
      width: 100%;
      padding: 12px;
      background: var(--surface-2);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 12px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }

    /* Bottom Navigation */
    nav.bottom-nav {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      height: 64px;
      background: rgba(24, 27, 34, 0.95);
      backdrop-filter: blur(16px);
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-around;
      align-items: center;
      padding-bottom: env(safe-area-inset-bottom);
      z-index: 50;
    }
    .nav-item {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      color: var(--text-muted);
      font-size: 11px;
      font-weight: 600;
      background: none;
      border: none;
      cursor: pointer;
      height: 100%;
    }
    .nav-item.active { color: #818cf8; }
    .nav-icon { font-size: 18px; }

    /* Toast */
    .toast {
      position: fixed;
      top: 64px;
      left: 50%;
      transform: translateX(-50%) translateY(-20px);
      background: #10b981;
      color: #fff;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 13px;
      font-weight: 700;
      opacity: 0;
      pointer-events: none;
      transition: all 0.25s;
      z-index: 100;
      box-shadow: 0 8px 16px rgba(0,0,0,0.4);
    }
    .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
  </style>
</head>
<body>

  <header>
    <div class="logo">
      <span>CardCraft</span>
      <span class="logo-badge">PRO STUDIO</span>
    </div>
    <button class="export-btn-top" onclick="downloadImage()">
      <span>↓</span> 画像を保存
    </button>
  </header>

  <div id="toast" class="toast">保存しました！</div>

  <section class="preview-stage">
    <div class="canvas-wrapper">
      <canvas id="cardCanvas" width="1200" height="675"></canvas>
    </div>
    <div class="preview-hint">X (Twitter) 固定ポスト・名刺最適サイズ (1200×675px)</div>
  </section>

  <main class="controls-container">
    <!-- TAB 1: テキスト入力 -->
    <div id="tab-edit" class="tab-panel active">
      <div class="form-group">
        <label>アイコン画像（任意・丸く自動切り抜き）</label>
        <label class="file-btn">
          📷 写真ライブラリからアイコンを選択
          <input type="file" id="avatarInput" accept="image/*" style="display:none" onchange="handleAvatar(event)" />
        </label>
      </div>
      <div class="form-group">
        <label>名前 / ハンドルネーム</label>
        <input type="text" id="inputName" value="KENTO / 個人開発者" oninput="renderCard()" />
      </div>
      <div class="form-group">
        <label>肩書き・キャッチコピー</label>
        <input type="text" id="inputRole" value="WebアプリとAIツールを作る人" oninput="renderCard()" />
      </div>
      <div class="form-group">
        <label>自己紹介・実績・メッセージ（2行まで推奨）</label>
        <textarea id="inputBio" oninput="renderCard()">「10秒で使える便利ツール」をテーマに個人開発中。
デザイン×プログラミングで日常を少し楽しくします。</textarea>
      </div>
      <div class="form-group">
        <label>スキル・興味タグ（カンマ「,」区切りで最大4つ）</label>
        <input type="text" id="inputTags" value="Node.js, UIデザイン, AI活用, 個人開発" oninput="renderCard()" />
      </div>
      <div class="form-group">
        <label>SNS ID / URL</label>
        <input type="text" id="inputHandle" value="@kento_dev_jp" oninput="renderCard()" />
      </div>
    </div>

    <!-- TAB 2: デザイン・テーマ -->
    <div id="tab-style" class="tab-panel">
      <label style="margin-bottom: 10px;">テンプレートスタイルを選択（レイアウト自動最適化）</label>
      <div class="theme-grid">
        <div class="theme-card selected" onclick="selectTheme('glass', this)">
          <div class="theme-swatch" style="background: linear-gradient(135deg, #1e1b4b, #312e81, #4c1d95);"></div>
          <div>
            <div class="theme-info">Modern Glass</div>
            <div class="theme-sub">洗練されたすりガラス</div>
          </div>
        </div>
        <div class="theme-card" onclick="selectTheme('cyber', this)">
          <div class="theme-swatch" style="background: linear-gradient(135deg, #090d16, #06b6d4);"></div>
          <div>
            <div class="theme-info">Cyber Dark</div>
            <div class="theme-sub">黒×ネオンのテック感</div>
          </div>
        </div>
        <div class="theme-card" onclick="selectTheme('paper', this)">
          <div class="theme-swatch" style="background: linear-gradient(135deg, #f8f5f0, #e7e0d5); border:1px solid #ccc;"></div>
          <div>
            <div class="theme-info">Editorial Paper</div>
            <div class="theme-sub">雑誌・クリエイター風</div>
          </div>
        </div>
        <div class="theme-card" onclick="selectTheme('sunset', this)">
          <div class="theme-swatch" style="background: linear-gradient(135deg, #f43f5e, #fb923c);"></div>
          <div>
            <div class="theme-info">Vibrant Sunset</div>
            <div class="theme-sub">SNSで目を引くグラデ</div>
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 3: 保存・シェア -->
    <div id="tab-share" class="tab-panel">
      <div class="action-box">
        <h3 style="margin: 0 0 8px; font-size: 16px;">高解像度カードが完成しました</h3>
        <p style="margin: 0 0 16px; font-size: 12px; color: var(--text-muted);">
          iPad / スマホの場合は、ボタンを押して「ダウンロード」または表示された画像を長押しして写真に保存できます。
        </p>
        <button class="primary-download" onclick="downloadImage()">高画質PNG画像をダウンロード</button>
        <button class="secondary-btn" onclick="copyShareText()">X (Twitter) 投稿用テキストをコピー</button>
      </div>
    </div>
  </main>

  <nav class="bottom-nav">
    <button class="nav-item active" onclick="switchTab('edit', this)">
      <span class="nav-icon">✏️</span>
      <span>内容入力</span>
    </button>
    <button class="nav-item" onclick="switchTab('style', this)">
      <span class="nav-icon">🎨</span>
      <span>デザイン</span>
    </button>
    <button class="nav-item" onclick="switchTab('share', this)">
      <span class="nav-icon">🚀</span>
      <span>保存・共有</span>
    </button>
  </nav>

  <script>
    const canvas = document.getElementById('cardCanvas');
    const ctx = canvas.getContext('2d');
    let currentTheme = 'glass';
    let avatarImg = null;
    const isPro = false; // Phase 4でStripe解除コードと連動

    function switchTab(tabId, el) {
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      document.getElementById('tab-' + tabId).classList.add('active');
      document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      el.classList.add('active');
    }

    function selectTheme(theme, el) {
      currentTheme = theme;
      document.querySelectorAll('.theme-card').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      renderCard();
    }

    function handleAvatar(e) {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(event) {
        const img = new Image();
        img.onload = function() {
          avatarImg = img;
          renderCard();
          showToast('アイコンを設定しました');
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    }

    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function renderCard() {
      const w = canvas.width;
      const h = canvas.height;
      const name = document.getElementById('inputName').value || 'Your Name';
      const role = document.getElementById('inputRole').value || '';
      const bio = document.getElementById('inputBio').value || '';
      const tagsRaw = document.getElementById('inputTags').value || '';
      const handle = document.getElementById('inputHandle').value || '';
      const tags = tagsRaw.split(/[,、]/).map(t => t.trim()).filter(Boolean).slice(0, 4);

      ctx.clearRect(0, 0, w, h);

      // 1. Background & Theme Styling
      let textColor = '#ffffff';
      let subTextColor = 'rgba(255,255,255,0.78)';
      let accentColor = '#818cf8';
      let pillBg = 'rgba(255,255,255,0.14)';
      let fontFamily = "'Inter', 'Noto Sans JP', sans-serif";

      if (currentTheme === 'glass') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(0.5, '#1e1b4b');
        grad.addColorStop(1, '#3b0764');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        // Decorative Orbs
        ctx.fillStyle = 'rgba(99, 102, 241, 0.35)';
        ctx.beginPath(); ctx.arc(200, 140, 220, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(236, 72, 153, 0.28)';
        ctx.beginPath(); ctx.arc(1020, 540, 250, 0, Math.PI * 2); ctx.fill();

        // Glass Card Container
        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        roundRect(ctx, 56, 56, w - 112, h - 112, 32);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (currentTheme === 'cyber') {
        ctx.fillStyle = '#07090e';
        ctx.fillRect(0, 0, w, h);

        // Subtle Grid
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.12)';
        ctx.lineWidth = 1;
        for (let x = 0; x < w; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        for (let y = 0; y < h; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

        // Neon Frame
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 4;
        roundRect(ctx, 48, 48, w - 96, h - 96, 20);
        ctx.stroke();

        accentColor = '#22d3ee';
        pillBg = 'rgba(6, 182, 212, 0.16)';
      } else if (currentTheme === 'paper') {
        ctx.fillStyle = '#f6f3ec';
        ctx.fillRect(0, 0, w, h);

        // Inner Editorial Border
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 3;
        roundRect(ctx, 48, 48, w - 96, h - 96, 8);
        ctx.stroke();

        textColor = '#1c1917';
        subTextColor = '#57534e';
        accentColor = '#b45309';
        pillBg = '#e7e2d8';
        fontFamily = "'Shippori Mincho', 'Noto Sans JP', serif";
      } else if (currentTheme === 'sunset') {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, '#be123c');
        grad.addColorStop(0.5, '#e11d48');
        grad.addColorStop(1, '#f97316');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        roundRect(ctx, 56, 56, w - 112, h - 112, 32);
        ctx.fill();

        accentColor = '#fde047';
        pillBg = 'rgba(255, 255, 255, 0.2)';
      }

      // 2. Avatar Drawing
      const avatarX = 110;
      const avatarY = 110;
      const avatarSize = 148;
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      if (avatarImg) {
        const minSide = Math.min(avatarImg.width, avatarImg.height);
        const sx = (avatarImg.width - minSide) / 2;
        const sy = (avatarImg.height - minSide) / 2;
        ctx.drawImage(avatarImg, sx, sy, minSide, minSide, avatarX, avatarY, avatarSize, avatarSize);
      } else {
        ctx.fillStyle = accentColor;
        ctx.fillRect(avatarX, avatarY, avatarSize, avatarSize);
        ctx.fillStyle = currentTheme === 'paper' ? '#fff' : '#0f172a';
        ctx.font = '800 64px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name.slice(0, 1).toUpperCase(), avatarX + avatarSize / 2, avatarY + avatarSize / 2 + 4);
      }
      ctx.restore();

      // Avatar Ring
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize / 2, avatarY + avatarSize / 2, avatarSize / 2 + 4, 0, Math.PI * 2);
      ctx.stroke();

      // 3. Name & Role
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = textColor;
      ctx.font = '900 48px ' + fontFamily;
      ctx.fillText(name, 295, 122, 790);

      ctx.fillStyle = accentColor;
      ctx.font = '700 26px ' + fontFamily;
      ctx.fillText(role, 295, 192, 790);

      // 4. Bio Lines
      ctx.fillStyle = subTextColor;
      ctx.font = '500 25px ' + fontFamily;
      const bioLines = bio.split('\\n').slice(0, 3);
      bioLines.forEach((line, idx) => {
        ctx.fillText(line, 110, 310 + idx * 42, 980);
      });

      // 5. Tags
      let tagX = 110;
      const tagY = 485;
      ctx.font = '700 22px Inter, "Noto Sans JP", sans-serif';
      tags.forEach(tag => {
        const label = '# ' + tag;
        const metrics = ctx.measureText(label);
        const boxW = metrics.width + 36;
        const boxH = 46;
        if (tagX + boxW < w - 100) {
          ctx.fillStyle = pillBg;
          roundRect(ctx, tagX, tagY, boxW, boxH, 23);
          ctx.fill();

          ctx.fillStyle = textColor;
          ctx.fillText(label, tagX + 18, tagY + 11);
          tagX += boxW + 14;
        }
      });

      // 6. Footer Handle & Subtle Watermark
      ctx.fillStyle = subTextColor;
      ctx.font = '600 22px Inter, sans-serif';
      ctx.fillText(handle, 110, 568);

      if (!isPro) {
        ctx.textAlign = 'right';
        ctx.fillStyle = currentTheme === 'paper' ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.35)';
        ctx.font = '600 18px Inter, sans-serif';
        ctx.fillText('Created with CardCraft', w - 95, 570);
      }
    }

    function downloadImage() {
      renderCard();
      const link = document.createElement('a');
      link.download = 'profile-card.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('画像を書き出しました！');
    }

    function copyShareText() {
      const name = document.getElementById('inputName').value;
      const role = document.getElementById('inputRole').value;
      const text = \`【自己紹介カードを作りました】\\n\${name}｜\${role}\\n\\n#自己紹介カード #CardCraft\`;
      navigator.clipboard.writeText(text).then(() => {
        showToast('X投稿用テキストをコピーしました！');
      });
    }

    function showToast(msg) {
      const t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      setTimeout(() => t.classList.remove('show'), 2200);
    }

    // 初回描画（フォント読み込み完了後にも再描画）
    renderCard();
    document.fonts.ready.then(renderCard);
  </script>
</body>
</html>`;

app.get("/", (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(htmlContent);
});

app.listen(PORT, () => {
  console.log(\`CardCraft server running on port \${PORT}\`);
});
