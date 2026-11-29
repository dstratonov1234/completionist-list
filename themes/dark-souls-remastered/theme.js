// Dark Souls: Remastered — «Храм Огня: Чаша Лордов и Осмотр Душ».
// Полностью нативный диегетический интерфейс Dark Souls 1:
//  · баннер на главной — готические каменные Туманные Врата с точным арочным силуэтом
//    (clip-path повторяет своды каменных арок, без прямоугольных углов за шпилями!),
//    Элитный рыцарь у костра против Демона Тельца, 3D-медальон Человечности и багрово-золотая
//    12-сегментная полоса босса DS1; при наведении за баннером восходит пылающий Знак Тьмы;
//  · заставка — плавный шаг сквозь несимметричную пелену Туманных Врат с единственным титром
//    «DARK SOULS: REMASTERED», живым золотистым дыханием ореола и раздвижением створок;
//  · страница — единый цельный экран Храма Огня и инвентаря Душ Повелителей DS1 (без
//    прокручиваемой сетки веб-карточек, без повторов MHW и Lies of P, без пустых провалов):
//    1) верхний Храм Огня — выровненные по одной оси панель «Отдых у костра» (слева),
//       живой Костёр с Витым Мечом внутри Знака Тьмы (центр) и Великая Чаша (Lordvessel)
//       с 3D-медальоном Человечности и 12 возжжёнными углями душ (справа);
//    2) двухпанельный диегетический экран «Чаша Лордов / Осмотр Душ» DS1 — слева плотная
//       матрица 3×4 из 12 кованых инвентарных ячеек душ (все 12 иллюстраций и названий видны
//       сразу, ровный ритм без пустот в IV и IX), справа — монументальная сцена Врат Тумана
//       с каноничной полосой босса ВНИЗУ кадра арены, каменным описанием в стиле Item Description,
//       крупными 16:9 слотами реликвий (голова Гвина целиком в кадре) и окном полного осмотра;
//    3) музейный Костёр Горнила с меню отдыха в финале.
(() => {
  "use strict";

  const CLOSE_MS = 680;
  const HOLD = { direct: 560, repeat: 220, handoff: 240, first: 780 };

  const ROMAN = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
    [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
    [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];

  function toRoman(num) {
    let n = Math.max(1, Math.floor(num));
    let out = "";
    for (const [val, sym] of ROMAN) {
      while (n >= val) {
        out += sym;
        n -= val;
      }
    }
    return out;
  }

  // Шесть выгравированных печатей душ/артефактов Dark Souls 1 (циклически по индексу — без хардкода)
  const SIGILS = [
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5C9.5 6.8 6.5 9.2 6.5 13.5a5.5 5.5 0 0 0 11 0c0-4.3-3-6.7-5.5-11Zm0 15.2a2.4 2.4 0 0 1-2.4-2.4c0-1.9 1.3-3.2 2.4-5 1.1 1.8 2.4 3.1 2.4 5a2.4 2.4 0 0 1-2.4 2.4Z" fill="currentColor"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v4m-4.5 2h9M12 6c-1.8 2.2 1.8 4.2 0 6.5s1.8 4.2 0 6.5V22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="3.2" r="1.4" fill="currentColor"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2c-3.8 2.6-5.2 6.2-4.6 10.2.5 3.3 2.5 5.8 4.6 7.4 2.1-1.6 4.1-4.1 4.6-7.4.6-4-.8-7.6-4.6-10.2Zm0 4.2c1.8 1.6 2.5 3.8 2.2 6.1-.3 1.7-1.1 3.1-2.2 4-1.1-.9-1.9-2.3-2.2-4-.3-2.3.4-4.5 2.2-6.1Z" fill="currentColor"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.2v3.3M12 18.5v3.3M2.2 12h3.3M18.5 12h3.3M5.1 5.1l2.3 2.3M16.6 16.6l2.3 2.3M18.9 5.1l-2.3 2.3M7.4 16.6l-2.3 2.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4.5 9.2 7 18.5 12 21l5-2.5 2.5-9.3L12 3Zm0 3.2 4.4 3.8-1.6 6-2.8 1.4-2.8-1.4-1.6-6L12 6.2Z" fill="currentColor"/></svg>',
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 19.5 12 12 21.5 4.5 12 12 2.5Zm0 4L8 12l4 5.5 4-5.5-4-5.5Z" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/></svg>',
  ];

  const sigilFor = (seq) => SIGILS[(Math.max(1, seq) - 1) % SIGILS.length];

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
      const seen = sessionStorage.getItem("ds-fog") === "1";
      sessionStorage.setItem("ds-fog", "1");
      return seen;
    } catch {
      return false;
    }
  }

  // Кованая багрово-золотая полоса здоровья босса Dark Souls 1
  function bossBarHtml(hp, segments, cls = "") {
    const count = Math.max(1, segments || 1);
    const ticks = Array.from(
      { length: Math.max(0, count - 1) },
      (_, k) => `<b style="left:${(((k + 1) / count) * 100).toFixed(3)}%"></b>`,
    ).join("");
    const clamped = Math.max(0, Math.min(1, hp)).toFixed(4);
    return `
      <span class="ds-bar ${cls}" style="--hp:${clamped}" aria-hidden="true">
        <i class="dealt"></i>
        <i class="hp"></i>
        <i class="ticks">${ticks}</i>
        <i class="bevel"></i>
      </span>`;
  }

  // 3D-медальон Счётчика Человечности из HUD Dark Souls 1
  function humanityRingHtml(assets, count, total, cls = "") {
    const lit = total > 0 && count > 0 ? "lit" : "hollow";
    const num = String(count).padStart(2, "0");
    return `
      <span class="ds-hum ${cls} ${lit}" aria-hidden="true">
        <i class="ds-hum-aura"></i>
        <img class="ds-hum-ring" src="${assets}humanity_ring.webp" alt="">
        <b class="ds-hum-val">${num}</b>
      </span>`;
  }

  // Логотип без пустых полей (окно 640:127)
  function logoBox(art, game, esc, cls) {
    const logo = art.logo('alt=""');
    return logo
      ? `<span class="${cls} ds-logo">${logo}</span>`
      : `<span class="${cls} ds-logo-text">${esc(game.title)}</span>`;
  }

  // Заставка: вертикальный проём света + несимметричные створки тумана + лёгкие тлеющие искры
  function veilHtml(assets) {
    const sparks = Array.from({ length: 14 }, (_, i) => {
      const x = (12 + ((i * 23) % 76)).toFixed(0);
      const d = (i * 0.14).toFixed(2);
      const t = (2.1 + ((i * 7) % 8) / 10).toFixed(2);
      return `<b style="left:${x}%;--d:${d}s;--t:${t}s"></b>`;
    }).join("");
    return `
      <i class="ds-veil-arch"></i>
      <i class="ds-veil-base"></i>
      <span class="ds-veil-wing l"><i style="background-image:url('${assets}mist.webp')"></i></span>
      <span class="ds-veil-wing r"><i style="background-image:url('${assets}mist.webp')"></i></span>
      <span class="ds-veil-sparks">${sparks}</span>`;
  }

  const titleHtml = (game, esc) => `<span class="ds-band">${esc(game.title)}</span>`;

  // Разбор заголовка и каменной эпитафии (высокий контраст, без HTML-пилюль)
  function splitTitleAndEpitaph(rawTitle, esc) {
    const m = /^([^:]{2,60}):\s+(.+)$/.exec(rawTitle);
    const splitItems = (s) => s.split(/,\s+/).filter(Boolean);
    if (m && splitItems(m[2]).length >= 4) {
      const items = splitItems(m[2])
        .map((x) => `<span class="ds-ep-name">${esc(x)}</span>`)
        .join(`<i class="ds-ep-sep" aria-hidden="true">◆</i>`);
      return {
        shortTitle: esc(m[1]),
        headingHtml: esc(m[1]),
        isListHeading: false,
        epitaphHtml: `<p class="ds-epitaph">${items}</p>`,
      };
    }
    const parts = splitItems(rawTitle);
    if (!m && parts.length >= 4) {
      const joined = parts
        .map((x) => `<span>${esc(x)}</span>`)
        .join(`<i class="ds-title-gem" aria-hidden="true">◆</i>`);
      return {
        shortTitle: esc(parts.slice(0, 2).join(", ") + "…"),
        headingHtml: joined,
        isListHeading: true,
        epitaphHtml: "",
      };
    }
    return {
      shortTitle: esc(rawTitle),
      headingHtml: esc(rawTitle),
      isListHeading: false,
      epitaphHtml: "",
    };
  }

  GameThemes.register("dark-souls-remastered", {
    // =========================================================================
    // ГЛАВНАЯ: готические Туманные Врата с точным арочным силуэтом и HUD DS1
    // =========================================================================
    banner(b) {
      warm([
        b.assets + "mist.webp",
        b.assets + "boss.webp",
        b.assets + "gate_pillar.webp",
        b.assets + "gate_keystone.webp",
        b.assets + "humanity_ring.webp",
        b.assets + "darksign.webp",
      ]);
      const { done, total } = b.progress;
      const embers = Array.from({ length: 24 }, (_, i) => {
        const x = (((i * 37) % 72) - 36).toFixed(0);
        const d = (i * 0.1).toFixed(2);
        const t = (1.3 + ((i * 7) % 8) / 10).toFixed(2);
        const s = (0.9 + ((i * 5) % 6) / 6).toFixed(2);
        return `<i class="${i >= 10 ? "more" : ""}" style="--x:${x}px;--d:${d}s;--t:${t}s;--s:${s}"></i>`;
      }).join("");

      b.el.innerHTML = `
        <span class="ds-ban">
          <span class="ds-ban-portal">
            <span class="ds-ban-art">${b.art.hero('alt="" loading="eager"')}</span>
            <span class="ds-ban-foe" aria-hidden="true">
              <i class="ds-ban-foe-mist" style="background-image:url('${b.assets}mist.webp')"></i>
              <i class="ds-ban-foe-aura"></i>
              <img src="${b.assets}boss.webp" alt="">
            </span>
            <span class="ds-ban-fire" aria-hidden="true"></span>
            <span class="ds-ban-lit" aria-hidden="true"></span>
            <span class="ds-ban-embers" aria-hidden="true">${embers}</span>
            <span class="ds-ban-fog l" aria-hidden="true"><i style="background-image:url('${b.assets}mist.webp')"></i></span>
            <span class="ds-ban-fog r" aria-hidden="true"><i style="background-image:url('${b.assets}mist.webp')"></i></span>
            <span class="ds-ban-scrim" aria-hidden="true"></span>
            <span class="ds-ban-hud">
              ${humanityRingHtml(b.assets, done, total, "ds-hum--ban")}
              <span class="ds-ban-hud-body">
                <span class="ds-ban-hud-top">
                  ${logoBox(b.art, b.game, b.esc, "ds-ban-name")}
                  ${total ? `<span class="ds-ban-count" aria-hidden="true"><b>${done}</b><span class="ds-ban-slash"> / ${total}</span></span>` : ""}
                </span>
                ${bossBarHtml(total ? (total - done) / total : 1, total || 1, "ds-bar--ban")}
              </span>
            </span>
          </span>
          <img class="ds-ban-pillar l" src="${b.assets}gate_pillar.webp" alt="" aria-hidden="true">
          <img class="ds-ban-pillar r" src="${b.assets}gate_pillar.webp" alt="" aria-hidden="true">
          <img class="ds-ban-keystone" src="${b.assets}gate_keystone.webp" alt="" aria-hidden="true">
          <span class="ds-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>`;
    },

    // =========================================================================
    // ГЛАВНАЯ ПРИ НАВЕДЕНИИ: пылающая Тёмная метка (Darksign), туман Врат, искры
    // =========================================================================
    stage(s) {
      const sparks = Array.from({ length: 56 }, (_, i) => {
        const r = (k) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
        return `<i style="--u:${r(1).toFixed(3)};--d:${(r(2) * -5.5).toFixed(2)}s;--t:${(2.6 + r(3) * 3.2).toFixed(2)}s;--s:${(0.75 + r(4) * 1.15).toFixed(2)};--x:${((r(5) - 0.5) * 160).toFixed(0)}px"></i>`;
      }).join("");
      s.el.innerHTML = `
        <div class="ds-st">
          <i class="ds-st-dark"></i>
          <img class="ds-st-darksign" src="${s.assets}darksign.webp" alt="" aria-hidden="true">
          <i class="ds-st-mist l" style="background-image:url('${s.assets}mist.webp')"></i>
          <i class="ds-st-mist r" style="background-image:url('${s.assets}mist.webp')"></i>
          <i class="ds-st-fire"></i>
          <i class="ds-st-soapstone"></i>
          <div class="ds-st-embers">${sparks}</div>
        </div>`;
    },

    // =========================================================================
    // ГЛАВНАЯ → ЗАСТАВКА: шаг сквозь Туманные Врата (строго только название игры!)
    // =========================================================================
    cover(t) {
      const veil = t.layer("ds-veil");
      veil.innerHTML = veilHtml(t.assets);
      const r = document.querySelector('.gbanner.picked[data-game="dark-souls-remastered"]')?.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const box = r && r.width ? r : { left: vw * 0.2, top: vh * 0.36, width: vw * 0.6, height: vh * 0.22 };
      veil.style.setProperty("--cx", `${Math.round(box.left + box.width / 2)}px`);
      veil.style.setProperty("--cy", `${Math.round(box.top + box.height / 2)}px`);

      const title = t.layer("ds-title");
      title.innerHTML = titleHtml(t.game, t.esc);
      warm(["stone.webp", "bonfire.webp", "lordvessel.webp", "darksign.webp", "humanity_ring.webp"].map((f) => t.assets + f));
      fetch("data/conditions/dark-souls-remastered.json")
        .then((res) => (res.ok ? res.json() : null))
        .then((c) => warm((c?.groups ?? []).flatMap((gr) => gr.goals ?? []).slice(0, 6).map((g) => g.image)))
        .catch(() => {});

      t.data.started = performance.now();
      t.data.seen = seenBefore();
      return new Promise((resolve) => {
        void veil.offsetWidth;
        veil.classList.add("in");
        setTimeout(() => title.classList.add("in"), 340);
        setTimeout(resolve, CLOSE_MS + 30);
      });
    },

    // =========================================================================
    // СТРАНИЦА ИГРЫ: Храм Огня · Экран Чаши Лордов и Инвентаря Душ DS1
    // =========================================================================
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const cond = ctx.conditions;
      const groups = (cond?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
      const flat = [];
      for (const gr of groups) {
        for (const goal of gr.goals) {
          flat.push({ goal, seq: flat.length + 1, groupTitle: gr.title });
        }
      }
      const done = flat.filter((x) => x.goal.done).length;
      const total = flat.length;
      const motion = !ctx.reducedMotion;
      const goalBySeq = new Map(flat.map((x) => [x.seq, x]));
      let activeSeq = total ? 1 : 0;

      const timers = new Set();
      const later = (fn, ms) => {
        const id = setTimeout(() => (timers.delete(id), fn()), ms);
        timers.add(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));

      root.classList.add("ds");
      root.innerHTML = pageHtml();

      // Принудительное декодирование всех изображений (0 пустых чёрных рамок!)
      root.querySelectorAll("img").forEach((im) => {
        if (im.complete) im.decode?.().catch(() => {});
        else im.addEventListener("load", () => im.decode?.().catch(() => {}), { once: true });
      });

      backdrop();
      setupInteractions();
      intro();

      return () => root.classList.remove("ds");

      // ---------- Разметка всей страницы ----------
      function pageHtml() {
        const nb = ctx.neighbors ?? {};

        const mainEmbers = Array.from({ length: 16 }, (_, k) => {
          const x = (((k * 29) % 74) - 37).toFixed(0);
          const d = (k * 0.19).toFixed(2);
          const t = (1.6 + ((k * 7) % 9) / 10).toFixed(2);
          return `<i style="--x:${x}px;--d:${d}s;--t:${t}s"></i>`;
        }).join("");

        const vesselEmbers = Array.from({ length: 8 }, (_, k) => {
          const x = (((k * 23) % 48) - 24).toFixed(0);
          const d = (k * 0.25).toFixed(2);
          const t = (1.7 + ((k * 5) % 8) / 10).toFixed(2);
          return `<i style="--x:${x}px;--d:${d}s;--t:${t}s"></i>`;
        }).join("");

        const footEmbers = Array.from({ length: 10 }, (_, k) => {
          const x = (((k * 27) % 48) - 24).toFixed(0);
          const d = (k * 0.26).toFixed(2);
          const t = (1.8 + ((k * 7) % 9) / 9).toFixed(2);
          return `<i style="--x:${x}px;--d:${d}s;--t:${t}s"></i>`;
        }).join("");

        // 12 живых тлеющих углей в Чаше Лордов (компактная визуализация прогресса, без дубля кнопок!)
        const cinderPipsHtml = flat
          .map(({ goal }) => `<i class="ds-cinder-pip ${goal.done ? "kindled" : "hollow"}"></i>`)
          .join("");

        // Единая левая матрица инвентаря Душ DS1 (3×4): ВСЕ 12 иллюстраций и кратких названий видны сразу!
        let seqCursor = 0;
        const soulMatrixHtml = groups
          .map((gr) => {
            const groupHead = groups.length > 1
              ? `<h3 class="ds-inv-group"><i aria-hidden="true">◆</i><span>${esc(gr.title)}</span></h3>`
              : "";
            const cells = gr.goals
              .map((goal) => invSlotHtml({ goal, seq: ++seqCursor }))
              .join("");
            return `${groupHead}<div class="ds-inv-grid">${cells}</div>`;
          })
          .join("");

        return `
          <div class="ds-page ${total ? "" : "ds-page-empty"}">
            <!-- ВЕРХНИЙ ЯРУС: ХРАМ ОГНЯ (меню отдыха у Костра · Костёр в Знаке Тьмы · Чаша Лордов) -->
            <header class="ds-shrine-hub">
              <div class="ds-hub-brand">
                <a class="ds-head-link" href="#/" aria-label="К списку игр">${logoBox(ctx.art, game, esc, "ds-head-logo")}</a>
                <h1 class="ds-sr">${esc(game.title)}</h1>
              </div>

              <div class="ds-hub-stage">
                <img class="ds-hub-darksign" src="${assets}darksign.webp" alt="" aria-hidden="true">

                <nav class="ds-bonfire-slate" aria-label="Команды костра">
                  <div class="ds-slate-rim" aria-hidden="true"><i>◆</i><span>Храм Огня</span><i>◆</i></div>
                  <div class="ds-slate-list">
                    <a class="ds-slate-cmd is-primary" href="#/">
                      <i class="ds-cmd-mark" aria-hidden="true">◆</i>
                      <span>К списку игр</span>
                    </a>
                    ${
                      nb.prev
                        ? `<a class="ds-slate-cmd" href="${esc(nb.prev.href)}">
                            <i class="ds-cmd-mark" aria-hidden="true">◂</i>
                            <span>${esc(nb.prev.title)}</span>
                          </a>`
                        : ""
                    }
                    ${
                      nb.next
                        ? `<a class="ds-slate-cmd" href="${esc(nb.next.href)}">
                            <i class="ds-cmd-mark" aria-hidden="true">▸</i>
                            <span>${esc(nb.next.title)}</span>
                          </a>`
                        : ""
                    }
                  </div>
                </nav>

                <div class="ds-hub-bonfire" aria-hidden="true">
                  <i class="ds-hub-fire-glow"></i>
                  <i class="ds-flame a"></i>
                  <i class="ds-flame b"></i>
                  <i class="ds-flame c"></i>
                  <img class="ds-hub-sword" src="${assets}bonfire.webp" alt="">
                  <b class="ds-hub-embers">${mainEmbers}</b>
                </div>

                <div class="ds-vessel-altar" ${total ? `role="region" aria-label="Прогресс: ${done} из ${total} условий закрытия"` : ""}>
                  <div class="ds-vessel-top">
                    <div class="ds-vessel" aria-hidden="true">
                      <i class="ds-vessel-glow"></i>
                      <img src="${assets}lordvessel.webp" alt="">
                      <b class="ds-vessel-embers">${vesselEmbers}</b>
                    </div>
                    ${
                      total
                        ? `<div class="ds-vessel-counter">
                            ${humanityRingHtml(assets, done, total, "ds-hum--altar")}
                            <div class="ds-vessel-nums">
                              <span class="ds-vessel-frac"><b>${done}</b><i>/ ${total}</i></span>
                              <span class="ds-vessel-caption">условий закрытия</span>
                            </div>
                          </div>`
                        : ""
                    }
                  </div>
                  ${
                    total
                      ? `<div class="ds-cinder-row" aria-hidden="true">
                           <span class="ds-cinder-label">Угли Чаши Лордов</span>
                           <div class="ds-cinder-pips">${cinderPipsHtml}</div>
                         </div>`
                      : ""
                  }
                </div>
              </div>
            </header>

            <!-- ОСНОВНОЙ ЭКРАН DARK SOULS 1: ДВУХПАНЕЛЬНЫЙ ИНВЕНТАРЬ ДУШ И ОСМОТР ВРАТ ТУМАНА
                 Никакой сетки карточек 3×4 ниже, никакого дублирования, никакого MHW/Lies of P! -->
            <main class="ds-sanctum" aria-label="Условия закрытия">
              ${
                total
                  ? `<div class="ds-ds1-screen">
                       <!-- ЛЕВАЯ ПАНЕЛЬ: Кованая матрица 3×4 Душ Повелителей и Врат (Key Items / Boss Souls DS1) -->
                       <aside class="ds-inv-pane" aria-label="Список душ и испытаний">
                         <div class="ds-pane-bar">
                           <span class="ds-pane-sigil" aria-hidden="true">${SIGILS[0]}</span>
                           <h2 class="ds-pane-heading">Души и вехи Лордрана</h2>
                           <span class="ds-pane-tally">${done} / ${total}</span>
                         </div>
                         <div class="ds-inv-scroll">
                           ${soulMatrixHtml}
                         </div>
                       </aside>

                       <!-- ПРАВАЯ ПАНЕЛЬ: Монументальная сцена Врат Тумана + Описание предмета DS1 -->
                       <section class="ds-inspect-pane" aria-label="Осмотр выбранной души" data-inspect-pane data-gallery>
                         ${inspectPaneInnerHtml(goalBySeq.get(activeSeq))}
                       </section>
                     </div>`
                  : `<p class="ds-empty">Условия закрытия для этой игры ещё не заданы.</p>`
              }
            </main>

            <footer class="ds-rest">
              <div class="ds-bonfire" aria-hidden="true">
                <i class="ds-bonfire-glow"></i>
                <i class="ds-flame a"></i><i class="ds-flame b"></i><i class="ds-flame c"></i>
                <img src="${assets}bonfire.webp" alt="">
                <b class="ds-bonfire-embers">${footEmbers}</b>
              </div>
              <nav class="ds-menu" aria-label="Меню костра">
                ${nb.prev ? `<a href="${esc(nb.prev.href)}"><i aria-hidden="true">◂</i><span>${esc(nb.prev.title)}</span></a>` : ""}
                <a href="#/"><i aria-hidden="true">◆</i><span>К списку игр</span></a>
                ${nb.next ? `<a href="${esc(nb.next.href)}"><i aria-hidden="true">▸</i><span>${esc(nb.next.title)}</span></a>` : ""}
              </nav>
            </footer>

            <dialog class="ds-dialog" aria-label="Осмотр реликвии"></dialog>
          </div>`;
      }

      // ---------- Левая ячейка матрицы инвентаря Душ DS1 (ровный плотный слот без пустых провалов!) ----------
      function invSlotHtml(entry) {
        const { goal: g, seq } = entry;
        const roman = toRoman(seq);
        const img = ctx.safeUrl(g.image);
        const isPortrait = g.imageFit === "contain";
        const isActive = seq === activeSeq;
        const { shortTitle } = splitTitleAndEpitaph(g.title, esc);

        return `
          <button type="button" class="ds-inv-slot ${g.done ? "is-done" : "is-todo"} ${isPortrait ? "is-portrait" : ""} ${isActive ? "is-active" : ""}" id="goal-${esc(g.n)}" data-goal="${esc(g.n)}" data-select-seq="${seq}" aria-pressed="${isActive ? "true" : "false"}" title="${roman} · ${esc(g.title)}">
            <span class="ds-inv-thumb">
              ${
                img
                  ? `<img src="${esc(img)}" alt="" loading="eager" decoding="sync">`
                  : `<span class="ds-inv-fallback" aria-hidden="true">${sigilFor(seq)}</span>`
              }
              <i class="ds-inv-shade" aria-hidden="true"></i>
              <span class="ds-inv-corner" aria-hidden="true">
                <i class="ds-inv-flame"></i>
                <b>${roman}</b>
              </span>
              <span class="ds-inv-emblem" aria-hidden="true">${sigilFor(seq)}</span>
            </span>
            <span class="ds-inv-label">${shortTitle}</span>
          </button>`;
      }

      // ---------- Правая панель: Врата Тумана с полосой босса ВНИЗУ кадра + Item Description DS1 ----------
      function inspectPaneInnerHtml(entry) {
        if (!entry) return "";
        const { goal: g, seq } = entry;
        const roman = toRoman(seq);
        const img = ctx.safeUrl(g.image);
        const isPortrait = g.imageFit === "contain";
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const checklist = (g.checklist ?? []).filter((c) => (c.items ?? []).length);
        const { headingHtml, isListHeading, epitaphHtml } = splitTitleAndEpitaph(g.title, esc);
        const fx = (seq * 37) % 100;

        const checklistHtml = checklist.length
          ? `<div class="ds-checklists">${checklist
              .map(
                (c) => `
                  <div class="ds-list">
                    ${c.label ? `<h4>${esc(c.label)} · ${(c.items ?? []).filter((it) => it.done).length}/${(c.items ?? []).length}</h4>` : ""}
                    <ul>${(c.items ?? []).map((it) => `<li class="${it.done ? "on" : ""}"><span>${esc(it.title)}</span></li>`).join("")}</ul>
                  </div>`,
              )
              .join("")}</div>`
          : "";

        // Крупные 16:9 слоты реликвий (боковые 2 в ряд, 3 как 2+1) — голова Гвина целиком в кадре!
        const relicsHtml = gallery.length
          ? `<div class="ds-relic-block">
               <div class="ds-relic-subhead">
                 <i class="ds-soap-glow" aria-hidden="true"></i>
                 <span>Видения и реликвии · ${roman}</span>
               </div>
               <div class="ds-slots ds-slots--n${Math.min(3, gallery.length)}">
                 ${gallery
                   .slice(0, 3)
                   .map(
                     (u) => `
                       <figure class="ds-slot">
                         <img src="${esc(u)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}">
                         <i class="ds-slot-bevel" aria-hidden="true"></i>
                       </figure>`,
                   )
                   .join("")}
               </div>
             </div>`
          : "";

        return `
          <div class="ds-inspect-shell ${g.done ? "is-done" : "is-todo"} ${isPortrait ? "is-portrait" : ""}">
            <!-- Верхняя строка инспекции DS1: печать души + перелистывание вех -->
            <div class="ds-pane-bar ds-pane-bar--inspect">
              <span class="ds-pane-sigil" aria-hidden="true">${sigilFor(seq)}</span>
              <span class="ds-pane-roman">ВЕХА ${roman} ИЗ ${toRoman(total)}</span>
              <span class="ds-pane-seal-tag">${g.done ? "Душа поднесена" : "Врата запечатаны"}</span>
              <div class="ds-inspect-nav">
                <button type="button" class="ds-step-btn" data-step="-1" aria-label="Предыдущая веха">◂</button>
                <button type="button" class="ds-step-btn" data-step="1" aria-label="Следующая веха">▸</button>
              </div>
            </div>

            <!-- СЦЕНА АРЕНЫ: чистая иллюстрация + каноничное имя и полоса босса DS1 СТРОГО ВНИЗУ КАДРА! -->
            <div class="ds-arena-stage">
              ${
                img
                  ? `<img class="ds-arena-img" src="${esc(img)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}">`
                  : `<div class="ds-portal-fallback" aria-hidden="true"><img src="${assets}darksign.webp" alt=""></div>`
              }
              <i class="ds-arena-scrim" aria-hidden="true"></i>
              ${
                g.done
                  ? ""
                  : `<span class="ds-arena-fog" style="--fx:${fx}%;--fl:${seq % 2 ? -1 : 1}" aria-hidden="true"><i style="background-image:url('${assets}mist.webp')"></i></span>
                     <span class="ds-prompt" aria-hidden="true">Traverse the white light</span>`
              }
              <div class="ds-arena-boss-hud">
                <h2 class="ds-arena-boss-name ${isListHeading ? "ds-portal-title--list" : ""}">${headingHtml}</h2>
                ${bossBarHtml(g.done ? 0 : 1, 1, g.done ? "ds-bar--arena-done" : "ds-bar--arena-todo")}
              </div>
            </div>

            <!-- ОПИСАНИЕ ПРЕДМЕТА / ЛОРА В СТИЛЕ DARK SOULS 1 -->
            <div class="ds-lore-tablet">
              ${epitaphHtml}
              ${checklistHtml}
              ${relicsHtml}
              ${
                !gallery.length && !epitaphHtml && !checklistHtml
                  ? `<div class="ds-soapstone-plaque">
                       <i class="ds-soap-glow" aria-hidden="true"></i>
                       <span>Знак Оранжевого Мелка · ${esc(g.title)}</span>
                     </div>`
                  : ""
              }

              <div class="ds-inspect-foot">
                <button type="button" class="ds-action-btn ds-action-btn--soap" data-inspect="${seq}">
                  <i aria-hidden="true">◈</i><span>Осмотреть душу</span>
                </button>
                ${
                  link
                    ? `<a class="ds-action-btn ds-action-btn--lore" href="${esc(link)}" target="_blank" rel="noopener">
                         <i aria-hidden="true">✦</i><span>Летопись</span>
                       </a>`
                    : ""
                }
              </div>
            </div>
          </div>`;
      }

      // ---------- Переключение активной души в правой панели ----------
      function selectSeq(seq) {
        if (!total) return;
        const wrapped = ((seq - 1 + total) % total) + 1;
        activeSeq = wrapped;
        const entry = goalBySeq.get(activeSeq);
        const pane = root.querySelector("[data-inspect-pane]");
        if (pane && entry) {
          pane.innerHTML = inspectPaneInnerHtml(entry);
          pane.querySelectorAll("img").forEach((im) => {
            if (im.complete) im.decode?.().catch(() => {});
            else im.addEventListener("load", () => im.decode?.().catch(() => {}), { once: true });
          });
        }
        root.querySelectorAll(".ds-inv-slot").forEach((btn) => {
          const on = Number(btn.dataset.selectSeq) === activeSeq;
          btn.classList.toggle("is-active", on);
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        });
      }

      // ---------- Интерактив: выбор слота I–XII, стрелки и <dialog> Осмотра ----------
      function setupInteractions() {
        const dlg = root.querySelector(".ds-dialog");

        if (dlg) {
          ctx.listen(dlg, "keydown", (e) => {
            if (e.key === "Escape") e.stopPropagation();
          });
          ctx.listen(dlg, "click", (e) => {
            if (e.target === dlg || e.target.closest("[data-close]")) dlg.close();
          });
          ctx.onCleanup(() => {
            if (dlg.open) dlg.close();
          });
        }

        ctx.listen(root, "click", (e) => {
          const sel = e.target.closest("[data-select-seq]");
          if (sel) {
            selectSeq(Number(sel.dataset.selectSeq));
            return;
          }
          const step = e.target.closest("[data-step]");
          if (step) {
            selectSeq(activeSeq + Number(step.dataset.step));
            return;
          }
          const btn = e.target.closest("[data-inspect]");
          if (btn && dlg) {
            const entry = goalBySeq.get(Number(btn.dataset.inspect));
            if (entry) openInspect(dlg, entry);
          }
        });

        ctx.listen(window, "keydown", (e) => {
          if (!total || dlg?.open || document.querySelector("dialog[open]")) return;
          if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
          if (e.key === "ArrowLeft") selectSeq(activeSeq - 1);
          else if (e.key === "ArrowRight") selectSeq(activeSeq + 1);
        });
      }

      function openInspect(dlg, entry) {
        const { goal: g, seq } = entry;
        const roman = toRoman(seq);
        const img = ctx.safeUrl(g.image);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const checklist = (g.checklist ?? []).filter((c) => (c.items ?? []).length);

        const listHtml = checklist
          .map(
            (c) => `
              <div class="ds-list">
                ${c.label ? `<h4>${esc(c.label)} · ${(c.items ?? []).filter((it) => it.done).length}/${(c.items ?? []).length}</h4>` : ""}
                <ul>${(c.items ?? []).map((it) => `<li class="${it.done ? "on" : ""}"><span>${esc(it.title)}</span></li>`).join("")}</ul>
              </div>`,
          )
          .join("");

        const shots = [img, ...gallery].filter(Boolean);

        dlg.innerHTML = `
          <div class="ds-dlg-box" data-gallery>
            <div class="ds-dlg-head">
              <span class="ds-dlg-roman">${roman}</span>
              <h3 class="ds-dlg-title">${esc(g.title)}</h3>
              <button type="button" class="ds-dlg-close" data-close aria-label="Закрыть">✕</button>
            </div>
            ${
              shots.length
                ? `<div class="ds-dlg-gallery ${shots.length === 1 ? "solo" : ""}">
                    ${shots.map((u) => `<img src="${esc(u)}" alt="" data-zoom data-caption="${esc(g.title)}">`).join("")}
                  </div>`
                : ""
            }
            ${g.note ? `<blockquote class="ds-note">«${esc(g.note)}»</blockquote>` : ""}
            ${g.details ? `<p class="ds-details">${esc(g.details)}</p>` : ""}
            ${listHtml}
            <div class="ds-dlg-foot">
              ${link ? `<a class="ds-action-btn ds-action-btn--lore" href="${esc(link)}" target="_blank" rel="noopener"><i aria-hidden="true">✦</i><span>Открыть летопись</span></a>` : "<span></span>"}
              <button type="button" class="ds-action-btn ds-action-btn--soap" data-close><i aria-hidden="true">◈</i><span>Закрыть</span></button>
            </div>
          </div>`;

        if (typeof dlg.showModal === "function") dlg.showModal();
        else dlg.setAttribute("open", "");
      }

      // ---------- Фон: древняя каменная кладка Лордрана и падающий пепел ----------
      function backdrop() {
        const bg = ctx.layer("ds-backdrop");
        bg.style.backgroundImage = `url("${assets}stone.webp")`;
        const ash = Array.from({ length: 22 }, (_, i) => {
          const r = (k) => ((Math.sin((i + 1) * 91.17 + k * 37.7) * 43758.5453) % 1 + 1) % 1;
          return `<i style="left:${(r(1) * 100).toFixed(1)}%;--d:${(r(2) * -16).toFixed(2)}s;--t:${(12 + r(3) * 10).toFixed(1)}s;--s:${(0.5 + r(4) * 1).toFixed(2)};--x:${((r(5) - 0.5) * 160).toFixed(0)}px"></i>`;
        }).join("");
        ctx.layer("ds-ash").innerHTML = motion ? ash : "";
      }

      // ---------- Вход: строго «DARK SOULS: REMASTERED» + мягкое дыхание ореола + раздвижение тумана ----------
      function intro() {
        const handedVeil = ctx.handoff?.layers.find((l) => l.classList.contains("ds-veil"));
        const handedTitle = ctx.handoff?.layers.find((l) => l.classList.contains("ds-title"));
        if (!motion) {
          handedVeil?.remove();
          handedTitle?.remove();
          return;
        }
        const fromHome = Boolean(handedVeil && handedTitle);
        let veil = handedVeil;
        let title = handedTitle;
        let hold;
        if (fromHome) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : HOLD.first) - since);
        } else {
          veil?.remove();
          title?.remove();
          veil = ctx.layer("ds-veil in direct");
          veil.innerHTML = veilHtml(assets);
          title = ctx.layer("ds-title in direct");
          title.innerHTML = titleHtml(game, esc);
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
        }
        const v = veil;
        const ttl = title;
        root.classList.add("ds-intro");
        let opened = false;
        const open = () => {
          if (opened) return;
          opened = true;
          ttl.classList.add("out");
          later(() => {
            v.classList.add("out");
            root.classList.remove("ds-intro");
          }, 150);
          later(() => ttl.remove(), 680);
          later(() => v.remove(), 1250);
        };
        later(open, hold);
        ctx.onCleanup(() => {
          v.remove();
          ttl.remove();
          root.classList.remove("ds-intro");
        });
        for (const type of ["pointerdown", "keydown", "wheel"]) {
          ctx.listen(window, type, open, { passive: true, once: true });
        }
      }
    },
  });
})();
