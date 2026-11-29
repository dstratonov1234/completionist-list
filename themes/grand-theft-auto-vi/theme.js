// Grand Theft Auto VI — «Ступенчатый коллаж Rockstar и Pause Menu Леониды».
// Полностью диегетический UI/UX/VFX:
//  · баннер на главной — ступенчатая 4-панельная мозаика обложек Rockstar со смещённым контуром
//    (мини-радар Леониды + закатный блок с логотипом | высокая центральная панель с полным кадром
//    Джейсона, Люсии и фар масл-кара | ступенчатый HUD 6 звёзд розыска VCPD + объёмный номер LEONIDA);
//    на hover зажигаются фары с пучками света, пробегают красно-синие стробы VCPD и оживает ночной
//    бульвар Ocean Drive с перекрещивающимися лучами вертолётов и мигалками патруля;
//  · заставка — 3-тактный орбитальный GTA Sky-Drop зум на карту Леониды (идеально круглые блипы
//    J·L, V, ?, ★, прорисовка GPS, вспышки затвора) и чистый неоновый shutter-wipe без двойных карт;
//  · страница — Rockstar Pause Menu с интерактивной картой Леониды, подписями районов, неоновой
//    GPS-линией, вкладками разделов, контакт-листом 6 миссий и тёплым закатным досье справа.
(() => {
  "use strict";

  const MAP_ANCHOR = { x: 58, y: 48 };
  const MAP_SLOTS = [
    { x: 60, y: 38, code: "J·L", color: "#ff4fa3", region: "VICE CITY" },
    { x: 76, y: 34, code: "V",   color: "#ffbf52", region: "VICE BEACH" },
    { x: 18, y: 28, code: "?",   color: "#ff5ec4", region: "PORT GELLHORN" },
    { x: 43, y: 78, code: "?",   color: "#ff8c5a", region: "LEONIDA KEYS" },
    { x: 31, y: 51, code: "?",   color: "#b482ff", region: "AMBROSIA" },
    { x: 44, y: 21, code: "★",   color: "#2ef2e8", region: "MOUNT KALAGA" },
    { x: 67, y: 63, code: "?",   color: "#ff6ea8", region: "VICE CITY" },
    { x: 34, y: 34, code: "V",   color: "#2ef2e8", region: "AMBROSIA" },
    { x: 52, y: 24, code: "?",   color: "#ffbf52", region: "VICE-DALE" },
    { x: 23, y: 67, code: "★",   color: "#ff7a59", region: "GRASSRIVERS" },
    { x: 71, y: 21, code: "J·L", color: "#ff4fa3", region: "VICE BEACH" },
    { x: 55, y: 72, code: "?",   color: "#2ef2e8", region: "LEONIDA KEYS" },
  ];

  const MAP_REGIONS = [
    { x: 33, y: 9.2,  label: "MOUNT KALAGA" },
    { x: 9,  y: 17.2, label: "PORT GELLHORN" },
    { x: 7.5, y: 42.8, label: "AMBROSIA" },
    { x: 12, y: 65.5, label: "GRASSRIVERS" },
    { x: 62, y: 64.5, label: "VICE CITY" },
    { x: 76, y: 50.5, label: "VICE BEACH" },
    { x: 17, y: 91.5, label: "LEONIDA KEYS" },
  ];

  function starSlots(total) {
    return total > 0 && total <= 6 ? Math.max(5, total) : 6;
  }

  function litStars(done, total, slots) {
    if (!total || done <= 0) return 0;
    if (total === slots) return Math.min(slots, done);
    return Math.max(1, Math.min(slots, Math.round((done / total) * slots)));
  }

  function bannerStarsMarkup(assets, done, total) {
    const slots = starSlots(total);
    const lit = litStars(done, total, slots);
    let html = "";
    for (let i = 0; i < slots; i++) {
      const state = i < lit ? "lit" : "dim";
      html += `
        <span class="gta-star-slot ${state}" style="--si:${i}">
          <img class="gta-star ${state}" src="${assets}wanted-star.webp" alt="" loading="eager" decoding="sync">
        </span>
      `;
    }
    return html;
  }

  function pageStarsMarkup(assets, done, total, goals = []) {
    const slots = starSlots(total);
    const lit = litStars(done, total, slots);
    let html = "";
    for (let i = 0; i < slots; i++) {
      const cls = i < lit ? "gta-star lit" : "gta-star dim";
      const img = `<img class="${cls}" style="--si:${i}" src="${assets}wanted-star.webp" alt="" loading="eager" decoding="sync">`;
      if (goals[i]) {
        html += `<button type="button" class="gta-star-btn" data-select-idx="${i}" title="#${goals[i].n} — ${goals[i].title.replace(/"/g, "&quot;")}">${img}</button>`;
      } else {
        html += img;
      }
    }
    return html;
  }

  function slotFor(index, groupIndex) {
    if (index < MAP_SLOTS.length) return MAP_SLOTS[index];
    const angle = index * 2.39996;
    const r = 18 + (index % 3) * 9;
    const codes = ["J·L", "?", "★"];
    const colors = ["#ff4fa3", "#ffbf52", "#2ef2e8"];
    return {
      x: Math.max(12, Math.min(88, 50 + Math.cos(angle) * r)),
      y: Math.max(14, Math.min(82, 50 + Math.sin(angle) * r)),
      code: codes[groupIndex % codes.length],
      color: colors[groupIndex % colors.length],
      region: "LEONIDA",
    };
  }

  function gpsPathD(target) {
    const ax = MAP_ANCHOR.x;
    const ay = MAP_ANCHOR.y;
    const dx = target.x - ax;
    const dy = target.y - ay;
    const dist = Math.hypot(dx, dy);
    if (dist < 14) {
      return `M ${(ax - 7).toFixed(1)} ${(ay + 6).toFixed(1)} L ${(ax - 1).toFixed(1)} ${(ay + 4).toFixed(1)} L ${ax.toFixed(1)} ${ay.toFixed(1)} L ${target.x.toFixed(1)} ${target.y.toFixed(1)}`;
    }
    const p1x = ax + dx * 0.38;
    const p1y = ay + dy * 0.14;
    const p2x = ax + dx * 0.72;
    const p2y = ay + dy * 0.62;
    return `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} L ${target.x.toFixed(1)} ${target.y.toFixed(1)}`;
  }

  function shortTabTitle(title) {
    return String(title ?? "").replace(/\s*\([^)]*\)\s*/g, " ").trim();
  }

  function stripParens(title) {
    return String(title ?? "").replace(/\s*\([^)]*\)/g, "").replace(/\s{2,}/g, " ").trim();
  }

  // Clean concise mission folder title (zero awkward mid-list ellipses!)
  function folderTitle(title) {
    const clean = stripParens(title);
    const colon = clean.indexOf(":");
    if (clean.length > 42 && colon > 10 && colon < clean.length - 8) {
      return clean.slice(0, colon).trim();
    }
    return clean;
  }

  function checklistProgress(goal) {
    const items = (goal.checklist ?? []).flatMap((cl) => cl.items ?? []);
    if (!items.length) return null;
    const d = items.filter((it) => it.done).length;
    return { done: d, total: items.length };
  }

  GameThemes.register("grand-theft-auto-vi", {
    banner(b) {
      const { done, total } = b.progress;
      const logoTag = b.art.logo(`class="gta-b-logo" alt="${b.esc(b.game.title)}" loading="eager" decoding="sync"`);
      const brandHtml = logoTag
        ? `${logoTag}<h3 class="sr-only">${b.esc(b.game.title)}</h3>`
        : `<h3 class="gta-b-fallback-title">${b.esc(b.game.title)}</h3>`;

      const plateVal = total > 0
        ? `<b>${done}</b><span class="gta-sep">/</span>${total}`
        : `<b>0</b><span class="gta-sep">/</span>0`;

      const plateSub = total > 0
        ? b.plural(total, "УСЛОВИЕ", "УСЛОВИЯ", "УСЛОВИЙ")
        : "БЕЗ УСЛОВИЙ";

      b.el.innerHTML = `
        <div class="gta-b-mosaic">
          <div class="gta-b-left">
            <div class="gta-b-radar" style="background-image:url('${b.assets}leonida-map-bg.webp')" aria-hidden="true">
              <svg class="gta-b-radar-svg" viewBox="0 0 240 60" preserveAspectRatio="none">
                <path class="gta-b-radar-route" d="M 38 48 L 106 34 L 154 22 L 204 28" fill="none" stroke="#ff4fa3" stroke-width="2.6" stroke-dasharray="7 5"/>
                <circle class="gta-b-radar-ping" cx="154" cy="22" r="5" fill="#ff4fa3" stroke="#fff4ea" stroke-width="1.5"/>
                <circle cx="204" cy="28" r="4" fill="#ffbf52" stroke="#07030f" stroke-width="1.4"/>
                <circle cx="72" cy="40" r="4" fill="#2ef2e8" stroke="#07030f" stroke-width="1.4"/>
              </svg>
            </div>
            <div class="gta-b-brand">${brandHtml}</div>
          </div>

          <div class="gta-b-scene">
            ${b.art.hero('class="gta-b-scene-img" alt="" loading="eager" decoding="sync"')}
            <div class="gta-b-strobe" aria-hidden="true"></div>
            <span class="gta-hl gta-hl-l" aria-hidden="true"></span>
            <span class="gta-hl gta-hl-r" aria-hidden="true"></span>
          </div>

          <div class="gta-b-hud">
            <div class="gta-b-hud-top">
              <div class="gta-b-stars" aria-hidden="true">${bannerStarsMarkup(b.assets, done, total)}</div>
            </div>
            <div class="gta-b-hud-bot">
              <div class="gta-b-hud-palm" style="background-image:url('${b.assets}palms-flank.webp')" aria-hidden="true"></div>
              <div class="gta-b-plate">
                <img class="gta-b-plate-bg" src="${b.assets}leonida-plate.webp" alt="" loading="eager" decoding="sync">
                <span class="gta-plate-state" aria-hidden="true">LEONIDA</span>
                <div class="gta-b-plate-val">${plateVal}</div>
                <span class="gta-plate-sub" aria-hidden="true">${b.esc(plateSub)}</span>
              </div>
            </div>
          </div>
        </div>
      `;
    },

    stage(s) {
      s.el.innerHTML = `
        <div class="gta-st-sky" style="background-image:url('${s.assets}vice-skyline.webp')"></div>
        <div class="gta-st-veil"></div>
        <div class="gta-st-patrol"></div>
        <div class="gta-st-beam gta-st-beam-a"></div>
        <div class="gta-st-beam gta-st-beam-b"></div>
        <img class="gta-st-palm gta-st-palm-l" src="${s.assets}palms-flank.webp" alt="" loading="eager" decoding="sync">
        <img class="gta-st-palm gta-st-palm-r" src="${s.assets}palms-flank.webp" alt="" loading="eager" decoding="sync">
      `;
    },

    async cover(t) {
      const layer = t.layer("gta-cover");
      const emblem = t.game.logo
        ? `<img src="${t.esc(t.game.logo)}" alt="${t.esc(t.game.title)}" loading="eager" decoding="sync">`
        : `<span class="gta-cv-emblem-text">${t.esc(t.game.title)}</span>`;

      const blips = MAP_SLOTS.slice(0, 6)
        .map(
          (s, i) => `
            <div class="gta-cv-blip" style="--bx:${s.x}%;--by:${s.y}%;--bc:${s.color};--pd:${(0.12 + i * 0.08).toFixed(2)}s">${t.esc(s.code)}</div>
          `,
        )
        .join("");

      layer.innerHTML = `
        <div class="gta-cv-world" style="background-image:url('${t.assets}leonida-map-bg.webp')">
          <svg class="gta-cv-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path class="gta-cv-route" d="M 43 78 L 58 62 L 60 38 L 76 34"></path>
          </svg>
          ${blips}
        </div>
        <div class="gta-cv-clouds"></div>
        <div class="gta-cv-flash"></div>
        <div class="gta-cv-emblem">${emblem}</div>
      `;

      const img = layer.querySelector(".gta-cv-emblem img");
      if (img) {
        await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 180))]);
      }

      // Immediate smooth start on first frame so #02 (+100ms) already shows gradual ramp!
      await new Promise((r) => requestAnimationFrame(r));
      layer.classList.add("active");
      await t.wait(620);
    },

    page(ctx) {
      const timers = [];
      const later = (fn, ms) => {
        const id = setTimeout(fn, ms);
        timers.push(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));

      const bg = ctx.layer("gta-bg-layer");
      bg.innerHTML = `
        <div class="gta-bg-skyline" style="background-image:url('${ctx.assets}vice-skyline.webp')"></div>
        <img class="gta-bg-palm gta-bg-palm-l" src="${ctx.assets}palms-flank.webp" alt="" loading="eager" decoding="sync">
        <img class="gta-bg-palm gta-bg-palm-r" src="${ctx.assets}palms-flank.webp" alt="" loading="eager" decoding="sync">
      `;

      const groups = ctx.conditions?.groups ?? [];
      const items = [];
      groups.forEach((gr, gi) => {
        (gr.goals ?? []).forEach((goal) => {
          const slot = slotFor(items.length, gi);
          items.push({
            idx: items.length,
            groupIndex: gi,
            groupTitle: gr.title,
            goal,
            slot,
          });
        });
      });

      const total = items.length;
      const done = items.filter((it) => it.goal.done).length;

      let activeIdx = items.findIndex((it) => it.goal.done);
      if (activeIdx < 0) activeIdx = 0;
      let activeGroup = "all";

      const logoTag = ctx.art.logo(`class="gta-pm-logo" alt="${ctx.esc(ctx.game.title)}" loading="eager" decoding="sync"`);
      const brandHtml = logoTag
        ? `${logoTag}<h1 class="sr-only">${ctx.esc(ctx.game.title)}</h1>`
        : `<h1 class="gta-pm-title-fallback">${ctx.esc(ctx.game.title)}</h1>`;

      const tabsHtml = groups.length > 0
        ? `
          <nav class="gta-pm-tabs" role="tablist" aria-label="Разделы условий">
            <button type="button" class="gta-pm-tab active" role="tab" aria-selected="true" data-tab="all">
              <span>Карта Леониды</span>
              <span class="gta-pm-tab-count">${done}/${total}</span>
            </button>
            ${groups
              .map((gr, gi) => {
                const gGoals = gr.goals ?? [];
                const gDone = gGoals.filter((x) => x.done).length;
                return `
                  <button type="button" class="gta-pm-tab" role="tab" aria-selected="false" data-tab="${gi}">
                    <span>${ctx.esc(shortTabTitle(gr.title))}</span>
                    <span class="gta-pm-tab-count">${gDone}/${gGoals.length}</span>
                  </button>
                `;
              })
              .join("")}
          </nav>
        `
        : "";

      const regionLabelsSvg = MAP_REGIONS.map(
        (r) => `<text class="gta-map-region" x="${r.x}" y="${r.y}">${r.label}</text>`,
      ).join("");

      const blipsHtml = items
        .map((it) => {
          const inner = it.goal.done
            ? `<img src="${ctx.assets}wanted-star.webp" alt="" loading="eager" decoding="sync">`
            : ctx.esc(it.slot.code);
          return `
            <button type="button"
              class="gta-blip ${it.goal.done ? "done" : "todo"}"
              data-select-idx="${it.idx}"
              data-group="${it.groupIndex}"
              style="--bx:${it.slot.x}%;--by:${it.slot.y}%;--blip-c:${it.slot.color}"
              aria-label="#${it.goal.n} ${ctx.esc(it.goal.title)}">
              ${inner}
            </button>
          `;
        })
        .join("");

      const railHtml = items.length > 0
        ? `
          <div class="gta-rail" role="list" aria-label="Все условия закрытия">
            ${items
              .map((it) => {
                const imgUrl = ctx.safeUrl(it.goal.image);
                const cl = checklistProgress(it.goal);
                const pipTotal = cl ? Math.min(9, cl.total) : 1;
                const pipDone = cl ? cl.done : it.goal.done ? 1 : 0;
                const pips = Array.from({ length: pipTotal }, (_, k) => `<i class="gta-pip ${k < pipDone ? "on" : ""}"></i>`).join("");
                const pipNum = cl ? `${cl.done}/${cl.total}` : it.goal.done ? "★" : "0/1";

                return `
                  <button type="button"
                    class="gta-tile ${it.goal.done ? "done" : "todo"}"
                    role="listitem"
                    data-select-idx="${it.idx}"
                    data-group="${it.groupIndex}"
                    style="--blip-c:${it.slot.color}">
                    <div class="gta-tile-thumb">
                      ${
                        imgUrl
                          ? `<img class="gta-tile-photo" src="${ctx.esc(imgUrl)}" alt="${ctx.esc(it.goal.title)}" loading="eager" decoding="sync">`
                          : ctx.art.hero('class="gta-tile-photo" alt="" loading="eager" decoding="sync"')
                      }
                      <span class="gta-tile-chip">
                        <span class="gta-tile-dot" aria-hidden="true"></span>
                        #${it.goal.n} · ${ctx.esc(it.slot.code)}
                      </span>
                      <span class="gta-tile-star-badge" aria-hidden="true">
                        <img class="gta-tile-star gta-star ${it.goal.done ? "lit" : "dim"}" src="${ctx.assets}wanted-star.webp" alt="" loading="eager" decoding="sync">
                      </span>
                      <span class="gta-tile-region" aria-hidden="true">${ctx.esc(it.slot.region)}</span>
                    </div>
                    <div class="gta-tile-info">
                      <span class="gta-tile-name">${ctx.esc(folderTitle(it.goal.title))}</span>
                      <div class="gta-tile-pips" aria-hidden="true">
                        <span class="gta-pip-row">${pips}</span>
                        <span class="gta-pip-num">${ctx.esc(pipNum)}</span>
                      </div>
                    </div>
                  </button>
                `;
              })
              .join("")}
          </div>
        `
        : "";

      const { prev, next } = ctx.neighbors ?? {};
      const prevHtml = prev
        ? `<a class="gta-foot-link" href="${ctx.esc(prev.href)}"><span class="gta-keycap">←</span><span>${ctx.esc(prev.title)}</span></a>`
        : `<span></span>`;
      const nextHtml = next
        ? `<a class="gta-foot-link gta-foot-next" href="${ctx.esc(next.href)}"><span>${ctx.esc(next.title)}</span><span class="gta-keycap">→</span></a>`
        : `<span></span>`;

      const playtimeHint = ctx.game.playtime != null
        ? `<span>${ctx.esc(ctx.fmtHours(ctx.game.playtime))}</span>`
        : "";

      ctx.root.innerHTML = `
        <div class="gta-console">
          <header class="gta-pm-top">
            <div class="gta-pm-brand">${brandHtml}</div>
            <div class="gta-pm-hud">
              <div class="gta-pm-stars" aria-label="Прогресс по условиям">
                ${pageStarsMarkup(ctx.assets, done, total, items.map((x) => x.goal))}
              </div>
              <div class="gta-pm-plate" aria-label="Выполнено ${done} из ${total}">
                <img src="${ctx.assets}leonida-plate.webp" alt="" loading="eager" decoding="sync">
                <span class="gta-pm-plate-st" aria-hidden="true">LEONIDA</span>
                <span class="gta-pm-plate-val"><b>${done}</b><span class="gta-sep">/</span>${total}</span>
              </div>
              <a class="gta-pm-back" href="#/">
                <span class="gta-keycap" aria-hidden="true">ESC</span>
                <span>К списку игр</span>
              </a>
            </div>
          </header>

          ${tabsHtml}

          <div class="gta-pm-grid">
            <section class="gta-map-col" aria-label="Карта Леониды">
              <div class="gta-map-stage" style="background-image:url('${ctx.assets}leonida-map-bg.webp')">
                <svg class="gta-map-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  ${regionLabelsSvg}
                  <path class="gta-gps-case" id="gta-gps-case" d=""></path>
                  <path class="gta-gps-route-glow" id="gta-gps-glow" d=""></path>
                  <path class="gta-gps-route" id="gta-gps-line" d=""></path>
                  <polygon points="${MAP_ANCHOR.x},${MAP_ANCHOR.y - 1.8} ${MAP_ANCHOR.x + 1.4},${MAP_ANCHOR.y + 1.6} ${MAP_ANCHOR.x},${MAP_ANCHOR.y + 0.7} ${MAP_ANCHOR.x - 1.4},${MAP_ANCHOR.y + 1.6}" fill="#fff4ea" stroke="#07030f" stroke-width="0.45"/>
                </svg>
                <div class="gta-map-north" aria-hidden="true">N</div>
                ${blipsHtml}
              </div>
              <div class="gta-map-callout" id="gta-map-callout" aria-live="polite"></div>
              ${railHtml}
            </section>

            <aside class="gta-dossier" id="gta-dossier" aria-label="Досье условия" data-gallery></aside>
          </div>

          <footer class="gta-pm-foot">
            ${prevHtml}
            <div class="gta-foot-hints">
              ${total > 1 ? `<span class="gta-foot-kb-only"><span class="gta-keycap">←/→</span> Цель</span>` : ""}
              ${playtimeHint}
              <a class="gta-foot-home" href="#/"><span class="gta-keycap">ESC</span><span class="gta-foot-home-arrow" aria-hidden="true">↑</span><span>К списку игр</span></a>
            </div>
            ${nextHtml}
          </footer>
        </div>
      `;

      const gpsCase = ctx.root.querySelector("#gta-gps-case");
      const gpsGlow = ctx.root.querySelector("#gta-gps-glow");
      const gpsLine = ctx.root.querySelector("#gta-gps-line");
      const callout = ctx.root.querySelector("#gta-map-callout");
      const dossier = ctx.root.querySelector("#gta-dossier");

      function renderActive() {
        if (!items.length) {
          callout.innerHTML = `
            <div class="gta-map-callout-l">
              <span class="gta-blip-pill" style="--blip-c:#2ef2e8">VI</span>
              <span class="gta-map-callout-title">Условия закрытия не добавлены</span>
            </div>
            <span class="gta-map-callout-stat">0 / 0</span>
          `;
          dossier.className = "gta-dossier todo";
          dossier.innerHTML = `
            <div class="gta-dos-media">
              ${ctx.art.hero('class="gta-dos-photo" alt="" data-zoom loading="eager" decoding="sync"')}
            </div>
            <div class="gta-empty-dos">
              <h2>Условия закрытия</h2>
              <p>Список условий закрытия для этой игры ещё не добавлен.</p>
            </div>
          `;
          return;
        }

        const cur = items[activeIdx] ?? items[0];
        const g = cur.goal;
        const dPath = gpsPathD(cur.slot);
        if (gpsCase) gpsCase.setAttribute("d", dPath);
        if (gpsGlow) gpsGlow.setAttribute("d", dPath);
        if (gpsLine) gpsLine.setAttribute("d", dPath);

        for (const el of ctx.root.querySelectorAll("[data-select-idx]")) {
          const i = Number(el.dataset.selectIdx);
          el.classList.toggle("active", i === cur.idx);
          if (el.hasAttribute("data-group")) {
            const matchGroup = activeGroup === "all" || el.dataset.group === activeGroup;
            el.classList.toggle("dimmed", !matchGroup);
          }
        }

        const clProg = checklistProgress(g);
        const rightStat = clProg
          ? `${clProg.done} / ${clProg.total}`
          : g.done
            ? "ВЫПОЛНЕНО"
            : `#${g.n} / ${total}`;

        const calloutName = folderTitle(g.title);

        callout.innerHTML = `
          <div class="gta-map-callout-l">
            <span class="gta-blip-pill" style="--blip-c:${cur.slot.color}">${ctx.esc(cur.slot.code)}</span>
            <span class="gta-map-callout-title">#${g.n} · ${ctx.esc(calloutName)}</span>
          </div>
          <span class="gta-map-callout-stat">${ctx.esc(cur.slot.region)} · ${ctx.esc(rightStat)}</span>
        `;

        const imgUrl = ctx.safeUrl(g.image);
        const linkUrl = ctx.safeUrl(g.link);
        const galleryUrls = (g.gallery ?? []).map((u) => ctx.safeUrl(u)).filter(Boolean);

        const checklistHtml = (g.checklist ?? [])
          .map((cl) => {
            const label = cl.label ? `<div class="gta-check-label">${ctx.esc(cl.label)}</div>` : "";
            const rows = (cl.items ?? [])
              .map(
                (row, ri) => `
                  <li class="gta-check-item ${row.done ? "done" : ""}">
                    <span class="gta-obj-medal" aria-hidden="true">
                      <img class="gta-star ${row.done ? "lit" : "dim"}" src="${ctx.assets}wanted-star.webp" alt="" loading="eager" decoding="sync">
                      <span>${String(ri + 1).padStart(2, "0")}</span>
                    </span>
                    <span>${ctx.esc(row.title)}</span>
                  </li>
                `,
              )
              .join("");
            return `<div class="gta-check-block">${label}<ul class="gta-checklist">${rows}</ul></div>`;
          })
          .join("");

        const galleryHtml = galleryUrls.length
          ? `<div class="gta-dos-gallery ${galleryUrls.length === 1 ? "single" : ""}">${galleryUrls
              .map((u) => `<img src="${ctx.esc(u)}" alt="${ctx.esc(g.title)}" data-zoom loading="eager" decoding="sync">`)
              .join("")}</div>`
          : "";

        dossier.className = `gta-dossier ${g.done ? "done" : "todo"}`;
        dossier.innerHTML = `
          <div class="gta-dos-media">
            ${
              imgUrl
                ? `<img class="gta-dos-photo" src="${ctx.esc(imgUrl)}" alt="${ctx.esc(g.title)}" data-zoom loading="eager" decoding="sync">`
                : ctx.art.hero('class="gta-dos-photo" alt="" data-zoom loading="eager" decoding="sync"')
            }
            <span class="gta-dos-stamp">
              <img class="gta-star ${g.done ? "lit" : "dim"}" src="${ctx.assets}wanted-star.webp" alt="" loading="eager" decoding="sync">
              <span>${g.done ? `ВЫПОЛНЕНО · #${g.n}` : `ЦЕЛЬ #${g.n}`}</span>
            </span>
            <span class="gta-dos-region">${ctx.esc(cur.slot.region)}</span>
          </div>
          <div class="gta-dos-body">
            <div class="gta-dos-kicker">
              <span class="gta-dos-group">
                <span class="gta-blip-pill" style="--blip-c:${cur.slot.color}">${ctx.esc(cur.slot.code)}</span>
                <span>${ctx.esc(cur.groupTitle)}</span>
              </span>
            </div>
            <h2 class="gta-dos-title">${ctx.esc(g.title)}</h2>
            ${g.note ? `<p class="gta-dos-note">${ctx.esc(g.note)}</p>` : ""}
            ${g.details ? `<p class="gta-dos-note">${ctx.esc(g.details)}</p>` : ""}
            ${checklistHtml}
            ${galleryHtml}
            <div class="gta-dos-actions">
              <div class="gta-dos-nav">
                <button type="button" class="gta-dos-step" data-step="-1" aria-label="Предыдущая цель">← Пред.</button>
                <span class="gta-dos-idx">${cur.idx + 1} / ${total}</span>
                <button type="button" class="gta-dos-step" data-step="1" aria-label="Следующая цель">След. →</button>
              </div>
              ${
                linkUrl
                  ? `<a class="gta-dos-link" href="${ctx.esc(linkUrl)}" target="_blank" rel="noopener noreferrer">Подробнее ↗</a>`
                  : ""
              }
            </div>
          </div>
        `;
      }

      renderActive();

      // Smooth seamless orbital crossfade from full-screen Leonida map straight into the mounted Pause Menu
      if (ctx.handoff?.layers?.length) {
        const coverLayer = ctx.handoff.layers[0];
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            later(() => {
              coverLayer.classList.add("opening");
              later(() => coverLayer.remove(), 480);
            }, 90);
          });
        });
      }

      if (items.length > 0) {
        ctx.listen(ctx.root, "click", (e) => {
          const tab = e.target.closest("[data-tab]");
          if (tab) {
            activeGroup = tab.dataset.tab;
            for (const b of ctx.root.querySelectorAll("[data-tab]")) {
              const on = b === tab;
              b.classList.toggle("active", on);
              b.setAttribute("aria-selected", String(on));
            }
            if (activeGroup !== "all") {
              const firstInGroup = items.find((it) => String(it.groupIndex) === activeGroup);
              if (firstInGroup) activeIdx = firstInGroup.idx;
            }
            renderActive();
            return;
          }

          const sel = e.target.closest("[data-select-idx]");
          if (sel) {
            const idx = Number(sel.dataset.selectIdx);
            if (Number.isInteger(idx) && idx >= 0 && idx < items.length) {
              activeIdx = idx;
              renderActive();
            }
            return;
          }

          const step = e.target.closest("[data-step]");
          if (step) {
            const dir = Number(step.dataset.step) || 0;
            activeIdx = (activeIdx + dir + items.length) % items.length;
            renderActive();
          }
        });

        ctx.listen(window, "keydown", (e) => {
          if (document.querySelector("dialog[open]")) return;
          const tag = document.activeElement?.tagName;
          if (tag === "INPUT" || tag === "TEXTAREA") return;
          if (e.key === "ArrowLeft") {
            activeIdx = (activeIdx - 1 + items.length) % items.length;
            renderActive();
          } else if (e.key === "ArrowRight") {
            activeIdx = (activeIdx + 1) % items.length;
            renderActive();
          }
        });
      }
    },
  });
})();
