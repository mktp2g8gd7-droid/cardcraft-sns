
'use strict';

const $ = id => document.getElementById(id);
const c = $('canvas');
const ctx = c.getContext('2d');

const themes = {
  editorial: ['#eee9dc', '#252821', '#8b5037'],
  noir: ['#17171b', '#f5f0e6', '#a9a2ba'],
  neon: ['#101b30', '#e9faff', '#42e5d5'],
  zen: ['#263b30', '#f1ead6', '#c7a66a'],
  aurora: ['#152c42', '#f1f7ff', '#a8d9ba'],
  gold: ['#211c18', '#fff0d0', '#d3aa62'],
  pop: ['#f5c7a8', '#34264c', '#a53566'],
  mono: ['#f2f2f2', '#171717', '#555555'],
  indigo: ['#191943', '#fff', '#a5b4fc'],
  tokyo: ['#32143e', '#fff', '#f9a8d4'],
  bauhaus: ['#f4e9d3', '#171717', '#c23b22'],
  cyber: ['#071b20', '#e1ffff', '#36d9c4'],
  ocean: ['#153650', '#f4fbff', '#79c8ef'],
  rose: ['#f4e1e4', '#482534', '#a54d68'],
  forest: ['#172b20', '#f3f0d9', '#b9ce86'],
  sand: ['#e9d6b8', '#382b20', '#87512c'],
  lavender: ['#e6e1f5', '#302448', '#7855b5'],
  ink: ['#10243b', '#f0f5ff', '#e6a75c'],
  sunset: ['#54233a', '#fff1d9', '#ffad78'],
  mint: ['#d9eee5', '#173a30', '#267d66']
};

const defaults = {
  name: 'YOUR NAME',
  badge: 'PERSONAL IDENTITY',
  role: '好きなことを、自分らしく。',
  quote: '',
  bio: 'ここに自己紹介を入力してください。',
  tags: '趣味, 交流, 日常',
  handle: '',
  subInfo: '',
  symbol: '✦',
  theme: 'editorial',
  layout: 'split',
  ratio: '16:9',
  font: 'sans',
  deco: 'lines',
  texture: 'grain',
  accent: '',
  secondary: '',
  photo: '',
  background: '',
  size: 100,
  offsetX: 0,
  offsetY: 0,
  avatarX: 0,
  avatarY: 0,
  showStats: false,
  stat1Label: 'DESIGN',
  stat1Val: 90,
  stat2Label: 'VISION',
  stat2Val: 85,
  stat3Label: 'PACE',
  stat3Val: 80
};

let s = { ...defaults };
let history = [];
let cursor = -1;
let images = {};
let revision = 0;
let pending = false;

const fields = {
  name: '名前',
  badge: 'バッジ',
  role: '肩書き',
  quote: 'モットー',
  bio: '自己紹介',
  tags: 'タグ（カンマ区切り）',
  handle: 'SNS ID',
  subInfo: '補足',
  symbol: 'シンボル',
  stat1Label: '指標1',
  stat1Val: '指標1 数値',
  stat2Label: '指標2',
  stat2Val: '指標2 数値',
  stat3Label: '指標3',
  stat3Val: '指標3 数値'
};

const options = {
  theme: Object.keys(themes),
  layout: ['split', 'center', 'poster', 'side'],
  ratio: ['16:9', '3:1', '9:16'],
  font: ['sans', 'serif', 'display'],
  deco: ['lines', 'grid', 'dots', 'none'],
  texture: ['grain', 'none']
};

function status(t) {
  $('status').textContent = t;
}

function valid(v) {
  const o = { ...defaults };

  for (const k of Object.keys(o)) {
    if (
      typeof o[k] === 'string' &&
      typeof v?.[k] === 'string'
    ) {
      o[k] = v[k].slice(
        0,
        k === 'photo' || k === 'background'
          ? 3000000
          : 500
      );
    } else if (
      typeof o[k] === 'number' &&
      Number.isFinite(Number(v?.[k]))
    ) {
      o[k] = Math.max(
        k.endsWith('X') || k.endsWith('Y') ? -30 : 0,
        Math.min(
          k === 'size'
            ? 130
            : k.endsWith('X') || k.endsWith('Y')
              ? 30
              : 100,
          Number(v[k])
        )
      );
    } else if (
      typeof o[k] === 'boolean' &&
      typeof v?.[k] === 'boolean'
    ) {
      o[k] = v[k];
    }
  }

  for (const k in options) {
    if (!options[k].includes(o[k])) {
      o[k] = defaults[k];
    }
  }

  for (const k of ['photo', 'background']) {
    if (!/^data:image\/(jpeg|png|webp);base64,/.test(o[k])) {
      o[k] = '';
    }
  }

  for (const k of ['accent', 'secondary']) {
    if (!/^#[0-9a-f]{6}$/i.test(o[k])) {
      o[k] = '';
    }
  }

  o.size = Math.max(70, o.size);

  return o;
}

