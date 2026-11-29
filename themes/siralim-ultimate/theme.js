// Siralim Ultimate — «Боевой Санктум 16-бит».
// Всё своё, по мотивам подлинного экрана боя Siralim Ultimate:
//  · баннер на главной — ступенчатое пиксельное окно-картридж с выступающей табличкой логотипа слева,
//    6 зелёными полосками HP над существами на арте и выступающим восьмиугольным сокетом справа
//    (с изумрудным венком, счётом 6/6 и микро-сеткой 3×2 кристаллов классов отряда);
//  · hover на главной — золотое мигание рамки, всплывающее меню боя «▶ В БОЙ / АТАКА · ЧАРЫ»,
//    прицельный курсор ▼ + золотые скобки над существами, а позади — кристальный реалм и широкий портал;
//  · заставка — вращающийся 16-битный фиолетовый водоворот Realm Portal с втягивающимися искрами
//    и ступенчатой табличкой строго с официальным логотипом игры;
//  · страница игры — 3-колонный экран боя Siralim Ultimate (без повторения каркасов других игр):
//    верхняя лента с артом существ, логотипом, очередью ходов (Turn-Order Timeline), трофеем 6/6 и выходом;
//    середина: левое пиксельное меню команд («▶ ОСМОТР», «◆ ВИКИ», «◀ ПРЕД.», «▶ СЛЕД.»),
//    центр — чистый 16:9 экран цели без обрезки, справа — кодекс цели с классом, HP и чек-листом;
//    низ — 6-слотовый строй отряда 3×2 с мини-портретами целей, гербами классов Life/Death/Chaos/Nature/Sorcery/Nether,
//    полными названиями без «...» и зелёными HP-шкалами; «▶ ОСМОТР» открывает 16-битное окно Кодекса (<dialog>).
(() => {
  "use strict";

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - Math.pow(1 - x, 3);
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  // ---------- 6 фирменных классов Siralim Ultimate (пиксельные 8×8 SVG-гербы и цвета) ----------
  const CLASSES = [
    {
      id: "death",
      name: "DEATH",
      color: "#c99bff",
      svg: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="currentColor" d="M2 1h4v1h1v3H6v1H5v1H3V6H2V5H1V2h1zm0 2v1h1V3zm3 0v1h1V3z"/></svg>',
    },
    {
      id: "life",
      name: "LIFE",
      color: "#ffe478",
      svg: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="currentColor" d="M3 0h2v3h3v2H5v3H3V5H0V3h3z"/></svg>',
    },
    {
      id: "chaos",
      name: "CHAOS",
      color: "#ff747e",
      svg: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="currentColor" d="M4 0h1v2h1v1h1v3H6v1H2V6H1V3h1V2h1V1h1zm-1 4v2h2V4z"/></svg>',
    },
    {
      id: "nature",
      name: "NATURE",
      color: "#69eb64",
      svg: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="currentColor" d="M4 0h3v3H6v2H4v1H2v2H1V6h1V4h1V2h1z"/></svg>',
    },
    {
      id: "sorcery",
      name: "SORCERY",
      color: "#6cdbff",
      svg: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="currentColor" d="M3 0h2v2h1v1h2v2H6v1H5v2H3V6H2V5H0V3h2V2h1zm0 3v2h2V3z"/></svg>',
    },
    {
      id: "nether",
      name: "NETHER",
      color: "#f28cff",
      svg: '<svg viewBox="0 0 8 8" shape-rendering="crispEdges"><path fill="currentColor" d="M3 0h2v1h1v2h1v2H6v2H5v1H3V7H2V5H1V3h1V1h1zm0 2v4h2V2z"/></svg>',
    },
  ];
  const classOf = (i) => CLASSES[i % CLASSES.length];

  // ---------- заставка: пиксельный портал Realm Portal ----------
  const PX = 5;
  const COVER_MS = 700;
  const OPEN_MS = 740;
  const HOLD = { direct: 580, repeat: 240, handoff: 260 };
  const SPIN = 0.0105;
  const SWIRL = [
    [20, 8, 44],
    [42, 16, 86],
    [72, 30, 134],
    [108, 54, 184],
    [154, 98, 232],
  ];
  const EDGE = [
    [220, 192, 255],
    [255, 255, 255],
    [116, 226, 255],
  ];
  const SPARK_COLORS = [
    [255, 255, 255],
    [136, 236, 255],
    [224, 178, 255],
    [255, 214, 102],
  ];

  function makePortal(layer, game, assets, esc, ox, oy) {
    const canvas = document.createElement("canvas");
    const title = document.createElement("div");
    title.className = "sir-portal-title";
    const logoUrl = game.logo ? game.logo : "";
    const brandHtml = logoUrl
      ? `<img class="sir-portal-logo" src="${esc(logoUrl)}" alt="${esc(game.title)}">`
      : `<span class="sir-portal-text">${esc(game.title)}</span>`;
    title.innerHTML = `
      <div class="sir-portal-plaque">
        <i class="sir-pc tl" aria-hidden="true"></i>
        <i class="sir-pc tr" aria-hidden="true"></i>
        <i class="sir-pc bl" aria-hidden="true"></i>
        <i class="sir-pc br" aria-hidden="true"></i>
        <img class="sir-portal-gem" src="${esc(assets)}gem.webp" alt="" aria-hidden="true">
        <div class="sir-portal-brand">${brandHtml}</div>
        <img class="sir-portal-gem" src="${esc(assets)}gem.webp" alt="" aria-hidden="true">
      </div>`;
    layer.append(canvas, title);
    const w = Math.ceil(window.innerWidth / PX);
    const h = Math.ceil(window.innerHeight / PX);
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d");
    const img = g.createImageData(w, h);
    const cx = ox / PX;
    const cy = oy / PX;
    const sparks = Array.from({ length: 28 }, (_, i) => ({
      ang: (i * 2.39996) % (Math.PI * 2),
      phase: (i * 0.37) % 1,
      speed: 0.00055 + (i % 5) * 0.00014,
      col: SPARK_COLORS[i % SPARK_COLORS.length],
    }));
    const p = {
      layer,
      canvas,
      title,
      g,
      img,
      w,
      h,
      cx,
      cy,
      sparks,
      t0: performance.now(),
      radius: () => 0,
      after: null,
      stopped: false,
    };
    p.far = farOf(p);
    return p;
  }

  function farOf(p) {
    const { w, h, cx, cy } = p;
    return Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy)) + 4;
  }

  function runPortal(p) {
    const tick = (now) => {
      if (p.stopped || !p.layer.isConnected) return;
      drawPortal(p, p.radius(now), (now - p.t0) * SPIN, now - p.t0);
      p.after?.(now);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function swirlAt(x, y, dx, dy, r, spin) {
    const dist = Math.hypot(dx, dy);
    if (dist > r) return null;
    if (dist > r - 2.2) return EDGE[(x + y) & 1 ? 0 : 1];
    if (dist > r - 4.2) return EDGE[2];
    const band = Math.sin(Math.atan2(dy, dx) * 3 + dist * 0.21 - spin) * 0.5 + 0.5;
    const depth = clamp01(dist / Math.max(24, r));
    return SWIRL[Math.min(4, Math.floor((band * 0.65 + depth * 0.35) * 5))];
  }

  function drawPortal(p, r, spin, elapsed) {
    const { img, w, h, cx, cy, sparks } = p;
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const c = swirlAt(x, y, x - cx, y - cy, r, spin);
        if (!c) {
          d[i + 3] = 0;
          continue;
        }
        d[i] = c[0];
        d[i + 1] = c[1];
        d[i + 2] = c[2];
        d[i + 3] = 255;
      }
    }
    if (r > 12) {
      for (const s of sparks) {
        const k = 1 - ((s.phase + elapsed * s.speed) % 1);
        const dist = k * (r - 6);
        if (dist < 4) continue;
        const a = s.ang + (1 - k) * 3.2 + spin * 0.45;
        const sx = Math.round(cx + Math.cos(a) * dist);
        const sy = Math.round(cy + Math.sin(a) * dist);
        if (sx >= 1 && sx < w - 1 && sy >= 1 && sy < h - 1) {
          const i = (sy * w + sx) * 4;
          d[i] = s.col[0];
          d[i + 1] = s.col[1];
          d[i + 2] = s.col[2];
          d[i + 3] = 255;
          if (k > 0.35 && k < 0.85) {
            const i2 = (sy * w + sx + 1) * 4;
            d[i2] = s.col[0];
            d[i2 + 1] = s.col[1];
            d[i2 + 2] = s.col[2];
            d[i2 + 3] = 255;
          }
        }
      }
    }
    p.g.putImageData(img, 0, 0);
  }

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("sir-portal") === "1";
      sessionStorage.setItem("sir-portal", "1");
      return seen;
    } catch {
      return false;
    }
  }

  // Координаты HP-баров над головами 6 существ на hero.jpg (1920×620) —
  // опущены достаточно низко (y >= 166 при сдвиге сцены 0.15), чтобы над КАЖДОЙ полоской
  // (включая носорога и сову) оставалось >= 26px воздуха под полный курсор ▼ без обрезки.
  const SPOTS = [
    [705, 178], // зелёная жаба
    [965, 172], // ящер-носорог
    [1165, 172], // фараон-скелет
    [1355, 224], // минотавр (чисто над красным гребнем)
    [1490, 168], // сова-маг (комфортный запас сверху и справа на 1280 и 375)
    [1025, 344], // скелет с тремя черепами
    [610, 336],
    [845, 392],
  ];

  function portalSprite(frames, size) {
    const c = document.createElement("canvas");
    c.width = size * frames;
    c.height = size;
    const g = c.getContext("2d");
    const img = g.createImageData(size * frames, size);
    const d = img.data;
    const r = size / 2 - 1;
    for (let f = 0; f < frames; f++) {
      const spin = (f / frames) * Math.PI * 2;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const col = swirlAt(x, y, x - size / 2 + 0.5, y - size / 2 + 0.5, r, spin);
          if (!col) continue;
          const i = (y * size * frames + f * size + x) * 4;
          d[i] = col[0];
          d[i + 1] = col[1];
          d[i + 2] = col[2];
          d[i + 3] = 255;
        }
      }
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function checklistItems(g) {
    return (g.checklist ?? []).flatMap((c) => (c.items ?? []).map((it) => ({ ...it, label: c.label })));
  }

  GameThemes.register("siralim-ultimate", {
    // ---------- главная: ступенчатое боевое окно-картридж Siralim ----------
    banner(b) {
      const { done, total } = b.progress;
      const allDone = total > 0 && done >= total;
      const logo = b.art.logo('alt=""');
      const hero = b.art.hero('alt="" loading="lazy"');
      const onArt = total > 0 && total <= SPOTS.length;
      const mobs = onArt
        ? SPOTS.slice(0, total)
            .sort((a, c) => a[0] - c[0])
            .map(
              ([x, y], i) =>
                `<span class="sir-ban-mob${i < done ? " on" : ""}" style="--x:${((x / 1920) * 100).toFixed(2)}%;--y:${((y / 620) * 100).toFixed(2)}%;--i:${i}"><i></i></span>`,
            )
            .join("")
        : "";
      const segs =
        total > SPOTS.length && total <= 40
          ? Array.from({ length: total }, (_, i) => `<i class="${i < done ? "on" : ""}"></i>`).join("")
          : "";
      // 6 пиксельных кристаллов классов (сетка 3×2) в правом сокете — сразу читается как 6-слотовый отряд Siralim
      const pipCount = total > 0 ? Math.min(total, 6) : 6;
      const filledPips = total > 0 ? Math.round((done / total) * pipCount) : 0;
      const pips = Array.from({ length: pipCount }, (_, i) => {
        const cls = classOf(i);
        return `<i class="sir-ban-pip${i < filledPips ? " on" : ""}" style="--pc:${cls.color}"></i>`;
      }).join("");

      b.el.innerHTML = `
        <span class="sir-ban-shell${allDone ? " is-complete" : ""}">
          <span class="sir-ban-frame">
            <span class="sir-ban-inner">
              <span class="sir-ban-art">
                <span class="sir-ban-scene n${onArt ? total : 0}">${hero}${mobs ? `<span class="sir-ban-mobs" aria-hidden="true">${mobs}</span>` : ""}</span>
              </span>
              <span class="sir-ban-cmd" aria-hidden="true">
                <span class="sir-ban-cmd-row on"><span class="sir-ban-tri">▶</span>В БОЙ</span>
                <span class="sir-ban-cmd-sub">АТАКА · ЧАРЫ</span>
              </span>
              ${
                total > SPOTS.length
                  ? `<span class="sir-ban-hp${segs ? "" : " flat"}" style="--n:${Math.min(total, 40)};--k:${(done / total).toFixed(4)}" aria-hidden="true">${segs}</span>`
                  : ""
              }
            </span>
          </span>

          <span class="sir-ban-crest">
            <span class="sir-ban-crest-in">
              ${logo ? `<span class="sir-ban-logo">${logo}</span>` : `<span class="sir-ban-name" aria-hidden="true">${b.esc(b.game.title)}</span>`}
            </span>
          </span>

          <span class="sir-ban-socket" aria-hidden="true">
            <span class="sir-ban-socket-in">
              <img class="sir-ban-gem" src="${b.assets}${allDone ? "trophy.webp" : "gem.webp"}" alt="">
              <span class="sir-ban-count"><b>${done}</b><span class="sir-ban-sep">/</span><span class="sir-ban-tot">${total || "—"}</span></span>
              <span class="sir-ban-pips">${pips}</span>
            </span>
          </span>

          <span class="sir-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>`;
    },

    // ---------- главная: при наведении раскрывается кристальный реалм и широкий Realm Portal ----------
    stage(s) {
      let sprite = "";
      try {
        sprite = portalSprite(6, 136);
      } catch {}
      const xSlots = [3, 6, 9, 12, 15, 22, 78, 85, 88, 91, 94, 97, 5, 11, 89, 95, 14, 86];
      const motes = xSlots
        .map((x, i) => {
          const size = 14 + (i % 3) * 8;
          const delay = ((i * 0.37) % 3.2).toFixed(2);
          const dur = (4.4 + (i % 4) * 1.1).toFixed(1);
          return `<img src="${s.assets}gem.webp" alt="" style="--x:${x}%;--d:${delay}s;--t:${dur}s;--s:${size}px">`;
        })
        .join("");
      s.el.innerHTML = `
        <div class="sir-hv">
          <div class="sir-hv-realm"></div>
          <div class="sir-hv-beam"></div>
          ${sprite ? `<div class="sir-hv-portal"><i style="background-image:url(${sprite})"></i></div>` : ""}
          <div class="sir-hv-motes">${motes}</div>
          <div class="sir-hv-scan"></div>
        </div>`;
    },

    // ---------- главная: заставка Realm Portal вырастает из центра баннера ----------
    cover(t) {
      const banner = document.querySelector('.gbanner[data-game="siralim-ultimate"]')?.getBoundingClientRect();
      const ox = banner ? banner.left + banner.width / 2 : window.innerWidth / 2;
      const oy = banner ? banner.top + banner.height / 2 : window.innerHeight / 2;
      const p = makePortal(t.layer("sir-portal"), t.game, t.assets, t.esc, ox, oy);
      t.data.portal = p;
      t.data.started = performance.now();
      t.data.seen = seenBefore();
      const plogo = p.title.querySelector("img.sir-portal-logo");
      plogo?.decode?.().catch(() => {});
      setTimeout(() => p.title.classList.add("in"), 330);
      const start = performance.now();
      const r0 = Math.min(p.far, ((banner?.height ?? 214) * 1.15) / PX);
      p.radius = (now) => r0 + (p.far - r0) * easeOut(clamp01((now - start) / COVER_MS));
      p.canvas.classList.add("fresh");
      requestAnimationFrame(() => requestAnimationFrame(() => p.canvas.classList.remove("fresh")));
      runPortal(p);
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          p.radius = () => p.far;
          p.after = null;
          resolve();
        };
        p.after = (now) => now - start >= COVER_MS && finish();
        setTimeout(() => {
          if (done) return;
          drawPortal(p, p.far, (performance.now() - p.t0) * SPIN, COVER_MS);
          finish();
        }, COVER_MS + 200);
      });
    },

    // ---------- страница игры: подлинный 3-колонный 16-битный экран боя Siralim Ultimate ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const cond = ctx.conditions;
      const groups = cond?.groups ?? [];
      const goals = groups.flatMap((gr, gi) => (gr.goals ?? []).map((g) => ({ g, group: gr.title, gi })));
      const done = goals.filter((x) => x.g.done).length;
      const total = goals.length;
      const allDone = total > 0 && done >= total;
      const motion = !ctx.reducedMotion;
      const timers = new Set();
      const later = (fn, ms) => {
        const id = setTimeout(() => (timers.delete(id), fn()), ms);
        timers.add(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));
      let cur = 0;

      root.classList.add("sir");
      root.innerHTML = pageHtml();
      const $ = (q) => root.querySelector(q);
      const dlg = $(".sir-inspect-dlg");

      backdrop();
      let firstImgReady = Promise.resolve();
      if (total) {
        bindControls();
        firstImgReady = select(firstGoal(), false);
      }
      intro(firstImgReady);

      ctx.onCleanup(() => {
        if (dlg?.open) dlg.close();
      });

      return () => root.classList.remove("sir");

      function firstGoal() {
        const i = goals.findIndex((x) => !x.g.done);
        return i < 0 ? 0 : i;
      }

      function pageHtml() {
        const hero = ctx.art.hero('class="sir-hero-img" alt="" decoding="sync"');
        const logo = ctx.art.logo('class="sir-hero-logo" alt="" decoding="sync"');
        const nb = ctx.neighbors ?? {};
        const multiGroup = groups.length > 1;

        const timelineTokens = goals
          .map(({ g }, i) => {
            const cls = classOf(i);
            return `<button type="button" class="sir-tl-tok${g.done ? " done" : ""}" data-i="${i}" style="--cc:${cls.color}" aria-label="Условие ${esc(g.n)}: ${esc(g.title)}"><span class="sir-tl-ico" aria-hidden="true">${cls.svg}</span><span class="sir-tl-n">${esc(g.n)}</span></button>`;
          })
          .join("");

        return `
          <div class="sir-page">
            <div class="sir-console${allDone ? " is-complete" : ""}">
              <i class="sir-cn tl" aria-hidden="true"></i>
              <i class="sir-cn tr" aria-hidden="true"></i>
              <i class="sir-cn bl" aria-hidden="true"></i>
              <i class="sir-cn br" aria-hidden="true"></i>

              <header class="sir-hero">
                <div class="sir-hero-bg" aria-hidden="true">${hero}</div>
                <div class="sir-hero-bar">
                  <div class="sir-hero-brand">
                    ${logo ? `<span class="sir-hero-logo-wrap">${logo}</span>` : ""}
                    <h1 class="${logo ? "sir-sr" : "sir-hero-title"}">${esc(game.title)}</h1>
                  </div>

                  ${
                    total
                      ? `<div class="sir-timeline" aria-label="Очередь ходов условий">
                           <span class="sir-tl-label">ОЧЕРЕДЬ</span>
                           <div class="sir-tl-track">${timelineTokens}</div>
                         </div>`
                      : ""
                  }

                  <div class="sir-hero-right">
                    ${
                      total
                        ? `<div class="sir-progress${allDone ? " is-complete" : ""}" aria-label="Выполнено ${done} из ${total}">
                             <img class="sir-progress-ico" src="${esc(assets)}${allDone ? "trophy.webp" : "gem.webp"}" alt="" aria-hidden="true">
                             <span class="sir-progress-nums"><b>${done}</b><span class="sir-progress-sep">/</span><span>${total}</span></span>
                           </div>`
                        : ""
                    }
                    <a class="sir-back" href="#/">
                      <span class="sir-key" aria-hidden="true">Esc</span>
                      <span class="sir-back-arrow" aria-hidden="true">←</span>
                      <span>К списку</span>
                    </a>
                  </div>
                </div>
              </header>

              ${
                total
                  ? `
              <section class="sir-battle" aria-label="Экран боя условий">
                <aside class="sir-cmd-panel" aria-label="Команды боя">
                  <div class="sir-cmd-head">КОМАНДЫ</div>
                  <div class="sir-cmd-menu">
                    <button type="button" class="sir-cmd-btn is-primary" data-act="inspect">
                      <span class="sir-cmd-cur" aria-hidden="true">▶</span><span>ОСМОТР</span>
                    </button>
                    <a class="sir-cmd-btn sir-cmd-wiki" href="#" target="_blank" rel="noopener">
                      <span class="sir-cmd-cur" aria-hidden="true">▶</span><span>ВИКИ</span><span class="sir-ext" aria-hidden="true">↗</span>
                    </a>
                    <button type="button" class="sir-cmd-btn" data-step="-1">
                      <span class="sir-cmd-cur" aria-hidden="true">▶</span><span>ПРЕД.</span>
                    </button>
                    <button type="button" class="sir-cmd-btn" data-step="1">
                      <span class="sir-cmd-cur" aria-hidden="true">▶</span><span>СЛЕД.</span>
                    </button>
                  </div>
                  <div class="sir-cmd-class"></div>
                </aside>

                <div class="sir-stage-col">
                  <div class="sir-stage-frame" data-gallery>
                    <div class="sir-stage-art"></div>
                    <div class="sir-stage-fx" aria-hidden="true"></div>
                  </div>
                </div>

                <div class="sir-codex" aria-live="polite">
                  <header class="sir-codex-head"></header>
                  <div class="sir-codex-body"></div>
                </div>
              </section>

              <section class="sir-roster-sec" aria-label="Отряд условий закрытия">
                <div class="sir-roster-bar">
                  <span class="sir-roster-label"><img src="${esc(assets)}gem.webp" alt="" aria-hidden="true"><span>ОТРЯД УСЛОВИЙ</span></span>
                  <span class="sir-roster-hint">Стрелки ← → ↑ ↓ · Enter — Осмотр</span>
                </div>
                <div class="sir-party-grid" role="tablist" aria-label="Условия закрытия">
                  ${goals
                    .map(({ g, group }, i) => {
                      const cls = classOf(i);
                      const items = checklistItems(g);
                      const subDone = items.filter((it) => it.done).length;
                      const subTotal = items.length;
                      const hpMeta = subTotal ? `${subDone}/${subTotal}` : g.done ? "HP 100%" : "HP 0%";
                      const thumb = ctx.safeUrl(g.image);
                      return `
                        <button type="button" role="tab" id="sir-slot-${i}" class="sir-slot${g.done ? " done" : ""}" data-i="${i}" style="--cc:${cls.color}" aria-selected="false">
                          <span class="sir-slot-thumb">
                            ${thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy">` : `<span class="sir-slot-thumb-n">#${esc(g.n)}</span>`}
                            <span class="sir-slot-cls-pip" aria-hidden="true">${cls.svg}</span>
                          </span>
                          <span class="sir-slot-main">
                            <span class="sir-slot-top">
                              <span class="sir-slot-id">
                                <span class="sir-slot-cur" aria-hidden="true">▶</span>
                                <span class="sir-slot-num">#${esc(g.n)}</span>
                                <span class="sir-slot-cls-tag">${cls.name}</span>
                              </span>
                              ${multiGroup && group ? `<span class="sir-slot-group">${esc(group)}</span>` : ""}
                              <span class="sir-slot-seal" aria-hidden="true">
                                ${g.done ? `<img src="${esc(assets)}trophy.webp" alt="">` : `<span class="sir-slot-pending">◇</span>`}
                              </span>
                            </span>
                            <span class="sir-slot-title">${esc(g.title)}</span>
                            <span class="sir-slot-foot">
                              <span class="sir-hp"><i style="width:${g.done ? 100 : subTotal ? Math.round((subDone / subTotal) * 100) : 0}%"></i></span>
                              <span class="sir-slot-hp-val">${esc(hpMeta)}</span>
                            </span>
                          </span>
                        </button>`;
                    })
                    .join("")}
                </div>
              </section>`
                  : `
              <section class="sir-empty-box">
                <p>Условия закрытия для этой игры ещё не заданы.</p>
              </section>`
              }
            </div>

            ${
              nb.prev || nb.next
                ? `<nav class="sir-nav" aria-label="Соседние игры">
                    ${nb.prev ? `<a class="sir-nav-link prev" href="${esc(nb.prev.href)}"><span class="sir-nav-cur" aria-hidden="true">◀</span><span>${esc(nb.prev.title)}</span></a>` : `<span></span>`}
                    ${nb.next ? `<a class="sir-nav-link next" href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span><span class="sir-nav-cur" aria-hidden="true">▶</span></a>` : ""}
                  </nav>`
                : ""
            }

            <dialog class="sir-inspect-dlg" aria-label="Осмотр условия">
              <div class="sir-dlg-box">
                <header class="sir-dlg-head">
                  <span class="sir-dlg-tag"></span>
                  <button type="button" class="sir-dlg-close" aria-label="Закрыть осмотр">✕ Закрыть</button>
                </header>
                <div class="sir-dlg-content"></div>
              </div>
            </dialog>
          </div>`;
      }

      function backdrop() {
        const bg = ctx.layer("sir-backdrop");
        if (!motion) return;
        let y = -1;
        ctx.loop(() => {
          if (window.scrollY === y) return;
          y = window.scrollY;
          bg.style.transform = `translate3d(0, ${(-y * 0.05).toFixed(1)}px, 0) scale(1.08)`;
        });
      }

      function openInspect() {
        if (!dlg || !total) return;
        const { g } = goals[cur];
        const cls = classOf(cur);
        const items = checklistItems(g);
        const galleryUrls = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const imgUrl = ctx.safeUrl(g.image);
        const wikiUrl = ctx.safeUrl(g.link);

        $(".sir-dlg-tag").innerHTML = `<span class="sir-dlg-cls" style="--cc:${cls.color}">${cls.svg}${cls.name}</span><span>ОСМОТР · ЦЕЛЬ #${esc(g.n)}</span>`;

        let rosterHtml = "";
        if (items.length) {
          const subDone = items.filter((it) => it.done).length;
          let lastLabel = null;
          const rows = items
            .map((it) => {
              const hdr = it.label && it.label !== lastLabel ? `<li class="sir-sub-label">${esc((lastLabel = it.label))}</li>` : "";
              return `${hdr}<li class="sir-sub${it.done ? " on" : ""}"><i aria-hidden="true">${it.done ? "✓" : "✕"}</i><span>${esc(it.title)}</span></li>`;
            })
            .join("");
          rosterHtml = `
            <div class="sir-dlg-roster">
              <div class="sir-roster-subhead"><span>СПИСОК ПОДЦЕЛЕЙ</span><b>${subDone}/${items.length}</b></div>
              <ul class="sir-sub-list">${rows}</ul>
            </div>`;
        }

        $(".sir-dlg-content").innerHTML = `
          <div class="sir-dlg-top">
            <h2 class="sir-dlg-title">${esc(g.title)}</h2>
            <span class="sir-state${g.done ? " on" : ""}">
              ${g.done ? `<img src="${esc(assets)}trophy.webp" alt="" aria-hidden="true"><span>ВЫПОЛНЕНО</span>` : `<span>НЕ ВЫПОЛНЕНО</span>`}
            </span>
          </div>
          ${imgUrl ? `<div class="sir-dlg-media" data-gallery><img src="${esc(imgUrl)}" alt="${esc(g.title)}" data-zoom data-caption="${esc(g.title)}"></div>` : ""}
          ${g.details ? `<p class="sir-dlg-details">${esc(g.details)}</p>` : ""}
          ${g.note ? `<blockquote class="sir-note">«${esc(g.note)}»</blockquote>` : ""}
          ${rosterHtml}
          ${
            galleryUrls.length
              ? `<div class="sir-gallery" data-gallery>${galleryUrls
                  .map((u) => `<img src="${esc(u)}" alt="" loading="lazy" data-zoom data-caption="${esc(g.title)}">`)
                  .join("")}</div>`
              : ""
          }
          ${
            wikiUrl
              ? `<div class="sir-dlg-actions"><a class="sir-action-link" href="${esc(wikiUrl)}" target="_blank" rel="noopener"><span class="sir-act-cur" aria-hidden="true">▶</span>Подробнее на вики ↗</a></div>`
              : ""
          }`;
        if (!dlg.open) dlg.showModal();
      }

      function bindControls() {
        const grid = $(".sir-party-grid");
        ctx.listen(grid, "click", (e) => {
          const btn = e.target.closest(".sir-slot");
          if (!btn) return;
          const idx = +btn.dataset.i;
          select(idx, true);
          if (window.innerWidth <= 760) {
            $(".sir-battle")?.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "nearest" });
          }
        });

        ctx.listen(grid, "keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            if (document.activeElement?.closest(".sir-slot")) {
              e.preventDefault();
              openInspect();
              return;
            }
          }
          const cols = window.innerWidth <= 760 ? 1 : 3;
          const map = {
            ArrowRight: cur + 1,
            ArrowLeft: cur - 1,
            ArrowDown: cur + cols,
            ArrowUp: cur - cols,
            Home: 0,
            End: total - 1,
          };
          if (!(e.key in map)) return;
          e.preventDefault();
          let next = map[e.key];
          if (next < 0) next = ((next % total) + total) % total;
          if (next >= total) next = next % total;
          select(next, true);
          root.querySelector(`#sir-slot-${next}`)?.focus();
        });

        // Клики по очереди ходов в шапке
        const tl = $(".sir-tl-track");
        if (tl) {
          ctx.listen(tl, "click", (e) => {
            const tok = e.target.closest(".sir-tl-tok");
            if (tok) select(+tok.dataset.i, true);
          });
        }

        // Командное меню боя слева + клик по кнопкам осмотра/переключения в кодексе
        ctx.listen($(".sir-battle"), "click", (e) => {
          const stepBtn = e.target.closest("[data-step]");
          if (stepBtn) {
            select((cur + +stepBtn.dataset.step + total) % total, true);
            return;
          }
          if (e.target.closest('[data-act="inspect"]')) {
            openInspect();
          }
        });

        // Диалог Осмотра: Esc закрывает окно, НЕ уводя со страницы игры
        if (dlg) {
          ctx.listen(dlg, "keydown", (e) => {
            if (e.key === "Escape") e.stopPropagation();
          });
          ctx.listen(dlg, "click", (e) => {
            if (e.target === dlg || e.target.closest(".sir-dlg-close")) dlg.close();
          });
        }
      }

      function select(i, user) {
        cur = i;
        const { g, group } = goals[i];
        const cls = classOf(i);
        const items = checklistItems(g);
        const subDone = items.filter((it) => it.done).length;
        const subTotal = items.length;

        root.querySelectorAll(".sir-slot").forEach((btn, j) => {
          const active = j === i;
          btn.classList.toggle("cur", active);
          btn.setAttribute("aria-selected", String(active));
          btn.tabIndex = active ? 0 : -1;
        });

        root.querySelectorAll(".sir-tl-tok").forEach((tok, j) => {
          tok.classList.toggle("cur", j === i);
          tok.setAttribute("aria-current", j === i ? "true" : "false");
        });

        // Обновляем ссылку ВИКИ и плашку класса в левом командном меню
        const wikiUrl = ctx.safeUrl(g.link);
        const wikiBtn = $(".sir-cmd-wiki");
        if (wikiBtn) {
          if (wikiUrl) {
            wikiBtn.href = wikiUrl;
            wikiBtn.hidden = false;
          } else {
            wikiBtn.hidden = true;
          }
        }
        $(".sir-cmd-class").innerHTML = `
          <span class="sir-cc-badge" style="--cc:${cls.color}">
            <span class="sir-cc-ico" aria-hidden="true">${cls.svg}</span>
            <span>${cls.name}</span>
          </span>
          <span class="sir-cc-slot">СЛОТ ${i + 1} / ${total}</span>`;

        // Скриншот цели — СТРОГО целиком (object-fit: contain в точном 16:9 контейнере, без обрезки диалогов!)
        const imgUrl = ctx.safeUrl(g.image);
        const frame = $(".sir-stage-frame");
        frame.classList.toggle("done", !!g.done);
        frame.classList.toggle("sprite", g.imageFit === "contain");
        const artBox = $(".sir-stage-art");
        artBox.innerHTML = imgUrl
          ? `<img src="${esc(imgUrl)}" alt="${esc(g.title)}" decoding="sync" loading="eager" data-zoom data-caption="${esc(g.title)}">`
          : `<span class="sir-stage-blank">#${esc(g.n)}</span>`;

        const imgEl = artBox.querySelector("img");
        let ready = Promise.resolve();
        if (imgEl && !imgEl.complete) {
          ready = Promise.race([
            imgEl.decode?.().catch(() => {}) ??
              new Promise((res) => {
                imgEl.addEventListener("load", res, { once: true });
                imgEl.addEventListener("error", res, { once: true });
              }),
            new Promise((res) => later(res, 340)),
          ]);
        }

        if (user && motion) hit(g);

        // Правый Кодекс цели — диегетическая RPG-карточка БЕЗ личных отчётов на первом экране и БЕЗ пустой дыры!
        $(".sir-codex-head").innerHTML = `
          <div class="sir-codex-top">
            <span class="sir-codex-num" style="--cc:${cls.color}">${cls.svg}<span>ЦЕЛЬ #${esc(g.n)}</span></span>
            <span class="sir-state${g.done ? " on" : ""}">
              ${g.done ? `<img src="${esc(assets)}trophy.webp" alt="" aria-hidden="true"><span>ВЫПОЛНЕНО</span>` : `<span>НЕ ВЫПОЛНЕНО</span>`}
            </span>
          </div>
          <h2 class="sir-codex-title">${esc(g.title)}</h2>`;

        const hpPct = g.done ? 100 : subTotal ? Math.round((subDone / subTotal) * 100) : 0;
        const statsHtml = `
          <dl class="sir-stats">
            <div class="sir-stat-row">
              <dt>КЛАСС</dt>
              <dd class="sir-stat-cls" style="--cc:${cls.color}">${cls.svg}<span>${cls.name}</span></dd>
            </div>
            <div class="sir-stat-row">
              <dt>РАЗДЕЛ</dt>
              <dd>${esc(group || "Условия закрытия")}</dd>
            </div>
            <div class="sir-stat-row">
              <dt>ШКАЛА HP</dt>
              <dd class="sir-stat-hp-cell">
                <span class="sir-hp"><i style="width:${hpPct}%"></i></span>
                <b>${subTotal ? `${subDone}/${subTotal}` : `${hpPct}%`}</b>
              </dd>
            </div>
          </dl>`;

        let subBlock = "";
        if (subTotal) {
          let lastLabel = null;
          const rows = items
            .map((it) => {
              const hdr = it.label && it.label !== lastLabel ? `<li class="sir-sub-label">${esc((lastLabel = it.label))}</li>` : "";
              return `${hdr}<li class="sir-sub${it.done ? " on" : ""}"><i aria-hidden="true">${it.done ? "✓" : "✕"}</i><span>${esc(it.title)}</span></li>`;
            })
            .join("");
          subBlock = `
            <div class="sir-codex-roster">
              <div class="sir-roster-subhead"><span>ПОДЦЕЛИ</span><b>${subDone}/${subTotal}</b></div>
              <ul class="sir-sub-list">${rows}</ul>
            </div>`;
        } else {
          const galleryUrls = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
          subBlock = `
            <div class="sir-codex-actions">
              ${
                galleryUrls.length
                  ? `<div class="sir-gallery" data-gallery>${galleryUrls
                      .map((u) => `<img src="${esc(u)}" alt="" loading="lazy" data-zoom data-caption="${esc(g.title)}">`)
                      .join("")}</div>`
                  : ""
              }
              <button type="button" class="sir-inspect-cta" data-act="inspect">
                <span class="sir-act-cur" aria-hidden="true">▶</span>
                <span>Открыть осмотр цели</span>
              </button>
            </div>`;
        }

        $(".sir-codex-body").innerHTML = statsHtml + subBlock;
        return ready;
      }

      function hit(g) {
        const frame = $(".sir-stage-frame");
        frame.classList.remove("sir-flash");
        void frame.offsetWidth;
        frame.classList.add("sir-flash");
        const fx = $(".sir-stage-fx");
        const pop = document.createElement("span");
        pop.className = `sir-dmg${g.done ? " on" : ""}`;
        pop.textContent = g.done ? "ПОБЕДА!" : "ЦЕЛЬ";
        pop.style.left = `${44 + Math.random() * 14}%`;
        fx.append(pop);
        later(() => pop.remove(), 1050);
      }

      function intro(firstImgReady) {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("sir-portal"));
        if (!motion) return handed?.remove();
        let p = handed && ctx.handoff.data?.portal;
        let hold;
        if (p) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : 1080) - since);
        } else {
          handed?.remove();
          p = makePortal(ctx.layer("sir-portal sir-direct"), game, assets, esc, window.innerWidth / 2, window.innerHeight / 2);
          p.title.classList.add("in");
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
          p.radius = () => p.far;
          drawPortal(p, p.far, 0, 0);
          runPortal(p);
        }
        const portal = p;
        const tx = portal.w / 2;
        const ty = portal.h / 2;
        const sx = portal.cx;
        const sy = portal.cy;
        let start = 0;
        let finished = false;
        const end = () => {
          if (finished) return;
          finished = true;
          portal.stopped = true;
          portal.layer.remove();
        };
        const open = () => {
          if (start || finished) return;
          start = performance.now();
          portal.title.classList.add("out");
          portal.after = null;
          portal.radius = (now) => {
            const k = clamp01((now - start) / OPEN_MS);
            const m = easeInOut(Math.min(1, k * 2));
            portal.cx = sx + (tx - sx) * m;
            portal.cy = sy + (ty - sy) * m;
            if (k >= 1) portal.after = end;
            return farOf(portal) * (1 - easeInOut(k));
          };
          later(end, OPEN_MS + 900);
        };
        Promise.all([new Promise((res) => later(res, hold)), firstImgReady]).then(open);
        ctx.onCleanup(end);
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
