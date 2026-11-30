(() => {
  "use strict";

  const cache = new Map();
  let activeCleanup = null;

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const safeUrl = (u) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : "");

  async function loadGuide(gameId, version = "") {
    if (cache.has(gameId)) return cache.get(gameId);
    const q = version ? `?v=${encodeURIComponent(version)}` : "";
    try {
      const res = await fetch(`data/guides/${encodeURIComponent(gameId)}.json${q}`, { cache: "no-cache" });
      const data = res.ok ? await res.json() : null;
      cache.set(gameId, data);
      return data;
    } catch {
      cache.set(gameId, null);
      return null;
    }
  }

  function flattenGoals(cond) {
    const map = new Map();
    for (const gr of cond?.groups ?? []) {
      for (const g of gr.goals ?? []) {
        map.set(g.n, { ...g, groupTitle: gr.title });
      }
    }
    return map;
  }

  function sevLabel(sev) {
    if (sev === "critical") return "Точка невозврата";
    if (sev === "warning") return "Легко пропустить";
    return "Важно знать";
  }

  function renderChips(nums, goalMap) {
    if (!Array.isArray(nums) || !nums.length) return "";
    return `<div class="gd-chips">${nums
      .map((n) => {
        const g = goalMap.get(n);
        const done = g?.done === true;
        const tip = g?.title ? ` title="${esc(g.title)}"` : "";
        return `<button type="button" class="gd-chip ${done ? "done" : ""}" data-gd-jump="${esc(n)}"${tip}>${done ? "✓ " : ""}#${esc(n)}</button>`;
      })
      .join("")}</div>`;
  }

  function renderMissables(guide, goalMap) {
    const list = guide.missables ?? [];
    if (!list.length) {
      return `
        <div class="gd-safe-box">
          <strong>Необратимых пропусков нет</strong>
          <p>Все цели этой игры можно спокойно добрать в любой момент без страха запороть сохранение.</p>
        </div>
      `;
    }
    return `
      <div class="gd-list">
        ${list
          .map((m) => {
            const sev = ["critical", "warning", "info"].includes(m.severity) ? m.severity : "warning";
            return `
              <article class="gd-card gd-miss gd-sev-${sev}">
                <div class="gd-card-top">
                  <span class="gd-badge gd-badge-${sev}">${esc(sevLabel(sev))}</span>
                  ${m.where ? `<span class="gd-where">${esc(m.where)}</span>` : ""}
                </div>
                <h3 class="gd-card-title">${esc(m.title)}</h3>
                <p class="gd-text">${esc(m.detail)}</p>
                ${renderChips(m.goals, goalMap)}
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderRoadmap(guide, goalMap) {
    const steps = guide.roadmap ?? [];
    if (!steps.length) return `<p class="gd-empty">Пошаговый маршрут для этой игры пока не заполнен.</p>`;
    return `
      <ol class="gd-roadmap">
        ${steps
          .map(
            (st, idx) => `
              <li class="gd-step">
                <div class="gd-step-num" aria-hidden="true">${esc(st.step ?? idx + 1)}</div>
                <div class="gd-step-body">
                  <div class="gd-step-head">
                    <h3 class="gd-card-title">${esc(st.stage)}</h3>
                    ${renderChips(st.goals, goalMap)}
                  </div>
                  ${st.summary ? `<p class="gd-text">${esc(st.summary)}</p>` : ""}
                  ${
                    Array.isArray(st.points) && st.points.length
                      ? `<ul class="gd-points">${st.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}</ul>`
                      : ""
                  }
                </div>
              </li>
            `,
          )
          .join("")}
      </ol>
    `;
  }

  function renderGoalCards(guide, goalMap) {
    const entries = guide.goals ?? [];
    if (!entries.length) return `<p class="gd-empty">Разбор целей пока не заполнен.</p>`;

    const hasDone = entries.some((x) => goalMap.get(x.n)?.done === true);
    const hasTodo = entries.some((x) => goalMap.get(x.n)?.done !== true);
    const hasMiss = entries.some((x) => x.missable === true);

    const quickNav = `
      <div class="gd-goals-tools">
        <div class="gd-filters" role="group" aria-label="Фильтр целей">
          <button type="button" class="gd-flt active" data-gd-filter="all">Все (${entries.length})</button>
          ${hasTodo && hasDone ? `<button type="button" class="gd-flt" data-gd-filter="todo">Оставшиеся</button>` : ""}
          ${hasMiss ? `<button type="button" class="gd-flt" data-gd-filter="missable">⚠ С риском пропуска</button>` : ""}
        </div>
        <div class="gd-jumpbar" aria-label="Быстрый переход к цели">
          ${entries
            .map((e) => {
              const g = goalMap.get(e.n);
              const done = g?.done === true;
              return `<button type="button" class="gd-jbtn ${done ? "done" : ""} ${e.missable ? "miss" : ""}" data-gd-jump="${esc(e.n)}">${e.missable ? "⚠ " : ""}${done ? "✓ " : ""}#${esc(e.n)}</button>`;
            })
            .join("")}
        </div>
      </div>
    `;

    const cards = entries
      .map((entry) => {
        const g = goalMap.get(entry.n);
        const done = g?.done === true;
        const title = g?.title ?? entry.title ?? `Цель #${entry.n}`;
        const steps = Array.isArray(entry.steps) ? entry.steps : [];
        const subguides = Array.isArray(entry.subguides) ? entry.subguides : [];
        const notes = Array.isArray(entry.checklistNotes) ? entry.checklistNotes : [];
        const links = (entry.links ?? []).filter((l) => l?.label && safeUrl(l.url));
        const wikiLink = safeUrl(g?.link);
        const allLinks = [...links];
        if (wikiLink && !allLinks.some((l) => l.url === wikiLink)) {
          allLinks.push({ label: "Страница на вики", url: wikiLink });
        }

        const subguidesHtml = subguides.length
          ? `
            <div class="gd-sec gd-subguides-wrap">
              <h4>Пошаговое прохождение веток (${subguides.length})</h4>
              <div class="gd-subguides">
                ${subguides
                  .map(
                    (sg) => `
                      <details class="gd-sub" open>
                        <summary class="gd-sub-head">
                          <span class="gd-sub-title">${esc(sg.title)}</span>
                          ${Array.isArray(sg.steps) && sg.steps.length ? `<span class="gd-sub-cnt">${sg.steps.length} шаг.</span>` : ""}
                        </summary>
                        <div class="gd-sub-body">
                          ${sg.unlock ? `<div class="gd-sub-unlock"><b>Старт:</b> ${esc(sg.unlock)}</div>` : ""}
                          ${
                            Array.isArray(sg.steps) && sg.steps.length
                              ? `<ol class="gd-steps">${sg.steps.map((st) => `<li>${esc(st)}</li>`).join("")}</ol>`
                              : ""
                          }
                          ${sg.tip ? `<div class="gd-sub-tip"><b>Важно:</b> ${esc(sg.tip)}</div>` : ""}
                        </div>
                      </details>
                    `,
                  )
                  .join("")}
              </div>
            </div>
          `
          : "";

        return `
          <article class="gd-card gd-goal ${done ? "done" : "todo"} ${entry.missable ? "is-miss" : ""}"
            id="gd-goal-${esc(entry.n)}"
            data-gd-goal="${esc(entry.n)}"
            data-gd-done="${done ? "1" : "0"}"
            data-gd-miss="${entry.missable ? "1" : "0"}">
            <div class="gd-card-top">
              <span class="gd-gnum">#${esc(entry.n)}</span>
              ${g?.groupTitle ? `<span class="gd-group">${esc(g.groupTitle)}</span>` : ""}
              ${entry.missable ? `<span class="gd-badge gd-badge-critical">⚠ Можно пропустить</span>` : ""}
              ${done ? `<span class="gd-badge gd-badge-done">✓ Выполнено</span>` : ""}
            </div>
            <h3 class="gd-card-title">${esc(title)}</h3>
            ${entry.where ? `<div class="gd-meta-line"><b>Где и когда:</b> ${esc(entry.where)}</div>` : ""}
            ${
              entry.how
                ? `<div class="gd-sec"><h4>Как выполнить</h4><p class="gd-text">${esc(entry.how)}</p></div>`
                : ""
            }
            ${
              steps.length
                ? `<div class="gd-sec"><h4>Пошаговый порядок действий</h4><ol class="gd-steps">${steps.map((st) => `<li>${esc(st)}</li>`).join("")}</ol></div>`
                : ""
            }
            ${
              entry.tactics
                ? `<div class="gd-sec gd-tactics"><h4>Тактика, концовки и подводные камни</h4><p class="gd-text">${esc(entry.tactics)}</p></div>`
                : ""
            }
            ${subguidesHtml}
            ${
              notes.length
                ? `
                  <div class="gd-sec">
                    <h4>Подпункты и триггеры</h4>
                    <ul class="gd-notes">
                      ${notes
                        .map((it) => `<li><b>${esc(it.item)}</b> — ${esc(it.tip)}</li>`)
                        .join("")}
                    </ul>
                  </div>
                `
                : ""
            }
            ${
              allLinks.length
                ? `<div class="gd-links">${allLinks
                    .map(
                      (l) =>
                        `<a class="gd-link" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">${esc(l.label)} ↗</a>`,
                    )
                    .join("")}</div>`
                : ""
            }
          </article>
        `;
      })
      .join("");

    return `${quickNav}<div class="gd-list gd-goal-list">${cards}</div>`;
  }

  function unmount() {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  }

  function mount({ root, game, conditions, guide }) {
    unmount();
    if (!root || !guide) return;

    const goalMap = flattenGoals(conditions);
    const total = goalMap.size;
    const done = [...goalMap.values()].filter((g) => g.done).length;
    const critCount = (guide.missables ?? []).filter((m) => m.severity === "critical" || m.severity === "warning").length;

    root.classList.add("has-guide");

    const fab = document.createElement("button");
    fab.type = "button";
    fab.id = "guide-fab";
    fab.className = "guide-fab";
    fab.setAttribute("aria-haspopup", "dialog");
    fab.setAttribute("aria-controls", "guide-drawer");
    fab.setAttribute("aria-label", `Открыть путеводитель по ${game.title}`);
    fab.innerHTML = `
      <span class="gd-fab-ico" aria-hidden="true">✦</span>
      <span class="gd-fab-label">Путеводитель</span>
      ${critCount > 0 ? `<span class="gd-fab-warn" title="Важных точек внимания: ${critCount}">⚠ ${critCount}</span>` : ""}
      <kbd class="gd-fab-key" aria-hidden="true">G</kbd>
    `;

    const drawer = document.createElement("dialog");
    drawer.id = "guide-drawer";
    drawer.className = "guide-drawer";
    drawer.setAttribute("aria-labelledby", "gd-title");

    const metaBits = [
      guide.meta?.playthroughs ? `<span class="gd-pill">${esc(guide.meta.playthroughs)}</span>` : "",
      guide.meta?.difficulty ? `<span class="gd-pill">Сложность: ${esc(guide.meta.difficulty)}</span>` : "",
      total > 0 ? `<span class="gd-pill gd-pill-prog">${done} / ${total}</span>` : "",
      `<span class="gd-pill gd-pill-spoiler">Со спойлерами</span>`,
    ]
      .filter(Boolean)
      .join("");

    const missCount = (guide.missables ?? []).length;
    const roadCount = (guide.roadmap ?? []).length;
    const goalCount = (guide.goals ?? []).length;
    const defaultTab = missCount > 0 ? "missables" : "roadmap";

    drawer.innerHTML = `
      <div class="gd-shell">
        <header class="gd-head">
          <div class="gd-head-row">
            <div class="gd-head-titles">
              <div class="gd-kicker">${esc(game.title)}</div>
              <h2 class="gd-title" id="gd-title">${esc(guide.title || "Путеводитель")}</h2>
            </div>
            <button type="button" class="gd-close" aria-label="Закрыть путеводитель">
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <nav class="gd-tabs" role="tablist" aria-label="Разделы путеводителя">
            <button type="button" class="gd-tab ${defaultTab === "missables" ? "active" : ""}" role="tab" aria-selected="${defaultTab === "missables"}" data-gd-tab="missables">
              <span>⚠ Не пропустить</span>
              <span class="gd-tcount">${missCount}</span>
            </button>
            <button type="button" class="gd-tab ${defaultTab === "roadmap" ? "active" : ""}" role="tab" aria-selected="${defaultTab === "roadmap"}" data-gd-tab="roadmap">
              <span>Маршрут</span>
              <span class="gd-tcount">${roadCount}</span>
            </button>
            <button type="button" class="gd-tab ${defaultTab === "goals" ? "active" : ""}" role="tab" aria-selected="${defaultTab === "goals"}" data-gd-tab="goals">
              <span>По целям</span>
              <span class="gd-tcount">${goalCount}</span>
            </button>
          </nav>
        </header>

        <div class="gd-body">
          ${
            guide.summary || metaBits
              ? `<div class="gd-intro">${guide.summary ? `<p class="gd-summary">${esc(guide.summary)}</p>` : ""}${metaBits ? `<div class="gd-meta-pills">${metaBits}</div>` : ""}</div>`
              : ""
          }
          <section class="gd-panel" data-gd-panel="missables" ${defaultTab === "missables" ? "" : "hidden"}>
            ${renderMissables(guide, goalMap)}
          </section>
          <section class="gd-panel" data-gd-panel="roadmap" ${defaultTab === "roadmap" ? "" : "hidden"}>
            ${renderRoadmap(guide, goalMap)}
          </section>
          <section class="gd-panel" data-gd-panel="goals" ${defaultTab === "goals" ? "" : "hidden"}>
            ${renderGoalCards(guide, goalMap)}
          </section>
        </div>
      </div>
    `;

    root.append(fab, drawer);

    const bodyEl = drawer.querySelector(".gd-body");
    const tabs = [...drawer.querySelectorAll("[data-gd-tab]")];
    const panels = [...drawer.querySelectorAll("[data-gd-panel]")];

    function setTab(name) {
      for (const t of tabs) {
        const on = t.dataset.gdTab === name;
        t.classList.toggle("active", on);
        t.setAttribute("aria-selected", String(on));
      }
      for (const p of panels) {
        p.hidden = p.dataset.gdPanel !== name;
      }
      if (bodyEl) bodyEl.scrollTop = 0;
    }

    function setGoalFilter(mode) {
      for (const b of drawer.querySelectorAll("[data-gd-filter]")) {
        b.classList.toggle("active", b.dataset.gdFilter === mode);
      }
      for (const card of drawer.querySelectorAll("[data-gd-goal]")) {
        const isDone = card.dataset.gdDone === "1";
        const isMiss = card.dataset.gdMiss === "1";
        const show = mode === "all" || (mode === "todo" && !isDone) || (mode === "missable" && isMiss);
        card.hidden = !show;
      }
    }

    function jumpToGoal(num) {
      setTab("goals");
      setGoalFilter("all");
      const target = drawer.querySelector(`#gd-goal-${CSS.escape(String(num))}`);
      if (!target) return;
      requestAnimationFrame(() => {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        target.classList.remove("gd-flash");
        void target.offsetWidth;
        target.classList.add("gd-flash");
      });
    }

    function openGuide(goalNum = null) {
      if (!drawer.open) drawer.showModal();
      if (goalNum != null) jumpToGoal(goalNum);
    }

    function closeGuide() {
      if (drawer.open) drawer.close();
    }

    const onFabClick = () => openGuide();
    const onRootClick = (e) => {
      const opener = e.target.closest?.("[data-open-guide]");
      if (!opener) return;
      e.preventDefault();
      const n = opener.dataset.openGuide;
      openGuide(n && /^\d+$/.test(n) ? Number(n) : null);
    };

    const onDrawerClick = (e) => {
      if (e.target === drawer) return closeGuide();
      if (e.target.closest(".gd-close")) return closeGuide();
      const tab = e.target.closest("[data-gd-tab]");
      if (tab) return setTab(tab.dataset.gdTab);
      const flt = e.target.closest("[data-gd-filter]");
      if (flt) return setGoalFilter(flt.dataset.gdFilter);
      const jmp = e.target.closest("[data-gd-jump]");
      if (jmp) return jumpToGoal(jmp.dataset.gdJump);
    };

    const onKeyDown = (e) => {
      if (e.key === "Escape" && drawer.open) {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeGuide();
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const otherOpen = [...document.querySelectorAll("dialog[open]")].some((d) => d !== drawer);
      if (otherOpen) return;

      if (e.code === "KeyG") {
        e.preventDefault();
        if (drawer.open) closeGuide();
        else openGuide();
      } else if (drawer.open && e.key === "1") {
        setTab("missables");
      } else if (drawer.open && e.key === "2") {
        setTab("roadmap");
      } else if (drawer.open && e.key === "3") {
        setTab("goals");
      }
    };

    fab.addEventListener("click", onFabClick);
    root.addEventListener("click", onRootClick);
    drawer.addEventListener("click", onDrawerClick);
    window.addEventListener("keydown", onKeyDown, true);

    activeCleanup = () => {
      fab.removeEventListener("click", onFabClick);
      root.removeEventListener("click", onRootClick);
      drawer.removeEventListener("click", onDrawerClick);
      window.removeEventListener("keydown", onKeyDown, true);
      if (drawer.open) drawer.close();
      fab.remove();
      drawer.remove();
      root.classList.remove("has-guide");
    };
  }

  window.GameGuide = { loadGuide, mount, unmount };
})();
