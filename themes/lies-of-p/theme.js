// Lies of P — «Театр марионеток Крата» на главной и «Сцена Оперы Эстелла · Механический пульт Органа П» на странице.
//  · баннер на главной — арочная театральная маркиза на 4 нитях марионетки с 10 латунными патронами-лампочками
//    (разведёнными мимо овального медальона счёта), коваными угловыми завитками, цельным портретом P (жабо с
//    рубиновой брошью и рука Легиона) и логотипом; при наведении — алые бархатные кулисы, проступающие 3D-шестерни
//    Органа П, скрещённые лучи софитов, эрго-вспышка и тройка бабочек Софии;
//  · заставка — 3D кованые ворота Крата с разъёмным 3D-замком Органа П на стыке створок; логотип проявляется
//    целиком над сомкнутыми воротами, затем вуаль быстро светлеет, а тяжёлые створки распахиваются в 3D;
//  · страница — единый компактный диегетический артефакт Lies of P (без длинной карточной bento-ленты):
//    1) кованая вывеска возврата в стиле указателя Крата с синей искрой Эрго + подвесная маркиза отеля «Крат»
//       на ало-золотых нитях от деревянно-латунной ваги кукловода;
//    2) фронтальный портал Кукольного театра Оперы Эстелла: бархатные кулисы по краям сцены, рампа с тёплыми
//       огнями, 3D-шестерни в своде, живой горящий электрически-синим пламенем Звездочёт на левой кулисе и
//       4 натянутые красные нити марионетки, держащие декорацию активного условия (в золотой флоральной рамке)
//       рядом с оперным либретто-программкой (с одной сургучной печатью, вращающейся астролябией Звездочёта,
//       списками боссов/NPC и грампластинкой Крата);
//    3) механический 4-фазный пульт Органа П в основании сцены (3D-сердце Органа П с электрически-синей жилой
//       Эрго и 4 строго согласованные фазы I: 1–2, II: 3–5, III: 6–8, IV: 9–10 с кварцевыми ячейками-переключателями),
//       вживую опускающий на сцену выбранный акт с клавиатуры или кликом;
//    4) викторианский кованый указатель Крата на мокрой ночной брусчатке.
(() => {
  "use strict";

  const HOLD = { direct: 740, repeat: 260, handoff: 200, first: 760 };
  const CLOSE_MS = 680;

  // ---------- арка баннера (viewBox 1000×210) ----------
  const WING = 66;
  const ARCH = [
    [176, 52, 232, 16, 362, 0, 500, 0],
    [500, 0, 638, 0, 768, 16, 824, 52],
  ];

  function rimPath(dy = 0, closed = true) {
    const y = (v) => (v + dy).toFixed(1);
    const [a, b] = ARCH;
    const top =
      `M0,${y(WING)} L140,${y(WING)} C160,${y(WING)} 170,${y(60)} 176,${y(52)} ` +
      `C${a[2]},${y(a[3])} ${a[4]},${y(a[5])} ${a[6]},${y(a[7])} ` +
      `C${b[2]},${y(b[3])} ${b[4]},${y(b[5])} ${b[6]},${y(b[7])} ` +
      `C830,${y(60)} 840,${y(WING)} 860,${y(WING)} L1000,${y(WING)}`;
    return closed ? `${top} L1000,210 L0,210 Z` : top;
  }

  const arcPts = (() => {
    const pts = [];
    for (const [x0, y0, c1x, c1y, c2x, c2y, x1, y1] of ARCH) {
      for (let i = pts.length ? 1 : 0; i <= 120; i++) {
        const t = i / 120;
        const u = 1 - t;
        pts.push([
          u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x1,
          u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y1,
        ]);
      }
    }
    const len = [0];
    for (let i = 1; i < pts.length; i++) {
      len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    return (f) => {
      const L = f * len[len.length - 1];
      let i = len.findIndex((v) => v >= L);
      if (i <= 0) return pts[Math.max(0, i)];
      const k = (L - len[i - 1]) / (len[i] - len[i - 1] || 1);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
    };
  })();

  const STRINGS = [0.1, 0.32, 0.68, 0.9];
  const pct = (v, of) => `${((v / of) * 100).toFixed(2)}%`;

  function bulbsLit(done, total, max) {
    const n = Math.min(total, max);
    return { n, lit: total ? Math.round((done / total) * n) : 0 };
  }

  const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
  const toRoman = (k) => ROMAN[k - 1] || String(k);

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
      const seen = sessionStorage.getItem("lp-gate") === "1";
      sessionStorage.setItem("lp-gate", "1");
      return seen;
    } catch {
      return false;
    }
  }

  // Ворота Крата с разъёмным 3D-замком Органа П и цельным логотипом поверх сомкнутых створок
  function gatesHtml(game, esc, assets) {
    const title = game.logo ? `<img src="${esc(game.logo)}" alt="">` : `<span>${esc(game.title)}</span>`;
    const half = (side) => `
      <span class="lp-gate-half ${side}">
        <i class="lp-gate-iron" style="background-image:url('${assets}gate-shadow.webp')"></i>
        <span class="lp-gate-lock" aria-hidden="true">
          <img src="${assets}p-organ.webp" alt="">
        </span>
      </span>`;
    return `
      <i class="lp-gate-veil"></i>
      ${half("l")}${half("r")}
      <i class="lp-gate-flash" aria-hidden="true"></i>
      <span class="lp-gate-emblem" aria-hidden="true"><b>${title}</b></span>
      <span class="lp-gate-fog"></span>
      <span class="lp-sr">${esc(game.title)}</span>`;
  }

  // Разбор перечисления «Категория: A, B, C, ...» в гравированное оперное либретто
  function parseRoster(t) {
    const m = /^([^:]{2,60}):\s+(.+)$/.exec(t ?? "");
    const names = m ? m[2].split(/[,;]\s+/).filter(Boolean) : [];
    if (names.length < 4) return null;
    return { head: m[1], names };
  }

  // Строгое разбиение на фазы Органа П (для 10 целей: I: 1–2, II: 3–5, III: 6–8, IV: 9–10)
  function splitPhases(entries) {
    const n = entries.length;
    if (n <= 3) return [entries];
    if (n === 4) return [entries.slice(0, 2), entries.slice(2, 4)];
    if (n === 10) return [entries.slice(0, 2), entries.slice(2, 5), entries.slice(5, 8), entries.slice(8, 10)];
    const phases = [];
    let i = 0;
    while (n - i > 4) {
      phases.push(entries.slice(i, i + 3));
      i += 3;
    }
    const rem = n - i;
    if (rem === 4) phases.push(entries.slice(i, i + 2), entries.slice(i + 2, i + 4));
    else if (rem > 0) phases.push(entries.slice(i));
    return phases;
  }

  // Краткая подпись условия для кварцевой ячейки пульта (полный текст и список — на сцене выше)
  function shortSlotLabel(title) {
    const roster = parseRoster(title);
    if (roster) return roster.head;
    return title;
  }

  GameThemes.register("lies-of-p", {
    // ---------- главная: арочная маркиза кукольного театра на 4 нитях ----------
    banner(b) {
      const { done, total } = b.progress;
      const logo = b.art.logo('alt=""');
      const { n, lit } = bulbsLit(done, total, 24);
      // Центральная пара ламп аккуратно разведена (0.04..0.38 и 0.62..0.96), чтобы овал 10/10 не подрезал их свечение
      const bulbs = Array.from({ length: n }, (_, i) => {
        const half = Math.ceil(n / 2);
        const f =
          n === 1
            ? 0.25
            : i < half
              ? 0.04 + (0.34 * i) / Math.max(1, half - 1)
              : 0.62 + (0.34 * (i - half)) / Math.max(1, n - half - 1);
        const [x, y] = arcPts(Math.min(0.96, f));
        return `<i class="${i < lit ? "on" : ""}" style="left:${pct(x, 1000)};top:${pct(y + 19, 210)};--i:${i}"></i>`;
      }).join("");
      const strings = STRINGS.map((f) => {
        const [x, y] = arcPts(f);
        return `<i style="left:${pct(x, 1000)};top:${pct(y, 210)}"></i>`;
      }).join("");
      const cornerScroll = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M4,60 L4,20 C4,10 12,4 24,4 L60,4 M12,56 C12,34 18,18 40,12 M18,22 C24,22 28,26 24,31 C20,35 14,32 14,26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
      b.el.innerHTML = `
        <span class="lp-ban-rig">
          <span class="lp-ban-strings" aria-hidden="true">${strings}</span>
          <span class="lp-ban">
            <span class="lp-ban-art">
              <span class="lp-ban-art-bg">${b.art.hero('alt="" loading="eager"')}</span>
              <span class="lp-ban-art-center" aria-hidden="true">${b.art.hero('alt="" loading="eager"')}</span>
            </span>
            <span class="lp-ban-shade"></span>
            <span class="lp-ban-velvet" aria-hidden="true"></span>
            <span class="lp-ban-ergo" aria-hidden="true"></span>
            <span class="lp-ban-spot"></span>
            <i class="lp-ban-frame"></i>
            <span class="lp-ban-corner bl" aria-hidden="true">${cornerScroll}</span>
            <span class="lp-ban-corner br" aria-hidden="true">${cornerScroll}</span>
            <svg class="lp-ban-rim" viewBox="0 0 1000 210" preserveAspectRatio="none" aria-hidden="true">
              <path d="${rimPath(0.6, false)}"/><path class="in" d="${rimPath(8, false)}"/>
            </svg>
            <span class="lp-ban-bulbs" aria-hidden="true">${bulbs}</span>
            <span class="lp-ban-fly lp-ban-fly-a" aria-hidden="true"><img src="${b.assets}butterfly.webp" alt=""></span>
            <span class="lp-ban-fly lp-ban-fly-b" aria-hidden="true"><img src="${b.assets}butterfly.webp" alt=""></span>
            <span class="lp-ban-fly lp-ban-fly-c" aria-hidden="true"><img src="${b.assets}butterfly.webp" alt=""></span>
            <span class="lp-ban-logo">${logo || `<span class="lp-ban-name" aria-hidden="true">${b.esc(b.game.title)}</span>`}</span>
            <span class="lp-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
          </span>
          ${total ? `<span class="lp-ban-key" aria-hidden="true"><b>${done}</b><span>/${total}</span></span>` : ""}
        </span>`;
      b.el.style.setProperty(
        "--lp-mask",
        `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1000 210' preserveAspectRatio='none'><path d='${rimPath()}'/></svg>`)}")`,
      );
    },

    // ---------- главная: при наведении — масштабная театральная сцена + шестерни Органа П ----------
    stage(s) {
      warm([
        s.assets + "gate-shadow.webp",
        s.assets + "p-organ.webp",
        s.assets + "p-organ-chassis.webp",
        s.assets + "stargazer.webp",
        s.assets + "wax-seal.webp",
        s.safeUrl(s.game.logo),
      ]);
      const motes = (side) =>
        Array.from({ length: 18 }, (_, i) => {
          const r = (k) => (((Math.sin((i + 1) * (k + (side === "l" ? 3.1 : 7.7))) * 43758.5453) % 1) + 1) % 1;
          const v = 0.06 + r(2) * 0.9;
          const u = Math.max(0.02, Math.min(1, v + (r(1) - 0.5) * 0.45));
          return `<i style="--u:${u.toFixed(3)};--v:${v.toFixed(3)};--d:${(r(3) * -14).toFixed(2)}s;--t:${(9 + r(4) * 8).toFixed(1)}s;--z:${(0.6 + r(5) * 0.9).toFixed(2)}"></i>`;
        }).join("");
      const strings = STRINGS.map((f) => `<i style="--sx:${arcPts(f)[0] / 1000}"></i>`).join("");
      s.el.innerHTML = `
        <div class="lp-th">
          <i class="lp-th-crimson"></i>
          <div class="lp-th-gear l"><img src="${s.assets}p-organ-chassis.webp" alt=""></div>
          <div class="lp-th-gear r"><img src="${s.assets}p-organ-chassis.webp" alt=""></div>
          <div class="lp-th-strings">${strings}</div>
          <div class="lp-th-curtain l"><img src="${s.assets}curtain.webp" alt=""></div>
          <div class="lp-th-curtain r"><img src="${s.assets}curtain.webp" alt=""></div>
          <i class="lp-th-halo l"></i><i class="lp-th-halo r"></i>
          <div class="lp-th-beam l">${motes("l")}</div>
          <div class="lp-th-beam r">${motes("r")}</div>
          <i class="lp-th-foot"></i>
          <div class="lp-th-fly"><img src="${s.assets}butterfly.webp" alt=""></div>
        </div>`;
    },

    // ---------- главная: 3D кованые ворота Крата смыкаются с замком Органа П ----------
    cover(t) {
      const layer = t.layer("lp-gate");
      layer.innerHTML = gatesHtml(t.game, t.esc, t.assets);
      warm(
        [
          "street.webp",
          "krat-alley.webp",
          "cobbles.webp",
          "curtain.webp",
          "stargazer.webp",
          "p-organ.webp",
          "p-organ-chassis.webp",
          "wax-seal.webp",
          "frame.webp",
          "frame-lit.webp",
          "frame-dim.webp",
          "marquee.webp",
          "cross.webp",
          "butterfly.webp",
        ].map((f) => t.assets + f),
      );
      fetch("data/conditions/lies-of-p.json")
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => warm((c?.groups ?? []).flatMap((gr) => gr.goals ?? []).flatMap((g) => [g.image, ...(g.gallery ?? [])])))
        .catch(() => {});
      t.data.started = performance.now();
      t.data.seen = seenBefore();
      const imgs = [...layer.querySelectorAll("img")];
      const ready = Promise.race([Promise.all(imgs.map((im) => im.decode?.().catch(() => {}))), new Promise((r) => setTimeout(r, 140))]);
      return new Promise((resolve) => {
        ready.then(() => {
          void layer.offsetWidth;
          layer.classList.add("closing");
          setTimeout(() => layer.classList.add("titled"), 460);
          setTimeout(resolve, CLOSE_MS + 40);
        });
        setTimeout(resolve, CLOSE_MS + 600);
      });
    },

    // ---------- страница игры: Фронтальный портал Театра Эстелла + 4-фазный пульт Органа П ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const cond = ctx.conditions;
      const groups = (cond?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
      let seqCounter = 0;
      const allEntries = groups.flatMap((gr) =>
        gr.goals.map((g) => ({ g, seq: ++seqCounter, groupTitle: groups.length > 1 ? gr.title : "" })),
      );
      const phases = splitPhases(allEntries);
      // Присвоим каждой записи номер её фазы Органа П (I..IV)
      phases.forEach((ph, pIdx) => {
        ph.forEach((entry) => {
          entry.phaseIdx = pIdx;
          entry.phaseRoman = toRoman(pIdx + 1);
        });
      });
      const done = allEntries.filter(({ g }) => g.done).length;
      const total = allEntries.length;
      const motion = !ctx.reducedMotion;
      const timers = new Set();
      const later = (fn, ms) => {
        const id = setTimeout(() => (timers.delete(id), fn()), ms);
        timers.add(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));

      let activeIdx = 0;

      root.classList.add("lp");
      root.innerHTML = pageHtml();

      backdrop();
      if (total) {
        bindTheatreConsole();
        portraits();
      }
      intro();

      return () => root.classList.remove("lp");

      // ---------- разметка страницы ----------
      function pageHtml() {
        const nb = ctx.neighbors ?? {};
        return `
          <div class="lp-page ${total ? "" : "lp-page-empty"}">
            <div class="lp-env" aria-hidden="true">
              <div class="lp-env-top"></div>
              <div class="lp-env-mid"></div>
              <div class="lp-env-cobbles"></div>
              <div class="lp-env-vignette"></div>
            </div>

            <nav class="lp-top-nav" aria-label="Возврат">
              <a class="lp-back-sign" href="#/">
                <i class="lp-back-ergo" aria-hidden="true"></i>
                <span>К списку игр</span>
              </a>
            </nav>

            <header class="lp-head">
              ${mastHtml()}
            </header>

            <h1 class="lp-sr">${esc(game.title)}</h1>

            <main class="lp-stage-shell" aria-label="Сцена Оперного театра Эстелла и пульт Органа П">
              ${
                total
                  ? `${prosceniumPortalHtml()}${organConsoleHtml()}`
                  : `<p class="lp-empty">Условия закрытия для этой игры ещё не заданы.</p>`
              }
            </main>

            <footer class="lp-foot">
              <nav class="lp-post" aria-label="Другие игры">
                <i class="lp-post-base" aria-hidden="true"></i>
                <a class="lp-board home" href="#/"><span>К списку игр</span></a>
                ${nb.prev ? `<a class="lp-board l" href="${esc(nb.prev.href)}"><span>${esc(nb.prev.title)}</span></a>` : ""}
                ${nb.next ? `<a class="lp-board r" href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span></a>` : ""}
              </nav>
            </footer>
          </div>`;
      }

      // Маркиза отеля «Крат» на ало-золотых нитях марионетки от деревянно-латунной ваги
      function mastHtml() {
        const logo = ctx.art.logo('alt=""');
        const { n, lit } = bulbsLit(done, total, 24);
        const R = { x0: 14, x1: 86, top: 33.4, bottom: 73.2, left: 8.1, right: 91.9, y0: 45, y1: 61 };
        const side = n >= 6 ? Math.round(n / 8) : 0;
        const top = Math.ceil((n - 2 * side) / 2);
        const bottom = n - 2 * side - top;
        const row = (k, i) => (k === 1 ? 50 : R.x0 + ((R.x1 - R.x0) * i) / (k - 1));
        const col = (k, i) => (k === 1 ? 53 : R.y0 + ((R.y1 - R.y0) * i) / (k - 1));
        const spots = [
          ...Array.from({ length: top }, (_, i) => [row(top, i), R.top]),
          ...Array.from({ length: side }, (_, i) => [R.right, col(side, i)]),
          ...Array.from({ length: bottom }, (_, i) => [row(bottom, bottom - 1 - i), R.bottom]),
          ...Array.from({ length: side }, (_, i) => [R.left, col(side, side - 1 - i)]),
        ];
        const bulbs = spots
          .map(([x, y], i) => `<i class="${i < lit ? "on" : ""}" style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%"></i>`)
          .join("");
        const rings = [0.119, 0.335, 0.665, 0.881].map((f) => 190 + 260 * f);
        const holds = [0.15, 0.34, 0.66, 0.85].map((f) => 640 * f);
        const lines = rings
          .map((x, i) => `<line x1="${x.toFixed(1)}" y1="84" x2="${holds[i].toFixed(1)}" y2="${i % 3 ? 168 : 202}"/>`)
          .join("");
        return `
          <div class="lp-mast">
            <img class="lp-mast-cross" src="${assets}cross.webp" alt="" aria-hidden="true">
            <svg class="lp-mast-strings" viewBox="0 0 640 516" aria-hidden="true">${lines}</svg>
            <div class="lp-marquee">
              <i class="lp-marquee-panel"></i>
              <img class="lp-marquee-frame" src="${assets}marquee.webp" alt="" aria-hidden="true">
              ${total ? `<span class="lp-marquee-bulbs" aria-hidden="true">${bulbs}</span>` : ""}
              <a class="lp-head-logo" href="#/" aria-label="К списку игр">${logo || `<span class="lp-head-name">${esc(game.title)}</span>`}</a>
              ${total ? `<p class="lp-head-count" aria-label="Выполнено ${done} из ${total} условий закрытия"><span><b>${done}</b>/${total}</span><small>условий закрытия</small></p>` : ""}
            </div>
          </div>`;
      }

      // ---------- ФРОНТАЛЬНЫЙ ПОРТАЛ КУКОЛЬНОГО ТЕАТРА ОПЕРЫ ЭСТЕЛЛА ----------
      function prosceniumPortalHtml() {
        const footLights = Array.from({ length: 12 }, (_, i) => `<i class="${i < Math.round((done / total) * 12) ? "on" : ""}"></i>`).join("");
        return `
          <section class="lp-portal" aria-label="Сцена активного акта">
            <!-- Верхняя театральная балка-свод с 3D шестернями Органа П и софитами -->
            <div class="lp-portal-crown" aria-hidden="true">
              <img class="lp-crown-gear l" src="${assets}p-organ.webp" alt="">
              <i class="lp-crown-beam"></i>
              <i class="lp-crown-cord"></i>
              <img class="lp-crown-gear r" src="${assets}p-organ.webp" alt="">
            </div>

            <!-- Алые бархатные кулисы с золотой бахромой по краям самой сцены -->
            <div class="lp-portal-drape l" aria-hidden="true"><img src="${assets}curtain.webp" alt=""></div>
            <div class="lp-portal-drape r" aria-hidden="true"><img src="${assets}curtain.webp" alt=""></div>
            <i class="lp-portal-spot l" aria-hidden="true"></i>
            <i class="lp-portal-spot r" aria-hidden="true"></i>

            <!-- Сценическая площадка: Звездочёт + Декорация и Оперное либретто на 4 алых нитях -->
            <div class="lp-stage-floor" aria-live="polite">
              ${activeSceneHtml(allEntries[activeIdx], activeIdx)}
            </div>

            <!-- Рампа сцены: тёплые огни + латунные рычаги переключения акта -->
            <div class="lp-apron">
              <span class="lp-apron-lights" aria-hidden="true">${footLights}</span>
              ${
                total > 1
                  ? `<div class="lp-apron-ctrl">
                      <button type="button" class="lp-lever" data-dir="-1" aria-label="Предыдущее условие">‹</button>
                      <span class="lp-apron-readout">
                        <b class="lp-apron-act">АКТ ${allEntries[activeIdx].phaseRoman}</b>
                        <i aria-hidden="true">◆</i>
                        <span class="lp-apron-idx">${activeIdx + 1} / ${total}</span>
                      </span>
                      <button type="button" class="lp-lever" data-dir="1" aria-label="Следующее условие">›</button>
                    </div>`
                  : ""
              }
              <span class="lp-apron-lights" aria-hidden="true">${footLights}</span>
            </div>
          </section>`;
      }

      // Содержимое сцены внутри арочного портала Театра Эстелла
      function activeSceneHtml(entry, idx) {
        const { g, seq, phaseRoman, groupTitle } = entry;
        const img = ctx.safeUrl(g.image);
        const fit = g.imageFit === "contain";
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const roster = parseRoster(g.title);
        const stateCls = g.done ? "done lit" : "todo";
        return `
          <div class="lp-scene ${stateCls}" data-gallery>
            <!-- Живой Звездочёт на левой кулисе сцены: электрически-синий столб Эрго при выполнении! -->
            <div class="lp-stage-sg" aria-hidden="true">
              <i class="lp-sg-beam"></i>
              <i class="lp-sg-flame"></i>
              ${g.done ? `<b class="lp-sg-sparks"><i></i><i></i><i></i><i></i></b>` : ""}
              <img src="${assets}stargazer.webp" alt="" loading="eager" decoding="sync">
            </div>

            <!-- Декорация (скриншот + галерея) в золотой флоральной рамке модерна, подвешенная на 2 алых нитях -->
            <div class="lp-scenery-rig">
              <span class="lp-scene-strings" aria-hidden="true"><i></i><i></i></span>
              <div class="lp-scenery-frame">
                ${
                  img
                    ? `<div class="lp-scenery-pic ${fit ? "fig" : ""}"><img src="${esc(img)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}"></div>`
                    : `<div class="lp-scenery-empty" aria-hidden="true"><img src="${assets}p-organ-chassis.webp" alt=""></div>`
                }
                ${
                  gallery.length
                    ? `<div class="lp-scenery-gal lp-gal-n${Math.min(3, gallery.length)}">${gallery
                        .map(
                          (u) =>
                            `<figure class="lp-gal-slide"><img src="${esc(u)}" alt="" loading="eager" decoding="sync" data-zoom data-caption="${esc(g.title)}"></figure>`,
                        )
                        .join("")}</div>`
                    : ""
                }
              </div>
            </div>

            <!-- Оперное либретто / досье условия справа на 2 алых нитях (с одной сургучной печатью и грампластинкой) -->
            <div class="lp-libretto-rig">
              <span class="lp-scene-strings" aria-hidden="true"><i></i><i></i></span>
              <article class="lp-libretto ${stateCls}">
                <header class="lp-lib-head">
                  <div class="lp-lib-meta">
                    <span class="lp-lib-phase">ФАЗА ${phaseRoman}${groupTitle ? ` · ${esc(groupTitle)}` : ""}</span>
                    <span class="lp-lib-num">№ ${seq}</span>
                  </div>
                  ${
                    g.done
                      ? `<img class="lp-wax-seal lp-wax-lib" src="${assets}wax-seal.webp" alt="" aria-hidden="true">`
                      : `<span class="lp-lib-unsealed" aria-hidden="true">◇</span>`
                  }
                </header>

                <div class="lp-lib-body">
                  ${
                    roster
                      ? `
                        <h2 class="lp-lib-title lp-lib-title-roster">${esc(roster.head)}</h2>
                        <div class="lp-orn-rule" aria-hidden="true"><i></i><b>❖</b><i></i></div>
                        <div class="lp-roster ${roster.names.length > 6 ? "lp-roster-2col" : "lp-roster-1col"}">
                          <ul>${roster.names
                            .map((x) => `<li><i aria-hidden="true">${g.done ? "◆" : "◇"}</i><span>${esc(x)}</span></li>`)
                            .join("")}</ul>
                        </div>`
                      : `
                        <div class="lp-vinyl-emblem" aria-hidden="true">
                          <span class="lp-vinyl-disc"><img src="${assets}p-organ.webp" alt=""></span>
                        </div>
                        <div class="lp-orn-rule" aria-hidden="true"><i></i><b>❖</b><i></i></div>
                        <h2 class="lp-lib-title">${esc(g.title)}</h2>`
                  }
                  ${(g.checklist ?? [])
                    .map(
                      (c) => `
                      <div class="lp-list">
                        ${c.label ? `<h4>${esc(c.label)} · ${(c.items ?? []).filter((it) => it.done).length}/${(c.items ?? []).length}</h4>` : ""}
                        <ul>${(c.items ?? [])
                          .map((it) => `<li class="${it.done ? "on" : ""}"><i aria-hidden="true"></i><span>${esc(it.title)}</span></li>`)
                          .join("")}</ul>
                      </div>`,
                    )
                    .join("")}
                </div>

                <footer class="lp-lib-foot">
                  <span class="lp-state">
                    <span class="lp-astro-spin" aria-hidden="true"><img src="${assets}p-organ.webp" alt=""></span>
                    <span>${g.done ? "Звездочёт зажжён" : "Ещё не пройдено"}</span>
                  </span>
                  ${link ? `<a class="lp-lore" href="${esc(link)}" target="_blank" rel="noopener">Подробнее&nbsp;↗</a>` : ""}
                </footer>
              </article>
            </div>
          </div>`;
      }

      // ---------- МЕХАНИЧЕСКИЙ 4-ФАЗНЫЙ ПУЛЬТ ОРГАНА П В ОСНОВАНИИ СЦЕНЫ ----------
      // Строгое соответствие: ФАЗА I (1–2), ФАЗА II (3–5), ФАЗА III (6–8), ФАЗА IV (9–10)!
      // Все 10 условий представлены как тактильные кварцевые ячейки-переключатели с миниатюрами и синим Эрго.
      function organConsoleHtml() {
        const phaseCols = phases
          .map((ph, pIdx) => {
            const phDone = ph.every(({ g }) => g.done);
            const isPhaseActive = ph.some(({ seq }) => seq - 1 === activeIdx);
            const slotsHtml = ph
              .map(({ g, seq }) => {
                const idx = seq - 1;
                const isSel = idx === activeIdx;
                const img = ctx.safeUrl(g.image);
                return `
                  <button type="button" role="tab"
                    class="lp-slot ${g.done ? "lit" : "todo"} ${isSel ? "active" : ""}"
                    data-idx="${idx}" aria-selected="${isSel ? "true" : "false"}"
                    aria-label="Фаза ${toRoman(pIdx + 1)}, № ${seq}: ${esc(g.title)}">
                    <span class="lp-slot-quartz" aria-hidden="true"><b>${seq}</b></span>
                    ${
                      img
                        ? `<span class="lp-slot-thumb" aria-hidden="true"><img src="${esc(img)}" alt="" loading="eager" decoding="sync"></span>`
                        : ""
                    }
                    <span class="lp-slot-label">${esc(shortSlotLabel(g.title))}</span>
                    <i class="lp-slot-pip" aria-hidden="true"></i>
                  </button>`;
              })
              .join("");

            return `
              <div class="lp-console-phase ${phDone ? "lit" : ""} ${isPhaseActive ? "is-current" : ""}" data-phase="${pIdx}">
                <div class="lp-phase-cap">
                  <i class="lp-phase-rivet" aria-hidden="true"></i>
                  <span class="lp-phase-name">ФАЗА ${toRoman(pIdx + 1)}</span>
                  <span class="lp-phase-span" aria-hidden="true">${ph[0].seq}–${ph[ph.length - 1].seq}</span>
                </div>
                <div class="lp-phase-list">${slotsHtml}</div>
              </div>`;
          })
          .join("");

        return `
          <section class="lp-console" aria-label="Пульт управления Органа П">
            <div class="lp-console-spine" aria-hidden="true">
              <i class="lp-console-pipe l"></i>
              <div class="lp-console-heart">
                <i class="lp-console-heart-glow"></i>
                <img src="${assets}p-organ-chassis.webp" alt="">
              </div>
              <i class="lp-console-pipe r"></i>
            </div>
            <div class="lp-console-grid" role="tablist" aria-label="Кварцевые ячейки условий">
              ${phaseCols}
            </div>
          </section>`;
      }

      // ---------- Живое переключение актов сцены через пульт Органа П, рычаги ‹ › и стрелки клавиатуры ----------
      function bindTheatreConsole() {
        const floor = root.querySelector(".lp-stage-floor");
        const slots = [...root.querySelectorAll(".lp-slot")];
        const phaseBoxes = [...root.querySelectorAll(".lp-console-phase")];
        const actReadout = root.querySelector(".lp-apron-act");
        const idxReadout = root.querySelector(".lp-apron-idx");

        const select = (nextIdx, focusSlot = false) => {
          activeIdx = ((nextIdx % total) + total) % total;
          const entry = allEntries[activeIdx];
          slots.forEach((btn) => {
            const on = Number(btn.dataset.idx) === activeIdx;
            btn.classList.toggle("active", on);
            btn.setAttribute("aria-selected", on ? "true" : "false");
            if (on && focusSlot) btn.focus();
          });
          phaseBoxes.forEach((box, pIdx) => {
            box.classList.toggle("is-current", pIdx === entry.phaseIdx);
          });
          if (actReadout) actReadout.textContent = `АКТ ${entry.phaseRoman}`;
          if (idxReadout) idxReadout.textContent = `${activeIdx + 1} / ${total}`;
          if (floor) {
            floor.innerHTML = activeSceneHtml(entry, activeIdx);
            floor.classList.remove("lp-scene-drop");
            void floor.offsetWidth;
            floor.classList.add("lp-scene-drop");
            portraits(floor);
          }
        };

        slots.forEach((btn) => {
          const i = Number(btn.dataset.idx);
          ctx.listen(btn, "click", () => select(i));
          ctx.listen(btn, "keydown", (e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") {
              e.preventDefault();
              select(i + 1, true);
            } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
              e.preventDefault();
              select(i - 1, true);
            } else if (e.key === "Home") {
              e.preventDefault();
              select(0, true);
            } else if (e.key === "End") {
              e.preventDefault();
              select(total - 1, true);
            }
          });
        });

        for (const lev of root.querySelectorAll(".lp-lever")) {
          ctx.listen(lev, "click", () => select(activeIdx + Number(lev.dataset.dir || 0)));
        }
      }

      // ---------- фоновый живой туман ----------
      function backdrop() {
        if (!motion) return;
        ctx.layer("lp-fog").innerHTML = `<i class="a"></i><i class="b"></i>`;
      }

      // Портретные фото кадрируем по верхней части
      function portraits(scope = root) {
        for (const im of scope.querySelectorAll(".lp-scenery-pic:not(.fig) img, .lp-gal-slide img, .lp-slot-thumb img")) {
          const mark = () => im.naturalHeight > im.naturalWidth * 1.05 && im.classList.add("tall");
          if (im.complete) mark();
          else ctx.listen(im, "load", mark, { once: true });
        }
      }

      // ---------- вход: быстрый уход вуали + кинематографичное 3D-распахивание ворот Крата ----------
      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("lp-gate"));
        if (!motion) return handed?.remove();
        let layer = handed;
        let hold;
        if (layer) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : HOLD.first) - since);
        } else {
          layer = ctx.layer("lp-gate lp-direct closing titled");
          layer.innerHTML = gatesHtml(game, esc, assets);
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
        }
        const gate = layer;
        let finished = false;
        const end = () => {
          if (finished) return;
          finished = true;
          gate.remove();
        };
        let opened = false;
        const open = () => {
          if (opened || finished) return;
          opened = true;
          gate.classList.add("opening");
          later(end, 1180);
        };
        later(open, hold);
        ctx.onCleanup(end);
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
