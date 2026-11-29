// Legend of Grimrock — «Каноничный экран исследователя горы Гримрок».
// Всё своё, по мотивам сеточного данжен-кроулера от первого лица:
//  · баннер на главной — укреплённые каменные ворота с 6-прутьевой 3D-порткулисой, светящейся руной на замковом
//    камне, 7 факелами прогресса и ступенчатым силуэтом; на hover решётка поднимается, руна вспыхивает, 3D-коридор;
//  · заставка — плавный подъём решётки над входом в 3D-коридор, 3 шага к глухой стене с названием, спуск плиты в пол;
//  · страница игры — цельный экран данжен-кроулера Legend of Grimrock:
//    верхняя каменная балка (потайная кнопка-кирпич, золотой заголовок, 7 горящих факелов, счётчик 7/7),
//    слева — главное окно обзора комнаты от первого лица (3D-альков, поднятая порткулиса, парные факелы, табличка),
//    справа — единая тактическая колонка HUD Grimrock (клетчатая пергаментная автокарта с красной стрелкой,
//    6-кнопочный железный компас шагов, интерактивная матрица 3×3 «Руны света» с активной руной, 2×2 слоты отряда),
//    внизу — просторная кованая полка-хранилище всех 7 трофейных камер (4 + 3) с полными названиями и печатями.
(() => {
  "use strict";

  const ID = "legend-of-grimrock";
  const HOLD = { direct: 900, repeat: 480, handoff: 360, first: 760 };

  const P = 900;
  const CW = 1400;
  const CH = 1000;
  const T = 900;
  const Z0 = 600;
  const TORCHES = [0, 2];
  const END_K = 4;
  const LIT = { floor: 0.64, ceil: 0.52, wall: 0.68, end: 0.56 };

  const PAD_ICON = {
    tl: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M11 12V7a3 3 0 0 0-3-3H4M6.5 1.8L3.6 4l2.9 2.4"/></svg>',
    up: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V3.5M4.5 6.8L8 3l3.5 3.8"/></svg>',
    tr: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 12V7a3 3 0 0 1 3-3h4M9.5 1.8L12.4 4L9.5 6.4"/></svg>',
    lt: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H3.5M6.8 4.5L3 8l3.8 3.5"/></svg>',
    dn: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v9.5M4.5 9.2L8 13l3.5-3.8"/></svg>',
    rt: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h9.5M9.2 4.5L13 8l-3.8 3.5"/></svg>',
  };

  const RUNE_PATHS = [
    "M8 20L14 6L20 20M10 15H18", // Fire
    "M7 11L14 6L21 11M7 17L14 12L21 17", // Air
    "M8 8H20L14 20Z", // Earth
    "M14 5V21M8 9L20 17M20 9L8 17", // Star / Keystone Light Rune
    "M14 5L20 13L14 21L8 13Z", // Concentration
    "M9 7V19M9 13H19M19 7V13", // Balance
    "M8 20L14 6L20 20M14 6V20", // Life
    "M8 7L20 19M20 7L8 19M14 5V9", // Death
    "M14 6L19 10L14 14L9 10ZM14 14V21", // Secret / Light
  ];

  const CHECK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8.4L6.6 11.8L13 4.6"/></svg>';
  const LOCK_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="6.5" rx="1"/><path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7"/></svg>';
  const SECRET_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v6M15 10v5M11 15v5"/></svg>';

  const warmed = new Set();
  function warm(urls) {
    for (const u of urls) {
      if (!u || warmed.has(u)) continue;
      warmed.add(u);
      const im = new Image();
      im.decoding = "sync";
      im.src = u;
      im.decode?.().catch(() => {});
    }
  }

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("lg-step") === "1";
      sessionStorage.setItem("lg-step", "1");
      return seen;
    } catch {
      return false;
    }
  }

  const rnd = (i, k) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  const ROMAN = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  function roman(n) {
    let v = Number(n);
    if (!Number.isFinite(v) || v <= 0 || v > 39) return String(n);
    let s = "";
    for (const [k, r] of ROMAN) while (v >= k) (s += r), (v -= k);
    return s;
  }

  const titleHtml = (cls = "") =>
    `<span class="lg-logo ${cls}" aria-hidden="true"><small>Legend of</small><b>Grimrock</b></span>`;

  const torchHtml = (assets, cls = "", style = "") =>
    `<i class="lg-torch ${cls}" style="${style}"><img class="lg-torch-sconce" src="${assets}sconce.webp" alt="" loading="eager" decoding="sync"><img class="lg-torch-flame" src="${assets}flame.webp" alt="" loading="eager" decoding="sync"><b class="lg-torch-glow"></b></i>`;

  function finale(vw, vh) {
    const s = Math.max(vw / CW, vh / CH) * 1.08;
    const delta = clamp(P * (1 - 1 / s), 60, P * 0.82);
    const sEnd = P / (P - delta);
    const fs2d = clamp(vw * 0.09, 54, 150);
    return { delta, sEnd, fs: fs2d / sEnd, y: ((0.47 - 0.5) * vh) / sEnd };
  }

  function hallHtml(assets, title) {
    const cells = END_K;
    const zEnd = Z0 - cells * T;
    const L = Z0 - zEnd;
    const zc = (Z0 + zEnd) / 2;
    const surf = (cls, b, w, h, tf, pos) =>
      `<i class="lg-pl ${cls}" style="--b:${b};width:${w}px;height:${h}px;background-position:${pos};transform:${tf}"></i>`;
    let html = "";
    html += surf("floor", LIT.floor, CW, L, `translate3d(0px, ${CH / 2}px, ${zc}px) rotateX(90deg) translate(-50%, -50%)`, "50% 100%");
    html += surf("ceil", LIT.ceil, CW, L, `translate3d(0px, ${-CH / 2}px, ${zc}px) rotateX(-90deg) translate(-50%, -50%)`, "50% 0");
    html += surf("wall l", LIT.wall, L, CH, `translate3d(${-CW / 2}px, 0px, ${zc}px) rotateY(90deg) translate(-50%, -50%)`, "0 50%");
    html += surf("wall r", LIT.wall, L, CH, `translate3d(${CW / 2}px, 0px, ${zc}px) rotateY(-90deg) translate(-50%, -50%)`, "100% 50%");
    TORCHES.forEach((k, n) => {
      if (k >= cells) return;
      const tz = k === 0 ? -185 : Z0 - (k + 0.5) * T;
      const d = (0.12 + n * 0.22).toFixed(2);
      for (const side of [-1, 1]) {
        html += `<i class="lg-glow wall" data-z="${tz}" style="--d:${d}s;transform:translate3d(${side * (CW / 2 - 3)}px, ${-CH * 0.12}px, ${tz}px) rotateY(${side * -90}deg) translate(-50%, -50%)"></i>`;
        html += `<i class="lg-glow floor" data-z="${tz}" style="--d:${d}s;transform:translate3d(${side * (CW / 2 - 150)}px, ${CH / 2 - 3}px, ${tz}px) rotateX(90deg) translate(-50%, -50%)"></i>`;
        const xOff = k === 0 ? CW / 2 - 86 : CW / 2 - 60;
        const tf = `translate3d(${side * xOff}px, ${CH * 0.04 + 151}px, ${tz}px) translate(-50%, -50%)`;
        html += torchHtml(assets, "lg-hall-torch", `--d:${d}s;transform:${tf}`).replace('class="lg-torch', `data-z="${tz}" class="lg-torch`);
      }
    });
    html += `<i class="lg-pl endwall" style="--b:${LIT.end};transform:translate3d(0px, 0px, ${zEnd}px) translate(-50%, -50%)"></i>`;
    html += `<i class="lg-endtitle" style="--fs:${title.fs.toFixed(2)}px;transform:translate3d(0px, ${title.y.toFixed(1)}px, ${zEnd + 4}px) translate(-50%, -50%)">${titleHtml()}</i>`;
    return `<div class="lg-hall"><div class="lg-world">${html}</div><i class="lg-hall-depth"></i></div><i class="lg-hall-fog"></i>`;
  }

  const stageHall = () => document.querySelector(`.stage-layer[data-game="${ID}"] .lg-st`);
  function resetHall(host) {
    if (!host) return;
    host.querySelector(".lg-world")?.style.removeProperty("transform");
    host.querySelector(".lg-hall-depth")?.style.removeProperty("opacity");
    host.querySelector(".lg-endtitle")?.style.removeProperty("opacity");
    for (const el of host.querySelectorAll("[data-z]")) el.style.removeProperty("opacity");
  }

  const wallHtml = (tile) =>
    `<div class="lg-wall" style="--tile:${tile.toFixed(1)}px"><i class="lg-wall-glow l"></i><i class="lg-wall-glow r"></i>${titleHtml("lg-wall-title")}<i class="lg-wall-edge"></i></div><div class="lg-dust">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(rnd(i, 1) * 100).toFixed(1)}%;--s:${(4 + rnd(i, 2) * 10).toFixed(1)}px;--dx:${((rnd(i, 3) - 0.5) * 160).toFixed(0)}px;--dy:${(-30 - rnd(i, 4) * 120).toFixed(0)}px;--t:${(0.7 + rnd(i, 5) * 0.8).toFixed(2)}s;--w:${(rnd(i, 6) * 0.35).toFixed(2)}s"></i>`).join("")}</div>`;

  function capHtml(seed) {
    let html = "";
    for (let i = 0; i < 8; i++) {
      const w = 1 + Math.round(rnd(seed + i, 1) * 2);
      const h = rnd(seed + i, 2) < 0.35 ? 0 : rnd(seed + i, 3) < 0.55 ? 9 : 15;
      html += `<i style="flex:${w};height:${h}px;background-position:${(rnd(seed + i, 4) * 100).toFixed(0)}% ${(rnd(seed + i, 5) * 100).toFixed(0)}%"></i>`;
    }
    return html;
  }

  // ---------- клетчатая пергаментная автокарта подземелья ----------
  function buildAutomap(items) {
    const W = 400;
    const H = 180;
    const G = 20;
    const total = items.length;

    const preset7 = [
      [3, 2], [7, 2], [11, 2], [15, 2],
      [16, 6], [11, 6], [6, 6],
    ];
    let cells = [];
    if (total === 0) {
      cells = [];
    } else if (total <= preset7.length) {
      cells = preset7.slice(0, total);
    } else {
      const cols = Math.ceil(total / 2);
      for (let i = 0; i < total; i++) {
        const row = i < cols ? 0 : 1;
        const cIdx = row === 0 ? i : total - 1 - i;
        const rowCols = row === 0 ? cols : total - cols;
        const gx = Math.round(2 + (cIdx + 0.5) * (15 / Math.max(1, rowCols)));
        const gy = row === 0 ? 2 : 6;
        cells.push([clamp(gx, 2, 17), gy]);
      }
    }

    const floorSet = new Set();
    const key = (x, y) => `${x},${y}`;
    const addCell = (x, y) => {
      if (x >= 1 && x <= 18 && y >= 1 && y <= 7) floorSet.add(key(x, y));
    };
    const carvePath = ([x0, y0], [x1, y1]) => {
      let x = x0;
      let y = y0;
      addCell(x, y);
      while (x !== x1) {
        x += x < x1 ? 1 : -1;
        addCell(x, y);
      }
      while (y !== y1) {
        y += y < y1 ? 1 : -1;
        addCell(x, y);
      }
    };

    addCell(1, 2);
    addCell(2, 2);

    if (cells.length) {
      carvePath([1, 2], cells[0]);
      for (let i = 0; i < cells.length; i++) {
        const [cx, cy] = cells[i];
        addCell(cx, cy);
        if (i === 0) {
          addCell(cx, cy - 1);
          addCell(cx, cy + 1);
        } else if (i % 2 === 1) {
          addCell(cx, cy + (cy < 4 ? 1 : -1));
        }
        if (i + 1 < cells.length) carvePath(cells[i], cells[i + 1]);
      }
      const last = cells[cells.length - 1];
      const secretX = clamp(last[0] - 2, 1, 18);
      carvePath(last, [secretX, last[1]]);
    } else {
      for (let x = 1; x <= 11; x++) addCell(x, 4);
      addCell(6, 3);
      addCell(6, 5);
    }

    let floorRects = "";
    let wallLines = "";
    for (const k of floorSet) {
      const [x, y] = k.split(",").map(Number);
      const px = x * G;
      const py = y * G;
      floorRects += `<rect x="${px}" y="${py}" width="${G}" height="${G}" fill="rgba(96,68,38,0.22)"/>`;
      if (!floorSet.has(key(x, y - 1))) wallLines += `M${px} ${py}H${px + G}`;
      if (!floorSet.has(key(x, y + 1))) wallLines += `M${px} ${py + G}H${px + G}`;
      if (!floorSet.has(key(x - 1, y))) wallLines += `M${px} ${py}V${py + G}`;
      if (!floorSet.has(key(x + 1, y))) wallLines += `M${px + G} ${py}V${py + G}`;
    }

    const routePath = cells.length > 1
      ? cells.map(([cx, cy], idx) => `${idx === 0 ? "M" : "L"}${cx * G + G / 2} ${cy * G + G / 2}`).join(" ")
      : "";

    const doorsSvg = cells.length >= 4
      ? `<g stroke="#3d2712" stroke-width="2" stroke-linecap="round">
           <line x1="${5 * G}" y1="${2 * G + 3}" x2="${5 * G}" y2="${3 * G - 3}"/>
           <line x1="${13 * G}" y1="${2 * G + 3}" x2="${13 * G}" y2="${3 * G - 3}"/>
           <line x1="${16 * G + 3}" y1="${4 * G}" x2="${17 * G - 3}" y2="${4 * G}"/>
         </g>`
      : "";

    const stairsSvg = `
      <g stroke="#3a2510" stroke-width="1.4" fill="none">
        <rect x="${1 * G + 3}" y="${2 * G + 3}" width="14" height="14" fill="rgba(75,50,24,0.18)"/>
        <line x1="${1 * G + 6}" y1="${2 * G + 4}" x2="${1 * G + 6}" y2="${2 * G + 16}"/>
        <line x1="${1 * G + 10}" y1="${2 * G + 4}" x2="${1 * G + 10}" y2="${2 * G + 16}"/>
        <line x1="${1 * G + 14}" y1="${2 * G + 4}" x2="${1 * G + 14}" y2="${2 * G + 16}"/>
      </g>`;

    const secretCoord = cells.length ? [clamp(cells[cells.length - 1][0] - 2, 1, 18), cells[cells.length - 1][1]] : [11, 4];
    const secretSvg = `
      <g>
        <rect x="${secretCoord[0] * G + 2}" y="${secretCoord[1] * G + 2}" width="16" height="16" fill="rgba(148,54,28,0.18)" stroke="#7a2c16" stroke-width="1.2" stroke-dasharray="2.5 2"/>
        <text x="${secretCoord[0] * G + 10}" y="${secretCoord[1] * G + 14}" text-anchor="middle" font-family="Cinzel, serif" font-size="11" font-weight="700" fill="#7a2c16">S</text>
      </g>`;

    const nodes = cells.map(([cx, cy], idx) => {
      const g = items[idx];
      const px = cx * G + G / 2;
      const py = cy * G + G / 2;
      return {
        idx,
        g,
        px,
        py,
        leftPct: ((px / W) * 100).toFixed(2),
        topPct: ((py / H) * 100).toFixed(2),
      };
    });

    const svg = `
      <svg class="lg-map-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="lg-grid" width="${G}" height="${G}" patternUnits="userSpaceOnUse">
            <path d="M ${G} 0 L 0 0 0 ${G}" fill="none" stroke="rgba(78,52,26,0.22)" stroke-width="0.9"/>
          </pattern>
        </defs>
        <rect width="${W}" height="${H}" fill="url(#lg-grid)"/>
        ${floorRects}
        ${routePath ? `<path d="${routePath}" fill="none" stroke="rgba(142,38,24,0.48)" stroke-width="1.8" stroke-dasharray="4 4"/>` : ""}
        <path d="${wallLines}" fill="none" stroke="#2c1d0f" stroke-width="2.6" stroke-linecap="square" stroke-linejoin="miter"/>
        ${doorsSvg}
        ${stairsSvg}
        ${secretSvg}
      </svg>`;

    return { svg, nodes };
  }

  // точное кадрирование ключевых объектов:
  // постеры (imageFit === "contain", напр. #7 Toorum's Quest II) — мягкий размытый фон + чёткий contain,
  // предметы на нижней каменной полке (#3 Orb, #4 Pie, #5 Dismantler) — фокус на нижнюю полку, #6 Scavenger — морда целиком!
  function mediaMode(g) {
    const u = g.image || "";
    if (g.imageFit === "contain") return "poster";
    if (/pie|dismantler|orb/i.test(u)) return "shelf";
    if (/beetle|scavenger/i.test(u)) return "low";
    return "cover";
  }

  GameThemes.register("legend-of-grimrock", {
    // ---------- главная: эталонные укреплённые ворота с 6-прутьевой 3D-порткулисой и светящейся руной ----------
    banner(b) {
      warm(["wall", "floor", "ceiling", "sconce", "flame", "panel", "portcullis_banner", "banner_arch"].map((n) => `${b.assets}${n}.webp`));
      const { done, total } = b.progress;
      const marks = Array.from({ length: total }, (_, i) => torchHtml(b.assets, i < done ? "on" : "", `--i:${i}`)).join("");
      b.el.innerHTML = `
        <span class="lg-ban">
          <span class="lg-ban-cap" aria-hidden="true">${capHtml(3)}</span>
          <span class="lg-ban-wall" aria-hidden="true"></span>
          <i class="lg-ban-pilaster l" aria-hidden="true"></i>
          <i class="lg-ban-pilaster r" aria-hidden="true"></i>
          <i class="lg-ban-sill" aria-hidden="true"></i>
          <span class="lg-ban-crown" aria-hidden="true">
            <img class="lg-ban-arch" src="${b.assets}banner_arch.webp" alt="" loading="eager" decoding="sync">
            <i class="lg-ban-rune"><svg viewBox="0 0 28 28"><path d="${RUNE_PATHS[3]}"/></svg></i>
          </span>
          <i class="lg-ban-jamb" aria-hidden="true"></i>
          <span class="lg-ban-door" aria-hidden="true">
            <span class="lg-ban-view">${b.art.hero('alt="" loading="eager" decoding="sync"')}</span>
            <i class="lg-ban-depth"></i>
            <span class="lg-ban-portcullis"><img src="${b.assets}portcullis_banner.webp" alt="" loading="eager" decoding="sync"></span>
          </span>
          ${torchHtml(b.assets, "on lg-ban-torch l")}
          ${torchHtml(b.assets, "on lg-ban-torch r")}
          <span class="lg-ban-side">
            ${titleHtml("lg-ban-title")}
            ${total ? `<span class="lg-ban-marks" aria-hidden="true">${marks}</span><span class="lg-ban-count" aria-hidden="true"><b>${done}</b> / ${total}</span>` : ""}
          </span>
          <span class="lg-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>`;
    },

    // ---------- главная: при наведении — 3D-коридор к баннеру ----------
    stage(s) {
      const motes = Array.from({ length: 22 }, (_, i) => `<i style="--x:${(rnd(i, 7) * 100).toFixed(1)}%;--y:${(rnd(i, 8) * 100).toFixed(1)}%;--t:${(7 + rnd(i, 9) * 8).toFixed(1)}s;--d:${(-rnd(i, 10) * 10).toFixed(1)}s"></i>`).join("");
      s.el.innerHTML = `<div class="lg-st">${hallHtml(s.assets, finale(window.innerWidth, window.innerHeight))}<div class="lg-motes" aria-hidden="true">${motes}</div></div>`;
    },

    // ---------- главная: плавный вход через поднимающуюся порткулису → 3 шага к глухой стене ----------
    cover(t) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const r = document.querySelector(`.gbanner.picked[data-game="${ID}"]`)?.getBoundingClientRect();
      const x0 = r && r.width ? r.left + r.width / 2 : vw / 2;
      const y0 = r && r.width ? r.top + r.height / 2 : vh / 2;
      const layer = t.layer("lg-gate");
      const fin = finale(vw, vh);
      const ze = Z0 - END_K * T;
      const s0 = P / (P - ze);
      const s1 = fin.sEnd;
      let host = stageHall();
      if (!host?.closest(".stage-layer.on")) host = null;
      const shroudHtml = `<i class="lg-gate-shroud"></i><i class="lg-gate-warmth"></i><i class="lg-gate-bars"><img src="${t.assets}portcullis_banner.webp" alt="" loading="eager" decoding="sync"></i>`;
      if (host) {
        layer.innerHTML = shroudHtml + wallHtml(T * fin.sEnd);
        const et = host.querySelector(".lg-endtitle");
        et.style.setProperty("--fs", `${fin.fs.toFixed(2)}px`);
        et.style.transform = `translate3d(0px, ${fin.y.toFixed(1)}px, ${ze + 4}px) translate(-50%, -50%)`;
      } else {
        layer.innerHTML = shroudHtml + hallHtml(t.assets, fin) + wallHtml(T * fin.sEnd);
        layer.classList.add("own");
        host = layer;
      }
      const pivot = host === layer ? layer : host.closest(".stage-layer");
      pivot.style.setProperty("--bcx", `${x0}px`);
      pivot.style.setProperty("--bcy", `${y0}px`);
      const world = host.querySelector(".lg-world");
      const depth = host.querySelector(".lg-hall-depth");
      const endTitle = host.querySelector(".lg-endtitle");
      const warmth = layer.querySelector(".lg-gate-warmth");
      const shroud = layer.querySelector(".lg-gate-shroud");
      const bars = layer.querySelector(".lg-gate-bars");
      const near = [...host.querySelectorAll("[data-z]")].map((el) => ({ el, z: Number(el.dataset.z) }));
      layer.querySelector(".lg-wall").style.setProperty("--b", String(LIT.end));
      t.data.started = performance.now();
      t.data.seen = seenBefore();
      warm(["alcove_stone", "portcullis", "parchment"].map((n) => `${t.assets}${n}.webp`));
      fetch(`data/conditions/${ID}.json`)
        .then((res) => (res.ok ? res.json() : null))
        .then((c) => {
          const allGoals = (c?.groups ?? []).flatMap((gr) => gr.goals ?? []);
          warm(allGoals.flatMap((g) => [g.image, ...(g.gallery ?? [])]));
        })
        .catch(() => {});

      // перцептивно равномерный шаг по масштабу s(u) = s0 * (s1/s0)^u + мягкий ease-out на финальных ~200 мс:
      // задняя каменная стена плавно заполняет 100% экрана за ~190 мс до стыка с .lg-wall — 0 скачков и 0 рывков!
      const STEPS = 3;
      const STEP_MS = 320;
      const GAP = 10;
      const total = STEPS * STEP_MS + (STEPS - 1) * GAP;
      const frame = (el) => {
        const k = Math.min(1, el / total);
        const i = Math.min(STEPS - 1, Math.floor(el / (STEP_MS + GAP)));
        const local = clamp((el - i * (STEP_MS + GAP)) / STEP_MS, 0, 1);
        const stepU = i === STEPS - 1
          ? 1 - Math.pow(1 - local, 2.3)
          : 0.28 * local + 0.72 * ease(local);
        const u = clamp((i + stepU) / STEPS, 0, 1);
        const s = s0 * Math.pow(s1 / s0, u);
        const cz = (P - P / s) - ze;
        const bob = i === STEPS - 1
          ? Math.sin(Math.PI * Math.min(1, local / 0.65)) * 5 * (1 - local)
          : Math.sin(Math.PI * local) * 8;
        const v = ease(k);
        pivot.style.setProperty("--bcx", `${(x0 + (vw / 2 - x0) * v).toFixed(1)}px`);
        pivot.style.setProperty("--bcy", `${(y0 + (vh / 2 - y0) * v).toFixed(1)}px`);
        world.style.transform = `translateZ(${cz.toFixed(1)}px) translateY(${bob.toFixed(1)}px)`;
        depth.style.opacity = (1 - ease(k) * 0.92).toFixed(3);
        for (const p of near) p.el.style.opacity = clamp((P - 120 - (p.z + cz)) / 360, 0, 1).toFixed(3);

        // заголовок на дальней стене проявляется только после растворения баннера главной (никакого двоения!)
        if (endTitle) endTitle.style.opacity = ease(clamp((el - 340) / 260, 0, 1)).toFixed(3);
        // лёгкий 2D-ореол тёплого факельного света плавно нарастает при проходе мимо факелов — без серого провала и без тормозов!
        if (warmth) warmth.style.opacity = (ease(clamp((u - 0.36) / 0.52, 0, 1)) * 0.92).toFixed(3);

        // плавная механика решётки: 0..240мс — виньетка и решётка проявляются вверху проёма, 240..620мс — плавно поднимаются вверх
        const inA = ease(clamp(el / 220, 0, 1));
        const outA = 1 - ease(clamp((el - 440) / 220, 0, 1));
        if (shroud) shroud.style.opacity = (inA * (1 - ease(clamp((el - 320) / 260, 0, 1))) * 0.58).toFixed(3);
        if (bars) {
          let yPct;
          if (el < 240) yPct = -100 + ease(el / 240) * 46;
          else yPct = -54 - ease(clamp((el - 240) / 380, 0, 1)) * 54;
          bars.style.opacity = (inA * outA * 0.78).toFixed(3);
          bars.style.transform = `translateY(${yPct.toFixed(1)}%)`;
        }
      };
      return new Promise((resolve) => {
        const finish = () => {
          frame(total);
          layer.classList.add("walled", "titled");
          resolve();
        };
        let start = 0;
        const tick = (now) => {
          if (!layer.isConnected) return resolve();
          if (!start) start = now;
          const el = now - start;
          if (el >= total) return finish();
          frame(el);
          requestAnimationFrame(tick);
        };
        void layer.offsetWidth;
        layer.classList.add("in");
        frame(0);
        requestAnimationFrame(tick);
        setTimeout(() => layer.classList.contains("walled") || finish(), total + 700);
      });
    },

    // ---------- страница игры: каноничный экран данжен-кроулера от первого лица + просторное хранилище 7 камер ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const groups = (ctx.conditions?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
      const items = groups.flatMap((gr) => gr.goals);
      const done = items.filter((g) => g.done).length;
      const total = items.length;
      const motion = !ctx.reducedMotion;
      const timers = new Set();
      const later = (fn, ms) => {
        const id = setTimeout(() => (timers.delete(id), fn()), ms);
        timers.add(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));

      warm(["wall", "floor", "ceiling", "sconce", "flame", "panel", "parchment", "portcullis", "alcove_stone"].map((n) => `${assets}${n}.webp`));
      warm(items.flatMap((g) => [ctx.safeUrl(g.image), ...(g.gallery ?? []).map(ctx.safeUrl)]));

      const automap = buildAutomap(items);
      let activeIdx = 0;
      let flareOn = false;
      let runeLightOn = false;
      let activeRuneIdx = 3; // подсвеченная руна света '*' по умолчанию, перекликается с замковым камнем баннера!

      root.classList.add("lg");
      root.innerHTML = pageHtml();

      const decodeAll = () => {
        for (const im of root.querySelectorAll("img")) {
          im.loading = "eager";
          if (im.complete) im.decode?.().catch(() => {});
          else im.addEventListener("load", () => im.decode?.().catch(() => {}), { once: true });
        }
      };
      decodeAll();

      const stage = root.querySelector(".lg-viewport");
      const litHeadTorches = [...root.querySelectorAll(".lg-head-torches .lg-torch.on")];
      let revealed = false;

      function igniteAll(immediate) {
        if (revealed) return;
        revealed = true;
        if (immediate) {
          litHeadTorches.forEach((el) => el.classList.add("burn"));
          stage?.classList.add("open");
          root.querySelectorAll(".lg-slot.done").forEach((s) => s.classList.add("open"));
          return;
        }
        litHeadTorches.forEach((el, i) => later(() => el.classList.add("burn"), 70 + i * 50));
        later(() => stage?.classList.add("open"), 110);
        root.querySelectorAll(".lg-slot.done").forEach((s, i) => later(() => s.classList.add("open"), 110 + i * 55));
      }

      backdrop();
      setupInteractive();
      torchlight();
      intro();

      return () => root.classList.remove("lg");

      // ---------- разметка страницы ----------
      function pageHtml() {
        const nb = ctx.neighbors ?? {};
        const marks = Array.from({ length: total }, (_, i) => torchHtml(assets, i < done ? "on" : "", `--i:${i}`)).join("");
        const litRunes = total ? Math.round((done / total) * 9) : 0;
        const runesHtml = RUNE_PATHS.map(
          (d, i) =>
            `<button type="button" class="lg-rune ${i < litRunes ? "on" : ""} ${i === activeRuneIdx ? "lit-hero" : ""}" data-rune="${i}" title="${i === 8 ? "Тайник S" : "Руна света"}" aria-label="${i === 8 ? "Открыть тайник S" : `Руна света ${i + 1}`}"><svg viewBox="0 0 28 28" aria-hidden="true"><path d="${d}"/></svg></button>`,
        ).join("");

        const pinsHtml = automap.nodes
          .map(
            (n, idx) =>
              `<button type="button" class="lg-map-pin ${n.g.done ? "done" : "todo"} ${idx === 0 ? "active" : ""}" data-idx="${idx}" style="left:${n.leftPct}%;top:${n.topPct}%" aria-label="Камера ${roman(n.g.n)}: ${esc(n.g.title)}"><span>${roman(n.g.n)}</span></button>`,
          )
          .join("");

        const slotsHtml = items.map((g, i) => slotHtml(g, i)).join("");

        return `
          <div class="lg-screen">
            <header class="lg-topbar">
              <a class="lg-back" href="#/">
                <i class="lg-secret-brick" aria-hidden="true"></i>
                <span>К списку игр</span>
              </a>

              <a class="lg-head-title" href="#/" aria-label="К списку игр" tabindex="-1">${titleHtml("lg-head-logo")}</a>
              <h1 class="lg-sr">${esc(game.title)}</h1>

              ${
                total
                  ? `<div class="lg-top-progress" role="img" aria-label="Выполнено ${done} из ${total} условий закрытия">
                      <span class="lg-head-torches" aria-hidden="true">${marks}</span>
                      <span class="lg-head-count" aria-hidden="true"><b>${done}</b><i>/</i>${total}<small>условий закрытия</small></span>
                    </div>`
                  : ""
              }
            </header>

            ${
              total
                ? `<main class="lg-cockpit" aria-label="Условия закрытия">
                    <section class="lg-viewport ${items[0].done ? "done" : "todo"}" aria-live="polite" data-gallery>
                      ${viewportInnerHtml(items[0], 0)}
                    </section>

                    <aside class="lg-hud" aria-label="Панель исследователя Гримрока">
                      <section class="lg-hud-card lg-map-card" aria-label="Автокарта этажей">
                        <div class="lg-map-sheet">
                          ${automap.svg}
                          <div class="lg-map-pins">${pinsHtml}</div>
                        </div>
                        <div class="lg-map-caption">${roman(items[0].n)} · ${esc(items[0].title)}</div>
                      </section>

                      <div class="lg-hud-mid">
                        <section class="lg-hud-card lg-pad-card" aria-label="Компас шагов и поворотов">
                          <div class="lg-hud-label">Шаг по камерам</div>
                          <div class="lg-compass" role="group" aria-label="Переход между камерами">
                            <button type="button" class="lg-pad-btn" data-move="prev" title="Поворот / предыдущая камера" aria-label="Предыдущая камера">${PAD_ICON.tl}</button>
                            <button type="button" class="lg-pad-btn" data-move="next" title="Шаг вперёд к следующей камере" aria-label="Шаг вперёд">${PAD_ICON.up}</button>
                            <button type="button" class="lg-pad-btn" data-move="next" title="Поворот / следующая камера" aria-label="Следующая камера">${PAD_ICON.tr}</button>
                            <button type="button" class="lg-pad-btn" data-move="prev" title="Шаг влево" aria-label="Шаг влево">${PAD_ICON.lt}</button>
                            <button type="button" class="lg-pad-btn" data-move="prev" title="Шаг назад" aria-label="Шаг назад">${PAD_ICON.dn}</button>
                            <button type="button" class="lg-pad-btn" data-move="next" title="Шаг вправо" aria-label="Шаг вправо">${PAD_ICON.rt}</button>
                          </div>
                        </section>

                        <section class="lg-hud-card lg-spell-card" aria-label="Матрица 3 на 3 рун заклинаний">
                          <div class="lg-hud-label">Руны света</div>
                          <div class="lg-runes" role="group" aria-label="Руны заклинаний">${runesHtml}</div>
                        </section>
                      </div>

                      <section class="lg-hud-card lg-hands-card" aria-label="Снаряжение и переходы">
                        <div class="lg-hands-grid">
                          ${handsHtml(items[0], 0)}
                        </div>
                      </section>
                    </aside>

                    <section class="lg-shelf-wrap" aria-label="Все камеры подземелья">
                      <div class="lg-shelf">${slotsHtml}</div>
                    </section>
                  </main>`
                : `<main class="lg-cockpit lg-cockpit-empty"><p class="lg-empty">Условия закрытия для этой игры ещё не заданы.</p></main>`
            }

            <nav class="lg-nav" aria-label="Другие игры">
              ${nb.prev ? `<a class="lg-nav-btn prev" href="${esc(nb.prev.href)}"><i class="lg-keycap" aria-hidden="true">${PAD_ICON.tl}</i><span>${esc(nb.prev.title)}</span></a>` : ""}
              <a class="lg-nav-btn home" href="#/">
                <span class="lg-mini-pad" aria-hidden="true"><i>${PAD_ICON.tl}</i><i class="lit">${PAD_ICON.up}</i><i>${PAD_ICON.tr}</i><i>${PAD_ICON.lt}</i><i>${PAD_ICON.dn}</i><i>${PAD_ICON.rt}</i></span>
                <span>К списку игр</span>
              </a>
              ${nb.next ? `<a class="lg-nav-btn next" href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span><i class="lg-keycap" aria-hidden="true">${PAD_ICON.tr}</i></a>` : ""}
            </nav>
          </div>`;
      }

      // главное окно обзора текущей камеры от первого лица
      function viewportInnerHtml(g, idx) {
        const img = ctx.safeUrl(g.image);
        const mode = mediaMode(g, true);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const cap = esc(g.title);
        const isSecret = total >= 6 && idx === total - 1;
        const lists = (g.checklist ?? [])
          .filter((c) => (c.items ?? []).length)
          .map((c) => `<div class="lg-note-list">${c.label ? `<b>${esc(c.label)}</b>` : ""}<ul>${c.items.map((it) => `<li class="${it.done ? "on" : ""}">${esc(it.title)}</li>`).join("")}</ul></div>`)
          .join("");
        const runeFallback = `<span class="lg-alcove-sigil" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="${RUNE_PATHS[idx % RUNE_PATHS.length]}"/></svg></span>`;

        // для квадратного постера (#7 Toorum's Quest II) кладём мягкий размытый фон того же кадра + чёткий contain без чёрных полос!
        const picHtml = img
          ? mode === "poster"
            ? `<img class="lg-pic-bg" src="${esc(img)}" alt="" aria-hidden="true" loading="eager" decoding="sync"><img class="lg-pic-fg" src="${esc(img)}" alt="" loading="eager" decoding="sync" fetchpriority="high" data-zoom data-caption="${cap}">`
            : `<img src="${esc(img)}" alt="" loading="eager" decoding="sync" fetchpriority="high" data-zoom data-caption="${cap}">`
          : runeFallback;

        return `
          <div class="lg-vp-alcove">
            <span class="lg-keystone" aria-hidden="true">${isSecret ? `<i class="lg-ks-s">S</i>` : ""}${roman(g.n)}</span>
            <div class="lg-hole">
              <div class="lg-pic lg-m-${mode}">${picHtml}</div>
              <i class="lg-hole-shade" aria-hidden="true"></i>
              <span class="lg-portcullis" aria-hidden="true">
                <img src="${assets}portcullis.webp" alt="" loading="eager" decoding="sync">
              </span>
            </div>
            <img class="lg-alcove-frame" src="${assets}alcove_stone.webp" alt="" aria-hidden="true" loading="eager" decoding="sync">
            ${torchHtml(assets, g.done ? "on lg-vp-torch l" : "lg-vp-torch l")}
            ${torchHtml(assets, g.done ? "on lg-vp-torch r" : "lg-vp-torch r")}
          </div>

          <div class="lg-vp-footer">
            <div class="lg-plaque">
              <div class="lg-plaque-head">
                <span class="lg-seal ${g.done ? "done" : "todo"}" aria-hidden="true">${g.done ? CHECK_SVG : LOCK_SVG}</span>
                <span class="lg-plaque-num" aria-hidden="true">${roman(g.n)}</span>
                <h2>${cap}</h2>
                ${link ? `<a class="lg-lore" href="${esc(link)}" target="_blank" rel="noopener"><span>Подробнее</span><i aria-hidden="true">↗</i></a>` : ""}
              </div>
              ${
                gallery.length
                  ? `<div class="lg-plaque-gallery">${gallery.map((u) => `<span class="lg-thumb"><img src="${esc(u)}" alt="" loading="eager" decoding="sync" fetchpriority="high" data-zoom data-caption="${cap}"></span>`).join("")}</div>`
                  : ""
              }
              ${lists ? `<div class="lg-plaque-check">${lists}</div>` : ""}
            </div>
          </div>`;
      }

      // фирменная 2×2-панель рук/слотов отряда Legend of Grimrock (факел + тайная стена S + 2 трофейных/шаговых слота)
      function handsHtml(g, idx) {
        const nextIdx = (idx + 1) % total;
        const prevIdx = (idx - 1 + total) % total;
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const r1Img = gallery[0] || ctx.safeUrl(items[prevIdx]?.image);
        const r1IsGal = Boolean(gallery[0]);
        const r2Img = gallery[1] || ctx.safeUrl(items[nextIdx]?.image);
        const r2IsGal = Boolean(gallery[1]);

        const slot3 = r1IsGal
          ? `<div class="lg-hand lg-hand-relic" data-gallery><img src="${esc(r1Img)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}"><em>Трофей I</em></div>`
          : `<button type="button" class="lg-hand lg-hand-jump" data-jump-idx="${prevIdx}" aria-label="Камера ${roman(items[prevIdx].n)}">${r1Img ? `<img class="lg-hm-${mediaMode(items[prevIdx], false)}" src="${esc(r1Img)}" alt="" loading="eager" decoding="sync">` : ""}<em>${roman(items[prevIdx].n)} · Назад</em></button>`;

        const slot4 = r2IsGal
          ? `<div class="lg-hand lg-hand-relic" data-gallery><img src="${esc(r2Img)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}"><em>Трофей II</em></div>`
          : `<button type="button" class="lg-hand lg-hand-jump" data-jump-idx="${nextIdx}" aria-label="Камера ${roman(items[nextIdx].n)}">${r2Img ? `<img class="lg-hm-${mediaMode(items[nextIdx], false)}" src="${esc(r2Img)}" alt="" loading="eager" decoding="sync">` : ""}<em>${roman(items[nextIdx].n)} · Далее</em></button>`;

        return `
          <button type="button" class="lg-hand lg-hand-torch ${flareOn ? "active" : ""}" data-hand="torch" aria-pressed="${flareOn}" aria-label="Пламя факела">
            ${torchHtml(assets, "on lg-mini-torch")}
            <em>Факел</em>
          </button>
          <button type="button" class="lg-hand lg-hand-secret" data-hand="secret" aria-label="Тайник S">
            <i class="lg-secret-icon" aria-hidden="true">${SECRET_SVG}</i>
            <em>Тайник S</em>
          </button>
          ${slot3}
          ${slot4}`;
      }

      // просторная карточка в кованом хранилище (4 + 3 на десктопе, полный текст без обрыва, чёткая золотая печать трофея!)
      function slotHtml(g, i) {
        const img = ctx.safeUrl(g.image);
        const mode = mediaMode(g, false);
        const cap = esc(g.title);
        const isSecret = total >= 6 && i === total - 1;
        const mediaContent = img
          ? mode === "poster"
            ? `<img class="lg-slot-bg" src="${esc(img)}" alt="" aria-hidden="true" loading="eager" decoding="sync"><img class="lg-slot-fg" src="${esc(img)}" alt="" loading="eager" decoding="sync" fetchpriority="high">`
            : `<img src="${esc(img)}" alt="" loading="eager" decoding="sync" fetchpriority="high">`
          : `<span class="lg-slot-rune"><svg viewBox="0 0 28 28"><path d="${RUNE_PATHS[i % RUNE_PATHS.length]}"/></svg></span>`;

        return `
          <button type="button" class="lg-slot ${g.done ? "done" : "todo"} ${i === 0 ? "active" : ""} ${isSecret ? "lg-slot-secret" : ""} ${mode === "poster" ? "lg-slot--poster" : ""}" data-idx="${i}" aria-pressed="${i === 0}" aria-label="Камера ${roman(g.n)}: ${cap}">
            <span class="lg-slot-media lg-sm-${mode}">
              ${mediaContent}
            </span>
            <i class="lg-slot-num">${isSecret ? "S·" : ""}${roman(g.n)}</i>
            <i class="lg-slot-seal ${g.done ? "done" : "todo"}" aria-hidden="true">${g.done ? CHECK_SVG : LOCK_SVG}</i>
            <span class="lg-slot-body">
              <span class="lg-slot-title">${cap}</span>
            </span>
          </button>`;
      }

      // ---------- живое переключение камер по автокарте, 6-кнопочному компасу, рунам, слотам и клавиатуре ----------
      function setupInteractive() {
        if (!total) return;
        const pins = [...root.querySelectorAll(".lg-map-pin")];
        const slots = [...root.querySelectorAll(".lg-slot")];
        const runes = [...root.querySelectorAll(".lg-rune")];
        const caption = root.querySelector(".lg-map-caption");
        const handsBox = root.querySelector(".lg-hands-grid");

        function bindHands() {
          if (!handsBox) return;
          const torchBtn = handsBox.querySelector('[data-hand="torch"]');
          if (torchBtn) {
            ctx.listen(torchBtn, "click", () => {
              flareOn = !flareOn;
              torchBtn.classList.toggle("active", flareOn);
              torchBtn.setAttribute("aria-pressed", String(flareOn));
              stage?.classList.toggle("lg-flare", flareOn);
            });
          }
          const secretBtn = handsBox.querySelector('[data-hand="secret"]');
          if (secretBtn) {
            ctx.listen(secretBtn, "click", () => select(total - 1, true));
          }
          for (const jb of handsBox.querySelectorAll("[data-jump-idx]")) {
            ctx.listen(jb, "click", () => select(Number(jb.dataset.jumpIdx), true));
          }
        }

        function select(idx, animateStep) {
          activeIdx = ((idx % total) + total) % total;
          const g = items[activeIdx];
          pins.forEach((p, i) => p.classList.toggle("active", i === activeIdx));
          slots.forEach((s, i) => {
            s.classList.toggle("active", i === activeIdx);
            s.setAttribute("aria-pressed", String(i === activeIdx));
          });
          if (caption) caption.textContent = `${roman(g.n)} · ${g.title}`;
          if (stage) {
            stage.className = `lg-viewport ${g.done ? "done open" : "todo"} ${flareOn ? "lg-flare" : ""} ${runeLightOn ? "lg-arcane" : ""}`;
            stage.innerHTML = viewportInnerHtml(g, activeIdx);
            if (animateStep && motion) {
              stage.classList.add("lg-step");
              later(() => stage.classList.remove("lg-step"), 320);
            }
          }
          if (handsBox) {
            handsBox.innerHTML = handsHtml(g, activeIdx);
            bindHands();
          }
          decodeAll();
        }

        pins.forEach((pin, idx) => ctx.listen(pin, "click", () => select(idx, true)));
        slots.forEach((slot, idx) => ctx.listen(slot, "click", () => select(idx, true)));

        for (const btn of root.querySelectorAll(".lg-pad-btn")) {
          ctx.listen(btn, "click", () => {
            const act = btn.dataset.move;
            select(act === "prev" ? activeIdx - 1 : activeIdx + 1, true);
          });
        }

        runes.forEach((r, rIdx) => {
          ctx.listen(r, "click", () => {
            activeRuneIdx = rIdx;
            runes.forEach((el, k) => el.classList.toggle("lit-hero", k === activeRuneIdx));
            r.classList.remove("cast");
            void r.offsetWidth;
            r.classList.add("cast");
            later(() => r.classList.remove("cast"), 520);
            if (rIdx === 8) {
              select(total - 1, true);
            } else {
              runeLightOn = !runeLightOn;
              stage?.classList.toggle("lg-arcane", runeLightOn);
            }
          });
        });

        ctx.listen(window, "keydown", (e) => {
          if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
          if (document.querySelector("dialog[open], .lightbox.open")) return;
          if (e.key === "ArrowRight") select(activeIdx + 1, true);
          else if (e.key === "ArrowLeft") select(activeIdx - 1, true);
        });

        bindHands();
      }

      function backdrop() {
        ctx.layer("lg-backdrop").innerHTML = "<i></i><b></b>";
      }

      function torchlight() {
        if (!ctx.finePointer || !motion) return;
        const el = ctx.layer("lg-torchlight");
        let tx = -999;
        let ty = -999;
        let x = -999;
        let y = -999;
        let n = 0;
        ctx.listen(window, "pointermove", (e) => {
          tx = e.clientX;
          ty = e.clientY;
          if (x < -900) (x = tx), (y = ty);
          el.classList.add("on");
        }, { passive: true });
        ctx.listen(document, "pointerleave", () => el.classList.remove("on"));
        ctx.loop((now, dt) => {
          const k = 1 - Math.pow(0.002, dt);
          x += (tx - x) * k;
          y += (ty - y) * k;
          n += dt;
          const flick = 1 + Math.sin(n * 13.1) * 0.025 + Math.sin(n * 7.3 + 1.7) * 0.035 + Math.sin(n * 23.7) * 0.015;
          el.style.transform = `translate3d(${(x - 330).toFixed(1)}px, ${(y - 330).toFixed(1)}px, 0) scale(${flick.toFixed(3)})`;
        });
      }

      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("lg-gate"));
        if (!motion) {
          handed?.remove();
          igniteAll(true);
          return;
        }
        let gate = handed;
        let hold;
        if (gate && gate.classList.contains("walled")) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : HOLD.first) - since);
        } else {
          gate?.remove();
          const vw = window.innerWidth;
          const vh = window.innerHeight;
          const s = Math.max(vw / CW, vh / CH) * 1.08;
          gate = ctx.layer("lg-gate in walled direct");
          gate.innerHTML = wallHtml(T * s);
          gate.querySelector(".lg-wall").style.setProperty("--b", String(LIT.end));
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
        }
        const g = gate;
        root.classList.add("lg-intro");
        later(() => g.classList.add("titled"), g.classList.contains("direct") ? 80 : 0);
        let opened = false;
        const open = () => {
          if (opened) return;
          opened = true;
          g.classList.add("sink");
          igniteAll(false);
          later(() => root.classList.remove("lg-intro"), 680);
          later(() => g.remove(), 1320);
          later(() => resetHall(stageHall()), 1320);
        };
        later(open, hold);
        ctx.onCleanup(() => {
          g.remove();
          root.classList.remove("lg-intro");
          resetHall(stageHall());
        });
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