try {
  s = valid(
    JSON.parse(localStorage.getItem('cardcraft2') || '{}')
  );
} catch {}

function control(parent, k, label, kind, opts) {
  const l = document.createElement('label');

  l.htmlFor = k;
  l.textContent = label;

  const e = document.createElement(
    kind === 'select'
      ? 'select'
      : kind === 'textarea'
        ? 'textarea'
        : 'input'
  );

  e.id = k;

  if (kind === 'select') {
    for (const v of opts) {
      const o = document.createElement('option');
      o.value = o.textContent = v;
      e.append(o);
    }
  } else if (kind !== 'textarea') {
    e.type = kind;
  }

  if (kind === 'number' || kind === 'range') {
    e.min = k === 'size'
      ? 70
      : k.endsWith('X') || k.endsWith('Y')
        ? -30
        : 0;

    e.max = k === 'size'
      ? 130
      : k.endsWith('X') || k.endsWith('Y')
        ? 30
        : 100;
  }

  e.addEventListener('input', () => {
    s[k] = kind === 'checkbox'
      ? e.checked
      : kind === 'number' || kind === 'range'
        ? Number(e.value)
        : e.value;

    render();
  });

  e.addEventListener('change', commit);

  $(parent).append(l, e);
}

for (const [k, l] of Object.entries(fields)) {
  control(
    'fields',
    k,
    l,
    k === 'bio'
      ? 'textarea'
      : k.endsWith('Val')
        ? 'number'
        : 'text'
  );
}

control(
  'fields',
  'showStats',
  '個性メーターを表示',
  'checkbox'
);

for (const [k, v] of Object.entries(options)) {
  control(
    'design',
    k,
    {
      theme: 'テーマ',
      layout: '構成',
      ratio: '比率',
      font: '書体',
      deco: '装飾',
      texture: '質感'
    }[k],
    'select',
    v
  );
}

control('design', 'accent', 'アクセント色', 'color');
control('design', 'size', '文字サイズ', 'range');
control('design', 'secondary', 'サブカラー', 'color');

for (const [k, l] of Object.entries({
  offsetX: '文字 横位置',
  offsetY: '文字 縦位置',
  avatarX: '写真 横位置',
  avatarY: '写真 縦位置'
})) {
  control('design', k, l, 'range');
}

function sync() {
  for (const k of [
    ...Object.keys(fields),
    ...Object.keys(options),
    'accent',
    'secondary',
    'size',
    'offsetX',
    'offsetY',
    'avatarX',
    'avatarY',
    'showStats'
  ]) {
    const e = $(k);

    if (e.type === 'checkbox') {
      e.checked = s[k];
    } else {
      e.value = k === 'accent' || k === 'secondary'
        ? s[k] || themes[s.theme][2]
        : s[k];
    }
  }

  render();
}

function commit() {
  s = valid(s);

  const snap = JSON.stringify(s);

  if (history[cursor] !== snap) {
    history = history.slice(0, cursor + 1);
    history.push(snap);

    if (history.length > 20) {
      history.shift();
    }

    cursor = history.length - 1;
  }

  try {
    localStorage.setItem('cardcraft2', snap);
  } catch {
    status(
      '端末の保存容量が不足しています。JSON保存をご利用ください。'
    );
  }

  $('undo').disabled = cursor <= 0;
  $('redo').disabled = cursor >= history.length - 1;
}

function loadImage(key) {
  const src = s[key];

  if (!src) return null;

  if (images[key]?.src === src) {
    return images[key].complete &&
      images[key].naturalWidth
      ? images[key]
      : null;
  }

  const im = new Image();

  images[key] = im;
  im.onload = render;
  im.onerror = () => status('画像を読み込めませんでした。');
  im.src = src;

  return null;
}

function cover(im, x, y, w, h) {
  const scale = Math.max(
    w / im.naturalWidth,
    h / im.naturalHeight
  );

  const a = w / scale;
  const b = h / scale;

  ctx.drawImage(
    im,
    (im.naturalWidth - a) / 2,
    (im.naturalHeight - b) / 2,
    a,
    b,
    x,
    y,
    w,
    h
  );
}

