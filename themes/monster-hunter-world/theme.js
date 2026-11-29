// Monster Hunter: World (+ Iceborne) — «Книга заданий Порученца и стол Комиссии Астеры».
// 100% диегетика Пятого флота:
//  · баннер — составной экспедиционный планшет (резная кожаная панель с вымпелом и логотипом слева,
//    живой вырез Нового Света с Раталосом и непрерывной дугой 16 следов в центре, пергаментная бирка
//    16/16 с сургучом и крупный выступающий 3D-фонарь светлячков справа);
//  · при наведении — событие «Рой светлячков-разведчиков»: фонарь ярко загорается изумрудно-золотым,
//    поток зажигает все 16 следов и раскрывает по бокам яркую розу ветров Комиссии и Древний лес;
//  · заставка — живой непрерывный вихрь 8 лент светлячков вокруг компаса Пятого флота и логотипа
//    с прицельным влётом прямо в клетку-фонарь в шапке страницы;
//  · страница игры — раскрытая кожаная «Книга заданий Порученца» на сплошной деревянной доске Астеры:
//    выступающие закладки рангов, левый разворот — аутентичный одноколоночный реестр MHW с полными
//    названиями и сургучом, правый разворот — подробный бланк контракта с кузнечными бирками оружия.
(() => {
  "use strict";

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  // ---------- спрайт золотисто-изумрудного светлячка для canvas ----------
  let flySprite = null;
  function sprite() {
    if (flySprite) return flySprite;
    const c = document.createElement("canvas");
    c.width = c.height = 48;
    const g = c.getContext("2d");
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, "rgba(252,255,226,1)");
    gr.addColorStop(0.22, "rgba(202,250,144,0.94)");
    gr.addColorStop(0.5, "rgba(118,220,96,0.38)");
    gr.addColorStop(1, "rgba(56,148,54,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 48, 48);
    flySprite = c;
    return c;
  }

  const preloaded = new Set();
  function warmImage(url) {
    if (!url || preloaded.has(url)) return;
    preloaded.add(url);
    const im = new Image();
    im.src = url;
    im.decode?.().catch(() => {});
  }

  // ---------- культовый HUD Monster Hunter: клинок остроты оружия (Weapon Sharpness Gauge) ----------
  function sharpnessSvg(done, total) {
    const k = total ? clamp01(done / total) : 0;
    const fillW = Math.round(172 * k);
    return `<svg class="mw-sharpness" viewBox="0 0 230 34" aria-hidden="true">
      <defs>
        <linearGradient id="mw-sh-grad" x1="46" y1="0" x2="218" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#c9312b"/>
          <stop offset="16%" stop-color="#de7824"/>
          <stop offset="34%" stop-color="#e8c744"/>
          <stop offset="54%" stop-color="#69ce4a"/>
          <stop offset="72%" stop-color="#4790e8"/>
          <stop offset="88%" stop-color="#f2f7ff"/>
          <stop offset="100%" stop-color="#c285ff"/>
        </linearGradient>
        <linearGradient id="mw-sh-hilt" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#f2d892"/>
          <stop offset="50%" stop-color="#b5893a"/>
          <stop offset="100%" stop-color="#5d4217"/>
        </linearGradient>
        <clipPath id="mw-sh-clip">
          <path d="M 46 10 L 198 10 Q 214 11 222 17 Q 212 24 196 24 L 46 24 Z"/>
        </clipPath>
      </defs>
      <rect x="4" y="14" width="26" height="6" rx="2" fill="#3a2816" stroke="url(#mw-sh-hilt)" stroke-width="1.3"/>
      <circle cx="6" cy="17" r="4.2" fill="url(#mw-sh-hilt)"/>
      <path d="M 32 5 L 43 8 L 43 26 L 32 29 L 36 17 Z" fill="url(#mw-sh-hilt)" stroke="#23170b" stroke-width="1"/>
      <path d="M 45 9 L 198 9 Q 216 10 225 17 Q 214 25 196 25 L 45 25 Z" fill="#14110c" stroke="url(#mw-sh-hilt)" stroke-width="1.8"/>
      <g clip-path="url(#mw-sh-clip)">
        <rect x="46" y="10" width="${fillW}" height="14" fill="url(#mw-sh-grad)"/>
        <rect x="46" y="10" width="${fillW}" height="5" fill="#ffffff" fill-opacity="0.28"/>
        <g stroke="#14110c" stroke-opacity="0.48" stroke-width="1">
          <line x1="74" y1="10" x2="74" y2="24"/><line x1="104" y1="10" x2="104" y2="24"/>
          <line x1="136" y1="10" x2="136" y2="24"/><line x1="168" y1="10" x2="168" y2="24"/>
          <line x1="196" y1="10" x2="196" y2="24"/>
        </g>
      </g>
      ${k >= 0.99 ? `<circle cx="216" cy="17" r="3" fill="#f4ffd8"/><circle cx="216" cy="17" r="6" fill="#c285ff" fill-opacity="0.42"/>` : ""}
    </svg>`;
  }

  // ---------- мини-силуэты оружия кузницы Астеры ----------
  function weaponIconSvg(label) {
    const s = (label || "").toLowerCase();
    let d = "M3 13 L13 3 M10 3 L13 3 L13 6 M5 11 L7 13";
    if (s.includes("молот") || s.includes("hammer")) {
      d = "M3 13 L10 6 M8 3 L13 8 L11 10 L6 5 Z";
    } else if (s.includes("рог") || s.includes("horn")) {
      d = "M3 13 L10 6 M9 4 C12 2 14 5 12 8 C11 9 9 9 8 8 Z";
    } else if (s.includes("щит") || s.includes("shield")) {
      d = "M8 2 L13 4 V8 C13 11 10.5 13 8 14 C5.5 13 3 11 3 8 V4 Z";
    } else if (s.includes("топор") || s.includes("axe") || s.includes("клинок") || s.includes("charge")) {
      d = "M3 13 L12 4 M8 3 C11 3 13 5 13 8 L9 7 Z";
    } else if (s.includes("глеф") || s.includes("glaive")) {
      d = "M2 14 L14 2 M11 2 L14 2 L14 5 M2 11 L5 14";
    } else if (s.includes("лукоруд") || s.includes("bowgun")) {
      d = "M2 9 H13 M9 4 L12 9 L9 14 M5 9 V13";
    } else if (s.includes("лук") || s.includes("bow")) {
      d = "M5 2 C12 4 12 12 5 14 M5 2 L5 14 M3 8 H14";
    }
    return `<svg class="mw-arm-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  }

  // ---------- SVG вращающейся астролябии и картографии Нового Света для заставки ----------
  const ASTRO_SVG = `<svg class="mw-swarm-astro" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id="mw-as-fade" cx="50%" cy="47%" r="54%">
        <stop offset="0%" stop-color="#f5df9c" stop-opacity="0.76"/>
        <stop offset="48%" stop-color="#a8e678" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="#c9a152" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <g stroke="url(#mw-as-fade)" stroke-width="1.1" fill="none">
      <line x1="0" y1="376" x2="1280" y2="376" stroke-dasharray="6 8"/>
      <line x1="640" y1="0" x2="640" y2="800" stroke-dasharray="6 8"/>
      <line x1="180" y1="0" x2="1100" y2="800" stroke-opacity="0.45"/>
      <line x1="1100" y1="0" x2="180" y2="800" stroke-opacity="0.45"/>
      <circle cx="640" cy="376" r="340" stroke-opacity="0.38"/>
      <circle cx="640" cy="376" r="260" stroke-dasharray="3 9" stroke-opacity="0.62"/>
    </g>
    <g class="mw-astro-ring" stroke="#f2d892" fill="none">
      <circle cx="640" cy="376" r="206" stroke-width="1.5" stroke-opacity="0.64" stroke-dasharray="14 8 3 8"/>
      <circle cx="640" cy="376" r="172" stroke-width="1.1" stroke-opacity="0.48"/>
      <polygon points="640,148 656,348 866,376 656,404 640,604 624,404 414,376 624,348" stroke-width="1.4" stroke-opacity="0.56" fill="#f2d892" fill-opacity="0.06"/>
    </g>
    <g class="mw-astro-ring-rev" stroke="#b6f082" fill="none">
      <circle cx="640" cy="376" r="142" stroke-width="1.2" stroke-opacity="0.54" stroke-dasharray="4 10"/>
      <polygon points="640,256 654,362 760,376 654,390 640,496 626,390 520,376 626,362" stroke-width="1.1" stroke-opacity="0.5"/>
    </g>
  </svg>`;

  // ---------- заставка: непрерывный вихрь 8 лент светлячков -> прицельный влёт в фонарь ----------
  const COVER_MS = 660;
  const HOLD = { direct: 740, repeat: 280, handoff: 260, first: 820 };

  function makeSwarm(layer, game, assets, esc, rect) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const bgUrl = `${assets}jungle.webp`;
    warmImage(bgUrl);
    layer.innerHTML = `
      <i class="mw-swarm-bg" style="background-image:radial-gradient(ellipse 68% 60% at 50% 47%, rgba(16, 36, 22, 0.34), rgba(4, 9, 6, 0.88) 76%),url('${esc(bgUrl)}')"></i>
      ${ASTRO_SVG}
      <canvas></canvas>
      <i class="mw-swarm-bloom"></i>
      <div class="mw-swarm-title">${game.logo ? `<img src="${esc(game.logo)}" alt="${esc(game.title)}">` : `<span>${esc(game.title)}</span>`}</div>`;
    const canvas = layer.querySelector("canvas");
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext("2d");
    g.scale(dpr, dpr);

    const cx = w / 2;
    const cy = h * 0.47;
    const sx = rect ? rect.right - 34 : cx;
    const sy = rect ? rect.top + rect.height * 0.56 : h * 0.72;

    // живая угловая скорость — ленты непрерывно закручиваются без статичной паузы в середине (#07–#11)!
    const ribbons = Array.from({ length: 8 }, (_, idx) => {
      const sign = idx % 2 ? 1 : -1;
      return {
        idx,
        sign,
        phase: (idx / 8) * Math.PI * 2,
        speed: 2.65 + (idx % 4) * 0.32,
        ampX: Math.min(w * 0.44, 290 + (idx % 4) * 66),
        ampY: Math.min(h * 0.35, 132 + (idx % 3) * 44),
        freqY: 1.45 + (idx % 3) * 0.34,
        tilt: (idx - 3.5) * 0.22,
        hue: idx % 3 === 0 ? "rgba(244, 224, 138," : "rgba(174, 250, 122,",
        width: 2.8 + (idx % 3) * 1.1,
        delay: idx * 0.03,
      };
    });

    const motes = Array.from({ length: 120 }, (_, i) => ({
      rIdx: i % ribbons.length,
      off: (i / 120) * 0.94,
      jitterX: (Math.random() - 0.5) * 52,
      jitterY: (Math.random() - 0.5) * 42,
      size: 4.5 + Math.random() * 6.5,
      ph: Math.random() * Math.PI * 2,
    }));

    return {
      layer,
      canvas,
      g,
      w,
      h,
      cx,
      cy,
      sx,
      sy,
      tx: w * 0.84,
      ty: h * 0.1,
      ribbons,
      motes,
      bg: layer.querySelector(".mw-swarm-bg"),
      bloom: layer.querySelector(".mw-swarm-bloom"),
      t0: performance.now(),
      draw: null,
      stopped: false,
    };
  }

  function runSwarm(s) {
    const tick = (now) => {
      if (s.stopped || !s.layer.isConnected) return;
      s.draw?.(now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function ribbonPos(s, rb, t, open) {
    const enter = easeOut(clamp01((t - rb.delay) / 0.52));
    // непрерывное закручивающееся дыхание вихря в середине ролика (без замирания!)
    const swirl = 0.88 + 0.16 * Math.sin(t * 3.4 + rb.phase);
    const u = t * rb.speed + rb.phase;
    const ox = (Math.cos(u) * rb.ampX + Math.sin(u * 0.62 + rb.tilt) * rb.ampX * 0.26) * swirl;
    const oy = (Math.sin(u * rb.freqY + rb.tilt) * rb.ampY + Math.cos(u * 0.85) * 46 * rb.sign) * swirl;
    let x = s.sx + (s.cx + ox - s.sx) * enter;
    let y = s.sy + (s.cy + oy - s.sy) * enter;
    if (open >= 0) {
      const pull = easeInOut(clamp01(open / 0.54));
      const arc = Math.sin(pull * Math.PI) * 115 * rb.sign;
      x = x + (s.tx - x) * pull + arc * (1 - pull * 0.52);
      y = y + (s.ty - y) * pull - Math.sin(pull * Math.PI) * 62;
    }
    return [x, y, enter];
  }

  function drawSwarm(s, t, open = -1) {
    const { g, w, h } = s;
    const sp = sprite();
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    const fade = open >= 0 ? 1 - clamp01((open - 0.36) / 0.42) : 1;

    for (const rb of s.ribbons) {
      const segs = 28;
      const pts = [];
      for (let i = 0; i <= segs; i++) {
        const dt = i * 0.015;
        const ts = Math.max(0, t - dt);
        const op = open >= 0 ? Math.max(0, open - dt * 0.88) : -1;
        pts.push(ribbonPos(s, rb, ts, op));
      }
      for (let i = 0; i < segs; i++) {
        const k = 1 - i / segs;
        const [x0, y0, e0] = pts[i];
        const [x1, y1] = pts[i + 1];
        const alpha = k * k * 0.84 * e0 * fade;
        if (alpha <= 0.01) continue;
        g.lineCap = "round";
        g.strokeStyle = `${rb.hue}${(alpha * 0.36).toFixed(3)})`;
        g.lineWidth = rb.width * (1.2 + 2.3 * k);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
        g.strokeStyle = `rgba(246, 255, 218, ${(alpha * 0.94).toFixed(3)})`;
        g.lineWidth = rb.width * (0.28 + 0.72 * k);
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(x1, y1);
        g.stroke();
      }
      const [hx, hy, he] = pts[0];
      const hs = (12 + rb.width * 2.6) * (0.74 + 0.26 * Math.sin(t * 10 + rb.phase));
      g.globalAlpha = 0.98 * he * fade;
      g.drawImage(sp, hx - hs, hy - hs, hs * 2, hs * 2);
    }

    for (const m of s.motes) {
      const rb = s.ribbons[m.rIdx];
      const ts = Math.max(0, t - m.off * 0.42);
      const op = open >= 0 ? Math.max(0, open - m.off * 0.3) : -1;
      const [x, y, en] = ribbonPos(s, rb, ts, op);
      const shrink = open >= 0 ? 1 - clamp01(open / 0.6) * 0.76 : 1;
      const mx = x + m.jitterX * shrink + Math.sin(t * 4.2 + m.ph) * 11 * shrink;
      const my = y + m.jitterY * shrink + Math.cos(t * 3.5 + m.ph) * 11 * shrink;
      const flick = 0.64 + 0.36 * Math.sin(t * 9 + m.ph * 2);
      const sz = m.size * (0.68 + 0.32 * shrink);
      g.globalAlpha = 0.9 * en * flick * fade;
      g.drawImage(sp, mx - sz, my - sz, sz * 2, sz * 2);
    }

    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("mw-swarm-v4") === "1";
      sessionStorage.setItem("mw-swarm-v4", "1");
      return seen;
    } catch {
      return false;
    }
  }

  // ---------- щит ранга MHW (High Rank ★ / Master Rank Iceborne M★ — точно по метаданным цели) ----------
  function rankMeta(g, idx, total) {
    const src = `${g?.image ?? ""} ${g?.link ?? ""} ${g?.title ?? ""}`;
    const hasTag = /mhwi|iceborne/i.test(src);
    const hasBaseTag = /mhw-/i.test(g?.image ?? "");
    const master = hasTag ? true : hasBaseTag ? false : total > 1 ? idx / (total - 1) >= 0.45 : false;
    const ratio = total > 1 ? idx / (total - 1) : 1;
    const count = master ? (ratio > 0.6 ? 5 : 4) : ratio > 0.35 ? 4 : 3;
    const stars = "★".repeat(count);
    return { master, stars, label: master ? `M${stars}` : stars };
  }

  GameThemes.register("monster-hunter-world", {
    // ---------- главная: составной экспедиционный планшет Астеры ----------
    banner(b) {
      const { done, total } = b.progress;
      const logo = b.art.logo('alt=""');
      const n = Math.min(total, 24);
      const k = total ? done / total : 0;

      // 16 следов вдоль низкой, плавной дуги по скалистой кромке под охотниками
      const mark = (i) => {
        const u = n > 1 ? i / (n - 1) : 0.5;
        const x = 2 + u * 96;
        const side = i % 2 ? 1 : -1;
        const bezY = (24 * (1 - u) * (1 - u) + 32 * u * (1 - u) + 24 * u * u) / 36;
        const yPct = bezY * 100 + side * 10;
        const angle = 78 - Math.cos(u * Math.PI) * 10 + side * 10;
        return `<i style="left:${x.toFixed(2)}%;top:${yPct.toFixed(1)}%;--a:${angle.toFixed(0)}deg;--i:${i}"></i>`;
      };
      const ids = Array.from({ length: n }, (_, i) => i);
      const doneMarks = total ? Math.round((done / total) * n) : 0;
      const marks = `<span class="mw-ban-tracks on">${ids.filter((i) => i < doneMarks).map(mark).join("")}</span><span class="mw-ban-tracks off">${ids.filter((i) => i >= doneMarks).map(mark).join("")}</span>`;

      const sparks = Array.from({ length: 24 }, (_, i) => {
        const x = (6 + ((i * 19) % 88)).toFixed(0);
        const y = (18 + ((i * 17) % 70)).toFixed(0);
        const dx = (((i % 5) - 2) * 18).toFixed(0);
        const s = (3.4 + (i % 3) * 1.5).toFixed(1);
        const t = (1.6 + (i % 4) * 0.38).toFixed(2);
        const d = (-i * 0.2).toFixed(2);
        return `<i style="--x:${x}%;--y:${y}%;--dx:${dx}px;--s:${s}px;--t:${t}s;--d:${d}s"></i>`;
      }).join("");

      b.el.innerHTML = `
        <span class="mw-ban">
          <span class="mw-ban-art">${b.art.hero('alt=""')}</span>
          <span class="mw-ban-crest" aria-hidden="true"></span>
          <span class="mw-ban-flare" aria-hidden="true"></span>
          ${
            n
              ? `<svg class="mw-ban-filament" viewBox="0 0 600 36" preserveAspectRatio="none" aria-hidden="true">
                   <defs>
                     <linearGradient id="mw-fil-grad" x1="0" y1="0" x2="1" y2="0">
                       <stop offset="0%" stop-color="#9ce86c" stop-opacity="0"/>
                       <stop offset="50%" stop-color="#f8ffe0" stop-opacity="1"/>
                       <stop offset="100%" stop-color="#e6cb72" stop-opacity="0"/>
                     </linearGradient>
                   </defs>
                   <path class="mw-fil-base" d="M 8 24 Q 300 16, 592 24"/>
                   <path class="mw-fil-wave" d="M 8 24 Q 300 16, 592 24"/>
                 </svg>
                 <span class="mw-ban-trail" aria-hidden="true">${marks}</span>`
              : ""
          }
          <span class="mw-ban-sparks" aria-hidden="true">${sparks}</span>
          <span class="mw-ban-head">${logo ? `<span class="mw-ban-logo">${logo}</span>` : `<span class="mw-ban-name" aria-hidden="true">${b.esc(b.game.title)}</span>`}</span>
          <svg class="mw-ban-focus-svg" viewBox="0 0 1000 204" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 2 19 L 19 2 L 290 2 L 310 9 L 974 9 L 998 29 L 998 178 L 974 198 L 310 198 L 290 202 L 19 202 L 2 185 Z"/>
          </svg>
          <span class="mw-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>
        <span class="mw-ban-corners" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></span>
        <span class="mw-ban-pennant" aria-hidden="true"><img src="${b.assets}pennant.webp" alt=""></span>
        ${
          total
            ? `<span class="mw-ban-chit" aria-hidden="true">
                 <span class="mw-ban-chit-seal"></span>
                 <span class="mw-ban-count"><b>${done}</b>/${total}</span>
               </span>
               <span class="mw-ban-lantern-arm" aria-hidden="true"></span>
               <span class="mw-ban-cage-out" style="--k:${k.toFixed(3)}" aria-hidden="true">
                 <span class="mw-ban-cage-glow"></span>
                 <img src="${b.assets}cage.webp" alt="">
               </span>`
            : ""
        }`;
    },

    // ---------- главная: при наведении — контрастный Древний лес, роза ветров Комиссии и потоки светлячков ----------
    stage(s) {
      warmImage(`${s.assets}jungle.webp`);
      const flies = Array.from({ length: 36 }, (_, i) => {
        const leftSide = i % 2 === 0;
        const x = leftSide ? (0.8 + ((i * 3.1) % 7.2)).toFixed(1) : (92.0 + ((i * 3.1) % 7.2)).toFixed(1);
        const y = (10 + ((i * 11) % 80)).toFixed(1);
        const dx = (leftSide ? 1 : -1) * (16 + (i % 4) * 10);
        const sz = 5 + (i % 3) * 2.4;
        const dur = (2.6 + (i % 5) * 0.48).toFixed(2);
        const del = (-i * 0.25).toFixed(2);
        return `<i style="--x:${x}%;--y:${y}%;--dx:${dx}px;--s:${sz}px;--t:${dur}s;--d:${del}s"><b></b></i>`;
      }).join("");

      const claw = `-webkit-mask-image:url('${s.assets}track.webp');mask-image:url('${s.assets}track.webp')`;
      s.el.innerHTML = `
        <div class="mw-hv">
          <div class="mw-hv-forest" style="background-image:url('${s.assets}jungle.webp')"></div>
          <div class="mw-hv-mist"></div>
          <svg class="mw-hv-map" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="mw-st-l" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#9ce86c" stop-opacity="0.25"/>
                <stop offset="55%" stop-color="#f6ffd8" stop-opacity="1"/>
                <stop offset="100%" stop-color="#e6cb72" stop-opacity="0"/>
              </linearGradient>
              <linearGradient id="mw-st-r" x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stop-color="#9ce86c" stop-opacity="0.25"/>
                <stop offset="55%" stop-color="#f6ffd8" stop-opacity="1"/>
                <stop offset="100%" stop-color="#e6cb72" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <!-- яркие навигационные розы ветров прямо в видимых боковых полях (x = 46 и x = 1394) -->
            <g class="mw-map-lines">
              <circle cx="46" cy="450" r="88" stroke-dasharray="6 6"/>
              <circle cx="46" cy="450" r="136"/>
              <circle cx="1394" cy="450" r="88" stroke-dasharray="6 6"/>
              <circle cx="1394" cy="450" r="136"/>
              <line x1="46" y1="40" x2="46" y2="860" stroke-dasharray="4 8" stroke-opacity="0.5"/>
              <line x1="1394" y1="40" x2="1394" y2="860" stroke-dasharray="4 8" stroke-opacity="0.5"/>
            </g>
            <g class="mw-map-compass">
              <polygon points="46,374 54,442 122,450 54,458 46,526 38,458 -30,450 38,442"/>
            </g>
            <g class="mw-map-compass">
              <polygon points="1394,374 1402,442 1470,450 1402,458 1394,526 1386,458 1318,450 1386,442"/>
            </g>
            <!-- мощные изумрудно-золотые потоки светлячков по бокам -->
            <path class="mw-map-stream" d="M -10 820 C 20 650, 56 540, 128 450" stroke="url(#mw-st-l)" stroke-width="5.2" style="--dur:2.9s;--del:0s"/>
            <path class="mw-map-stream" d="M -10 90 C 24 250, 54 350, 128 442" stroke="url(#mw-st-l)" stroke-width="4.0" style="--dur:3.5s;--del:-1.2s"/>
            <path class="mw-map-stream" d="M -20 510 C 28 460, 68 505, 134 454" stroke="url(#mw-st-l)" stroke-width="3.2" style="--dur:2.6s;--del:-0.6s"/>
            <path class="mw-map-stream" d="M 1450 820 C 1420 650, 1384 540, 1312 450" stroke="url(#mw-st-r)" stroke-width="5.2" style="--dur:3.0s;--del:-0.4s"/>
            <path class="mw-map-stream" d="M 1450 90 C 1416 250, 1386 350, 1312 442" stroke="url(#mw-st-r)" stroke-width="4.0" style="--dur:3.7s;--del:-1.6s"/>
            <path class="mw-map-stream" d="M 1460 510 C 1412 460, 1372 505, 1306 454" stroke="url(#mw-st-r)" stroke-width="3.2" style="--dur:2.8s;--del:-1.0s"/>
          </svg>
          <div class="mw-hv-flies">${flies}</div>
          <i class="mw-hv-claws l" style="${claw}"></i><i class="mw-hv-claws r" style="${claw}"></i>
        </div>`;
    },

    // ---------- главная: кинематографичный выход на охоту ----------
    cover(t) {
      const banner = document.querySelector('.gbanner[data-game="monster-hunter-world"]')?.getBoundingClientRect();
      const s = makeSwarm(t.layer("mw-swarm"), t.game, t.assets, t.esc, banner);
      t.data.swarm = s;
      t.data.started = performance.now();
      t.data.seen = seenBefore();
      setTimeout(() => s.layer.classList.add("titled"), 250);
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        s.draw = (now) => {
          const sec = (now - s.t0) / 1000;
          drawSwarm(s, sec);
          if (sec * 1000 >= COVER_MS) finish();
        };
        void s.bg.offsetWidth;
        s.layer.classList.add("going");
        runSwarm(s);
        setTimeout(finish, COVER_MS + 240);
      });
    },

    // ---------- страница игры — Раскрытая кожаная «Книга заданий Порученца» на столе Астеры ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const cond = ctx.conditions;
      const groups = (cond?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
      const items = groups.flatMap((gr) => gr.goals.map((g) => ({ g, group: gr.title })));
      const done = items.filter((x) => x.g.done).length;
      const total = items.length;
      const motion = !ctx.reducedMotion;
      const timers = new Set();
      const later = (fn, ms) => {
        const id = setTimeout(() => (timers.delete(id), fn()), ms);
        timers.add(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));

      // активная запись: первая невыполненная цель, иначе № 1 — синхронно с верхом левой колонки!
      let activeIdx = items.findIndex((x) => !x.g.done);
      if (activeIdx < 0) activeIdx = 0;

      let hrTotal = 0;
      let hrDone = 0;
      let mrTotal = 0;
      let mrDone = 0;
      items.forEach(({ g }, idx) => {
        if (rankMeta(g, idx, total).master) {
          mrTotal += 1;
          if (g.done) mrDone += 1;
        } else {
          hrTotal += 1;
          if (g.done) hrDone += 1;
        }
      });

      let rankFilter = "all"; // all | hr | mr

      root.classList.add("mw");
      root.innerHTML = pageHtml();
      const $ = (q) => root.querySelector(q);
      const slips = [...root.querySelectorAll(".mw-slip")];
      const rankTabs = [...root.querySelectorAll(".mw-rtab")];
      const sealDots = [...root.querySelectorAll(".mw-seal-dot")];

      if (total) {
        selectSlip(activeIdx);
        bindCodex();
        scoutflies();
      }
      intro();

      return () => root.classList.remove("mw");

      function pageHtml() {
        const logo = ctx.art.logo('alt=""');
        const nb = ctx.neighbors ?? {};
        const caged = Array.from({ length: Math.min(done, 30) }, (_, i) =>
          `<i style="--x:${(14 + ((i * 37) % 72)).toFixed(0)}%;--y:${(16 + ((i * 53) % 66)).toFixed(0)}%;--d:${(-i * 0.41).toFixed(2)}s;--t:${(2.5 + (i % 5) * 0.38).toFixed(1)}s"></i>`,
        ).join("");

        let listHtml = "";
        let globalIdx = 0;
        groups.forEach((gr) => {
          if (groups.length > 1) {
            const gDone = gr.goals.filter((g) => g.done).length;
            listHtml += `<div class="mw-pin-group">${esc(gr.title)} · ${gDone}/${gr.goals.length}</div>`;
          }
          gr.goals.forEach((g) => {
            listHtml += slipHtml(g, globalIdx);
            globalIdx += 1;
          });
        });

        const ledgerHeading = groups.length === 1 ? groups[0].title : "Реестр контрактов";
        const tabsBar =
          total >= 4 && hrTotal > 0 && mrTotal > 0
            ? `<div class="mw-codex-tabs" role="tablist" aria-label="Закладки рангов">
                 <button type="button" role="tab" class="mw-rtab on" data-filter="all" aria-selected="true">Все <em>(${total})</em></button>
                 <button type="button" role="tab" class="mw-rtab hr" data-filter="hr" aria-selected="false">Высокий ранг <em>(${hrTotal})</em></button>
                 <button type="button" role="tab" class="mw-rtab mr" data-filter="mr" aria-selected="false">Мастер-ранг <em>(${mrTotal})</em></button>
               </div>`
            : "";

        const sealGridHtml = items
          .map(
            ({ g }, idx) =>
              `<button type="button" class="mw-seal-dot ${g.done ? "done" : ""}" data-jump="${idx}" title="№ ${esc(g.n)}: ${esc(g.title)}" aria-label="Перейти к условию № ${esc(g.n)}"><span>${esc(g.n)}</span></button>`,
          )
          .join("");

        const ecoFilled = total ? Math.round((done / total) * 6) : 0;
        const ecoPips = Array.from({ length: 6 }, (_, i) => `<i class="${i < ecoFilled ? "on" : ""}"></i>`).join("");
        const ecoStripHtml = `
          <div class="mw-eco-strip" aria-hidden="true">
            <span class="mw-eco-label"><span class="mw-eco-paws"><i></i><i></i></span>Уровень исследования</span>
            <span class="mw-eco-levels">${ecoPips}</span>
          </div>`;

        const summaryHtml = `
          <section class="mw-ledger-summary" aria-label="Сводка комиссии">
            <div class="mw-sum-head">
              <span class="mw-sum-title">Сводка комиссии</span>
              <span class="mw-ledger-count"><b>${done}</b>/${total}</span>
            </div>
            ${
              hrTotal > 0 && mrTotal > 0
                ? `<div class="mw-sum-ranks">
                     <div class="mw-sum-box">
                       <div class="mw-sum-row hr"><span><em>★</em> Высокий ранг</span><span>${hrDone}/${hrTotal}</span></div>
                       <div class="mw-sum-bar hr"><i style="width:${((hrDone / hrTotal) * 100).toFixed(1)}%"></i></div>
                     </div>
                     <div class="mw-sum-box">
                       <div class="mw-sum-row mr"><span><em>M★</em> Мастер-ранг</span><span>${mrDone}/${mrTotal}</span></div>
                       <div class="mw-sum-bar mr"><i style="width:${((mrDone / mrTotal) * 100).toFixed(1)}%"></i></div>
                     </div>
                   </div>`
                : ""
            }
            <div class="mw-seal-grid">${sealGridHtml}</div>
            <div class="mw-sum-emblem">
              <span class="mw-sum-medal" aria-hidden="true"></span>
              <div class="mw-sum-caption"><b>${done} / ${total}</b>условий закрытия</div>
            </div>
          </section>`;

        return `
          <div class="mw-page ${total ? "" : "mw-page-empty"}">
            <div class="mw-shell">
              <header class="mw-beam-top">
                <span class="mw-frame-corners" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></span>
                <div class="mw-head-left">
                  <span class="mw-pennant" aria-hidden="true"><img src="${assets}pennant.webp" alt=""></span>
                  <a class="mw-signpost" href="#/">К списку игр</a>
                </div>
                <a class="mw-notice" href="#/" aria-label="${esc(game.title)} — к списку игр">
                  ${logo ? `<span class="mw-notice-logo">${logo}</span>` : `<span class="mw-notice-name">${esc(game.title)}</span>`}
                </a>
                <h1 class="mw-sr">${esc(game.title)}</h1>
                ${
                  total
                    ? `<div class="mw-head-right" role="img" aria-label="Выполнено ${done} из ${total} условий закрытия">
                        <div class="mw-hud-progress" aria-hidden="true">
                          <div class="mw-hud-top">
                            <span class="mw-cage-label">условий закрытия</span>
                            <span class="mw-cage-plate"><b>${done}</b><span>/${total}</span></span>
                          </div>
                          ${sharpnessSvg(done, total)}
                        </div>
                        <div class="mw-cage" aria-hidden="true">
                          <span class="mw-cage-glass">
                            <span class="mw-cage-glow" style="--k:${(done / total).toFixed(3)}"></span>
                            <img src="${assets}cage.webp" alt="">
                            <span class="mw-cage-flies">${caged}</span>
                          </span>
                        </div>
                      </div>`
                    : `<div class="mw-head-right"></div>`
                }
              </header>

              ${
                total
                  ? `<main class="mw-codex-wrap" aria-label="Книга заданий Порученца">
                       ${tabsBar}
                       <div class="mw-codex">
                         <span class="mw-frame-corners" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></span>
                         <span class="mw-book-ribbon" aria-hidden="true"></span>
                         <div class="mw-spread">
                           <section class="mw-folio-list-page" aria-label="Реестр заданий">
                             <div class="mw-ledger-head">
                               <span class="mw-ledger-title">${esc(ledgerHeading)}</span>
                               <span class="mw-ledger-count"><b>${done}</b>/${total}</span>
                             </div>
                             <div class="mw-slips-list">${listHtml}</div>
                           </section>
                           <aside class="mw-folio-detail-page" aria-label="Подробный бланк выбранного задания">
                             <div class="mw-book-sticky" data-gallery></div>
                             ${ecoStripHtml}
                             ${summaryHtml}
                           </aside>
                         </div>
                       </div>
                     </main>`
                  : `<main><p class="mw-empty">Условия закрытия для этой игры ещё не заданы.</p></main>`
              }

              <footer class="mw-foot-shelf">
                <span class="mw-frame-corners" aria-hidden="true"><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></span>
                <nav class="mw-foot" aria-label="Навигация по играм">
                  ${nb.prev ? `<a class="mw-tag" href="${esc(nb.prev.href)}"><i class="mw-nail"></i>◂ ${esc(nb.prev.title)}</a>` : ""}
                  <a class="mw-tag mw-tag-back" href="#/"><i class="mw-nail"></i>К списку игр<i class="mw-nail"></i></a>
                  ${nb.next ? `<a class="mw-tag" href="${esc(nb.next.href)}">${esc(nb.next.title)} ▸<i class="mw-nail"></i></a>` : ""}
                </nav>
              </footer>
            </div>
          </div>`;
      }

      function arsenalHtml(g) {
        const blocks = (g.checklist ?? []).filter((c) => (c.items ?? []).length);
        if (!blocks.length) return "";
        return blocks
          .map((c) => {
            const list = c.items ?? [];
            const cDone = list.filter((it) => it.done).length;
            return `<div class="mw-arsenal">
              ${c.label ? `<div class="mw-arsenal-head"><span>${esc(c.label)}</span><span>${cDone}/${list.length}</span></div>` : ""}
              <div class="mw-arsenal-grid">${list
                .map(
                  (it) => `<span class="mw-arm-tag ${it.done ? "on" : ""}">
                    ${weaponIconSvg(it.title)}
                    <span>${esc(it.title)}</span>
                    <b class="mw-arm-mark" aria-hidden="true">${it.done ? "✓" : "·"}</b>
                  </span>`,
                )
                .join("")}</div>
            </div>`;
          })
          .join("");
      }

      function slipHtml(g, idx) {
        const img = ctx.safeUrl(g.image);
        const fig = g.imageFit === "contain";
        const rank = rankMeta(g, idx, total);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const allChecks = (g.checklist ?? []).flatMap((c) => c.items ?? []);
        const cDone = allChecks.filter((it) => it.done).length;

        const rightDesk = g.done
          ? `<span class="mw-slip-seal" title="Выполнено" aria-hidden="true"></span>`
          : `<span class="mw-slip-todo-mark"><i aria-hidden="true"></i>${allChecks.length ? `${cDone}/${allChecks.length}` : ""}</span>`;

        const mobState = g.done
          ? `<span class="mw-slip-mob-done"><i aria-hidden="true"></i>Выполнено</span>`
          : `<span class="mw-slip-todo-mark"><i aria-hidden="true"></i>${allChecks.length ? `${cDone} из ${allChecks.length}` : "Не выполнено"}</span>`;

        return `
          <article class="mw-slip ${g.done ? "done" : "todo"} ${fig ? "fig" : "scene"}" data-i="${idx}" data-tier="${rank.master ? "mr" : "hr"}">
            <span class="mw-slip-tack" aria-hidden="true"></span>
            <button type="button" class="mw-slip-hit" aria-pressed="false" aria-label="№${esc(g.n)}. ${esc(g.title)}${g.done ? ". Выполнено" : ". Не выполнено"}"></button>
            <div class="mw-slip-thumb" data-gallery>
              ${img ? `<img src="${esc(img)}" alt="" loading="eager" data-zoom data-caption="${esc(g.title)}">` : `<span class="mw-slip-num">${esc(g.n)}</span>`}
            </div>
            <div class="mw-slip-main">
              <div class="mw-slip-meta">
                <span class="mw-slip-num">№ ${esc(g.n)}</span>
                <span class="mw-rank-badge ${rank.master ? "master" : ""}" aria-hidden="true">${rank.label}</span>
              </div>
              <h3 class="mw-slip-title">${esc(g.title)}</h3>
            </div>
            <div class="mw-slip-right">${rightDesk}</div>
            <div class="mw-slip-mobile-body" data-gallery>
              ${g.note ? `<blockquote class="mw-book-note">«${esc(g.note)}»</blockquote>` : ""}
              ${g.details ? `<p class="mw-book-details">${esc(g.details)}</p>` : ""}
              ${arsenalHtml(g)}
              ${gallery.length ? `<div class="mw-book-gallery ${fig ? "" : "scene"}">${gallery.map((u) => `<img src="${esc(u)}" alt="" loading="eager" data-zoom data-caption="${esc(g.title)}">`).join("")}</div>` : ""}
            </div>
            <div class="mw-slip-mob-foot">
              ${mobState}
              ${link ? `<a class="mw-bookmark-link" href="${esc(link)}" target="_blank" rel="noopener">Гильдия ↗</a>` : ""}
            </div>
          </article>`;
      }

      function renderDetail(idx) {
        const box = $(".mw-book-sticky");
        if (!box || !items[idx]) return;
        const { g } = items[idx];
        const img = ctx.safeUrl(g.image);
        const fig = g.imageFit === "contain";
        const rank = rankMeta(g, idx, total);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const allChecks = (g.checklist ?? []).flatMap((c) => c.items ?? []);
        const cDone = allChecks.filter((it) => it.done).length;

        const stamp = g.done
          ? `<span class="mw-stamp-row"><span class="mw-seal" aria-hidden="true"></span><span class="mw-ink-stamp">Выполнено</span></span>`
          : `<span class="mw-stamp-row"><span class="mw-todo-stamp"><span class="mw-todo-paws" aria-hidden="true"><i></i><i></i></span><span>${allChecks.length ? `${cDone} из ${allChecks.length}` : "Не выполнено"}</span></span></span>`;

        box.innerHTML = `
          <div class="mw-book-head">
            <div class="mw-book-id">
              <span class="mw-book-num">№ ${esc(g.n)}</span>
              <span class="mw-book-rank ${rank.master ? "master" : ""}" aria-hidden="true">${rank.label}</span>
            </div>
            <div class="mw-book-turn">
              <button type="button" data-step="-1" aria-label="Предыдущее условие">◂</button>
              <span>${idx + 1} / ${total}</span>
              <button type="button" data-step="1" aria-label="Следующее условие">▸</button>
            </div>
          </div>
          <div class="mw-book-plate ${fig ? "fig" : "scene"}">
            ${img ? `<img src="${esc(img)}" alt="" loading="eager" data-zoom data-caption="${esc(g.title)}">` : `<span class="mw-book-num">№ ${esc(g.n)}</span>`}
          </div>
          <h2 class="mw-book-title">${esc(g.title)}</h2>
          ${g.note ? `<blockquote class="mw-book-note">«${esc(g.note)}»</blockquote>` : ""}
          ${g.details ? `<p class="mw-book-details">${esc(g.details)}</p>` : ""}
          ${arsenalHtml(g)}
          ${gallery.length ? `<div class="mw-book-gallery ${fig ? "" : "scene"}">${gallery.map((u) => `<img src="${esc(u)}" alt="" loading="eager" data-zoom data-caption="${esc(g.title)}">`).join("")}</div>` : ""}
          <div class="mw-book-foot">
            ${stamp}
            ${link ? `<a class="mw-bookmark-link" href="${esc(link)}" target="_blank" rel="noopener">Запись гильдии ↗</a>` : ""}
          </div>`;
      }

      function selectSlip(idx) {
        activeIdx = (idx + total) % total;
        slips.forEach((el, i) => {
          const on = i === activeIdx;
          el.classList.toggle("active", on);
          el.querySelector(".mw-slip-hit")?.setAttribute("aria-pressed", String(on));
        });
        sealDots.forEach((el, i) => el.classList.toggle("on", i === activeIdx));
        renderDetail(activeIdx);
      }

      function applyFilter(mode) {
        rankFilter = mode;
        rankTabs.forEach((btn) => {
          const on = btn.dataset.filter === mode;
          btn.classList.toggle("on", on);
          btn.setAttribute("aria-selected", String(on));
        });
        const visible = [];
        slips.forEach((el, i) => {
          const ok = mode === "all" || el.dataset.tier === mode;
          el.classList.toggle("hidden", !ok);
          if (ok) visible.push(i);
        });
        if (visible.length && !visible.includes(activeIdx)) {
          selectSlip(visible[0]);
        }
      }

      function bindCodex() {
        const listEl = $(".mw-slips-list");
        const detailEl = $(".mw-folio-detail-page");
        const tabsEl = $(".mw-codex-tabs");
        ctx.listen(listEl, "click", (e) => {
          if (e.target.closest("a, img[data-zoom]")) return;
          const slip = e.target.closest(".mw-slip");
          if (slip) selectSlip(Number(slip.dataset.i));
        });
        if (detailEl) {
          ctx.listen(detailEl, "click", (e) => {
            const jumpBtn = e.target.closest("button[data-jump]");
            if (jumpBtn) {
              const targetIdx = Number(jumpBtn.dataset.jump);
              if (rankFilter !== "all" && slips[targetIdx]?.classList.contains("hidden")) applyFilter("all");
              selectSlip(targetIdx);
              return;
            }
            const btn = e.target.closest("button[data-step]");
            if (!btn) return;
            const vis = slips.map((el, i) => (el.classList.contains("hidden") ? -1 : i)).filter((i) => i >= 0);
            if (!vis.length) return;
            const pos = Math.max(0, vis.indexOf(activeIdx));
            const next = vis[(pos + Number(btn.dataset.step) + vis.length) % vis.length];
            selectSlip(next);
          });
        }
        if (tabsEl) {
          ctx.listen(tabsEl, "click", (e) => {
            const btn = e.target.closest(".mw-rtab");
            if (btn) applyFilter(btn.dataset.filter);
          });
        }
        ctx.listen(
          window,
          "keydown",
          (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
            const cur = document.activeElement?.closest?.(".mw-slip");
            if (!cur) return;
            const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
            if (!step) return;
            e.preventDefault();
            const vis = slips.map((el, i) => (el.classList.contains("hidden") ? -1 : i)).filter((i) => i >= 0);
            const pos = vis.indexOf(Number(cur.dataset.i));
            if (pos < 0) return;
            const next = vis[Math.max(0, Math.min(vis.length - 1, pos + step))];
            selectSlip(next);
            slips[next].querySelector(".mw-slip-hit")?.focus();
            slips[next].scrollIntoView({ block: "nearest", behavior: motion ? "smooth" : "auto" });
          },
          { capture: true },
        );
      }

      // ---------- фоновые светлячки по полям деревянного стола ----------
      function scoutflies() {
        if (!motion) return;
        const layer = ctx.layer("mw-flies");
        const cv = document.createElement("canvas");
        layer.append(cv);
        const g = cv.getContext("2d");
        const dpr = Math.min(1.5, window.devicePixelRatio || 1);
        let w = 0;
        let h = 0;
        const resize = () => {
          w = window.innerWidth;
          h = window.innerHeight;
          cv.width = Math.round(w * dpr);
          cv.height = Math.round(h * dpr);
          g.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        ctx.listen(window, "resize", resize, { passive: true });
        const sp = sprite();
        const flies = Array.from({ length: 18 }, (_, i) => ({
          x: i % 2 ? Math.random() * (w * 0.14) : w - Math.random() * (w * 0.14),
          y: Math.random() * h,
          vx: (Math.random() - 0.5) * 14,
          vy: -8 - Math.random() * 14,
          ph: Math.random() * 6.28,
          s: 3.5 + Math.random() * 4.5,
          seed: Math.random() * 6.28,
        }));
        ctx.loop((now, dt) => {
          const t = now / 1000;
          g.clearRect(0, 0, w, h);
          g.globalCompositeOperation = "lighter";
          for (const f of flies) {
            f.x += (f.vx + Math.cos(t * 0.9 + f.seed) * 12) * dt;
            f.y += (f.vy + Math.sin(t * 0.7 + f.seed) * 6) * dt;
            if (f.y < -20) f.y = h + 15;
            if (f.x < -15) f.x = w + 10;
            if (f.x > w + 15) f.x = -10;
            g.globalAlpha = 0.44 + 0.36 * Math.sin(t * 4.5 + f.ph);
            g.drawImage(sp, f.x - f.s, f.y - f.s, f.s * 2, f.s * 2);
          }
          g.globalAlpha = 1;
          g.globalCompositeOperation = "source-over";
        });
      }

      // ---------- вход: рой светлячков влетает прямо в клетку-фонарь и освещает Книгу Астеры ----------
      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("mw-swarm"));
        if (!motion) return handed?.remove();
        let s = handed && ctx.handoff.data?.swarm;
        let hold;
        if (s) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : HOLD.first) - since);
        } else {
          handed?.remove();
          s = makeSwarm(ctx.layer("mw-swarm mw-direct titled going"), game, assets, esc, null);
          s.t0 = performance.now() - 1200;
          s.draw = (now) => drawSwarm(s, (now - s.t0) / 1000);
          runSwarm(s);
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
        }
        const swarm = s;
        let start = 0;
        let finished = false;
        const end = () => {
          if (finished) return;
          finished = true;
          swarm.stopped = true;
          swarm.layer.remove();
        };
        const open = () => {
          if (start || finished) return;
          const cageEl = root.querySelector(".mw-cage-glass");
          if (cageEl) {
            const cr = cageEl.getBoundingClientRect();
            if (cr.width > 0) {
              swarm.tx = cr.left + cr.width / 2;
              swarm.ty = cr.top + cr.height / 2;
              swarm.bloom?.style.setProperty("--lx", `${((swarm.tx / Math.max(1, swarm.w)) * 100).toFixed(1)}%`);
              swarm.bloom?.style.setProperty("--ly", `${((swarm.ty / Math.max(1, swarm.h)) * 100).toFixed(1)}%`);
            }
          }
          start = performance.now();
          swarm.layer.classList.add("blooming");
          later(() => swarm.layer.classList.add("leaving"), 140);
          swarm.draw = (now) => {
            const u = (now - start) / 1000;
            drawSwarm(swarm, (now - swarm.t0) / 1000, u);
            if (u > 0.92) end();
          };
          later(end, 1450);
        };
        later(open, hold);
        ctx.onCleanup(end);
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
