
"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const canvas = $("canvas");
  const ctx = canvas.getContext("2d");

  const STORAGE = "cardcraft-studio-v4";

  const themes = {
    editorial: ["#eee9dc","#252821","#8b5037"],
    noir: ["#17171b","#f5f0e6","#a9a2ba"],
    neon: ["#101b30","#e9faff","#42e5d5"],
    zen: ["#263b30","#f1ead6","#c7a66a"],
    aurora: ["#152c42","#f1f7ff","#a8d9ba"],
    gold: ["#211c18","#fff0d0","#d3aa62"],
    pop: ["#f5c7a8","#34264c","#a53566"],
    mono: ["#f2f2f2","#171717","#555555"],
    indigo: ["#191943","#ffffff","#a5b4fc"],
    tokyo: ["#32143e","#ffffff","#f9a8d4"],
    bauhaus: ["#f4e9d3","#171717","#c23b22"],
    cyber: ["#071b20","#e1ffff","#36d9c4"],
    ocean: ["#153650","#f4fbff","#79c8ef"],
    rose: ["#f4e1e4","#482534","#a54d68"],
    forest: ["#172b20","#f3f0d9","#b9ce86"],
    sand: ["#e9d6b8","#382b20","#87512c"],
    lavender: ["#e6e1f5","#302448","#7855b5"],
    ink: ["#10243b","#f0f5ff","#e6a75c"],
    sunset: ["#54233a","#fff1d9","#ffad78"],
    mint: ["#d9eee5","#173a30","#267d66"]
  };

  const sizes = {
    "16:9": [1600,900],
    "3:1": [1800,600],
    "9:16": [1080,1920],
    "1:1": [1080,1080],
    "4:5": [1080,1350]
  };

  const defaults = {
    name: "YOUR NAME",
    badge: "PERSONAL IDENTITY",
    role: "自分だけの世界観を、一枚に。",
    quote: "",
    bio: "ここに自己紹介を入力してください。",
    tags: "趣味, 交流, 日常",
    handle: "",
    subInfo: "",
    symbol: "✦",
    theme: "editorial",
    layout: "split",
    ratio: "16:9",
    font: "sans",
    deco: "lines",
    texture: "grain",
    accent: "",
    secondary: "",
    size: 100,
    offsetX: 0,
    offsetY: 0,
    avatarX: 0,
    avatarY: 0,
    avatarSize: 100,
    backgroundOpacity: 35,
    photoData: "",
    backgroundData: "",
    showStats: false,
    stat1Label: "STYLE",
    stat1Val: 85,
    stat2Label: "ENERGY",
    stat2Val: 90,
    stat3Label: "FOCUS",
    stat3Val: 80
  };

  const options = {
    theme: Object.keys(themes),
    layout: ["split","center","poster","side"],
    ratio: Object.keys(sizes),
    font: ["sans","serif","display"],
    deco: ["lines","grid","dots","none"],
    texture: ["grain","none"]
  };

  const labels = {
    split: "エディトリアル",
    center: "中央シンメトリー",
    poster: "タイポグラフィ",
    side: "サイドパネル",
    sans: "モダンゴシック",
    serif: "明朝・クラシック",
    display: "極太ディスプレイ",
    lines: "幾何学ライン",
    grid: "グリッド",
    dots: "ドット",
    none: "なし",
    grain: "フィルム粒子"
  };

  const bounds = {
    size: [70,130],
    avatarSize: [50,150],
    offsetX: [-30,30],
    offsetY: [-30,30],
    avatarX: [-30,30],
    avatarY: [-30,30]
  };

  const clamp = (n,min,max) =>
    Math.min(max,Math.max(min,n));

  function validate(raw) {
    const out = { ...defaults };

    if (!raw || typeof raw !== "object") return out;

    for (const key of Object.keys(defaults)) {
      const value = raw[key];

      if (typeof defaults[key] === "string") {
        if (typeof value !== "string") continue;

        const image = /Data$/.test(key);

        out[key] = value.slice(
          0, image ? 3000000 : 500
        );

        if (
          image &&
          !/^data:image\/(jpeg|png|webp);base64,/i.test(out[key])
        ) {
          out[key] = "";
        }
      }

      if (typeof defaults[key] === "number") {
        if (value === null || value === "") continue;
        const n = Number(value);

        if (Number.isFinite(n)) {
          const [min,max] = bounds[key] || [0,100];
          out[key] = clamp(n,min,max);
        }
      }

      if (
        typeof defaults[key] === "boolean" &&
        typeof value === "boolean"
      ) {
        out[key] = value;
      }
    }

    for (const key of Object.keys(options)) {
      if (!options[key].includes(out[key])) {
        out[key] = defaults[key];
      }
    }

    for (const key of ["accent","secondary"]) {
      if (!/^#[0-9a-f]{6}$/i.test(out[key])) {
        out[key] = "";
      }
    }

    return out;
  }

  let state = { ...defaults };

  try {
    state = validate(
      JSON.parse(localStorage.getItem(STORAGE) || "{}")
    );
  } catch {}

  let history = [];
  let cursor = -1;
  let renderPending = false;
  let saveTimer;
  let imageCache = new Map();
  let exportURL = "";
  let exportRevision = 0;
  let drag = null;
  let avatarHit = null;

  function status(message,error = false) {
    $("status").textContent = message;
    $("status").classList.toggle("error",error);
  }

  function persist() {
    clearTimeout(saveTimer);

    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE,JSON.stringify(state));
      } catch {
        status(
          "端末の保存容量が不足しています。プロジェクト保存をご利用ください。",
          true
        );
      }
    },300);
  }

  function historyButtons() {
    $("undo").disabled = cursor <= 0;
    $("redo").disabled = cursor >= history.length - 1;
  }

  function commit() {
    state = validate(state);
    const snapshot = JSON.stringify(state);

    if (history[cursor] !== snapshot) {
      history = history.slice(0,cursor + 1);
      history.push(snapshot);

      // 大きな画像を含む場合のメモリ使用量を制限
      while (
        history.length > 25 ||
        (
          history.length > 2 &&
          history.reduce((n,s) => n + s.length,0) > 16000000
        )
      ) {
        history.shift();
      }

      cursor = history.length - 1;
    }

    historyButtons();
    persist();
  }

  function restore(index) {
    if (index < 0 || index >= history.length) return;

    cursor = index;
    state = validate(JSON.parse(history[cursor]));
    sync();
    persist();
    historyButtons();
  }

  function control(parent,key,label,type,values) {
    const wrapper = document.createElement("div");
    wrapper.className = "field";

    const l = document.createElement("label");
    l.htmlFor = `field-${key}`;
    l.textContent = label;

    const element = document.createElement(
      type === "textarea" ? "textarea" :
      type === "select" ? "select" : "input"
    );

    element.id = `field-${key}`;
    element.dataset.key = key;

    if (type === "select") {
      for (const value of values) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = labels[value] || value;
        element.append(option);
      }
    } else if (type !== "textarea") {
      element.type = type;
    }

    if (type === "range" || type === "number") {
      const [min,max] = bounds[key] || [0,100];
      element.min = min;
      element.max = max;
      element.step = 1;
    }

    if (type === "text" || type === "textarea") {
      element.maxLength = key === "bio" ? 500 : 150;
    }

    element.addEventListener("input",() => {
      state[key] =
        type === "checkbox" ? element.checked :
        type === "range" || type === "number"
          ? Number(element.value)
          : element.value;

      scheduleRender();
      persist();
    });

    element.addEventListener("change",() => {
      commit();
      sync();
    });

    wrapper.append(l,element);
    $(parent).append(wrapper);
  }

  const profileFields = {
    name: "名前・タイトル",
    badge: "バッジ",
    role: "肩書き・キャッチコピー",
    quote: "モットー",
    bio: "自己紹介",
    tags: "タグ（カンマ区切り）",
    handle: "SNS ID",
    subInfo: "補足・URL",
    symbol: "アイコン文字"
  };

  for (const [key,label] of Object.entries(profileFields)) {
    control(
      "fields",key,label,
      key === "bio" ? "textarea" : "text"
    );
  }

  control("fields","showStats","演出用ステータス表示","checkbox");

  for (let i = 1; i <= 3; i++) {
    control("fields",`stat${i}Label`,`指標 ${i}`,"text");
    control("fields",`stat${i}Val`,`指標 ${i} の数値`,"number");
  }

  const designLabels = {
    theme: "テーマ",
    layout: "レイアウト",
    ratio: "画像比率",
    font: "書体",
    deco: "背景装飾",
    texture: "質感"
  };

  for (const [key,label] of Object.entries(designLabels)) {
    control("design",key,label,"select",options[key]);
  }

  control("design","accent","メインアクセント","color");
  control("design","secondary","サブアクセント","color");
  control("design","size","文字サイズ","range");
  control("design","offsetX","文字の横位置","range");
  control("design","offsetY","文字の縦位置","range");

  control("imageControls","avatarSize","写真サイズ","range");
  control("imageControls","avatarX","写真の横位置","range");
  control("imageControls","avatarY","写真の縦位置","range");
  control("imageControls","backgroundOpacity","背景画像の濃さ","range");

  for (const [key,[bg,fg,accent]] of Object.entries(themes)) {
    const button = document.createElement("button");

    button.type = "button";
    button.dataset.theme = key;
    button.style.background = bg;
    button.style.color = fg;
    button.style.borderColor = accent;
    button.textContent = key.toUpperCase();

    button.onclick = () => {
      state.theme = key;
      state.accent = "";
      state.secondary = "";
      sync();
      commit();
    };

    $("gallery").append(button);
  }

  function sync() {
    const palette = themes[state.theme];

    document.querySelectorAll("[data-key]").forEach(element => {
      const key = element.dataset.key;

      if (element.type === "checkbox") {
        element.checked = state[key];
      } else {
        element.value =
          key === "accent" || key === "secondary"
            ? state[key] || palette[2]
            : state[key];
      }
    });

    document.querySelectorAll("[data-theme]").forEach(button => {
      button.classList.toggle(
        "selected",
        button.dataset.theme === state.theme
      );
    });

    scheduleRender();
  }

  function scheduleRender() {
    if (renderPending) return;

    renderPending = true;

    requestAnimationFrame(() => {
      renderPending = false;

      try {
        render();
      } catch (error) {
        status(`描画エラー: ${error.message}`,true);
      }
    });
  }

  function rgba(hex,alpha) {
    const n = parseInt(hex.slice(1),16);

    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${alpha})`;
  }

  function fontFamily() {
    if (state.font === "serif") {
      return '"Shippori Mincho",serif';
    }

    if (state.font === "display") {
      return '"Dela Gothic One","Noto Sans JP",sans-serif';
    }

    return 'Inter,"Noto Sans JP",sans-serif';
  }

  function font(size,weight = 500) {
    ctx.font = `${weight} ${Math.max(8,size)}px ${fontFamily()}`;
  }

  function roundRect(x,y,w,h,r) {
    if (w <= 0 || h <= 0) return;

    r = Math.min(r,w/2,h/2);

    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath();
  }

  function wrapText(value,maxWidth) {
    const lines = [];

    for (const paragraph of String(value || "").split("\n")) {
      let line = "";

      for (const char of Array.from(paragraph)) {
        if (
          line &&
          ctx.measureText(line + char).width > maxWidth
        ) {
          lines.push(line);
          line = char;
        } else {
          line += char;
        }
      }

      lines.push(line);
    }

    return lines;
  }

  function ellipsis(value,maxWidth) {
    let chars = Array.from(value);

    while (
      chars.length &&
      ctx.measureText(chars.join("") + "…").width > maxWidth
    ) {
      chars.pop();
    }

    return chars.join("") + "…";
  }

  function textBlock(value,x,y,w,h,size,color,weight = 500,align = "left") {
    if (!value || w <= 0 || h <= 0) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x,y,w,h);
    ctx.clip();

    let current = size;
    let lines = [];
    let lineHeight;

    while (current >= 9) {
      font(current,weight);
      lines = wrapText(value,w);
      lineHeight = current * 1.35;

      if (lines.length * lineHeight <= h) break;
      current -= 1;
    }

    font(Math.max(9,current),weight);

    lineHeight = Math.max(9,current) * 1.35;

    const maxLines = Math.max(
      1,Math.floor(h/lineHeight)
    );

    if (lines.length > maxLines) {
      lines = lines.slice(0,maxLines);
      lines[maxLines-1] = ellipsis(lines[maxLines-1],w);
    }

    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "top";

    const tx = align === "center" ? x+w/2 : x;

    lines.forEach((line,i) => {
      ctx.fillText(line,tx,y+i*lineHeight,w);
    });

    ctx.restore();
  }

  function getImage(data) {
    if (!data) return null;

    if (imageCache.has(data)) {
      return imageCache.get(data);
    }

    if (imageCache.size >= 4) imageCache.clear();

    const image = new Image();

    image.onload = scheduleRender;
    image.onerror = () => {
      status("画像を読み込めませんでした。",true);
    };

    image.src = data;
    imageCache.set(data,image);

    return image;
  }

  function ready(image) {
    return image && image.complete && image.naturalWidth > 0;
  }

  function cover(image,x,y,w,h) {
    if (!ready(image)) return;

    const scale = Math.max(
      w/image.naturalWidth,
      h/image.naturalHeight
    );

    const sw = w/scale;
    const sh = h/scale;

    ctx.drawImage(
      image,
      (image.naturalWidth-sw)/2,
      (image.naturalHeight-sh)/2,
      sw,sh,x,y,w,h
    );
  }

  const grain = document.createElement("canvas");
  grain.width = grain.height = 128;

  const gc = grain.getContext("2d");
  let seed = 731;

  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed/2147483647;
  }

  for (let i = 0; i < 2500; i++) {
    gc.fillStyle = i%2 ? "#ffffff18" : "#00000015";
    gc.fillRect(random()*128,random()*128,1,1);
  }

  function drawAvatar(cx,cy,r,fg,accent) {
    ctx.save();

    ctx.beginPath();
    ctx.arc(cx,cy,r,0,Math.PI*2);
    ctx.clip();

    ctx.fillStyle = accent;
    ctx.fillRect(cx-r,cy-r,r*2,r*2);

    const photo = getImage(state.photoData);

    if (ready(photo)) {
      cover(photo,cx-r,cy-r,r*2,r*2);
    } else {
      ctx.fillStyle = fg;
      font(r*.8,800);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      ctx.fillText(
        state.symbol || "✦",
        cx,cy,r*1.6
      );
    }

    ctx.restore();

    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(2,r*.035);

    ctx.beginPath();
    ctx.arc(cx,cy,r+5,0,Math.PI*2);
    ctx.stroke();

    avatarHit = { x:cx,y:cy,r };
  }

  function decoration(w,h,accent) {
    const unit = Math.min(w,h);

    ctx.save();
    ctx.strokeStyle = rgba(accent,.20);
    ctx.fillStyle = rgba(accent,.15);
    ctx.lineWidth = Math.max(1,unit*.0015);

    if (state.deco === "lines") {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(w*.62+i*unit*.06,0);
        ctx.lineTo(w*.22+i*unit*.06,h);
        ctx.stroke();
      }
    }

    if (state.deco === "grid") {
      const step = unit*.075;

      for (let x = 0; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x,0);
        ctx.lineTo(x,h);
        ctx.stroke();
      }

      for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0,y);
        ctx.lineTo(w,y);
        ctx.stroke();
      }
    }

    if (state.deco === "dots") {
      const step = unit*.05;

      for (let x = step; x < w; x += step) {
        for (let y = step; y < h; y += step) {
          ctx.beginPath();
          ctx.arc(x,y,unit*.0018,0,Math.PI*2);
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  function render() {
    const [w,h] = sizes[state.ratio];

    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const [bg,fg,themeAccent] = themes[state.theme];
    const accent = state.accent || themeAccent;
    const secondary = state.secondary || themeAccent;
    const u = Math.min(w,h);
    const pad = u*.075;
    const scale = state.size/100;

    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = bg;
    ctx.fillRect(0,0,w,h);

    const background = getImage(state.backgroundData);

    if (ready(background)) {
      ctx.save();
      ctx.globalAlpha = state.backgroundOpacity/100;
      cover(background,0,0,w,h);
      ctx.restore();
    }

    const gradient = ctx.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,rgba(accent,.04));
    gradient.addColorStop(1,rgba(secondary,.16));

    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,w,h);

    decoration(w,h,accent);

    if (state.texture === "grain") {
      ctx.fillStyle = ctx.createPattern(grain,"repeat");
      ctx.fillRect(0,0,w,h);
    }

    ctx.strokeStyle = rgba(accent,.45);
    ctx.lineWidth = Math.max(1,u*.0015);

    roundRect(
      pad*.45,pad*.45,
      w-pad*.9,h-pad*.9,u*.012
    );

    ctx.stroke();

    const vertical = h > w;
    const wide = w/h > 2.4;

    let tx,ty,tw,th,ax,ay,r;
    let align = "left";

    if (state.layout === "center") {
      align = "center";
      r = u*.115;
      ax = w/2;
      ay = h*.22;
      tx = pad*1.3;
      ty = h*.38;
      tw = w-tx*2;
      th = h*.48;

    } else if (state.layout === "poster") {
      r = u*.095;
      ax = w-pad-r;
      ay = pad+r;
      tx = pad;
      ty = vertical ? h*.26 : h*.18;
      tw = vertical ? w-pad*2 : w*.66;
      th = h-ty-pad*1.8;

    } else if (state.layout === "side") {
      r = u*.13;

      ctx.fillStyle = rgba(accent,.12);

      if (vertical) {
        ctx.fillRect(0,0,w,h*.32);
        ax = w/2;
        ay = h*.16;
        tx = pad;
        ty = h*.37;
        tw = w-pad*2;
        th = h*.48;
      } else {
        ctx.fillRect(0,0,w*.33,h);
        ax = w*.165;
        ay = h*.47;
        tx = w*.39;
        ty = h*.15;
        tw = w*.54;
        th = h*.70;
      }

    } else {
      r = u*.15;

      if (vertical) {
        ax = w/2;
        ay = h*.18;
        tx = pad;
        ty = h*.34;
        tw = w-pad*2;
        th = h*.52;
      } else {
        ax = w*.18;
        ay = h*.45;
        tx = w*.34;
        ty = h*.14;
        tw = w*.59;
        th = h*.72;
      }
    }

    if (wide) {
      r = Math.min(r,h*.19);
    }

    ax += state.avatarX*w/100;
    ay += state.avatarY*h/100;
    r *= state.avatarSize/100;

    r = Math.min(r,u*.23);

    ax = clamp(ax,r+pad*.5,w-r-pad*.5);
    ay = clamp(ay,r+pad*.5,h-r-pad*.5);

    drawAvatar(ax,ay,r,fg,accent);

    tx = clamp(tx+state.offsetX*w/100,pad*.5,w-pad-tw);
    ty = clamp(ty+state.offsetY*h/100,pad*.5,h-pad-th);

    tw = Math.min(tw,w-tx-pad*.5);
    th = Math.min(th,h-ty-pad*.5);

    ctx.save();
    ctx.beginPath();
    ctx.rect(tx,ty,tw,th);
    ctx.clip();

    let y = ty;

    function block(value,fraction,size,color,weight) {
      if (!value) return;

      const height = th*fraction;

      textBlock(
        value,tx,y,tw,height,
        u*size*scale,color,weight,align
      );

      y += height;
    }

    block(state.badge,.10,.022,accent,700);
    block(state.name || "YOUR NAME",.25,.078,fg,900);
    block(state.role,.13,.033,fg,700);
    block(state.quote,.11,.025,secondary,600);

    if (state.bio) {
      block(
        state.bio,
        state.showStats ? .18 : .27,
        .026,fg,500
      );
    }

    const tags = state.tags
      .split(/[,、]/)
      .map(t => t.trim())
      .filter(Boolean)
      .slice(0,4)
      .map(t => `#${t}`)
      .join("   ");

    block(tags,.10,.021,accent,700);

    if (state.showStats) {
      const stats = [1,2,3];
      const gap = tw*.035;
      const sw = (tw-gap*2)/3;
      const barH = u*.009;

      stats.forEach((i,index) => {
        const x = tx+index*(sw+gap);
        const value = clamp(
          Number(state[`stat${i}Val`]) || 0,0,100
        );

        textBlock(
          `${state[`stat${i}Label`]} ${value}`,
          x,y,sw,u*.04,
          u*.017,fg,700
        );

        ctx.fillStyle = rgba(accent,.20);
        ctx.fillRect(x,y+u*.04,sw,barH);

        ctx.fillStyle = accent;
        ctx.fillRect(x,y+u*.04,sw*value/100,barH);
      });
    }

    ctx.restore();

    const contact = [state.handle,state.subInfo]
      .filter(Boolean)
      .join(" / ");

    textBlock(
      contact,pad,h-pad*1.15,
      w-pad*2,u*.05,u*.021,fg,600
    );

    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = rgba(fg,.45);
    font(u*.012,600);

    ctx.fillText(
      "CARDCRAFT / IDENTITY STUDIO",
      w-pad*.65,h-pad*.50
    );
  }

  async function prepareRender() {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise(resolve => setTimeout(resolve,2500))
      ]);
    }

    const images = [
      getImage(state.photoData),
      getImage(state.backgroundData)
    ].filter(Boolean);

    await Promise.all(images.map(image => {
      if (image.decode) {
        return image.decode().catch(() => {});
      }

      return Promise.resolve();
    }));

    render();
  }

  async function loadPhoto(file,key) {
    if (!file) return;

    if (file.size > 25*1024*1024) {
      status("画像は25MB以下にしてください。",true);
      return;
    }

    const url = URL.createObjectURL(file);

    try {
      const image = new Image();

      await new Promise((resolve,reject) => {
        image.onload = resolve;
        image.onerror = reject;
        image.src = url;
      });

      const max = key === "photoData" ? 1000 : 1600;

      const scale = Math.min(
        1,max/Math.max(image.width,image.height)
      );

      const temp = document.createElement("canvas");

      temp.width = Math.max(1,Math.round(image.width*scale));
      temp.height = Math.max(1,Math.round(image.height*scale));

      const tc = temp.getContext("2d");

      tc.fillStyle = "#ffffff";
      tc.fillRect(0,0,temp.width,temp.height);
      tc.drawImage(image,0,0,temp.width,temp.height);

      state[key] = temp.toDataURL("image/jpeg",.86);

      sync();
      commit();
      status("画像を反映しました。");

    } catch {
      status(
        "画像を読み込めません。JPEGまたはPNGをお試しください。",
        true
      );
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  $("photo").onchange = e =>
    loadPhoto(e.target.files[0],"photoData");

  $("background").onchange = e =>
    loadPhoto(e.target.files[0],"backgroundData");

  $("clearPhoto").onclick = () => {
    state.photoData = "";
    $("photo").value = "";
    sync();
    commit();
  };

  $("clearBackground").onclick = () => {
    state.backgroundData = "";
    $("background").value = "";
    sync();
    commit();
  };

  async function requestJSON(url,config = {},timeout = 50000) {
    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),timeout
    );

    try {
      const response = await fetch(url,{
        ...config,
        signal: controller.signal
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error || `通信エラー HTTP ${response.status}`
        );
      }

      if (!data || typeof data !== "object") {
        throw new Error(
          "サーバーから正常なJSONが返されませんでした。"
        );
      }

      return data;

    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error(
          "通信がタイムアウトしました。再度お試しください。"
        );
      }

      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  $("generate").onclick = async () => {
    const memo = $("memo").value.trim();

    if (!memo) {
      status("プロフィールメモを入力してください。",true);
      return;
    }

    const button = $("generate");
    button.disabled = true;
    button.textContent = "AIがデザインを設計中…";

    status("AIに接続しています。しばらくお待ちください。");

    try {
      const data = await requestJSON("/api/generate-card",{
        method: "POST",
        headers: {
          "Content-Type":"application/json"
        },
        body: JSON.stringify({
          memo,
          styleNote: $("styleNote").value.trim(),
          tone: $("tone").value
        })
      });

      if (typeof data.name !== "string" || !data.name.trim()) {
        throw new Error("AI生成結果に名前が含まれていません。");
      }

      const next = { ...state };

      for (const key of [
        "name","badge","role","quote","bio","handle","subInfo",
        "theme","layout","font","deco","texture","accent","secondary"
      ]) {
        if (typeof data[key] === "string") {
          next[key] = data[key];
        }
      }

      if (Array.isArray(data.tags)) {
        next.tags = data.tags.join(", ");
      }

      if (data.avatarSymbol) {
        next.symbol = data.avatarSymbol;
      }

      if (Array.isArray(data.stats)) {
        data.stats.slice(0,3).forEach((stat,i) => {
          next[`stat${i+1}Label`] = stat.label;
          next[`stat${i+1}Val`] = stat.value;
        });
      }

      next.offsetX = 0;
      next.offsetY = 0;
      next.avatarX = 0;
      next.avatarY = 0;

      state = validate(next);

      sync();
      commit();

      status(
        `AI生成完了 / ${data.model || "Gemini"}`
      );

    } catch (error) {
      status(
        `AI生成エラー：${error.message}`,
        true
      );
    } finally {
      button.disabled = false;
      button.textContent = "AIでカードをデザイン";
    }
  };

  $("diagnose").onclick = async () => {
    const button = $("diagnose");

    button.disabled = true;
    status("API接続を診断しています…");

    try {
      const data = await requestJSON(
        "/api/diagnostics",{},25000
      );

      status(
        "AI接続成功：" +
        (data.availableModels || []).join(" / ")
      );
    } catch (error) {
      status(`診断結果：${error.message}`,true);
    } finally {
      button.disabled = false;
    }
  };

  function download(blob,name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = name;

    document.body.append(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url),60000);
  }

  function canvasBlob(type) {
    return new Promise((resolve,reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error("画像の生成に失敗しました。"));
      },type,.95);
    });
  }

  async function exportImage(type = "image/png") {
    const revision = ++exportRevision;

    try {
      await prepareRender();

      const blob = await canvasBlob(type);

      if (revision !== exportRevision) return;

      if (exportURL) URL.revokeObjectURL(exportURL);

      exportURL = URL.createObjectURL(blob);

      const image = $("exportImage");

      image.src = exportURL;
      image.classList.add("visible");

      const ext = type === "image/jpeg" ? "jpg" : "png";

      download(blob,`cardcraft-${Date.now()}.${ext}`);

      status(
        "画像を書き出しました。保存されない場合は表示画像を長押ししてください。"
      );

    } catch (error) {
      status(`保存エラー：${error.message}`,true);
    }
  }

  $("saveTop").onclick = () => exportImage();
  $("png").onclick = () => exportImage();
  $("jpeg").onclick = () => exportImage("image/jpeg");

  $("share").onclick = async () => {
    try {
      render();

      const blob = await canvasBlob("image/png");
      const file = new File(
        [blob],"cardcraft.png",{ type:"image/png" }
      );

      if (
        navigator.share &&
        navigator.canShare?.({ files:[file] })
      ) {
        await navigator.share({
          files:[file],
          title:"CardCraft Studio"
        });

        status("共有処理が完了しました。");
      } else {
        await exportImage();
      }

    } catch (error) {
      if (error.name !== "AbortError") {
        status(
          "画像共有を利用できません。PNG保存をお試しください。",
          true
        );
      }
    }
  };

  $("copyText").onclick = async () => {
    const value = [
      state.name,
      state.role,
      state.bio,
      state.handle,
      "#CardCraft"
    ].filter(Boolean).join("\n");

    try {
      await navigator.clipboard.writeText(value);
      status("SNS投稿文をコピーしました。");
    } catch {
      const area = document.createElement("textarea");

      area.value = value;
      area.readOnly = true;

      $("copyText").after(area);
      area.focus();
      area.select();

      status("表示された投稿文を手動でコピーしてください。");
    }
  };

  $("exportJson").onclick = () => {
    const blob = new Blob([
      JSON.stringify({
        version:4,
        state
      },null,2)
    ],{ type:"application/json" });

    download(blob,"cardcraft-project.json");
    status("プロジェクトを書き出しました。");
  };

  $("importJson").onchange = async e => {
    const file = e.target.files[0];

    if (!file) return;

    try {
      if (file.size > 7000000) {
        throw new Error("ファイル容量が大きすぎます。");
      }

      const data = JSON.parse(await file.text());

      if (
        data.version !== 4 ||
        !data.state ||
        typeof data.state !== "object"
      ) {
        throw new Error("対応していないプロジェクト形式です。");
      }

      state = validate(data.state);

      sync();
      commit();

      status("プロジェクトを読み込みました。");

    } catch (error) {
      status(`読み込みエラー：${error.message}`,true);
    } finally {
      e.target.value = "";
    }
  };

  $("undo").onclick = () => restore(cursor-1);
  $("redo").onclick = () => restore(cursor+1);

  $("reset").onclick = () => {
    if (!confirm("カードを初期状態に戻しますか？")) return;

    state = { ...defaults };

    sync();
    commit();

    status("初期状態に戻しました。");
  };

  function point(event) {
    const rect = canvas.getBoundingClientRect();

    return {
      x:(event.clientX-rect.left)*canvas.width/rect.width,
      y:(event.clientY-rect.top)*canvas.height/rect.height
    };
  }

  canvas.addEventListener("pointerdown",event => {
    if (drag) return;

    const p = point(event);

    const isAvatar = avatarHit &&
      Math.hypot(
        p.x-avatarHit.x,
        p.y-avatarHit.y
      ) <= avatarHit.r;

    drag = {
      id:event.pointerId,
      x:p.x,
      y:p.y,
      avatar:isAvatar,
      startX:isAvatar ? state.avatarX : state.offsetX,
      startY:isAvatar ? state.avatarY : state.offsetY
    };

    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener("pointermove",event => {
    if (!drag || drag.id !== event.pointerId) return;

    const p = point(event);

    const dx = (p.x-drag.x)/canvas.width*100;
    const dy = (p.y-drag.y)/canvas.height*100;

    const kx = drag.avatar ? "avatarX" : "offsetX";
    const ky = drag.avatar ? "avatarY" : "offsetY";

    state[kx] = clamp(drag.startX+dx,-30,30);
    state[ky] = clamp(drag.startY+dy,-30,30);

    scheduleRender();
  });

  for (const event of [
    "pointerup","pointercancel","lostpointercapture"
  ]) {
    canvas.addEventListener(event,e => {
      if (!drag || drag.id !== e.pointerId) return;

      drag = null;
      sync();
      commit();
    });
  }

  sync();
  commit();

  if (document.fonts?.ready) {
    document.fonts.ready.then(scheduleRender);
  }
})();