function text(
  str,
  x,
  y,
  w,
  h,
  size,
  color,
  weight = 500,
  align = 'left',
  lines = 1
) {
  if (!str || w <= 0 || h <= 0) return;

  const family = s.font === 'serif'
    ? 'serif'
    : s.font === 'display'
      ? 'sans-serif'
      : 'system-ui,sans-serif';

  let fs = Math.min(
    size * s.size / 100,
    h / lines / 1.15
  );

  let rows = [];

  function wrap() {
    const out = [];

    for (const para of String(str).split('\n')) {
      let line = '';

      for (const ch of Array.from(para)) {
        if (
          line &&
          ctx.measureText(line + ch).width > w
        ) {
          out.push(line);
          line = ch;
        } else {
          line += ch;
        }
      }

      out.push(line);
    }

    return out;
  }

  while (fs > 10) {
    ctx.font = `${weight} ${fs}px ${family}`;
    rows = wrap();

    if (
      rows.length <= lines &&
      rows.length * fs * 1.18 <= h
    ) {
      break;
    }

    fs -= 1;
  }

  ctx.font = `${weight} ${fs}px ${family}`;
  rows = wrap();

  if (rows.length > lines) {
    rows = rows.slice(0, lines);

    let last = rows[lines - 1];

    while (
      last &&
      ctx.measureText(last + '…').width > w
    ) {
      last = Array.from(last).slice(0, -1).join('');
    }

    rows[lines - 1] = last + '…';
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';

  rows.forEach((r, i) => {
    ctx.fillText(
      r,
      align === 'center' ? x + w / 2 : x,
      y + i * fs * 1.18
    );
  });

  ctx.restore();
}

let hit = null;

function render() {
  const [W, H] = s.ratio === '3:1'
    ? [1500, 500]
    : s.ratio === '9:16'
      ? [1080, 1920]
      : [1600, 900];

  if (c.width !== W) c.width = W;
  if (c.height !== H) c.height = H;

  const [bg, fg, base] = themes[s.theme];
  const ac = s.accent || base;

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const back = loadImage('background');

  if (back) {
    cover(back, 0, 0, W, H);

    ctx.fillStyle = bg;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  const p = Math.min(W, H) * 0.075;

  ctx.strokeStyle = ac;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;

  if (s.deco === 'grid' || s.deco === 'dots') {
    for (let x = p; x < W; x += 48) {
      for (let y = p; y < H; y += 48) {
        if (s.deco === 'dots') {
          ctx.fillStyle = ac;
          ctx.fillRect(x, y, 3, 3);
        } else {
          ctx.strokeRect(x, y, 48, 48);
        }
      }
    }
  } else if (s.deco === 'lines') {
    ctx.beginPath();
    ctx.moveTo(p, H - p);
    ctx.lineTo(W - p, p);
    ctx.stroke();

    ctx.strokeRect(
      p / 2,
      p / 2,
      W - p,
      H - p
    );
  }

  ctx.globalAlpha = 1;

  if (s.texture === 'grain') {
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = fg;

    for (let i = 0; i < 4000; i++) {
      ctx.fillRect(
        (i * 7919) % W,
        (i * 3571) % H,
        2,
        2
      );
    }

    ctx.globalAlpha = 1;
  }

  const vertical = H > W;
  const center = s.layout === 'center';
  const poster = s.layout === 'poster';
  const side = s.layout === 'side';

  const r = Math.min(W, H) *
    (vertical ? 0.13 : 0.16);

  let ax, ay, x, y, w, h;

  if (vertical) {
    ax = center
      ? W / 2
      : side
        ? W - p - r
        : p + r;

    ay = p + r + 40;
    x = p;
    y = ay + r + 60;
    w = W - 2 * p;
    h = H - y - p;

  } else if (center) {
    ax = W / 2;
    ay = p + r * 0.65;
    x = p;
    y = ay + r * 0.65 + 12;
    w = W - 2 * p;
    h = H - y - p;

  } else {
    ax = side ? W - p - r : p + r;
    ay = H / 2;
    x = side ? p : p + 2 * r + 45;
    y = p;
    w = W - 2 * p - 2 * r - 45;
    h = H - 2 * p;
  }

  if (poster && !vertical) {
    ax = W - p - r;
    ay = p + r;
    x = p;
    y = p;
    w = W - 2 * p - 2 * r - 35;
    h = H - 2 * p;
  }

  const ar = center && !vertical
    ? r * 0.65
    : r;

  ax = Math.max(
    ar,
    Math.min(W - ar, ax + s.avatarX * W / 100)
  );

  ay = Math.max(
    ar,
    Math.min(H - ar, ay + s.avatarY * H / 100)
  );

  x = Math.max(
    0,
    Math.min(W - w, x + s.offsetX * W / 100)
  );

  y = Math.max(
    0,
    Math.min(H - h, y + s.offsetY * H / 100)
  );

  hit = { ax, ay, ar, W, H };

  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = ac;
  ctx.fillRect(
    ax - ar,
    ay - ar,
    ar * 2,
    ar * 2
  );

  const im = loadImage('photo');

  if (im) {
    cover(
      im,
      ax - ar,
      ay - ar,
      ar * 2,
      ar * 2
    );
  } else {
    text(
      s.symbol,
      ax - ar,
      ay - ar * 0.48,
      ar * 2,
      ar,
      ar * 0.85,
      bg,
      800,
      'center'
    );
  }

  ctx.restore();

  const a = center ? 'center' : 'left';

  let yy = y;

  const line = (
    v,
    f,
    sz,
    col,
    wt = 500,
    n = 1
  ) => {
    text(v, x, yy, w, h * f, sz, col, wt, a, n);
    yy += h * f;
  };

  line(s.badge, 0.085, h * 0.055, fg, 700);

  line(
    s.name,
    0.22,
    h * (poster ? 0.19 : 0.16),
    fg,
    900,
    2
  );

  line(
    s.role,
    0.12,
    h * 0.075,
    s.secondary || fg,
    700,
    2
  );

  line(s.quote, 0.10, h * 0.06, fg, 500, 2);
  line(s.bio, 0.20, h * 0.064, fg, 500, 3);

  line(
    s.tags
      .split(/[,、]/)
      .filter(Boolean)
      .map(t => '#' + t.trim())
      .join('   '),
    0.10,
    h * 0.055,
    fg,
    600,
    2
  );

  if (s.showStats) {
    line(
      [1, 2, 3]
        .map(i =>
          `${s['stat' + i + 'Label']} ${s['stat' + i + 'Val']}%`
        )
        .join('   /   '),
      0.09,
      h * 0.045,
      fg,
      700,
      2
    );
  }

  line(
    [s.handle, s.subInfo]
      .filter(Boolean)
      .join('  /  '),
    0.08,
    h * 0.045,
    fg,
    600,
    2
  );
}

async function upload(file, key) {
  if (!file) return;

  if (file.size > 20e6) {
    status('画像は20MB以内にしてください。');
    return;
  }

  const url = URL.createObjectURL(file);

  try {
    const im = new Image();

    im.src = url;
    await im.decode();

    const t = document.createElement('canvas');

    const scale = Math.min(
      1,
      1400 / Math.max(im.width, im.height)
    );

    t.width = Math.max(
      1,
      Math.round(im.width * scale)
    );

    t.height = Math.max(
      1,
      Math.round(im.height * scale)
    );

    t.getContext('2d').drawImage(
      im,
      0,
      0,
      t.width,
      t.height
    );

    s[key] = t.toDataURL('image/jpeg', 0.85);

    commit();
    render();

  } catch {
    status(
      '画像形式を読み込めません。JPEGまたはPNGをお試しください。'
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

for (const k of ['photo', 'background']) {
  $(k).onchange = e => upload(
    e.target.files[0],
    k
  );

  $('clear' + k[0].toUpperCase() + k.slice(1))
    .onclick = () => {
      s[k] = '';
      $(k).value = '';
      commit();
      render();
    };
}

let outputUrl;

function exportImage(type, share = false) {
  render();

  c.toBlob(async blob => {
    if (!blob) {
      status('画像の生成に失敗しました。');
      return;
    }

    const name = 'cardcraft.' +
      (type === 'image/png' ? 'png' : 'jpg');

    if (outputUrl) {
      URL.revokeObjectURL(outputUrl);
    }

    outputUrl = URL.createObjectURL(blob);

    $('output').src = outputUrl;
    $('output').classList.add('show');

    const a = $('download');

    a.href = outputUrl;
    a.download = name;
    a.hidden = false;

    if (share) {
      const file = new File(
        [blob],
        name,
        { type }
      );

      try {
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            files: [file]
          });

          return;
        }
      } catch {}

      status(
        '共有できない場合は下の画像を長押しして保存してください。'
      );

    } else {
      a.click();

      status(
        '保存用画像を生成しました。長押し保存も可能です。'
      );
    }

  }, type, 0.94);
}

$('save').onclick = () => exportImage('image/png');

$('jpeg').onclick = () => exportImage('image/jpeg');

$('share').onclick = () => exportImage('image/png', true);

$('undo').onclick = () => {
  if (cursor > 0) {
    s = JSON.parse(history[--cursor]);
    sync();
    persistHistory();
  }
};

$('redo').onclick = () => {
  if (cursor < history.length - 1) {
    s = JSON.parse(history[++cursor]);
    sync();
    persistHistory();
  }
};

function persistHistory() {
  try {
    localStorage.setItem(
      'cardcraft2',
      JSON.stringify(s)
    );
  } catch {}

  $('undo').disabled = cursor <= 0;
  $('redo').disabled = cursor >= history.length - 1;
}

$('reset').onclick = () => {
  if (confirm('編集内容を初期化しますか？')) {
    s = { ...defaults };
    sync();
    commit();
  }
};

$('json').onclick = () => {
  const u = URL.createObjectURL(
    new Blob(
      [JSON.stringify(s, null, 2)],
      { type: 'application/json' }
    )
  );

  const a = document.createElement('a');

  a.href = u;
  a.download = 'cardcraft.json';
  a.click();

  setTimeout(
    () => URL.revokeObjectURL(u),
    30000
  );
};

$('import').onchange = async e => {
  try {
    const f = e.target.files[0];

    if (!f || f.size > 7000000) {
      throw Error();
    }

    const v = JSON.parse(await f.text());

    if (
      !v ||
      typeof v !== 'object' ||
      Array.isArray(v)
    ) {
      throw Error();
    }

    s = valid(v);

    sync();
    commit();

    status('設定を読み込みました。');

  } catch {
    status('設定ファイルを読み込めませんでした。');
  }
};

$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(
      [s.name, s.role, s.handle, '#CardCraft']
        .filter(Boolean)
        .join('\n')
    );

    status('コピーしました。');

  } catch {
    status('コピーできませんでした。');
  }
};

