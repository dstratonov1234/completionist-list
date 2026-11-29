// Monster Hunter Rise (+ Sunbreak) — «Свиток охоты Камуры».
// Всё своё, по мотивам деревни Камура и интерфейса Rise:
//  · баннер на главной — свиток с лакированными валиками: справа на тёплой бумаге васи логотип и счёт
//    штрихами 正, слева в широком мазке туши суми-э — охотник и ревущий Магнамало целиком; выделение —
//    «квест принят»: валики разъезжаются, тушь вспыхивает цветом, штрихи 正 дописываются, печать «狩»;
//  · при наведении на главной — ночь Буйства Камуры: алая луна, тории и сосны в туши, бирюзовые шёлковые
//    нити Прутожуков с крылатыми жуками, фиолетовые искры адского пламени и лепестки сакуры;
//  · заставка — две кедровые створки с жёстко закреплёнными на них валиками (0 пикселей зазора!)
//    разворачиваются от центра к точным координатам рабочих валиков страницы; перед раскрытием логотип
//    и печать полностью растворяются, после чего титульный лист прокатывается в левый валик;
//  · страница — непрерывное панорамное эмакимоно с горами суйбокуга, облаками золотой фольги кимпаку,
//    деревянными табличками-фуда, каллиграфическими картушами, изогнутыми печатями ханко «済 ВЫПОЛНЕНО»
//    и резным Прутожуком; на 375px — вертикальный висячий свиток какэмоно.
(() => {
  "use strict";

  // ---------- счёт штрихами 正: каждый знак — пять штрихов, штрих на условие ----------
  const SEI = ["M5 7 L35 6", "M20 6 L20 40", "M21 22 L33 22", "M9 24 L9 40", "M3 40 L37 39"];

  function tallySvg(done, total, cls) {
    const n = Math.max(1, Math.ceil(total / 5));
    let k = 0;
    const glyphs = Array.from({ length: n }, (_, gi) => {
      const strokes = SEI.map((d, si) => {
        const idx = gi * 5 + si;
        if (idx >= total) return "";
        const on = idx < done;
        return `<path class="${on ? "on" : ""}" d="${d}" pathLength="1" style="--k:${on ? k++ : 0}"/>`;
      }).join("");
      return `<g transform="translate(${gi * 44} 0)">${strokes}</g>`;
    }).join("");
    return `<svg class="${cls}" viewBox="0 0 ${n * 44 - 4} 46" aria-hidden="true" focusable="false">${glyphs}</svg>`;
  }

  // крылатый Прутожук (翔蟲) — для нити навигации и ховер-сцены Камуры
  function wirebugSvg(cls = "mh-bug-svg", uid = "p") {
    return `<svg class="${cls}" viewBox="0 0 64 40" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="mh-wb-glow-${uid}" cx="50%" cy="55%" r="50%">
          <stop offset="0%" stop-color="#f0fff7"/>
          <stop offset="48%" stop-color="#7cd4b4"/>
          <stop offset="100%" stop-color="#2c6e58" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="mh-wb-wing-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#e3fff3" stop-opacity="0.92"/>
          <stop offset="60%" stop-color="#6cc4a5" stop-opacity="0.68"/>
          <stop offset="100%" stop-color="#2f705c" stop-opacity="0.18"/>
        </linearGradient>
      </defs>
      <circle cx="32" cy="23" r="14" fill="url(#mh-wb-glow-${uid})" opacity="0.68"/>
      <path class="mh-wb-wl" d="M30 20 C22 7 9 4 4 11 C2 16 10 23 23 23 C14 25 8 30 13 33 C19 36 27 29 30 24 Z" fill="url(#mh-wb-wing-${uid})" stroke="#d9a441" stroke-width="0.95"/>
      <path class="mh-wb-wr" d="M34 20 C42 7 55 4 60 11 C62 16 54 23 41 23 C50 25 56 30 51 33 C45 36 37 29 34 24 Z" fill="url(#mh-wb-wing-${uid})" stroke="#d9a441" stroke-width="0.95"/>
      <path d="M29 14 Q26 7 22 6 M35 14 Q38 7 42 6" fill="none" stroke="#d9a441" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="32" cy="22" rx="4.2" ry="7.8" fill="#1e3c32" stroke="#d9a441" stroke-width="1.2"/>
      <ellipse cx="32" cy="24" rx="2.6" ry="4.5" fill="#c9ffe8"/>
      <circle cx="32" cy="14.5" r="2.6" fill="#d9a441"/>
    </svg>`;
  }

  // круглая печать ханко «済 ВЫПОЛНЕНО» с крупной изогнутой кириллической надписью строго внутри двойного кольца
  function hankoDoneSvg(uid) {
    return `<svg class="mh-done-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <path id="mh-hanko-arc-${uid}" d="M 18.2,58.5 A 32.8,32.8 0 0,0 81.8,58.5"/>
      </defs>
      <circle cx="50" cy="50" r="46" fill="rgba(239,228,204,0.68)" stroke="currentColor" stroke-width="3.2"/>
      <circle cx="50" cy="50" r="40.5" fill="none" stroke="currentColor" stroke-width="1.35"/>
      <text x="50" y="51" text-anchor="middle" class="mh-done-kanji">済</text>
      <text class="mh-done-sub"><textPath href="#mh-hanko-arc-${uid}" startOffset="50%" text-anchor="middle">ВЫПОЛНЕНО</textPath></text>
    </svg>`;
  }

  // диапазоны и «число–число» не разрываются переносом («HR 20–40», «A1–A9», «#4–#6»)
  const nobreak = (html) => html.replace(/((?<=^|\s)\S{1,3}\s)?(\S+[–—-]\S+)/g, (m, pre = "", r) => `<span class="mh-nw">${pre.replace(/\s$/, "&nbsp;")}${r}</span>`);

  // узкий экран — висячий свиток какэмоно сверху вниз
  const narrow = () => window.matchMedia("(max-width: 760px)").matches;

  // ---------- заставка: единый свиток (валики жёстко сидят на створках — 0px зазора!) ----------
  const UNROLL_MS = 620;
  const REVEAL_MS = 520;
  const HOLD = { direct: 880, repeat: 280, handoff: 240, first: 1080 };

  function makeScroll(layer, game, esc) {
    const isNarrow = narrow();
    layer.classList.toggle("mh-scroll-narrow", isNarrow);
    layer.innerHTML = `
      <div class="mh-scroll-bg"></div>
      <div class="mh-scroll-frame">
        <div class="mh-scroll-paper">
          <i class="mh-scroll-tex"></i>
          <i class="mh-scroll-mist"></i>
          <i class="mh-scroll-splash"></i>
          <div class="mh-scroll-title">${
            game.logo ? `<img src="${esc(game.logo)}" alt="${esc(game.title)}">` : `<span>${esc(game.title)}</span>`
          }</div>
          <span class="mh-scroll-seal" aria-hidden="true">狩</span>
          <div class="mh-scroll-petals" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i style="--x:${(i * 37 + 5) % 100}%;--d:${-((i * 0.7) % 6).toFixed(1)}s;--t:${(5.5 + (i % 4) * 1.2).toFixed(1)}s;--s:${9 + (i % 3) * 4}px"></i>`).join("")}</div>
        </div>
      </div>
      <div class="mh-scroll-wing l"><i class="mh-scroll-wing-wood"></i><i class="mh-scroll-roll l"></i></div>
      <div class="mh-scroll-wing r"><i class="mh-scroll-wing-wood"></i><i class="mh-scroll-roll r"></i></div>`;
    return {
      layer,
      isNarrow,
      wings: [...layer.querySelectorAll(".mh-scroll-wing")],
    };
  }

  // весь слой заставки мягко проявляется как единая композитная группа (без просвечивания бумаги сквозь створки!),
  // пока непрозрачные кедровые створки с закреплёнными валиками разъезжаются от центра ровно к координатам страницы
  function unrollFromCenter(s, ms) {
    const { layer, wings, isNarrow } = s;
    const w = window.innerWidth;
    const pad = isNarrow ? 0 : 24;
    const travel = Math.max(0, w / 2 - pad);
    const ease = "cubic-bezier(0.32, 0.04, 0.18, 1)";
    const anims = [
      layer.animate([{ opacity: 0 }, { opacity: 1, offset: 0.34 }, { opacity: 1 }], { duration: ms, easing: "ease-out", fill: "forwards" }),
      wings[0].animate([{ transform: "translateX(0px)" }, { transform: `translateX(${-travel}px)` }], {
        duration: ms,
        easing: ease,
        fill: "forwards",
      }),
      wings[1].animate([{ transform: "translateX(0px)" }, { transform: `translateX(${travel}px)` }], {
        duration: ms,
        easing: ease,
        fill: "forwards",
      }),
    ];
    return anims;
  }

  // открытие страницы: валики и полотно заставки 1:1 совпадают со страницей, поэтому логотип и печать «狩»
  // мягко растворяются внахлёст с проявлением эмакимоно и нижней панели прямо на том же свитке (без пустого
  // бежевого кадра и без двойных валиков)
  function revealScroll(s, onDone) {
    const { layer } = s;
    const title = layer.querySelector(".mh-scroll-title");
    const splash = layer.querySelector(".mh-scroll-splash");
    const seal = layer.querySelector(".mh-scroll-seal");
    const petals = layer.querySelector(".mh-scroll-petals");

    for (const el of [title, splash, seal]) {
      if (!el) continue;
      const cs = getComputedStyle(el);
      el.style.opacity = cs.opacity;
      el.style.transform = cs.transform;
      el.style.animation = "none";
    }
    void layer.offsetWidth;

    title?.animate([{ opacity: getComputedStyle(title).opacity }, { opacity: 0, transform: "translate(-50%, -50%) scale(1.04)" }], {
      duration: 360,
      easing: "cubic-bezier(0.3, 0, 0.2, 1)",
      fill: "forwards",
    });
    splash?.animate([{ opacity: getComputedStyle(splash).opacity }, { opacity: 0, transform: "translate(-50%, -50%) scale(1.08)" }], {
      duration: 400,
      easing: "ease-out",
      fill: "forwards",
    });
    seal?.animate([{ opacity: getComputedStyle(seal).opacity }, { opacity: 0, transform: "rotate(-10deg) scale(1.06)" }], {
      duration: 320,
      easing: "ease-out",
      fill: "forwards",
    });
    petals?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });

    const fade = layer.animate([{ opacity: 1 }, { opacity: 1, offset: 0.08 }, { opacity: 0 }], {
      duration: REVEAL_MS,
      easing: "cubic-bezier(0.35, 0, 0.2, 1)",
      fill: "forwards",
    });
    fade.finished.then(onDone, onDone);
    return () => fade.cancel();
  }

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("mh-scroll") === "1";
      sessionStorage.setItem("mh-scroll", "1");
      return seen;
    } catch {
      return false;
    }
  }

  GameThemes.register("monster-hunter-rise", {
    // ---------- главная: свиток с валиками ----------
    banner(b) {
      const { done, total } = b.progress;
      const logo = b.art.logo('alt=""');
      b.el.innerHTML = `
        <span class="mh-ban-roll l" aria-hidden="true"></span>
        <span class="mh-ban">
          <span class="mh-ban-ink"><span class="mh-ban-art">${b.art.hero('alt=""')}</span></span>
          <span class="mh-ban-title">
            ${logo ? `<span class="mh-ban-logo">${logo}</span>` : `<span class="mh-ban-name" aria-hidden="true">${b.esc(b.game.title)}</span>`}
            ${
              total
                ? `<span class="mh-ban-count" aria-hidden="true">${tallySvg(done, Math.min(total, 40), "mh-tally")}<span class="mh-ban-num"><b>${done}</b>/${total}</span><span class="mh-ban-seal">狩</span></span>`
                : `<span class="mh-ban-seal" aria-hidden="true">狩</span>`
            }
          </span>
          <span class="mh-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>
        <span class="mh-ban-roll r" aria-hidden="true"></span>`;
    },

    // ---------- главная: при наведении — ночь Буйства Камуры и шёлк Прутожуков ----------
    stage(s) {
      const petalCoords = [
        1.5, 3.2, 5.1, 7.4, 9.5, 14, 24, 38, 52, 66, 78, 88, 91.5, 93.8, 95.6, 97.4, 2.4, 4.6, 92.4, 94.8, 96.8, 3.8, 90.8, 98.2,
      ];
      const petals = petalCoords
        .map(
          (x, i) =>
            `<i style="--x:${x}%;--d:${-((i * 0.55) % 8.2).toFixed(1)}s;--t:${(6.8 + (i % 5) * 1.3).toFixed(1)}s;--s:${11 + (i % 4) * 3}px;--dx:${i % 2 ? -6 : -3}vw"></i>`,
        )
        .join("");
      const embers = [1.8, 3.6, 5.2, 94.2, 96.1, 97.8, 2.8, 95.2, 4.4, 97.1]
        .map(
          (x, i) =>
            `<i style="--x:${x}%;--y:${58 + (i % 5) * 8}%;--d:${-((i * 0.9) % 5.5).toFixed(1)}s;--t:${(4.2 + (i % 3) * 1.2).toFixed(1)}s;--s:${7 + (i % 3) * 3}px"></i>`,
        )
        .join("");
      s.el.innerHTML = `
        <div class="mh-hv">
          <div class="mh-hv-sky"></div>
          <svg class="mh-hv-wires" viewBox="0 0 1280 800" preserveAspectRatio="none" aria-hidden="true">
            <path class="mh-hv-silk a" d="M 96,390 Q 38,240 16,75"/>
            <path class="mh-hv-silk b" d="M 102,438 Q 42,560 18,735"/>
            <path class="mh-hv-silk c" d="M 1184,378 Q 1242,220 1266,92"/>
            <path class="mh-hv-silk d" d="M 1178,432 Q 1236,568 1262,728"/>
            <path class="mh-hv-silk e" d="M 0,130 Q 320,38 640,52 T 1280,104"/>
          </svg>
          <span class="mh-hv-bug l" aria-hidden="true">${wirebugSvg("mh-hv-bug-svg", "hvl")}</span>
          <span class="mh-hv-bug r" aria-hidden="true">${wirebugSvg("mh-hv-bug-svg", "hvr")}</span>
          <div class="mh-hv-embers" aria-hidden="true">${embers}</div>
          <div class="mh-hv-petals" aria-hidden="true">${petals}</div>
        </div>`;
    },

    // ---------- главная: единый свиток разворачивается из центра ----------
    cover(t) {
      const s = makeScroll(t.layer("mh-scroll"), t.game, t.esc);
      t.data.scroll = s;
      t.data.started = performance.now();
      t.data.seen = seenBefore();
      setTimeout(() => s.layer.classList.add("titled"), 210);
      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        const anims = unrollFromCenter(s, UNROLL_MS);
        anims[1].finished.then(finish, finish);
        setTimeout(finish, UNROLL_MS + 240);
      });
    },

    // ---------- страница игры — непрерывное панорамное эмакимоно ----------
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
      let cur = -1;

      root.classList.add("mh");
      root.innerHTML = pageHtml();
      const $ = (q) => root.querySelector(q);
      const scroller = $(".mh-scroller");
      const panels = [...root.querySelectorAll(".mh-panel")];

      // принудительно декодируем все иллюстрации сразу, чтобы даже на полной 375px-странице (#1–#15)
      // ни одна картинка ниже 4x-вьюпорта не осталась пустой рамкой
      root.querySelectorAll(".mh-pic img").forEach((img) => {
        const warm = () => img.decode?.().catch(() => {});
        if (img.complete) warm();
        else img.addEventListener("load", warm, { once: true });
      });

      backdrop();
      if (total) {
        navigation();
        stamps();
        later(() => select(firstGoal(), false, false), 0);
      }
      intro();

      return () => root.classList.remove("mh");

      function firstGoal() {
        const i = items.findIndex((x) => !x.g.done);
        return i < 0 ? 0 : i;
      }

      // ---------- разметка ----------
      function pageHtml() {
        const logo = ctx.art.logo('alt=""');
        const nb = ctx.neighbors ?? {};
        const body = items
          .map(({ g, group }, i) => {
            const head = group !== items[i - 1]?.group && groups.length > 1 ? `<section class="mh-divider" aria-hidden="true"><span>${esc(group)}</span></section>` : "";
            return head + panelHtml(g, i);
          })
          .join("");
        return `
          <div class="mh-page ${total ? "" : "mh-page-empty"}">
            <div class="mh-mob-bar">
              <a class="mh-mob-back" href="#/">← К списку игр</a>
            </div>
            <div class="mh-frame">
              <div class="mh-scroller">
                <div class="mh-emaki">
                  <i class="mh-emaki-landscape" aria-hidden="true"></i>
                  <i class="mh-mob-rod top" aria-hidden="true"></i>
                  <section class="mh-head">
                    <i class="mh-head-gold" aria-hidden="true"></i>
                    <a class="mh-head-logo" href="#/" aria-label="К списку игр">${logo || `<span class="mh-head-name">${esc(game.title)}</span>`}</a>
                    <h1 class="mh-sr">${esc(game.title)}</h1>
                    <p class="mh-head-group">Охотничий свиток</p>
                    ${
                      total
                        ? `<div class="mh-head-count" role="img" aria-label="Выполнено ${done} из ${total} условий закрытия">
                            ${tallySvg(done, total, "mh-tally mh-tally-big")}
                            <p class="mh-head-num" aria-hidden="true"><b>${done}</b><span>/${total}</span></p>
                          </div>
                          <p class="mh-head-hint" aria-hidden="true"><span class="mh-wide">Листайте колесом или стрелками</span><span class="mh-tall">Свиток листается вниз</span></p>`
                        : `<p class="mh-empty">Условия закрытия для этой игры ещё не заданы.</p>`
                    }
                  </section>
                  ${body}
                  <section class="mh-tail">
                    <i class="mh-tail-gold" aria-hidden="true"></i>
                    <i class="mh-tail-splash" aria-hidden="true"></i>
                    <nav class="mh-tail-nav" aria-label="Другие игры">
                      ${nb.prev ? `<a href="${esc(nb.prev.href)}">◂ ${esc(nb.prev.title)}</a>` : ""}
                      ${nb.next ? `<a href="${esc(nb.next.href)}">${esc(nb.next.title)} ▸</a>` : ""}
                      <a href="#/" class="mh-tail-back"><span>К списку игр</span></a>
                    </nav>
                  </section>
                  <i class="mh-mob-rod bot" aria-hidden="true"></i>
                </div>
              </div>
            </div>
            <span class="mh-roll l" aria-hidden="true"></span><span class="mh-roll r" aria-hidden="true"></span>
            ${
              total
                ? `<div class="mh-hud">
                    <span class="mh-hud-cur" aria-hidden="true">№ <b class="mh-hud-n">1</b>/${total}</span>
                    <div class="mh-thread" role="tablist" aria-label="Охоты на свитке">
                      <i class="mh-thread-line"></i><i class="mh-thread-zip"></i>
                      ${items
                        .map(
                          ({ g }, i) =>
                            `<button type="button" class="mh-tick ${g.done ? "on" : ""}" style="--p:${total > 1 ? i / (total - 1) : 0.5}" data-i="${i}" role="tab" aria-selected="false" aria-label="№${esc(g.n)}. ${esc(g.title)}" tabindex="-1"></button>`,
                        )
                        .join("")}
                      <span class="mh-bug" aria-hidden="true">${wirebugSvg("mh-bug-svg", "hud")}</span>
                    </div>
                    <footer class="mh-prompts">
                      <span class="mh-prompt"><button type="button" class="mh-key" data-step="-1" aria-label="Предыдущее условие">◀</button><button type="button" class="mh-key" data-step="1" aria-label="Следующее условие">▶</button>Охота</span>
                      <a class="mh-prompt" href="#/"><span class="mh-key mh-key-esc"><span class="mh-kb">Esc</span><span class="mh-pad">←</span></span>Назад</a>
                    </footer>
                  </div>`
                : `<div class="mh-hud mh-hud-min"><footer class="mh-prompts"><a class="mh-prompt" href="#/"><span class="mh-key mh-key-esc"><span class="mh-kb">Esc</span><span class="mh-pad">←</span></span>Назад</a></footer></div>`
            }
          </div>`;
      }

      function panelHtml(g, i) {
        const img = ctx.safeUrl(g.image);
        const isJpg = /\.jpe?g(\/|\?|$)/i.test(img || "");
        const fig = g.imageFit === "contain" && !isJpg;
        const sq = g.imageFit === "contain" && isJpg;
        const pose = ["low", "high", "sweep"][i % 3];
        const checklist = (g.checklist ?? [])
          .map(
            (c) => `
            <div class="mh-list">
              ${c.label ? `<h3>${esc(c.label)}</h3>` : ""}
              <ul>${(c.items ?? []).map((it) => `<li class="${it.done ? "on" : ""}"><i aria-hidden="true"></i><span>${esc(it.title)}</span></li>`).join("")}</ul>
            </div>`,
          )
          .join("");
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const sceneInset = !fig && gallery.length;
        const isCutout = (u) => /\.png(\/|\?|$)/i.test(u);
        return `
          <article class="mh-panel mh-pose-${pose} ${g.done ? "done stamped" : ""} ${fig ? "fig" : "scene"} ${sq ? "mh-square" : ""} ${fig && gallery.length ? "duo" : ""} ${sceneInset ? "has-inset" : ""}" data-i="${i}" tabindex="-1" aria-label="№${esc(g.n)}. ${esc(g.title)}${g.done ? ". Выполнено" : ""}">
            <i class="mh-kinpaku" aria-hidden="true"></i>
            <span class="mh-num" aria-hidden="true"><b class="mh-num-val">${esc(g.n)}</b><small class="mh-num-star">★</small></span>
            ${g.done ? `<span class="mh-done" aria-hidden="true">${hankoDoneSvg(i)}</span>` : ""}
            <div class="mh-body">
              <div class="mh-pic" data-gallery>
                <i class="mh-pic-ink" aria-hidden="true"></i>
                ${img ? `<img class="mh-pic-main" src="${esc(img)}" alt="" decoding="sync" data-zoom data-caption="${esc(g.title)}">` : `<span class="mh-pic-blank" aria-hidden="true">${esc(g.n)}</span>`}
                ${fig ? gallery.slice(0, 2).map((u) => `<img class="mh-pic-mate" src="${esc(u)}" alt="" decoding="sync" data-zoom data-caption="${esc(g.title)}">`).join("") : ""}
                ${sceneInset ? `<span class="mh-scene-mates">${gallery.slice(0, 2).map((u) => `<img class="mh-scene-mate ${isCutout(u) ? "mh-scene-mate-fig" : ""}" src="${esc(u)}" alt="" decoding="sync" data-zoom data-caption="${esc(g.title)}">`).join("")}</span>` : ""}
              </div>
              <div class="mh-cartouche">
                <h2 class="mh-title">${nobreak(esc(g.title))}</h2>
                ${checklist}
                ${g.note ? `<blockquote class="mh-note">«${esc(g.note)}»</blockquote>` : ""}
                ${g.details ? `<p class="mh-details">${esc(g.details)}</p>` : ""}
                ${link ? `<a class="mh-lore" href="${esc(link)}" target="_blank" rel="noopener"><span>Подробнее</span><svg class="mh-lore-ico" viewBox="0 0 14 14" aria-hidden="true" focusable="false"><path d="M7 1.5 L12.5 7 L7 12.5 L1.5 7 Z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5.2 7 H9.2 M7.4 5.1 L9.3 7 L7.4 8.9" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` : ""}
              </div>
            </div>
          </article>`;
      }

      // ---------- фон: тёмные доски Камуры, лепестки сакуры ----------
      function backdrop() {
        const bg = ctx.layer("mh-backdrop");
        bg.style.backgroundImage = `url("${assets}wood.webp")`;
        if (!motion) return;
        const p = ctx.layer("mh-petals");
        p.innerHTML = Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 41 + 3) % 100}%;--d:${-((i * 1.3) % 12).toFixed(1)}s;--t:${(11 + (i % 5) * 2).toFixed(1)}s;--s:${8 + (i % 3) * 4}px"></i>`).join("");
      }

      // ---------- выбор охоты: прокрутка свитка, жук на нити ----------
      function select(i, user, scroll = true) {
        if (!total) return;
        const n = Math.max(0, Math.min(total - 1, i));
        const prev = cur;
        cur = n;
        panels.forEach((p, j) => p.classList.toggle("cur", j === n));
        root.querySelectorAll(".mh-tick").forEach((t, j) => t.setAttribute("aria-selected", String(j === n)));
        const hudN = $(".mh-hud-n");
        if (hudN && items[n]) hudN.textContent = String(items[n].g.n);
        moveBug(prev, n, user);
        if (scroll) {
          const p = panels[n];
          if (narrow()) p.scrollIntoView({ block: "center", behavior: user && motion ? "smooth" : "auto" });
          else scroller.scrollTo({ left: p.offsetLeft - (scroller.clientWidth - p.offsetWidth) / 2, behavior: user && motion ? "smooth" : "auto" });
        }
        if (user) panels[n].focus({ preventScroll: true });
      }

      // Прутожук перелетает по нити; за ним вспыхивает шёлковая проволока
      function moveBug(from, to, user) {
        const bug = $(".mh-bug");
        if (!bug) return;
        const p = total > 1 ? to / (total - 1) : 0.5;
        bug.style.setProperty("--p", p);
        if (!user || !motion || from < 0 || from === to) return;
        const a = total > 1 ? from / (total - 1) : 0.5;
        const zip = $(".mh-thread-zip");
        if (!zip) return;
        zip.style.setProperty("--a", Math.min(a, p));
        zip.style.setProperty("--b", Math.max(a, p));
        zip.classList.remove("go");
        void zip.offsetWidth;
        zip.classList.add("go");
      }

      function navigation() {
        ctx.listen(
          scroller,
          "wheel",
          (e) => {
            if (narrow() || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
            e.preventDefault();
            scroller.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
          },
          { passive: false },
        );
        let raf = 0;
        ctx.listen(
          narrow() ? window : scroller,
          "scroll",
          () => {
            if (raf) return;
            raf = requestAnimationFrame(() => {
              raf = 0;
              const mid = narrow() ? window.innerHeight / 2 : window.innerWidth / 2;
              let best = cur;
              let dist = Infinity;
              panels.forEach((p, j) => {
                const r = p.getBoundingClientRect();
                const c = narrow() ? r.top + r.height / 2 : r.left + r.width / 2;
                if (Math.abs(c - mid) < dist) (dist = Math.abs(c - mid)), (best = j);
              });
              if (best !== cur) select(best, false, false);
            });
          },
          { passive: true },
        );
        ctx.onCleanup(() => cancelAnimationFrame(raf));
        const thread = $(".mh-thread");
        if (thread) {
          ctx.listen(thread, "click", (e) => {
            const t = e.target.closest(".mh-tick");
            if (t) select(+t.dataset.i, true);
          });
        }
        const prompts = $(".mh-prompts");
        if (prompts) {
          ctx.listen(prompts, "click", (e) => {
            const b = e.target.closest("button[data-step]");
            if (b) select(cur + +b.dataset.step, true);
          });
        }
        ctx.listen(scroller, "click", (e) => {
          const p = e.target.closest(".mh-panel");
          if (p && !e.target.closest("a, img[data-zoom]")) select(+p.dataset.i, true);
        });
        ctx.listen(window, "keydown", (e) => {
          if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
          if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
          const to = { ArrowRight: cur + 1, ArrowLeft: cur - 1, Home: 0, End: total - 1 }[e.key];
          if (to == null) return;
          e.preventDefault();
          select(to, true);
        });
      }

      // все печати «済 ВЫПОЛНЕНО» видны сразу на всех закрытых охотах; на десктопе — лёгкий упругий оттиск
      function stamps() {
        if (!motion || narrow() || !("IntersectionObserver" in window)) return;
        const donePanels = panels.filter((p) => p.classList.contains("done"));
        const io = new IntersectionObserver(
          (entries) => {
            for (const en of entries) {
              if (!en.isIntersecting) continue;
              io.unobserve(en.target);
              later(() => en.target.classList.add("stamping"), 80);
            }
          },
          { root: scroller, threshold: 0.55 },
        );
        later(() => donePanels.forEach((p) => io.observe(p)), ctx.handoff ? 1350 : 1050);
        ctx.onCleanup(() => io.disconnect());
      }

      // ---------- вход: логотип тает, затем титульный лист свитка уходит в левый валик ----------
      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("mh-scroll"));
        if (!motion) return handed?.remove();
        let s = handed && ctx.handoff.data?.scroll;
        let hold;
        if (s) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(HOLD.handoff, (ctx.handoff.data.seen ? 0 : HOLD.first) - since);
        } else {
          handed?.remove();
          s = makeScroll(ctx.layer("mh-scroll mh-direct titled"), game, esc);
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
        }
        const scroll = s;
        let started = false;
        let finished = false;
        let cancelReveal = null;
        const end = () => {
          if (finished) return;
          finished = true;
          cancelReveal?.();
          scroll.layer.remove();
        };
        const open = () => {
          if (started || finished) return;
          started = true;
          cancelReveal = revealScroll(scroll, end);
          later(end, REVEAL_MS + 220);
        };
        later(open, hold);
        ctx.onCleanup(end);
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
