// Hollow Knight — «Карта Халлоунеста».
// Всё своё, по мотивам интерфейса и мира Hollow Knight:
//  · баннер на главной — кадр игры с Рыцарем в чёрных силуэтах пещеры (корни сверху, уступ с грибами снизу),
//    слева — HUD (сосуд души и ряд масок по числу условий, крупный счёт и логотип); при наведении и фокусе —
//    за Рыцарем раскрывается печать Грёз и бледное сияние Души, сосуд разгорается (сохраняя точный уровень
//    прогресса), маски вспыхивают волной, оживают светомухи, а за списком поднимается Бездна со щупальцами
//    и глазами Теней;
//  · заставка — щупальца пустоты захлёстывают экран, проступает карточка области с названием игры между
//    филигранью; на странице щупальца активно отступают к краям, а логотип шапки проявляется синхронно;
//  · страница — карта Халлоунеста Корнифера: комнаты-условия с акварельной палитрой биомов, соединённые
//    двойными проходами, сбалансированные 2-колоночные залы без пустот и PiP-перекрытий, скамейки на
//    пройденных комнатах, пульсирующий маркер Рыцаря на границе прогресса, картографические пометки и
//    роза ветров на пустых полях, диегетическая навигация в стиле указателей Станции Рогача и паузного меню,
//    HUD в углу экрана и курсор-светомуха.
(() => {
  "use strict";

  const CLOSE_MS = 680;
  const HOLD = { direct: 660, repeat: 240, handoff: 220, first: 800 };

  // маски HUD, скамейка и маркер Рыцаря нарисованы в theme.css (SVG в data URI)
  function masksHtml(done, total, max = 30) {
    const n = Math.min(total, max);
    const lit = total ? Math.round((done / total) * n) : 0;
    return Array.from({ length: n }, (_, i) => `<i class="hk-mask ${i < lit ? "on" : ""}" style="--i:${i}"></i>`).join("");
  }

  // сосуд души: стекло с душой внутри (уровень — доля выполненного) и орнаментальная рамка
  function vesselHtml(assets, k) {
    return `<span class="hk-vessel" style="--fill:${Math.max(0, Math.min(1, k)).toFixed(3)}"><i class="hk-soul"><b></b></i><img src="${assets}vessel.webp" alt="" loading="eager" decoding="async"></span>`;
  }

  // тонкие кастомные SVG-глифы (в толщине антиквы, вместо системных → / ↗)
  const SVG_ARROW_R = `<svg class="hk-svg-arr" viewBox="0 0 22 12" aria-hidden="true"><path d="M1 6h18M14 2l5 4-5 4" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SVG_ARROW_L = `<svg class="hk-svg-arr" viewBox="0 0 22 12" aria-hidden="true"><path d="M21 6H3M8 2L3 6l5 4" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SVG_NAIL = `<svg class="hk-svg-nail" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 15L14.5 3.5M14.5 3.5L12 3.2M14.5 3.5L14.8 6M5.2 10.6l2.2 2.2M2.5 15.5l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // печать Грёз / Души за Рыцарем на баннере (раскрывается при наведении/фокусе)
  const SVG_DREAM_SEAL = `<svg class="hk-ban-seal-svg" viewBox="0 0 220 220" aria-hidden="true">
    <g fill="none" stroke="currentColor" stroke-linecap="round">
      <circle cx="110" cy="110" r="94" stroke-width="1.2" stroke-dasharray="7 7" opacity="0.72"/>
      <circle cx="110" cy="110" r="78" stroke-width="1.6" opacity="0.92"/>
      <circle cx="110" cy="110" r="58" stroke-width="1.15" stroke-dasharray="18 9" opacity="0.8"/>
      <path d="M110 8 L120 32 L110 44 L100 32 Z M110 212 L120 188 L110 176 L100 188 Z M8 110 L32 100 L44 110 L32 120 Z M212 110 L188 100 L176 110 L188 120 Z" stroke-width="1.35" opacity="0.95"/>
      <path d="M44 44 Q110 74 176 44 M44 176 Q110 146 176 176 M44 44 Q74 110 44 176 M176 44 Q146 110 176 176" stroke-width="1.15" opacity="0.76"/>
      <circle cx="110" cy="110" r="32" stroke-width="1.3" opacity="0.82"/>
    </g>
  </svg>`;

  // область карты и акварельный регион по словам в названии (сначала title, затем чек-лист)
  const AREAS = [
    ["grimm", /Grimm|Nightmare/i, "Труппа Гримма"],
    ["godhome", /Pantheon|Godseeker|Godhome|Hall of Gods/i, "Божий Кров"],
    ["palace", /White Palace|Path of Pain/i, "Белый Дворец"],
    ["hive", /\bHive\b|Lifeblood/i, "Улей и Глубины"],
    ["void", /Void|Abyss|Shade/i, "Бездна и Грёзы"],
    ["dream", /Dream|Seer|Radiance|Ascension/i, "Покои Грёз"],
    ["colosseum", /Colosseum/i, "Колизей Глупцов"],
    ["fungal", /Mushroom|Fungal/i, "Грибные Пустоши"],
    ["green", /Sheo|Nailsmith|Greenpath|Nailmaster|Mato|Oro|мастера Халлоунеста|Blue Lake|Queen's Gardens/i, "Зелёная Тропа"],
  ];

  function areaInfo(goal) {
    const title = goal.title ?? "";
    const hitTitle = AREAS.find(([, re]) => re.test(title));
    if (hitTitle) return { key: hitTitle[0], label: hitTitle[2] };
    const extra = (goal.checklist ?? []).flatMap((c) => [c.label ?? "", ...(c.items ?? []).map((it) => it.title ?? "")]).join(" ");
    const hitExtra = AREAS.find(([, re]) => re.test(extra));
    return hitExtra ? { key: hitExtra[0], label: hitExtra[2] } : { key: "crossroads", label: "Забытое Перепутье" };
  }

  // картографическая гравюра Корнифера для свободных полей карты (вместо штрихованной заглушки)
  function cartoSketchSvg(variant) {
    if (variant % 2 === 0) {
      return `<svg class="hk-carto-svg" viewBox="0 0 180 120" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-linecap="round">
          <circle cx="90" cy="56" r="34" stroke-width="0.9" stroke-dasharray="3 5" opacity="0.55"/>
          <circle cx="90" cy="56" r="22" stroke-width="1" opacity="0.75"/>
          <path d="M90 8 L96 48 L134 56 L96 64 L90 104 L84 64 L46 56 L84 48 Z" stroke-width="1.05" opacity="0.85"/>
          <path d="M68 34 L86 52 M112 34 L94 52 M68 78 L86 60 M112 78 L94 60" stroke-width="0.8" opacity="0.55"/>
          <circle cx="90" cy="56" r="3.2" fill="currentColor" opacity="0.85"/>
          <path d="M18 56 H40 M140 56 H162" stroke-width="0.8" stroke-dasharray="2 4" opacity="0.45"/>
        </g>
      </svg>`;
    }
    return `<svg class="hk-carto-svg" viewBox="0 0 180 120" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-linecap="round">
        <path d="M22 66 C42 36, 78 28, 108 42 C136 55, 152 44, 162 34" stroke-width="1" stroke-dasharray="5 5" opacity="0.55"/>
        <path d="M30 82 C58 58, 92 52, 126 64 C144 70, 154 64, 162 56" stroke-width="0.85" stroke-dasharray="3 6" opacity="0.4"/>
        <path d="M56 32 L64 40 M64 32 L56 40" stroke-width="1.1" opacity="0.7"/>
        <circle cx="116" cy="48" r="7" stroke-width="1" opacity="0.75"/>
        <circle cx="116" cy="48" r="2" fill="currentColor" opacity="0.85"/>
        <path d="M84 86 Q90 74 96 86 Q90 98 84 86 Z" stroke-width="0.95" opacity="0.65"/>
        <path d="M36 96 H144" stroke-width="0.75" opacity="0.35"/>
      </g>
    </svg>`;
  }

  const warmed = new Set();
  function warm(urls) {
    for (const u of urls) {
      if (!u || warmed.has(u)) continue;
      warmed.add(u);
      const im = new Image();
      im.decoding = "async";
      im.src = u;
      im.decode?.().catch(() => {});
    }
  }

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("hk-void") === "1";
      sessionStorage.setItem("hk-void", "1");
      return seen;
    } catch {
      return false;
    }
  }

  // пустота заставки: живые щупальца снизу и сверху + глубокая чернота
  function voidHtml(assets) {
    const t = (cls) => `<i class="hk-void-t ${cls}"><b style="background-image:url('${assets}tendrils.webp')"></b></i>`;
    return `<i class="hk-void-black"></i>${t("b")}${t("t")}`;
  }

  // карточка области: строго название игры между филигранью
  function cardHtml(game, esc, assets) {
    return `
      <img class="hk-card-fil" src="${assets}divider.webp" alt="" loading="eager">
      <span class="hk-card-name">${esc(game.title)}</span>
      <img class="hk-card-fil flip" src="${assets}divider.webp" alt="" loading="eager">`;
  }

  GameThemes.register("hollow-knight", {
    // ---------- главная: кадр игры с Рыцарем, пещерой и HUD ----------
    banner(b) {
      warm([b.game.hero, b.game.logo, b.assets + "tendrils.webp", b.assets + "vessel.webp"]);
      const { done, total } = b.progress;
      const logo = b.art.logo('alt="" loading="eager" fetchpriority="high"');
      // светомухи и споры — строго в правой пещерной зоне, вдали от HUD и букв логотипа
      const flies = Array.from({ length: 6 }, (_, i) => `<i style="--x:${[54, 62, 74, 83, 91, 68][i]}%;--y:${[24, 66, 20, 44, 28, 72][i]}%;--d:${(i * 0.65).toFixed(1)}s"></i>`).join("");
      const spores = Array.from({ length: 9 }, (_, i) => `<i style="--x:${[52, 59, 66, 72, 79, 85, 90, 56, 82][i]}%;--y:${[22, 30, 18, 28, 22, 26, 20, 36, 34][i]}%;--f:${[88, 108, 78, 114, 92, 84, 98, 102, 86][i]}px;--s:${[-8, 7, -5, 9, -9, 6, -6, 8, -5][i]}px;--d:${(i * 0.31 + (i % 3) * 0.16).toFixed(2)}s"></i>`).join("");
      const masksCompact = total > 7 ? "is-grid" : "";
      b.el.innerHTML = `
        <span class="hk-ban">
          <span class="hk-ban-cavern">
            <span class="hk-ban-art">${b.art.hero('alt="" loading="eager" fetchpriority="high"')}</span>
            <span class="hk-ban-aura" aria-hidden="true"></span>
            <span class="hk-ban-seal" aria-hidden="true">${SVG_DREAM_SEAL}</span>
            <span class="hk-ban-haze" aria-hidden="true"></span>
            <span class="hk-ban-flies" aria-hidden="true">${flies}</span>
            <i class="hk-ban-roots" aria-hidden="true"></i>
            <span class="hk-ban-spores" aria-hidden="true">${spores}</span>
            <i class="hk-ban-ledge" aria-hidden="true"></i>
          </span>
          <span class="hk-ban-hud" aria-hidden="true">
            ${vesselHtml(b.assets, total ? done / total : 0)}
            <span class="hk-ban-hud-right">
              <span class="hk-masks ${masksCompact}">${masksHtml(done, total)}</span>
              ${total ? `<span class="hk-ban-count"><b>${done}</b><span class="hk-ban-slash">/</span>${total}</span>` : ""}
            </span>
          </span>
          <span class="hk-ban-logo">${logo || `<span class="hk-ban-name" aria-hidden="true">${b.esc(b.game.title)}</span>`}</span>
          <span class="hk-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>`;
    },

    // ---------- главная: при наведении — поднимается Бездна ----------
    // Только CSS: щупальца тянутся из-за краёв к баннеру, глаза Теней открываются, сверху — бледный свет.
    stage(s) {
      warm([s.assets + "tendrils.webp", s.assets + "divider.webp"]);
      const rnd = (i, k) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
      const eyes = Array.from({ length: 10 }, (_, i) => {
        const side = i % 2 ? "r" : "l";
        const x = side === "l" ? `calc((var(--bcx, 50vw) - var(--bw, 0px) / 2) * ${(0.1 + rnd(i, 1) * 0.75).toFixed(3)})` : `calc(100% - (100% - var(--bcx, 50vw) - var(--bw, 0px) / 2) * ${(0.1 + rnd(i, 1) * 0.75).toFixed(3)})`;
        const z = 0.6 + rnd(i, 3) * 1.1;
        return `<i class="${z < 0.95 ? "far" : ""}" style="left:${x};top:${(22 + rnd(i, 2) * 70).toFixed(1)}%;--s:${z.toFixed(2)};--d:${(0.5 + rnd(i, 4) * 1.6).toFixed(2)}s;--b:${(3 + rnd(i, 5) * 5).toFixed(1)}s"><b></b><b></b></i>`;
      }).join("");
      const near = Array.from({ length: 4 }, (_, i) => {
        const fx = (0.16 + i * 0.22 + rnd(i, 7) * 0.06).toFixed(3);
        const y = "calc(var(--bcy, 50vh) + var(--bh, 0px) / 2 - 26px)";
        return `<i class="near" style="left:calc(var(--bcx, 50vw) - var(--bw, 0px) / 2 + var(--bw, 0px) * ${fx});top:${y};--s:1;--d:${(0.9 + i * 0.25).toFixed(2)}s;--b:${(4 + rnd(i, 8) * 4).toFixed(1)}s"><b></b><b></b></i>`;
      }).join("");
      s.el.innerHTML = `
        <div class="hk-ab">
          <i class="hk-ab-light"></i>
          <div class="hk-ab-t l" style="background-image:url('${s.assets}tendrils.webp')"></div>
          <div class="hk-ab-t r" style="background-image:url('${s.assets}tendrils.webp')"></div>
          <div class="hk-ab-t b" style="background-image:url('${s.assets}tendrils.webp')"></div>
          <div class="hk-ab-eyes">${eyes}${near}</div>
        </div>`;
    },

    // ---------- главная: пустота захлёстывает экран, проступает карточка области ----------
    cover(t) {
      const v = t.layer("hk-void");
      v.innerHTML = voidHtml(t.assets);
      const card = t.layer("hk-card");
      card.innerHTML = cardHtml(t.game, t.esc, t.assets);
      warm(["mappaper.webp", "cavern.webp", "vessel.webp"].map((f) => t.assets + f));
      fetch("data/conditions/hollow-knight.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => warm((c?.groups ?? []).flatMap((gr) => gr.goals ?? []).flatMap((g) => [g.image, ...(g.gallery ?? [])])))
        .catch(() => {});
      t.data.started = performance.now();
      t.data.seen = seenBefore();
      const imgs = [...card.querySelectorAll("img")];
      const ready = Promise.race([Promise.all(imgs.map((im) => im.decode?.().catch(() => {}))), new Promise((r) => setTimeout(r, 120))]);
      return new Promise((resolve) => {
        ready.then(() => {
          void v.offsetWidth;
          v.classList.add("in");
          setTimeout(() => card.classList.add("in"), 310);
          setTimeout(resolve, CLOSE_MS + 30);
        });
        setTimeout(resolve, CLOSE_MS + 580);
      });
    },

    // ---------- страница игры — карта Халлоунеста ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const cond = ctx.conditions;
      const groups = (cond?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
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

      root.classList.add("hk");
      root.innerHTML = pageHtml();
      const map = root.querySelector(".hk-map");
      const rooms = [...root.querySelectorAll(".hk-room")];

      backdrop();
      const hud = total ? hudLayer() : null;
      if (total) {
        layout();
        portraits();
        soul();
        lumafly();
      }
      intro();

      return () => root.classList.remove("hk");

      // ---------- разметка ----------
      function pageHtml() {
        const logo = ctx.art.logo('alt="" loading="eager" fetchpriority="high"');
        const heroBg = ctx.art.hero('alt="" loading="eager" fetchpriority="high"');
        const nb = ctx.neighbors ?? {};
        const firstTodo = items.find((g) => !g.done);
        let i = 0;
        const body = groups
          .map(
            (gr) => `
            ${groups.length > 1 ? `<h2 class="hk-region">${esc(gr.title)}</h2>` : ""}
            ${gr.goals.map((g) => roomHtml(g, i++, g === firstTodo)).join("")}`,
          )
          .join("");

        const legendHtml = total
          ? `<div class="hk-legend" aria-hidden="true">
              <span class="hk-leg-item"><i class="hk-leg-bench"></i>Выполнено</span>
              ${firstTodo ? `<span class="hk-leg-item"><i class="hk-leg-pin"></i>Следующая цель</span>` : ""}
              ${done < total ? `<span class="hk-leg-item"><i class="hk-leg-dash"></i>Не открыто</span>` : ""}
            </div>`
          : "";

        return `
          <div class="hk-page ${total ? "" : "hk-page-empty"}">
            <a class="hk-back" href="#/" aria-label="К списку игр">${SVG_ARROW_L}<span>К списку игр</span></a>
            <header class="hk-head">
              <div class="hk-head-art" aria-hidden="true">${heroBg}</div>
              <a class="hk-head-logo" href="#/" aria-label="К списку игр">${logo || `<span class="hk-head-name">${esc(game.title)}</span>`}</a>
              <img class="hk-head-fil" src="${assets}divider.webp" alt="" loading="eager">
              ${legendHtml}
              <h1 class="hk-sr">${esc(game.title)}${total ? `. Выполнено ${done} из ${total} условий закрытия` : ""}</h1>
            </header>
            ${
              total
                ? `<main class="hk-map" aria-label="Условия закрытия"><svg class="hk-paths" aria-hidden="true"></svg>${body}</main>`
                : `<main class="hk-map hk-map-empty"><p class="hk-empty">Условия закрытия для этой игры ещё не заданы.</p></main>`
            }
            <footer class="hk-foot-wrap">
              <img class="hk-menu-fil" src="${assets}divider.webp" alt="" loading="eager">
              <nav class="hk-menu" aria-label="Другие игры">
                <div class="hk-menu-slot hk-menu-prev">${nb.prev ? `<a href="${esc(nb.prev.href)}">${SVG_ARROW_L}<span>${esc(nb.prev.title)}</span></a>` : ""}</div>
                <div class="hk-menu-slot hk-menu-home"><a class="is-home" href="#/"><span>К списку игр</span></a></div>
                <div class="hk-menu-slot hk-menu-next">${nb.next ? `<a href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span>${SVG_ARROW_R}</a>` : ""}</div>
              </nav>
            </footer>
          </div>`;
      }

      // заменяем системную стрелку → тонкой антиквенной SVG-стрелкой; списки имён → таблички
      function formatInline(str) {
        return esc(str).replace(/\s*→\s*/g, ` ${SVG_ARROW_R} `);
      }

      function titleHtml(t) {
        const m = /^([^:]{2,60}):\s+(.+)$/.exec(t);
        const names = m ? m[2].split(/[,;]\s+/).filter(Boolean) : [];
        if (names.length < 4) return formatInline(t);
        return `${formatInline(m[1])}<span class="hk-names">${names.map((x) => `<span>${formatInline(x)}</span>`).join("")}</span>`;
      }

      function roomHtml(g, i, here) {
        const area = areaInfo(g);
        const img = ctx.safeUrl(g.image);
        const fit = g.imageFit === "contain";
        const hasChecklist = (g.checklist ?? []).some((c) => (c.items ?? []).length > 0);
        const checklist = (g.checklist ?? [])
          .map(
            (c) => `
            <div class="hk-list">
              ${c.label ? `<h4>${esc(c.label)} · ${(c.items ?? []).filter((it) => it.done).length}/${(c.items ?? []).length}</h4>` : ""}
              <ol>${(c.items ?? []).map((it) => `<li class="${it.done ? "on" : ""}"><span>${formatInline(it.title)}</span></li>`).join("")}</ol>
            </div>`,
          )
          .join("");
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);

        // без PiP-наложений поверх основного скриншота: 1 картинка — аккуратный спутник, 2+ — сетка
        const galleryHtml = gallery.length
          ? `<div class="hk-gallery ${gallery.length === 1 ? "single" : ""}">${gallery.map((u) => `<img src="${esc(u)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}">`).join("")}</div>`
          : "";

        // в 2-колоночном зале с длинным чек-листом (например, #8) переносим миниатюры в левую колонку под главный кадр
        const mediaGallery = hasChecklist ? galleryHtml : "";
        const infoGallery = hasChecklist ? "" : galleryHtml;

        return `
          <section class="hk-room ${g.done ? "done" : "todo"} ${here ? "here" : ""} ${hasChecklist ? "has-list" : ""}" data-area="${area.key}" data-zone="${esc(area.label)}" data-i="${i}" aria-label="№${esc(g.n)}${g.done ? ", выполнено" : ", не выполнено"}" data-gallery>
            <span class="hk-room-bar" aria-hidden="true">
              <span class="hk-room-n">${esc(g.n)}</span>
              <span class="hk-room-zone">${esc(area.label)}</span>
            </span>
            ${here ? `<i class="hk-knight" aria-hidden="true"></i>` : ""}
            <div class="hk-col-media">
              <div class="hk-room-pic ${fit ? "fig" : ""}">${img ? `<img src="${esc(img)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}">` : ""}</div>
              ${mediaGallery}
            </div>
            <div class="hk-col-info">
              <h3 class="hk-room-title">${titleHtml(g.title)}</h3>
              ${checklist}
              ${g.note ? `<blockquote class="hk-note">«${esc(g.note)}»</blockquote>` : ""}
              ${g.details ? `<p class="hk-details">${esc(g.details)}</p>` : ""}
              ${infoGallery}
            </div>
            <footer class="hk-room-foot">
              ${g.done ? `<span class="hk-bench" aria-hidden="true" title="Скамейка"></span>` : `<span class="hk-bench-spacer" aria-hidden="true"></span>`}
              ${link ? `<a class="hk-lore" href="${esc(link)}" target="_blank" rel="noopener">${SVG_NAIL}<span>Подробнее</span></a>` : ""}
            </footer>
          </section>`;
      }

      // ---------- фон: пещера Халлоунеста с тонкой фактурой бумаги карты ----------
      function backdrop() {
        const bg = ctx.layer("hk-backdrop");
        bg.innerHTML = `<i style="background-image:url('${assets}cavern.webp')"></i><b style="background-image:url('${assets}mappaper.webp')"></b>`;
      }

      // ---------- HUD в углу экрана: сосуд души и маски ----------
      function hudLayer() {
        const el = ctx.layer("hk-hud");
        el.setAttribute("aria-hidden", "true");
        const masksCompact = total > 7 ? "is-grid" : "";
        el.innerHTML = `${vesselHtml(assets, done / total)}<span class="hk-hud-right"><span class="hk-masks ${masksCompact}">${masksHtml(done, total)}</span><span class="hk-hud-count"><b>${done}</b> / ${total} <span class="hk-hud-label">условий закрытия</span></span></span><span class="hk-hud-mini"><b>${done}</b>/${total}</span>`;
        let mini = null;
        let lastY = window.scrollY;
        const narrow = window.matchMedia("(max-width: 760px)");
        const sync = () => {
          const y = window.scrollY;
          const m = y > 140;
          if (m !== mini) el.classList.toggle("mini", (mini = m));
          if (narrow.matches && Math.abs(y - lastY) > 6) el.classList.toggle("away", m && y > lastY);
          if (Math.abs(y - lastY) > 6) lastY = y;
        };
        sync();
        ctx.listen(window, "scroll", sync, { passive: true });
        return el;
      }

      // ---------- комнаты змейкой по сетке и ходы между ними ----------
      function layout() {
        const svg = map.querySelector(".hk-paths");
        let queued = false;
        let cols = 0;
        const place = () => {
          queued = false;
          const w = map.clientWidth;
          const c = w >= 1040 ? 3 : w >= 640 ? 2 : 1;
          if (c !== cols) {
            cols = c;
            map.style.setProperty("--cols", c);
            const h = (i, k2) => ((Math.sin((i + 1) * 91.7 + k2 * 17.3) * 43758.5453) % 1 + 1) % 1;
            const wide = (r) => !!r.querySelector(".hk-names, .hk-list, .hk-gallery:not(.single)");
            const cartos = [];
            let row = 0;
            let used = 0;
            let rev = false;
            let col = 1;
            const flow = [...map.children].filter((el) => el.classList.contains("hk-room") || el.classList.contains("hk-region"));
            flow.forEach((node) => {
              if (node.classList.contains("hk-region")) {
                if (used > 0) {
                  row++;
                  used = 0;
                }
                node.style.gridRow = String(row + 1);
                node.style.gridColumn = "1 / -1";
                row++;
                return;
              }
              const r = node;
              const i = Number(r.dataset.i) || 0;
              const span = c > 1 && wide(r) ? 2 : 1;
              if (used + span > c) {
                row++;
                used = 0;
              }
              if (used === 0) {
                rev = row % 2 === 1;
                col = rev ? c : 1;
              }
              r.style.gridRow = String(row + 1);
              r.style.gridColumn = `${rev ? col - span + 1 : col} / span ${span}`;
              r.classList.toggle("hall", span > 1);
              if (c === 1) {
                // на 375px — полная рабочая ширина без зигзага, чистый зазор для маркера Рыцаря
                r.style.marginTop = r.classList.contains("here") ? "26px" : "";
                r.style.width = "100%";
                r.style.justifySelf = "stretch";
              } else {
                const baseTop = Math.round(h(i, 1) * (span > 1 ? 26 : 52));
                r.style.marginTop = `${r.classList.contains("here") ? Math.max(baseTop, 18) : baseTop}px`;
                r.style.width = span > 1 ? "100%" : `${Math.round(88 + h(i, 2) * 12)}%`;
                r.style.justifySelf = span > 1 ? "stretch" : ["start", "center", "end"][Math.floor(h(i, 3) * 3)];
              }
              col = rev ? col - span : col + span;
              used += span;
              const nextRoom = rooms[i + 1];
              const nextSpan = !nextRoom ? 0 : c > 1 && wide(nextRoom) ? 2 : 1;
              if (c > 1 && nextRoom && used + nextSpan > c && used < c) {
                const ref = cartos.length % 2 === 1 ? nextRoom : r;
                cartos.push({
                  row,
                  cols: rev ? [1, c - used] : [used + 1, c],
                  zone: ref.dataset.zone || "Халлоунест",
                  area: ref.dataset.area || "crossroads",
                });
              }
            });
            map.querySelectorAll(".hk-carto").forEach((g) => g.remove());
            cartos.forEach((g, idx) => {
              const el = document.createElement("aside");
              el.className = "hk-carto";
              el.dataset.area = g.area;
              el.setAttribute("aria-hidden", "true");
              el.style.gridRow = String(g.row + 1);
              el.style.gridColumn = `${g.cols[0]} / ${g.cols[1] + 1}`;
              el.innerHTML = `${cartoSketchSvg(idx)}<span class="hk-carto-label">${esc(g.zone)}</span>`;
              map.appendChild(el);
            });
          }
          paths();
        };

        // ход между комнатами — двойная линия, как проходы на карте; в неисследованное — пунктир
        const paths = () => {
          const box = map.getBoundingClientRect();
          svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
          svg.setAttribute("width", box.width);
          svg.setAttribute("height", box.height);
          let d1 = "";
          let d2 = "";
          for (let i = 0; i < rooms.length - 1; i++) {
            const a = rooms[i].getBoundingClientRect();
            const b = rooms[i + 1].getBoundingClientRect();
            const A = { l: a.left - box.left, r: a.right - box.left, t: a.top - box.top, b: a.bottom - box.top };
            const B = { l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top };
            let p;
            if (B.l >= A.r - 2 || B.r <= A.l + 2) {
              const toRight = B.l >= A.r - 2;
              const x1 = toRight ? A.r - 4 : A.l + 4;
              const x2 = toRight ? B.l + 4 : B.r - 4;
              const lo = Math.max(A.t, B.t) + 40;
              const hi = Math.min(A.b, B.b) - 40;
              if (lo < hi) {
                const y = Math.round((lo + hi) / 2);
                p = `M${x1},${y}H${x2}`;
              } else {
                const ya = Math.round((A.t + A.b) / 2);
                const yb = Math.round((B.t + B.b) / 2);
                const xm = Math.round((x1 + x2) / 2);
                p = `M${x1},${ya}H${xm}V${yb}H${x2}`;
              }
            } else {
              const lo = Math.max(A.l, B.l) + 40;
              const hi = Math.min(A.r, B.r) - 40;
              const x = Math.round(lo < hi ? (lo + hi) / 2 : (A.l + A.r) / 2);
              p = `M${x},${A.b - 4}V${B.t + 4}`;
            }
            if (rooms[i + 1].classList.contains("done")) d1 += p;
            else d2 += p;
          }
          svg.innerHTML = `
            <path class="w" d="${d1}"/><path class="i" d="${d1}"/>
            <path class="w dim" d="${d2}"/><path class="i" d="${d2}"/>`;
        };
        const queue = () => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(place);
        };
        place();
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(queue);
          ro.observe(map);
          rooms.forEach((r) => ro.observe(r));
          ctx.onCleanup(() => ro.disconnect());
        }
        ctx.listen(window, "resize", queue, { passive: true });
      }

      // портреты (выше, чем шире) — кадрировать по лицу + гарантировать декодирование всех скриншотов
      function portraits() {
        for (const im of root.querySelectorAll(".hk-room-pic img, .hk-gallery img")) {
          const isFig = im.closest(".hk-room-pic")?.classList.contains("fig");
          const mark = () => {
            if (!isFig && im.naturalHeight > im.naturalWidth * 1.05) im.classList.add("tall");
          };
          if (im.complete) mark();
          else ctx.listen(im, "load", mark, { once: true });
          im.decode?.().catch(() => {});
        }
      }

      // ---------- душа: выполненная комната, впервые попав в кадр, отдаёт душу сосуду ----------
      function soul() {
        const lit = rooms.filter((r) => r.classList.contains("done"));
        if (!motion || !("IntersectionObserver" in window) || !hud) {
          lit.forEach((r) => r.classList.add("seen"));
          return;
        }
        const fx = ctx.layer("hk-soulfx");
        const vessel = hud.querySelector(".hk-vessel");
        let flying = 0;
        const fly = (room) => {
          const r = room.getBoundingClientRect();
          const v = vessel.getBoundingClientRect();
          const tx = v.left + v.width * 0.5;
          const ty = v.top + v.height * 0.47;
          for (let k = 0; k < 5; k++) {
            if (flying > 30) break;
            const w = document.createElement("i");
            const sx = r.left + r.width * (0.2 + Math.random() * 0.6);
            const sy = r.top + Math.min(r.height, 260) * (0.2 + Math.random() * 0.5);
            const mx = (sx + tx) / 2 + (Math.random() - 0.5) * 160;
            const my = Math.min(sy, ty) - 40 - Math.random() * 80;
            fx.appendChild(w);
            flying++;
            const anim = w.animate(
              [
                { transform: `translate(${sx}px, ${sy}px) scale(0.4)`, opacity: 0 },
                { transform: `translate(${mx}px, ${my}px) scale(1)`, opacity: 1, offset: 0.45 },
                { transform: `translate(${tx}px, ${ty}px) scale(0.5)`, opacity: 0.9 },
              ],
              { duration: 900 + k * 90 + Math.random() * 200, delay: k * 70, easing: "cubic-bezier(0.45, 0, 0.25, 1)", fill: "both" },
            );
            hud.classList.add("peek");
            clearTimeout(hud.peekTimer);
            hud.peekTimer = setTimeout(() => hud.classList.remove("peek"), 2000);
            anim.onfinish = () => {
              w.remove();
              flying--;
              vessel.classList.remove("gain");
              void vessel.offsetWidth;
              vessel.classList.add("gain");
            };
          }
        };
        const io = new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              if (!en.isIntersecting) continue;
              io.unobserve(en.target);
              en.target.classList.add("seen");
              fly(en.target);
            }
          },
          { threshold: 0.25 },
        );
        later(() => lit.forEach((r) => io.observe(r)), ctx.handoff ? 950 : 800);
        ctx.onCleanup(() => io.disconnect());
      }

      // ---------- курсор — светомуха ----------
      function lumafly() {
        if (!ctx.finePointer || !motion) return;
        const glow = ctx.layer("hk-lumafly");
        glow.innerHTML = "<i></i>";
        let tx = -999;
        let ty = -999;
        let x = -999;
        let y = -999;
        ctx.listen(
          window,
          "pointermove",
          (e) => {
            tx = e.clientX;
            ty = e.clientY;
            glow.classList.add("on");
          },
          { passive: true },
        );
        ctx.listen(document, "pointerleave", () => glow.classList.remove("on"));
        ctx.loop((now, dt) => {
          const k = 1 - Math.pow(0.0009, dt);
          x += (tx - x) * k;
          y += (ty - y) * k;
          const bob = Math.sin(now / 420) * 4;
          glow.style.transform = `translate3d(${(x - 110).toFixed(1)}px, ${(y - 110 + bob).toFixed(1)}px, 0)`;
        });
      }

      // ---------- вход: щупальца пустоты отступают к краям, шапка проявляется синхронно ----------
      function intro() {
        const handedVoid = ctx.handoff?.layers.find((l) => l.classList.contains("hk-void"));
        const handedCard = ctx.handoff?.layers.find((l) => l.classList.contains("hk-card"));
        if (!motion) {
          handedVoid?.remove();
          handedCard?.remove();
          return;
        }
        let v = handedVoid;
        let card = handedCard;
        let hold;
        if (v && card) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : HOLD.first) - since);
        } else {
          v?.remove();
          card?.remove();
          v = ctx.layer("hk-void in direct");
          v.innerHTML = voidHtml(assets);
          card = ctx.layer("hk-card in direct");
          card.innerHTML = cardHtml(game, esc, assets);
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
        }
        const vv = v;
        const cc = card;
        root.classList.add("hk-intro");
        ctx.onCleanup(() => root.classList.remove("hk-intro"));
        let opened = false;
        const open = () => {
          if (opened) return;
          opened = true;
          vv.classList.add("out");
          cc.classList.add("out");
          // шапка и логотип проявляются синхронно с уходом карточки области — без пустой паузы
          later(() => root.classList.remove("hk-intro"), 180);
          later(() => vv.remove(), 1250);
          later(() => cc.remove(), 1100);
        };
        later(open, hold);
        ctx.onCleanup(() => {
          vv.remove();
          cc.remove();
        });
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