$('ai').onclick = async () => {
  if (!$('memo').value.trim()) {
    status('メモを入力してください。');
    return;
  }

  $('ai').disabled = true;

  status('AI生成中…');

  try {
    const res = await fetch('/api/generate-card', {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json'
      },

      body: JSON.stringify({
        memo: $('memo').value,
        styleNote: $('styleNote').value,
        tone: $('tone').value
      })
    });

    const d = await res.json();

    if (!res.ok) {
      throw Error(d.error || '生成失敗');
    }

    s = valid({
      ...s,
      ...d,
      tags: Array.isArray(d.tags)
        ? d.tags.join(', ')
        : s.tags,
      accent: ''
    });

    sync();
    commit();

    status('AI生成が完了しました。');

  } catch (e) {
    status(e.message);

  } finally {
    $('ai').disabled = false;
  }
};

sync();
commit();

let drag = null;

c.addEventListener('pointerdown', e => {
  if (!hit) return;

  const b = c.getBoundingClientRect();

  const x = (e.clientX - b.left) *
    hit.W / b.width;

  const y = (e.clientY - b.top) *
    hit.H / b.height;

  const photo = Math.hypot(
    x - hit.ax,
    y - hit.ay
  ) < hit.ar;

  drag = {
    x: e.clientX,
    y: e.clientY,
    k: photo ? 'avatar' : 'offset',
    b
  };

  drag.ox = s[drag.k + 'X'];
  drag.oy = s[drag.k + 'Y'];

  c.setPointerCapture(e.pointerId);
});

c.addEventListener('pointermove', e => {
  if (!drag) return;

  for (const [axis, d, dim] of [
    ['X', e.clientX - drag.x, drag.b.width],
    ['Y', e.clientY - drag.y, drag.b.height]
  ]) {
    s[drag.k + axis] = Math.round(
      Math.max(
        -30,
        Math.min(
          30,
          drag['o' + axis.toLowerCase()] +
            d / dim * 100
        )
      )
    );
  }

  sync();
});

for (const ev of ['pointerup', 'pointercancel']) {
  c.addEventListener(ev, () => {
    if (drag) {
      drag = null;
      commit();
    }
  });
}

const gallery = document.createElement('div');

gallery.className = 'gallery';

for (const [k, [bg, fg, ac]] of Object.entries(themes)) {
  const b = document.createElement('button');

  b.type = 'button';
  b.style.background = bg;
  b.style.color = fg;
  b.style.borderColor = ac;
  b.textContent = k.toUpperCase();

  b.onclick = () => {
    s.theme = k;
    s.accent = '';
    s.secondary = '';

    sync();
    commit();
  };

  gallery.append(b);
}

$('design').prepend(gallery);
