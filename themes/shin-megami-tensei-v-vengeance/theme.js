// Shin Megami Tensei V: Vengeance — «Мир Теней / Компендиум».
// 100% ДНК SMT V: Vengeance:
//  · баннер на главной — асимметричный V-разлом Даат (десктоп: две камеры, 3D-ядро Магацухи,
//    крупный логотип, ромбы Press Turn и чистый арт Нахобино/Qadištu; 375px: чистое вертикальное
//    разделение — сверху открытый арт без перекрытия лиц, снизу обсидиановая панель UI);
//  · сцена наведения — Даат, поток Магацухи, V-разлом и синяя гладь Мира Теней;
//  · заставка входа — диегетическая телепортация через Источник Лей-линии прямо в Мир Теней:
//    из воды поднимается 3D-печать призыва, вращается 3D-астролябия, восходит столб сине-алой
//    энергии вокруг официального логотипа и мягко раскрывается прямо на сцену Компендиума;
//  · страница — 100vh интерактивный Компендиум Мира Теней с благородной сапфировой водой,
//    световыми лучами призыва от 3D-печати к витрине, сбалансированными панелями и чётким HUD.
(() => {
  "use strict";

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

  // ---------- 3D-ядро Магацухи с радиальной шкалой прогресса (0..1) ----------
  const CORE_R = 45;
  const CORE_C = 2 * Math.PI * CORE_R;

  function magatsuhiCoreHtml(assets, done, total, cls) {
    const k = total ? clamp01(done / total) : 0;
    const dash = (CORE_C * k).toFixed(1);
    const val = total ? `<b>${done}</b><span>/${total}</span>` : `<span>—</span>`;
    const state = k >= 1 ? "is-full" : done === 0 ? "is-zero" : "is-part";
    return `
      <span class="smt-core ${cls} ${state}" aria-hidden="true">
        <img class="smt-core-img" src="${assets}magatsuhi.webp" alt="" draggable="false">
        <svg class="smt-core-ring" viewBox="0 0 100 100" focusable="false">
          <circle class="smt-core-track" cx="50" cy="50" r="${CORE_R}"/>
          ${k > 0 ? `<circle class="smt-core-fill" cx="50" cy="50" r="${CORE_R}" stroke-dasharray="${dash} ${CORE_C.toFixed(1)}"/>` : ""}
        </svg>
        <span class="smt-core-val">${val}</span>
      </span>`;
  }

  // ---------- фирменные ромбовидные иконки Press Turn (чёткий вектор) ----------
  const PT_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><polygon class="smt-pt-o" points="12,1.4 22.6,12 12,22.6 1.4,12"/><polygon class="smt-pt-i" points="12,5.6 18.4,12 12,18.4 5.6,12"/><polygon class="smt-pt-s" points="12,3.4 13.7,10.3 20.6,12 13.7,13.7 12,20.6 10.3,13.7 3.4,12 10.3,10.3"/></svg>`;

  function turnsHtml(list) {
    return list
      .map((g, i) => `<i class="smt-pt ${g.done ? "on" : ""}" style="--i:${i}">${PT_SVG}</i>`)
      .join("");
  }

  function turnsCountHtml(done, total, limit = 40) {
    const n = Math.min(total, limit);
    return Array.from(
      { length: n },
      (_, i) => `<i class="smt-pt ${i < done ? "on" : ""}" style="--i:${i}">${PT_SVG}</i>`,
    ).join("");
  }

  const CHEV_L = `<svg viewBox="0 0 24 36" aria-hidden="true" focusable="false"><polyline points="17,4 6,18 17,32"/><polyline class="smt-chev-in" points="21,10 13,18 21,26"/></svg>`;
  const CHEV_R = `<svg viewBox="0 0 24 36" aria-hidden="true" focusable="false"><polyline points="7,4 18,18 7,32"/><polyline class="smt-chev-in" points="3,10 11,18 3,26"/></svg>`;

  // ---------- предзагрузка текстур Мира Теней для плавной заставки ----------
  const texCache = new Map();
  function loadTex(url) {
    if (!url) return null;
    if (texCache.has(url)) return texCache.get(url);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    img.decode?.().catch(() => {});
    texCache.set(url, img);
    return img;
  }

  function preloadWorld(assets) {
    loadTex(`${assets}water.webp`);
    loadTex(`${assets}seal.webp`);
    loadTex(`${assets}halo.webp`);
  }

  // ---------- заставка: Источник Лей-линии → погружение в Мир Теней ----------
  const COVER_MS = 720;
  const HOLD = { direct: 580, repeat: 240, handoff: 240, first: 640 };

  function makeOrbSprite(r, g, b) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 96;
    const c = cv.getContext("2d");
    const gr = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, "rgba(255,250,252,0.95)");
    gr.addColorStop(0.2, `rgba(${r},${g},${b},0.9)`);
    gr.addColorStop(0.48, `rgba(${r},${g},${b},0.3)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = gr;
    c.fillRect(0, 0, 96, 96);
    return cv;
  }

  function makeDescent(layer, game, assets, esc, ox, oy) {
    preloadWorld(assets);
    const canvas = document.createElement("canvas");
    const title = document.createElement("div");
    title.className = "smt-bloom-title";
    title.innerHTML = game.logo
      ? `<span class="smt-bloom-logo"><img src="${esc(game.logo)}" alt="${esc(game.title)}"></span>`
      : `<span>${esc(game.title)}</span>`;
    layer.append(canvas, title);

    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext("2d");
    g.scale(dpr, dpr);

    const orbRed = makeOrbSprite(255, 42, 76);
    const orbCyan = makeOrbSprite(48, 206, 255);

    // поток искр Лей-линии и Магацухи, непрерывно поднимающийся от печати призыва
    const sparks = [];
    for (let i = 0; i < 64; i++) {
      const pillar = i < 42;
      const spread = pillar ? (Math.random() - 0.5) * Math.min(w * 0.36, 460) : (Math.random() - 0.5) * w;
      sparks.push({
        x: w * 0.5 + spread,
        y: Math.random() * h,
        vy: -(75 + Math.random() * 195),
        r: (pillar ? 3 : 5) + Math.random() * (pillar ? 9 : 14),
        cyan: i % 3 !== 0,
        a: 0.35 + Math.random() * 0.55,
        ph: Math.random() * Math.PI * 2,
        pillar,
      });
    }

    return {
      layer,
      canvas,
      title,
      g,
      w,
      h,
      ox,
      oy,
      water: loadTex(`${assets}water.webp`),
      seal: loadTex(`${assets}seal.webp`),
      halo: loadTex(`${assets}halo.webp`),
      orbRed,
      orbCyan,
      sparks,
      t0: performance.now(),
      draw: null,
      stopped: false,
    };
  }

  function runDescent(b) {
    let last = performance.now();
    const tick = (now) => {
      if (b.stopped || !b.layer.isConnected) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      b.draw?.(now, dt);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function drawWorldScene(b, envAlpha, sealScale, haloAlpha, haloScale, pillarAlpha, bt) {
    const { g, w, h } = b;
    const cx = w * 0.5;
    const sealY = h * 0.78;
    const haloY = h * 0.45;

    // 1. сапфировая водная гладь Мира Теней (screen — верх картинки чисто чёрный, без шва при раскрытии)
    if (envAlpha > 0.01) {
      const waterH = h * 0.56;
      const waterTop = h - waterH * (0.76 + 0.24 * envAlpha);
      g.save();
      g.globalCompositeOperation = "screen";
      g.globalAlpha = envAlpha * 0.56;
      if (b.water?.complete && b.water.naturalWidth) {
        g.drawImage(b.water, 0, waterTop, w, waterH);
      } else {
        const wg = g.createLinearGradient(0, waterTop, 0, h);
        wg.addColorStop(0, "rgba(8,26,56,0)");
        wg.addColorStop(0.5, "rgba(18,76,142,0.45)");
        wg.addColorStop(1, "rgba(10,40,86,0.75)");
        g.fillStyle = wg;
        g.fillRect(0, waterTop, w, waterH);
      }
      g.restore();

      // тонкая багровая сетка Даат в верхней части бездны
      g.save();
      g.globalAlpha = envAlpha * 0.14;
      g.strokeStyle = "#ff3050";
      g.lineWidth = 1;
      const step = 36;
      const offY = (bt * 16) % step;
      g.beginPath();
      for (let x = 0; x <= w; x += step) (g.moveTo(x + 0.5, 0), g.lineTo(x + 0.5, h * 0.65));
      for (let y = offY; y <= h * 0.65; y += step) (g.moveTo(0, y + 0.5), g.lineTo(w, y + 0.5));
      g.stroke();
      g.restore();
    }

    // 2. вращающаяся 3D-астролябия Мира Теней позади логотипа (живое движение на каждом кадре)
    if (haloAlpha > 0.01 && b.halo?.complete && b.halo.naturalWidth) {
      const sz = Math.min(w * 0.54, h * 0.68) * haloScale;
      g.save();
      g.translate(cx, haloY);
      g.rotate(bt * 0.38);
      g.globalAlpha = haloAlpha * 0.52;
      g.globalCompositeOperation = "screen";
      g.drawImage(b.halo, -sz / 2, -sz / 2, sz, sz);
      g.restore();
    }

    // 3. вертикальный столб энергии Лей-линии (кобальтовое ядро Нахобино + алые ленты Магацухи)
    if (pillarAlpha > 0.01) {
      const pw = Math.min(w * 0.42, 520);
      const pulse = 0.9 + 0.1 * Math.sin(bt * 5.2);
      g.save();
      g.globalCompositeOperation = "lighter";

      // широкая ало-синяя завеса столба
      g.globalAlpha = pillarAlpha * 0.34 * pulse;
      const bgP = g.createLinearGradient(cx - pw * 0.6, 0, cx + pw * 0.6, 0);
      bgP.addColorStop(0, "rgba(255,48,80,0)");
      bgP.addColorStop(0.24, "rgba(255,42,76,0.48)");
      bgP.addColorStop(0.5, "rgba(42,196,255,0.72)");
      bgP.addColorStop(0.76, "rgba(255,42,76,0.48)");
      bgP.addColorStop(1, "rgba(255,48,80,0)");
      g.fillStyle = bgP;
      g.fillRect(cx - pw * 0.6, 0, pw * 1.2, sealY + 30);

      // центральный восходящий луч Источника Лей-линии
      g.globalAlpha = pillarAlpha * 0.46 * pulse;
      const coreP = g.createLinearGradient(cx - pw * 0.16, 0, cx + pw * 0.16, 0);
      coreP.addColorStop(0, "rgba(66,204,255,0)");
      coreP.addColorStop(0.5, "rgba(180,242,255,0.72)");
      coreP.addColorStop(1, "rgba(66,204,255,0)");
      g.fillStyle = coreP;
      g.fillRect(cx - pw * 0.16, 0, pw * 0.32, sealY + 12);

      // два мягких восходящих витка энергии по бокам столба
      for (let s = 0; s < 2; s++) {
        g.beginPath();
        const col = s === 0 ? "rgba(66,204,255,0.65)" : "rgba(255,52,88,0.58)";
        const phase = bt * 3.2 + s * Math.PI;
        for (let y = sealY; y >= 0; y -= 14) {
          const prog = (sealY - y) / Math.max(1, sealY);
          const x = cx + Math.sin(prog * 7.5 - phase) * (pw * (0.28 - prog * 0.1));
          if (y === sealY) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.strokeStyle = col;
        g.lineWidth = 2.4;
        g.globalAlpha = pillarAlpha * 0.52;
        g.stroke();
      }
      g.restore();
    }

    // 4. настоящая 3D-печать призыва World of Shadows в перспективе на воде + живые расходящиеся волны
    if (envAlpha > 0.01) {
      const sw = Math.min(w * 0.56, 620) * sealScale;
      const sh = sw * (281 / 1041);
      g.save();
      g.globalAlpha = envAlpha * 0.94;
      if (b.seal?.complete && b.seal.naturalWidth) {
        g.drawImage(b.seal, cx - sw / 2, sealY - sh / 2, sw, sh);
      }
      // непрерывные расходящиеся круги по воде (ни одного замершего кадра!)
      g.globalCompositeOperation = "lighter";
      for (let k = 0; k < 3; k++) {
        const rp = (bt * 0.95 + k / 3) % 1;
        const rrx = sw * (0.32 + easeOut(rp) * 0.48);
        const rry = rrx * 0.27;
        g.globalAlpha = envAlpha * (1 - rp) * 0.65;
        g.strokeStyle = k === 1 ? "#ff3858" : "#42ccff";
        g.lineWidth = 2.2 * (1 - rp * 0.5);
        g.beginPath();
        g.ellipse(cx, sealY, rrx, rry, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }

    // 5. непрерывный восходящий поток искр Лей-линии и Магацухи
    if (pillarAlpha > 0.01) {
      g.save();
      g.globalCompositeOperation = "lighter";
      for (const s of b.sparks) {
        let y = (s.y + bt * s.vy) % (h + 80);
        if (y < -40) y += h + 80;
        const x = s.x + Math.sin(bt * 2.6 + s.ph) * (s.pillar ? 18 : 10);
        const sz = s.r * (0.85 + 0.2 * Math.sin(bt * 4 + s.ph));
        g.globalAlpha = s.a * pillarAlpha * 0.72;
        g.drawImage(s.cyan ? b.orbCyan : b.orbRed, x - sz, y - sz, sz * 2, sz * 2);
      }
      g.restore();
    }
  }

  function drawDescentIn(b, t, bt) {
    const { g, w, h, ox, oy } = b;
    g.clearRect(0, 0, w, h);

    // мягкий обсидианово-индиговый покров расходится из кликнутого баннера
    const veil = easeOut(clamp01(t / 0.54));
    const rad = Math.hypot(w, h) * (0.14 + veil * 1.15);
    const bg = g.createRadialGradient(ox, oy, rad * 0.12, ox, oy, rad);
    bg.addColorStop(0, `rgba(7, 3, 8, ${Math.min(1, veil * 1.18)})`);
    bg.addColorStop(0.68, `rgba(14, 4, 12, ${Math.min(0.98, veil * 1.05)})`);
    bg.addColorStop(1, `rgba(5, 2, 7, ${clamp01((t - 0.3) / 0.28)})`);
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const env = easeOut(clamp01((t - 0.08) / 0.46));
    const sealScale = 0.52 + 0.48 * easeOut(clamp01((t - 0.1) / 0.5));
    const haloAlpha = easeOut(clamp01((t - 0.14) / 0.44));
    const haloScale = 0.78 + 0.22 * haloAlpha;
    const pillar = easeOut(clamp01((t - 0.16) / 0.42));

    drawWorldScene(b, env, sealScale, haloAlpha, haloScale, pillar, bt);
    return t >= COVER_MS / 1000;
  }

  function drawDescentOut(b, u, _dt, bt) {
    const { g, w, h } = b;
    g.clearRect(0, 0, w, h);

    // мягкое бесшовное раскрытие прямо на сцену Компендиума (без угловых шторок и скачков HUD)
    const p = clamp01(u / 0.58);
    const fade = 1 - easeInOut(p);

    if (fade > 0.005) {
      // фон растворяется от центра к краям, открывая уже стоящую на той же печати страницу
      const cx = w * 0.5;
      const cy = h * 0.54;
      const hole = Math.hypot(w, h) * easeOut(p) * 0.85;
      const bg = g.createRadialGradient(cx, cy, Math.max(1, hole * 0.45), cx, cy, Math.max(2, hole + 280));
      bg.addColorStop(0, `rgba(7, 3, 8, ${fade * 0.35})`);
      bg.addColorStop(0.6, `rgba(8, 3, 9, ${fade * 0.88})`);
      bg.addColorStop(1, `rgba(7, 3, 8, ${fade})`);
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      drawWorldScene(b, fade, 1 + easeOut(p) * 0.12, fade, 1 + easeOut(p) * 0.42, fade, bt);
    }

    // финальная вспышка-кольцо призыва, передающая эстафету реальному кругу на странице
    const ringP = clamp01(u / 0.56);
    if (ringP > 0 && ringP < 1) {
      const rx = Math.min(w * 0.56, 620) * (0.45 + easeOut(ringP) * 0.65);
      const ry = rx * 0.27;
      g.save();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = (1 - ringP) * 0.72;
      g.strokeStyle = "#42ccff";
      g.lineWidth = 3 * (1 - ringP * 0.6);
      g.beginPath();
      g.ellipse(w * 0.5, h * 0.78, rx, ry, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    return p >= 1;
  }

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("smt-bloom") === "1";
      sessionStorage.setItem("smt-bloom", "1");
      return seen;
    } catch {
      return false;
    }
  }

  GameThemes.register("shin-megami-tensei-v-vengeance", {
    // ---------- главная: асимметричный V-разлом Даат ----------
    banner(b) {
      const { done, total } = b.progress;
      const logo = b.art.logo('alt=""');
      const turns = total ? turnsCountHtml(done, total, 24) : "";
      b.el.innerHTML = `
        <span class="smt-ban-frame">
          <span class="smt-ban">
            <span class="smt-ban-bg" aria-hidden="true"></span>
            <span class="smt-ban-art">${b.art.hero('alt=""')}</span>
            <span class="smt-ban-waterglow" aria-hidden="true"></span>
            <span class="smt-ban-mob-div" aria-hidden="true"></span>
            <span class="smt-ban-hud">
              <span class="smt-ban-halo" aria-hidden="true"></span>
              <span class="smt-ban-top">
                ${magatsuhiCoreHtml(b.assets, done, total, "smt-ban-core")}
                ${logo ? `<span class="smt-ban-logo">${logo}</span>` : `<span class="smt-ban-name" aria-hidden="true">${b.esc(b.game.title)}</span>`}
              </span>
              ${turns ? `<span class="smt-ban-turns" aria-hidden="true">${turns}</span>` : ""}
              <span class="smt-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
            </span>
            <span class="smt-ban-rift" aria-hidden="true"></span>
          </span>
        </span>`;
    },

    // ---------- главная: сцена наведения — Даат, V-разлом, поток Магацухи и вода Мира Теней ----------
    stage(s) {
      preloadWorld(s.assets);
      const orbs = Array.from({ length: 24 }, (_, i) => {
        const x = (i * 39 + 7) % 98;
        const y = 12 + ((i * 51) % 78);
        const cyan = i % 4 === 0 ? " is-cyan" : "";
        return `<i class="${cyan}" style="--x:${x}vw;--y:${y}vh;--d:${((i * 0.27) % 2.4).toFixed(2)}s;--t:${(2.8 + (i % 5) * 0.55).toFixed(1)}s;--s:${8 + (i % 4) * 5}px"></i>`;
      }).join("");
      s.el.innerHTML = `
        <div class="smt-hv">
          <div class="smt-hv-art">${s.art.hero('alt=""')}</div>
          <div class="smt-hv-grid"></div>
          <div class="smt-hv-haze"></div>
          <div class="smt-hv-water"></div>
          <div class="smt-hv-rift"></div>
          <div class="smt-hv-orbs">${orbs}</div>
        </div>`;
    },

    // ---------- главная: плавное начало заставки ----------
    cover(t) {
      const ban = document
        .querySelector('.gbanner[data-game="shin-megami-tensei-v-vengeance"]')
        ?.getBoundingClientRect();
      const ox = ban ? ban.left + ban.width * 0.5 : window.innerWidth / 2;
      const oy = ban ? ban.top + ban.height * 0.5 : window.innerHeight / 2;
      const b = makeDescent(t.layer("smt-bloom"), t.game, t.assets, t.esc, ox, oy);
      t.data.bloom = b;
      t.data.started = performance.now();
      t.data.seen = seenBefore();
      setTimeout(() => b.title.classList.add("in"), 300);
      return new Promise((resolve) => {
        const start = performance.now();
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        b.draw = (now) => {
          const sec = (now - start) / 1000;
          if (drawDescentIn(b, sec, (now - b.t0) / 1000)) finish();
        };
        runDescent(b);
        setTimeout(() => {
          if (done) return;
          drawDescentIn(b, 9, 1);
          finish();
        }, COVER_MS + 220);
      });
    },

    // ---------- страница игры — экран Компендиума Мира Теней во всю высоту ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const cond = ctx.conditions;
      const groups = (cond?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
      const goals = groups.flatMap((gr) => gr.goals);
      const done = goals.filter((g) => g.done).length;
      const total = goals.length;
      const motion = !ctx.reducedMotion;
      const frame = [];
      const sel = { race: 0, i: 0 };

      root.classList.add("smt");
      root.innerHTML = pageHtml();
      const $ = (q) => root.querySelector(q);
      const arena = $(".smt-arena");
      const showcase = $(".smt-showcase");
      const dotsEl = $(".smt-stage-dots");

      backdrop();
      if (groups.length) {
        races();
        keys();
        selectRace(firstRace(), firstGoal(firstRace()), false);
      }
      magatsuhi();
      intro();
      if (frame.length) ctx.loop((now, dt) => frame.forEach((fn) => fn(now, dt)));

      return () => root.classList.remove("smt");

      // ---------- разметка страницы ----------
      function pageHtml() {
        const logo = ctx.art.logo('alt=""');
        const nb = ctx.neighbors ?? {};
        const hudCols = total <= 10 ? Math.max(1, total) : Math.ceil(total / 2);
        return `
          <div class="smt-page ${groups.length ? "" : "smt-page-empty"}">
            <header class="smt-hud">
              <div class="smt-hud-prog" role="img" aria-label="Выполнено ${done} из ${total}">
                ${magatsuhiCoreHtml(assets, done, total, "smt-hud-core")}
              </div>
              <div class="smt-hud-title">
                ${logo ? `<span class="smt-hud-logo">${logo}</span>` : ""}
                <h1 class="${logo ? "smt-sr" : "smt-hud-name"}">${esc(game.title)}</h1>
                <span class="smt-hud-kicker">Компендиум условий закрытия</span>
              </div>
              <div class="smt-hud-turns" style="--cols:${hudCols}" aria-hidden="true">${turnsHtml(goals)}</div>
            </header>

            ${
              groups.length
                ? `
            <aside class="smt-side">
              <div class="smt-races" role="tablist" aria-orientation="vertical" aria-label="Группы условий">
                ${groups
                  .map((gr, ri) => {
                    const d = gr.goals.filter((g) => g.done).length;
                    return `
                  <button type="button" role="tab" class="smt-race" id="smt-race-${ri}" data-race="${ri}" aria-controls="smt-arena" aria-selected="false" tabindex="-1">
                    <span class="smt-race-name">${esc(gr.title)}</span>
                    <span class="smt-race-count ${d === 0 ? "is-zero" : ""}">${d}/${gr.goals.length}</span>
                    <span class="smt-race-turns" aria-hidden="true">${turnsHtml(gr.goals)}</span>
                  </button>`;
                  })
                  .join("")}
              </div>
              <h2 class="smt-sec smt-index-head">Записи</h2>
              <ol class="smt-index-list"></ol>
            </aside>

            <section class="smt-arena" id="smt-arena" role="tabpanel">
              <div class="smt-sky-art" aria-hidden="true">${ctx.art.hero('alt=""')}</div>
              <div class="smt-halo" aria-hidden="true"></div>
              <div class="smt-floor" aria-hidden="true">
                <i class="smt-water-tex"></i>
                <i class="smt-caustics"></i>
                <i class="smt-seal"></i>
                <i class="smt-summon"></i>
              </div>
              <div class="smt-beam" aria-hidden="true"></div>
              <div class="smt-stagebox" data-gallery>
                <div class="smt-showcase" role="region" aria-label="Выбранное условие" tabindex="0"></div>
                <button type="button" class="smt-arrow smt-arrow-l" data-step="-1" aria-label="Предыдущее условие">${CHEV_L}</button>
                <button type="button" class="smt-arrow smt-arrow-r" data-step="1" aria-label="Следующее условие">${CHEV_R}</button>
                <div class="smt-stage-dots" aria-hidden="true"></div>
              </div>
            </section>

            <aside class="smt-plate" aria-live="polite"></aside>

            <footer class="smt-prompts">
              <div class="smt-prompts-keys">
                <span class="smt-prompt">
                  <button type="button" class="smt-key" data-step="-1" aria-label="Предыдущее условие">◀</button><button type="button" class="smt-key" data-step="1" aria-label="Следующее условие">▶</button><span class="smt-prompt-lbl">Условие</span>
                </span>
                <span class="smt-sep" aria-hidden="true"></span>
                <span class="smt-prompt">
                  <button type="button" class="smt-key" data-race="-1" aria-label="Предыдущая группа"><span class="smt-kb">Q</span><span class="smt-pad">L</span></button><button type="button" class="smt-key" data-race="1" aria-label="Следующая группа"><span class="smt-kb">E</span><span class="smt-pad">R</span></button><span class="smt-prompt-lbl">Группа</span>
                </span>
              </div>
              <div class="smt-prompts-nav">
                ${nb.prev ? `<a class="smt-nb" href="${esc(nb.prev.href)}">◂ ${esc(nb.prev.title)}</a>` : ""}
                ${nb.next ? `<a class="smt-nb" href="${esc(nb.next.href)}">${esc(nb.next.title)} ▸</a>` : ""}
              </div>
              <a class="smt-back" href="#/">
                <span class="smt-key smt-key-esc"><span class="smt-kb">Esc</span><span class="smt-pad">B</span></span>
                <span class="smt-back-arrow" aria-hidden="true">←</span>
                <span class="smt-back-txt">Назад</span>
              </a>
            </footer>`
                : `
            <section class="smt-arena smt-arena-empty">
              <div class="smt-sky-art" aria-hidden="true">${ctx.art.hero('alt=""')}</div>
              <div class="smt-floor" aria-hidden="true"><i class="smt-water-tex"></i><i class="smt-caustics"></i><i class="smt-seal"></i></div>
              <p class="smt-empty">Условия закрытия для этой игры ещё не заданы.</p>
            </section>
            <footer class="smt-prompts">
              <a class="smt-back" href="#/">
                <span class="smt-key smt-key-esc"><span class="smt-kb">Esc</span><span class="smt-pad">B</span></span>
                <span class="smt-back-arrow" aria-hidden="true">←</span>
                <span class="smt-back-txt">Назад</span>
              </a>
            </footer>`
            }
          </div>`;
      }

      function stateTag(g) {
        return g.done
          ? `<span class="smt-tag smt-tag-on">Выполнено</span>`
          : `<span class="smt-tag">Не выполнено</span>`;
      }

      // ---------- фон: багровая сетка Даат ----------
      function backdrop() {
        const bg = ctx.layer("smt-backdrop");
        bg.style.backgroundImage = `url("${assets}grid.webp")`;
        if (!motion) return;
        let y = -1;
        frame.push(() => {
          if (window.scrollY === y) return;
          y = window.scrollY;
          bg.style.transform = `translate3d(0, ${(-y * 0.08).toFixed(1)}px, 0) scale(1.12)`;
        });
      }

      // ---------- категории и записи ----------
      function firstRace() {
        const ri = groups.findIndex((gr) => gr.goals.some((g) => !g.done));
        return ri < 0 ? 0 : ri;
      }

      function firstGoal(ri) {
        const i = groups[ri].goals.findIndex((g) => !g.done);
        return i < 0 ? 0 : i;
      }

      function races() {
        const tabs = $(".smt-races");
        ctx.listen(tabs, "click", (e) => {
          const tab = e.target.closest(".smt-race");
          if (tab) selectRace(+tab.dataset.race, 0, true);
        });
        ctx.listen(tabs, "keydown", (e) => {
          const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
          if (d) {
            e.preventDefault();
            stepRace(d, true);
          } else if (e.key === "Home" || e.key === "End") {
            e.preventDefault();
            selectRace(e.key === "Home" ? 0 : groups.length - 1, 0, true);
          } else return;
          root.querySelector(`#smt-race-${sel.race}`)?.focus();
        });
        ctx.listen($(".smt-index-list"), "click", (e) => {
          const b = e.target.closest(".smt-entry");
          if (b) selectGoal(+b.dataset.i, motion);
        });
        ctx.listen(dotsEl, "click", (e) => {
          const d = e.target.closest("[data-i]");
          if (d) selectGoal(+d.dataset.i, motion);
        });
      }

      function stepRace(d, user) {
        selectRace((sel.race + d + groups.length) % groups.length, 0, user);
      }

      function selectRace(ri, i, user) {
        sel.race = ri;
        root.querySelectorAll(".smt-race").forEach((t, j) => {
          t.setAttribute("aria-selected", String(j === ri));
          t.tabIndex = j === ri ? 0 : -1;
        });
        arena.setAttribute("aria-labelledby", `smt-race-${ri}`);
        const gr = groups[ri];
        $(".smt-index-list").innerHTML = gr.goals
          .map(
            (g, j) => `
            <li><button type="button" class="smt-entry ${g.done ? "done" : ""}" data-i="${j}">
              <span class="smt-entry-n">${esc(g.n)}</span>
              <span class="smt-entry-name">${esc(g.title)}</span>
              <span class="smt-entry-state" aria-hidden="true">${g.done ? "✓" : ""}</span>
            </button></li>`,
          )
          .join("");
        selectGoal(i, user && motion);
      }

      function renderActor(g, imgUrl, asScene) {
        if (!imgUrl) {
          showcase.innerHTML = `
            <figure class="smt-actor smt-actor-blank ${g.done ? "done" : ""}">
              <span class="smt-demon-blank">№ ${esc(g.n)}</span>
            </figure>`;
          return;
        }
        if (asScene) {
          showcase.innerHTML = `
            <figure class="smt-actor smt-actor-scene ${g.done ? "done" : ""}">
              <div class="smt-holo">
                <img src="${esc(imgUrl)}" alt="${esc(g.title)}" draggable="false" data-zoom data-caption="${esc(g.title)}">
                <span class="smt-holo-bezel" aria-hidden="true"></span>
              </div>
            </figure>`;
        } else {
          showcase.innerHTML = `
            <figure class="smt-actor smt-actor-fig ${g.done ? "done" : ""}">
              <img src="${esc(imgUrl)}" alt="${esc(g.title)}" draggable="false" data-zoom data-caption="${esc(g.title)}">
              <span class="smt-actor-shadow" aria-hidden="true"></span>
            </figure>`;
          // широкоформатный кадр (16:9) автоматически переводим в голографическую витрину
          const im = showcase.querySelector("img");
          const checkWide = () => {
            if (im.naturalWidth && im.naturalHeight && im.naturalWidth / im.naturalHeight > 1.35) {
              renderActor(g, imgUrl, true);
            }
          };
          if (im.complete) checkWide();
          else im.addEventListener("load", checkWide, { once: true });
        }
      }

      // ---------- центральная витрина активного условия ----------
      function selectGoal(i, pulse) {
        const list = groups[sel.race].goals;
        sel.i = (i + list.length) % list.length;
        const g = list[sel.i];
        const imgUrl = ctx.safeUrl(g.image);

        root.querySelectorAll(".smt-entry").forEach((b, j) => b.classList.toggle("cur", j === sel.i));
        root.querySelector(`.smt-entry[data-i="${sel.i}"]`)?.scrollIntoView({ block: "nearest" });

        renderActor(g, imgUrl, g.imageFit !== "contain");

        const idxLabel = `${String(sel.i + 1).padStart(2, "0")} / ${String(list.length).padStart(2, "0")}`;
        dotsEl.innerHTML = `
          <span class="smt-dots-row">
            ${list
              .map(
                (item, j) =>
                  `<button type="button" class="smt-dot ${j === sel.i ? "cur" : ""} ${item.done ? "done" : ""}" data-i="${j}" aria-label="Условие №${esc(item.n)}"></button>`,
              )
              .join("")}
          </span>
          <span class="smt-dots-num">${idxLabel}</span>`;

        plate(g, idxLabel);
        arena.classList.toggle("done", !!g.done);

        const multi = list.length > 1;
        root.querySelectorAll(".smt-arrow").forEach((a) => (a.hidden = !multi));

        if (pulse) {
          for (const c of ["smt-summon-on", "smt-scan"]) {
            for (const el of [arena, $(".smt-plate")]) {
              el.classList.remove(c);
              void el.offsetWidth;
              el.classList.add(c);
            }
          }
        }
      }

      // ---------- правая панель: лист статуса демона SMT V ----------
      function plate(g, idxLabel) {
        const checklist = (g.checklist ?? [])
          .map(
            (c) => `
            <div class="smt-skills">
              <h3 class="smt-sec">${esc(c.label || "Условия")}</h3>
              <ul>${(c.items ?? [])
                .map(
                  (it) =>
                    `<li class="${it.done ? "on" : ""}"><i aria-hidden="true"></i><span>${esc(it.title)}</span><b>${it.done ? "✓" : ""}</b></li>`,
                )
                .join("")}</ul>
            </div>`,
          )
          .join("");
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const gr = groups[sel.race];
        const grDone = gr.goals.filter((x) => x.done).length;
        const plateEl = $(".smt-plate");
        plateEl.classList.toggle("is-done", !!g.done);
        plateEl.innerHTML = `
          <div class="smt-plate-ribbon">
            <span class="smt-plate-race">${esc(gr.title)}</span>
            <span class="smt-plate-idx">${idxLabel}</span>
          </div>
          <div class="smt-plate-body">
            <div class="smt-id">
              <span class="smt-lv" aria-hidden="true"><small>№</small><b>${esc(g.n)}</b></span>
              <div class="smt-id-text">
                <h2 class="smt-id-name">${esc(g.title)}</h2>
              </div>
            </div>
            <div class="smt-status-row">
              ${stateTag(g)}
              <span class="smt-status-rule" aria-hidden="true"></span>
            </div>
            ${checklist}
            ${g.note ? `<blockquote class="smt-note">${esc(g.note)}</blockquote>` : ""}
            ${g.details ? `<p class="smt-details">${esc(g.details)}</p>` : ""}
            ${
              gallery.length
                ? `<div class="smt-gallery" data-gallery>${gallery
                    .map((u) => `<img src="${esc(u)}" alt="" loading="lazy" data-zoom data-caption="${esc(g.title)}">`)
                    .join("")}</div>`
                : ""
            }
            ${
              link
                ? `<a class="smt-lore" href="${esc(link)}" target="_blank" rel="noopener"><span class="smt-lore-key" aria-hidden="true">Y</span><span>Подробнее</span><span class="smt-lore-arr" aria-hidden="true">↗</span></a>`
                : ""
            }
          </div>
          <div class="smt-plate-foot" aria-hidden="true">
            <span class="smt-plate-turns">${turnsHtml(gr.goals)}</span>
            <span class="smt-plate-frac">${grDone}/${gr.goals.length}</span>
          </div>`;
      }

      // ---------- управление: стрелки, клики, свайпы, Q/E ----------
      function keys() {
        ctx.listen($(".smt-stagebox"), "click", (e) => {
          const a = e.target.closest(".smt-arrow");
          if (a) selectGoal(sel.i + +a.dataset.step, motion);
        });
        ctx.listen($(".smt-prompts"), "click", (e) => {
          const b = e.target.closest("button");
          if (!b) return;
          if (b.dataset.step) selectGoal(sel.i + +b.dataset.step, motion);
          else if (b.dataset.race) stepRace(+b.dataset.race, true);
        });
        ctx.listen(window, "keydown", (e) => {
          if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
          if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
          const key = e.key.toLowerCase();
          if (key === "q" || key === "й") return stepRace(-1, true);
          if (key === "e" || key === "у") return stepRace(1, true);
          if (e.target.closest?.(".smt-races")) return;
          const n = groups[sel.race].goals.length;
          const to = { ArrowRight: sel.i + 1, ArrowLeft: sel.i - 1, Home: 0, End: n - 1 }[e.key];
          if (to == null) return;
          e.preventDefault();
          selectGoal(to, motion);
        });
        let x0 = null;
        ctx.listen(showcase, "pointerdown", (e) => (x0 = e.pointerType === "mouse" ? null : e.clientX), { passive: true });
        ctx.listen(
          showcase,
          "pointerup",
          (e) => {
            if (x0 == null) return;
            const dx = e.clientX - x0;
            x0 = null;
            if (Math.abs(dx) > 40) selectGoal(sel.i + (dx < 0 ? 1 : -1), motion);
          },
          { passive: true },
        );
      }

      // ---------- вход: погружение через Лей-линию в Мир Теней ----------
      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("smt-bloom"));
        if (!motion) return handed?.remove();
        let b = handed && ctx.handoff.data?.bloom;
        let hold;
        if (b) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : HOLD.first) - since);
        } else {
          handed?.remove();
          b = makeDescent(ctx.layer("smt-bloom smt-direct"), game, assets, esc, window.innerWidth / 2, window.innerHeight / 2);
          const t0 = b.t0;
          b.draw = (now) => drawDescentIn(b, 9, (now - t0) / 1000);
          drawDescentIn(b, 9, 0);
          runDescent(b);
          b.title.classList.add("in");
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
        }
        const bloom = b;
        let start = 0;
        let finished = false;
        const end = () => {
          if (finished) return;
          finished = true;
          bloom.stopped = true;
          bloom.layer.remove();
        };
        const open = () => {
          if (start || finished) return;
          start = performance.now();
          bloom.title.classList.add("out");
          bloom.draw = (now, dt) => {
            if (drawDescentOut(bloom, (now - start) / 1000, dt, (now - bloom.t0) / 1000)) end();
          };
          timers.push(setTimeout(end, 1500));
        };
        const timers = [setTimeout(open, hold)];
        ctx.onCleanup(() => (timers.forEach(clearTimeout), end()));
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }

      // ---------- Магацухи: фоновые капли энергии за панелями (никогда не зашумляют шапку) ----------
      function magatsuhi() {
        if (!motion) return;
        const layer = ctx.layer("smt-mag");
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

        const redSpr = makeOrbSprite(255, 52, 82);
        const cyanSpr = makeOrbSprite(62, 206, 255);

        const orbs = [];
        const ambient = () => Math.round(14 * Math.min(1.5, Math.max(0.35, (w * h) / (1440 * 900))));
        const spawn = (x, y, kind, cyan = false) =>
          orbs.push({
            x,
            y,
            vx: (Math.random() - 0.5) * (kind === "trail" ? 40 : kind === "aura" ? 26 : 8),
            vy: -(kind === "ambient" ? 12 + Math.random() * 22 : 30 + Math.random() * 46),
            r: kind === "ambient" ? 2 + Math.random() * 4.5 : 3 + Math.random() * 5.5,
            a: kind === "ambient" ? 0.14 + Math.random() * 0.22 : 0.78,
            life: kind === "ambient" ? 9 + Math.random() * 8 : 0.8 + Math.random() * 0.6,
            t: 0,
            kind,
            cyan,
            ph: Math.random() * 6.28,
          });
        for (let i = 0; i < ambient(); i++) {
          spawn(Math.random() * w, 100 + Math.random() * Math.max(200, h - 100), "ambient", i % 4 === 0);
          orbs[orbs.length - 1].t = Math.random() * 6;
        }

        let lastSpawn = 0;
        if (ctx.finePointer) {
          ctx.listen(
            window,
            "pointermove",
            (e) => {
              const now = performance.now();
              if (now - lastSpawn > 38) {
                lastSpawn = now;
                spawn(e.clientX, e.clientY, "trail", false);
              }
            },
            { passive: true },
          );
        }

        let auraT = 0;
        frame.push((now, dt) => {
          auraT += dt;
          if (arena?.classList.contains("done") && auraT > 0.09) {
            auraT = 0;
            const fig = showcase?.firstElementChild?.getBoundingClientRect();
            if (fig && fig.bottom > 0 && fig.top < h) {
              spawn(fig.left + fig.width * (0.2 + Math.random() * 0.6), fig.bottom - fig.height * Math.random() * 0.3, "aura", true);
            }
          }
          g.clearRect(0, 0, w, h);
          let amb = 0;
          for (let i = orbs.length - 1; i >= 0; i--) {
            const o = orbs[i];
            o.t += dt;
            if (o.t >= o.life || o.y < 88) {
              orbs.splice(i, 1);
              continue;
            }
            if (o.kind === "ambient") amb++;
            o.x += (o.vx + Math.sin(now / 900 + o.ph) * (o.kind === "ambient" ? 10 : 0)) * dt;
            o.y += o.vy * dt;
            const fade = o.kind === "ambient" ? Math.min(1, o.t / 1.5, (o.life - o.t) / 2, (o.y - 88) / 60) : 1 - o.t / o.life;
            const s = o.r * 4 * (o.kind === "ambient" ? 1 : 1 - (o.t / o.life) * 0.5);
            g.globalAlpha = Math.max(0, o.a * fade);
            g.drawImage(o.cyan ? cyanSpr : redSpr, o.x - s / 2, o.y - s / 2, s, s);
          }
          g.globalAlpha = 1;
          for (let i = amb; i < ambient(); i++) spawn(Math.random() * w, h + 10, "ambient", i % 4 === 0);
        });
      }
    },
  });
})();
