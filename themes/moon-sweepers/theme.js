// Moon Sweepers — «Секторы чисты».
// Всё своё, по мотивам игры: Луна, поделённая на шестиугольные секторы, которые убирают от пыли; белая станция
// с оранжевыми полосами; голограмма Луны над пультом со счётом «SECTORS CLEAN»; шестиугольные значки и запуски
// контейнеров с пылью:
//  · баннер на главной — плашка-шестиугольник, как значки игры: под слоем лунной пыли — их база и астронавт со
//    шваброй; по сектору на условие — выполненные выметены дочиста, и сквозь них арт виден ясно. Выделение — пыль
//    поднимается в низкой гравитации, слой редеет, через плашку проходит швабра, чистые секторы вспыхивают;
//  · при наведении на главную — космос: над лунным горизонтом восходит Земля, с баннера стартуют контейнеры с пылью;
//  · заставка — облако лунной пыли вырывается из баннера и заволакивает экран, поверх — название; на странице пыль
//    закручивается воронкой и её всасывает, как пылесосом;
//  · страница — лунный грунт сверху: голограмма Луны над пультом (выполненные — выметенные секторы на шаре), под ней
//    участки работ — по участку на условие: выполненные выметены дочиста (швабра проходит, когда участок
//    показывается), невыполненные в пыли. Курсор — швабра: им можно мести пыль на грунте.
(() => {
  "use strict";

  const ID = "moon-sweepers";
  const PUFF_MS = 640; // облако заволакивает экран
  const BUILD_LAG = 300; // страница собирается под заставкой, когда в ней уже ничего не движется
  const VORTEX_MS = 1250;
  const HOLD = { direct: 820, repeat: 420, handoff: 380, first: 700 };

  const warmed = new Map();
  function warm(urls) {
    for (const u of urls) {
      if (!u || warmed.has(u)) continue;
      const im = new Image();
      im.decoding = "async";
      im.src = u;
      im.decode?.().catch(() => {});
      warmed.set(u, im);
    }
  }
  const imgOf = (u) => {
    warm([u]);
    return warmed.get(u);
  };

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("ms-sweep") === "1";
      sessionStorage.setItem("ms-sweep", "1");
      return seen;
    } catch {
      return false;
    }
  }

  // псевдослучайное число от номера — узор один и тот же при каждом заходе
  const rnd = (i, k) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const f1 = (v) => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  function decoded(imgs, ms) {
    return Promise.race([Promise.all(imgs.map((im) => im.decode?.().catch(() => {}))), new Promise((r) => setTimeout(r, ms))]);
  }

  const logoHtml = (game, esc, cls, alt = "") =>
    game.logo ? `<img class="${cls}" src="${esc(game.logo)}" alt="${alt}">` : `<span class="${cls} ms-title-txt">${esc(game.title)}</span>`;

  // ---------- секторы баннера: шестиугольники по спирали от центра; первые — выполненные ----------
  function hexCells(n) {
    const cells = [];
    const half = Math.ceil(n / 2) + 2;
    for (let r = -1; r <= 1; r++) for (let q = -half; q <= half; q++) cells.push([q, r]);
    const R = 1;
    const at = ([q, r]) => [Math.sqrt(3) * (q + r / 2) * R, 1.5 * r * R];
    // ближе к центру — раньше; по горизонтали чуть дешевле, чтобы полоса росла вширь
    const d = (cell) => {
      const [x, y] = at(cell);
      return Math.hypot(x * 0.8, y * 1.25) + Math.atan2(y, x) * 0.001;
    };
    return cells.sort((a, b) => d(a) - d(b)).slice(0, n);
  }
  const hexPts = (cx, cy, R) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = ((60 * k - 90) * Math.PI) / 180;
      return `${f1(cx + R * Math.cos(a))},${f1(cy + R * Math.sin(a))}`;
    }).join(" ");

  // ---------- заставка: облако пыли на canvas — вырывается из точки и закрывает экран, потом воронка ----------
  function dustScene(layer, assets, vw, vh) {
    const cv = document.createElement("canvas");
    cv.className = "ms-dust-cv";
    const S = 0.5; // пыль мягкая, полного разрешения не нужно
    const w = Math.ceil(vw * S);
    const h = Math.ceil(vh * S);
    cv.width = w;
    cv.height = h;
    layer.append(cv);
    const g = cv.getContext("2d");

    // лист пыли: серый грунт, клочья пыли, мягкая виньетка. Квадрат шире диагонали экрана — воронка его крутит,
    // и края листа не должны показываться
    const D = Math.ceil(Math.hypot(w, h) * 1.3);
    const sx = (w - D) / 2;
    const sy = (h - D) / 2;
    const sheet = document.createElement("canvas");
    sheet.width = D;
    sheet.height = D;
    const sg = sheet.getContext("2d");
    const paintSheet = () => {
      const grd = sg.createRadialGradient(D / 2, D / 2, 0, D / 2, D / 2, D * 0.5);
      grd.addColorStop(0, "#c9ccd3");
      grd.addColorStop(1, "#8e939d");
      sg.fillStyle = grd;
      sg.fillRect(0, 0, D, D);
      const reg = imgOf(assets + "regolith.webp");
      const dust = imgOf(assets + "dust.webp");
      if (reg.complete && reg.naturalWidth) {
        sg.globalAlpha = 0.5;
        sg.globalCompositeOperation = "multiply";
        sg.fillStyle = sg.createPattern(reg, "repeat");
        sg.save();
        sg.scale(0.55, 0.55);
        sg.fillRect(0, 0, D / 0.55, D / 0.55);
        sg.restore();
      }
      if (dust.complete && dust.naturalWidth) {
        // пыль — мягкой взвесью, а не гравием
        sg.globalCompositeOperation = "source-over";
        sg.globalAlpha = 0.38;
        sg.filter = "blur(1.5px)";
        sg.fillStyle = sg.createPattern(dust, "repeat");
        sg.save();
        sg.scale(0.9, 0.9);
        sg.fillRect(0, 0, D / 0.9, D / 0.9);
        sg.restore();
        sg.filter = "none";
      }
      // объём облака: крупные светлые и тёмные клубы
      for (let i = 0; i < 14; i++) {
        const x = rnd(i, 21) * D;
        const y = rnd(i, 22) * D;
        const r = (0.14 + rnd(i, 23) * 0.24) * D;
        const light = i % 3 !== 0;
        const cg = sg.createRadialGradient(x, y, 0, x, y, r);
        cg.addColorStop(0, light ? "rgba(236,238,242,0.32)" : "rgba(96,101,112,0.26)");
        cg.addColorStop(1, "rgba(0,0,0,0)");
        sg.fillStyle = cg;
        sg.globalAlpha = 1;
        sg.fillRect(0, 0, D, D);
      }
      sg.globalAlpha = 1;
      sg.globalCompositeOperation = "source-over";
    };
    paintSheet();

    // маска облака — маленький canvas: при растяжении край выходит мягким сам
    const mw = Math.ceil(w / 4);
    const mh = Math.ceil(h / 4);
    const mask = document.createElement("canvas");
    mask.width = mw;
    mask.height = mh;
    const mg = mask.getContext("2d");

    // пылинки — мягкие серые кружки
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const pg = sprite.getContext("2d");
    const sgr = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
    sgr.addColorStop(0, "rgba(178,182,190,0.75)");
    sgr.addColorStop(0.55, "rgba(150,154,163,0.4)");
    sgr.addColorStop(1, "rgba(150,154,163,0)");
    pg.fillStyle = sgr;
    pg.fillRect(0, 0, 64, 64);

    const st = { mode: "idle", t0: 0, dur: 1, ox: w / 2, oy: h / 2, onDone: null, parts: [], last: 0, raf: 0 };
    const maxR = (x, y) => Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) * 1.08;

    const drawPuff = (k, now) => {
      const R = maxR(st.ox, st.oy) * easeOut(k);
      mg.clearRect(0, 0, mw, mh);
      const cx = st.ox / 4;
      const cy = st.oy / 4;
      const r = R / 4;
      const grd = mg.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, r));
      grd.addColorStop(0, "#000");
      grd.addColorStop(0.72, "#000");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      mg.fillStyle = grd;
      mg.beginPath();
      mg.arc(cx, cy, Math.max(1, r), 0, Math.PI * 2);
      mg.fill();
      // клубы по краю облака
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2 + Math.sin(now * 0.0013 + i) * 0.15;
        const rr = r * (0.2 + rnd(i, 1) * 0.16);
        const d = r * (0.78 + rnd(i, 2) * 0.08);
        const px = cx + Math.cos(a) * d;
        const py = cy + Math.sin(a) * d;
        const pgr = mg.createRadialGradient(px, py, 0, px, py, Math.max(1, rr));
        pgr.addColorStop(0, "rgba(0,0,0,0.95)");
        pgr.addColorStop(1, "rgba(0,0,0,0)");
        mg.fillStyle = pgr;
        mg.beginPath();
        mg.arc(px, py, Math.max(1, rr), 0, Math.PI * 2);
        mg.fill();
      }
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, w, h);
      g.drawImage(sheet, sx, sy);
      g.globalCompositeOperation = "destination-in";
      g.drawImage(mask, 0, 0, w, h);
      g.globalCompositeOperation = "source-over";
      // впереди края — выброшенные пылинки
      if (st.mode === "puff" && Math.random() < 0.9) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 60 + Math.random() * 160;
          st.parts.push({ x: st.ox + Math.cos(a) * R * 0.85, y: st.oy + Math.sin(a) * R * 0.85, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, s: 8 + Math.random() * 16, life: 0, max: 0.9 + Math.random() * 0.8 });
        }
      }
    };

    // воронка: пыль закручивается и стягивается к центру, как в пылесос — края экрана освобождаются первыми, последняя
    // пыль исчезает в середине. Каждое кольцо дотягивается до соседнего, чтобы между ними не было просветов
    const RINGS = 56;
    const ringP = (i, k) => {
      const d = (1 - i / RINGS) * 0.4;
      const q = clamp((k - d) / 0.6, 0, 1);
      return q * q * (3 - 2 * q);
    };
    const drawVortex = (k) => {
      const cx = st.ox;
      const cy = st.oy;
      const R = maxR(cx, cy);
      g.clearRect(0, 0, w, h);
      let rOut = 0;
      for (let i = RINGS - 1; i >= 0; i--) {
        const p = ringP(i, k);
        if (p >= 1) continue;
        const s = 1 - p;
        const sNext = i < RINGS - 1 ? 1 - ringP(i + 1, k) : s;
        const r0 = (i / RINGS) * R;
        const r1 = ((i + 1) / RINGS) * R * Math.max(1, sNext / Math.max(s, 0.001)) + 1.5;
        const th = Math.pow(k, 1.25) * (2.2 + (1 - i / RINGS) * 3.2) + p * 1.5;
        g.save();
        g.globalAlpha = p < 0.72 ? 1 : 1 - (p - 0.72) / 0.28;
        g.translate(cx, cy);
        g.rotate(th);
        g.scale(s, s);
        g.beginPath();
        g.arc(0, 0, r1, 0, Math.PI * 2);
        g.arc(0, 0, Math.max(0, r0 - 0.5), 0, Math.PI * 2, true);
        g.clip();
        g.drawImage(sheet, sx - cx, sy - cy);
        g.restore();
        rOut = Math.max(rOut, ((i + 1) / RINGS) * R * s);
      }
      // край облака — мягкий и клочковатый, а не ровный круг
      if (rOut > 0 && rOut < R * 0.98) {
        g.globalCompositeOperation = "destination-in";
        const eg = g.createRadialGradient(cx, cy, rOut * 0.55, cx, cy, rOut);
        eg.addColorStop(0, "#000");
        eg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = eg;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = "source-over";
        // клубы по краю, закрученные вместе с воронкой
        for (let n = 0; n < 22; n++) {
          const a = (n / 22) * Math.PI * 2 + k * 9 + Math.sin(n * 3.1) * 0.3;
          const d = rOut * (0.7 + rnd(n, 31) * 0.25);
          const pr = rOut * (0.12 + rnd(n, 32) * 0.12);
          g.globalAlpha = 0.55;
          g.drawImage(sprite, cx + Math.cos(a) * d - pr, cy + Math.sin(a) * d - pr, pr * 2, pr * 2);
        }
        g.globalAlpha = 1;
      }
      // пылинки по спирали в центр
      if (k < 0.8) {
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * Math.PI * 2;
          const rr = R * (0.35 + Math.random() * 0.6) * (1 - k);
          st.parts.push({ spiral: true, a, r: rr, s: 6 + Math.random() * 12, life: 0, max: 0.6 + Math.random() * 0.4 });
        }
      }
    };

    const drawParts = (dt) => {
      g.globalCompositeOperation = "source-over";
      for (const p of st.parts) {
        p.life += dt;
        const q = p.life / p.max;
        let x;
        let y;
        if (p.spiral) {
          p.a += dt * (3 + 260 / Math.max(20, p.r));
          p.r *= Math.pow(0.12, dt);
          x = st.ox + Math.cos(p.a) * p.r;
          y = st.oy + Math.sin(p.a) * p.r;
        } else {
          // низкая гравитация: тормозят и зависают, едва оседая
          p.vx *= Math.pow(0.12, dt);
          p.vy = p.vy * Math.pow(0.12, dt) + 6 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          x = p.x;
          y = p.y;
        }
        g.globalAlpha = Math.max(0, Math.min(1, q < 0.2 ? q / 0.2 : 1 - (q - 0.2) / 0.8)) * 0.85;
        g.drawImage(sprite, x - p.s, y - p.s, p.s * 2, p.s * 2);
      }
      g.globalAlpha = 1;
      st.parts = st.parts.filter((p) => p.life < p.max);
    };

    const tick = (now) => {
      st.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - (st.last || now)) / 1000);
      st.last = now;
      if (st.mode === "puff" || st.mode === "vortex") {
        const k = clamp((now - st.t0) / st.dur, 0, 1);
        if (st.mode === "puff") drawPuff(k, now);
        else drawVortex(k);
        drawParts(dt);
        if (k >= 1) {
          const done = st.onDone;
          st.onDone = null;
          if (st.mode === "puff") st.mode = "full";
          else st.mode = "idle";
          done?.();
        }
      } else if (st.mode === "full") {
        g.clearRect(0, 0, w, h);
        g.drawImage(sheet, sx, sy);
        drawParts(dt);
      }
    };
    st.raf = requestAnimationFrame(tick);

    layer.msDust = {
      puff(ox, oy, ms, onDone) {
        paintSheet();
        Object.assign(st, { mode: "puff", t0: performance.now(), dur: ms, ox: ox * S, oy: oy * S, onDone });
      },
      full() {
        paintSheet();
        st.mode = "full";
      },
      vortex(cx, cy, ms, onDone) {
        Object.assign(st, { mode: "vortex", t0: performance.now(), dur: ms, ox: cx * S, oy: cy * S, onDone });
      },
      stop() {
        cancelAnimationFrame(st.raf);
      },
    };
    return layer.msDust;
  }

  GameThemes.register("moon-sweepers", {
    // ---------- главная: стена станции, иллюминатор в лунной пыли, протёртые секторы по условиям ----------
    banner(b) {
      const A = b.assets;
      warm(["regolith.webp", "dust.webp", "swept.webp", "broom.webp", "earth.webp", "capsule.webp"].map((n) => A + n));
      warm([b.game.hero, b.game.logo]);
      for (const f of ['600 16px "Unbounded"', '16px "Rubik"']) document.fonts?.load(f).catch(() => {});
      const { done, total } = b.progress;
      const n = Math.max(total, 1);
      const cells = hexCells(n);
      const R = 27 * Math.min(1, Math.sqrt(16 / n));
      const pos = cells.map(([q, r]) => [R * Math.sqrt(3) * (q + r / 2), R * 1.5 * r]);
      const holes = pos.slice(0, done).map(([x, y]) => `<polygon points="${hexPts(x, y, R - 1.6)}"/>`).join("");
      const rims = pos
        .map(([x, y], i) => `<polygon class="${i < done ? "on" : ""}" style="--i:${i}" points="${hexPts(x, y, R - 1.6)}"/>`)
        .join("");
      const motes = Array.from({ length: 16 }, (_, i) => `<i style="--x:${f1(6 + rnd(i, 1) * 88)}%;--y:${f1(50 + rnd(i, 2) * 45)}%;--s:${f1(2 + rnd(i, 3) * 4)}px;--d:${Math.round(rnd(i, 4) * 900)}ms;--t:${(2.2 + rnd(i, 5) * 1.8).toFixed(2)}s;--dx:${Math.round((rnd(i, 6) - 0.5) * 60)}px"></i>`).join("");
      b.el.innerHTML = `
        <span class="ms-ban">
          <span class="ms-ban-wall" aria-hidden="true">
            <i class="ms-ban-pipe"></i>
            <span class="ms-ban-window">
              <span class="ms-ban-glass">
                ${b.art.hero('class="ms-ban-art" alt=""')}
                <svg class="ms-ban-dust" aria-hidden="true">
                  <defs>
                    <pattern id="ms-ban-dpat" patternUnits="userSpaceOnUse" width="190" height="190"><image href="${A}dust.webp" width="190" height="190"/></pattern>
                    <linearGradient id="ms-ban-fall" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stop-color="#fff" stop-opacity="0.24"/>
                      <stop offset="0.42" stop-color="#fff" stop-opacity="0.62"/>
                      <stop offset="1" stop-color="#fff" stop-opacity="1"/>
                    </linearGradient>
                    <mask id="ms-ban-holes" maskUnits="userSpaceOnUse" x="-50%" y="-50%" width="200%" height="200%">
                      <rect x="-50%" y="-50%" width="200%" height="200%" fill="url(#ms-ban-fall)"/>
                      <rect class="ms-ban-wipe" x="0" y="62%" width="100%" height="30%" rx="14" fill="#000"/>
                      <g class="ms-ban-cluster">${holes}</g>
                    </mask>
                  </defs>
                  <g mask="url(#ms-ban-holes)">
                    <rect class="haze" width="100%" height="100%"/>
                    <rect class="flakes" width="100%" height="100%" fill="url(#ms-ban-dpat)"/>
                  </g>
                  <g class="ms-ban-cluster ms-ban-rims">${rims}</g>
                </svg>
                <img class="ms-ban-broom" src="${A}broom.webp" alt="">
                <span class="ms-ban-motes">${motes}</span>
                <i class="ms-ban-glare"></i>
              </span>
            </span>
            <span class="ms-ban-plaque"><i class="bolt"></i><i class="bolt"></i><span class="ms-ban-logo">${logoHtml(b.game, b.esc, "ms-ban-logo-img")}</span></span>
            ${total ? `<span class="ms-ban-lcd"><span class="num"><b>${done}</b><i>/${total}</i></span></span>` : ""}
          </span>
          <span class="ms-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>`;
    },

    // ---------- главная: при наведении — космос, лунные холмы, Земля, старты контейнеров с пылью ----------
    stage(s) {
      const A = s.assets;
      // гребень холмов, как на скриншотах игры: широкие пологие горбы
      const ridge = (seed, base, amp) => {
        let d = `M0 200 L0 ${f1(base + rnd(seed, 0) * amp * 0.4)}`;
        for (let x = 0; x <= 1000; x += 40) {
          const y = base - amp * (0.5 + 0.5 * Math.sin(x * 0.0062 + seed) * Math.sin(x * 0.0021 + seed * 2)) + rnd(seed + x, 1) * 6;
          d += ` L${x} ${f1(y)}`;
        }
        return d + " L1000 200 Z";
      };
      const stars = Array.from({ length: 90 }, (_, i) => `<i style="--x:${f1(rnd(i, 1) * 100)}%;--y:${f1(rnd(i, 2) * 78)}%;--s:${f1(1 + rnd(i, 3) * 2.2)}px;--o:${(0.35 + rnd(i, 4) * 0.65).toFixed(2)};--t:${(2 + rnd(i, 5) * 3).toFixed(2)}s;--d:${(-rnd(i, 6) * 4).toFixed(2)}s"></i>`).join("");
      const caps = [
        ["var(--bcx, 50%)", "var(--bcy, 40%)", 0],
        ["7vw", "86vh", -4],
        ["93vw", "90vh", 5],
        ["14vw", "96vh", 3],
        ["86vw", "84vh", -3],
      ]
        .map(([x, y, dx], i) => `<span class="ms-st-cap" style="--i:${i};--x0:${x};--y0:${y};--dx:${dx}vw"><img src="${A}capsule.webp" alt=""></span>`)
        .join("");
      s.el.innerHTML = `
        <div class="ms-st" aria-hidden="true">
          <i class="ms-st-space"></i>
          <div class="ms-st-stars">${stars}</div>
          <img class="ms-st-earth" src="${A}earth.webp" alt="">
          <svg class="ms-st-ridge" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="ms-st-reg" patternUnits="userSpaceOnUse" width="60" height="60"><image href="${A}regolith.webp" width="60" height="60"/></pattern><linearGradient id="ms-st-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c9ccd3"/><stop offset="1" stop-color="#5d626c"/></linearGradient></defs><path class="far" d="${ridge(7, 70, 40)}"/><path class="near" d="${ridge(3, 110, 55)}" fill="url(#ms-st-shade)"/><path class="tex" d="${ridge(3, 110, 55)}" fill="url(#ms-st-reg)"/></svg>
          ${caps}
          <i class="ms-st-vig"></i>
        </div>`;
    },

    // ---------- главная: облако пыли вырывается из баннера и заволакивает экран ----------
    cover(t) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const r = document.querySelector(`.gbanner.picked[data-game="${ID}"]`)?.getBoundingClientRect();
      const ox = r && r.width ? r.left + r.width * 0.45 : vw / 2;
      const oy = r && r.width ? r.top + r.height * 0.5 : vh / 2;
      const layer = t.layer("ms-dust");
      const dust = dustScene(layer, t.assets, vw, vh);
      const title = t.layer("ms-dust-title");
      title.innerHTML = logoHtml(t.game, t.esc, "ms-dust-logo");
      warm(["swept.webp", "regolith.webp", "broom.webp"].map((n) => t.assets + n));
      fetch(`data/conditions/${ID}.json`)
        .then((res) => (res.ok ? res.json() : null))
        .then((c) => warm((c?.groups ?? []).flatMap((gr) => gr.goals ?? []).slice(0, 6).map((g) => g.image)))
        .catch(() => {});
      t.data.seen = seenBefore();
      return decoded([...title.querySelectorAll("img")], 120).then(
        () =>
          new Promise((resolve) => {
            t.data.started = performance.now();
            dust.puff(ox, oy, PUFF_MS, () => {});
            setTimeout(() => title.classList.add("in"), Math.round(PUFF_MS * 0.7));
            setTimeout(resolve, PUFF_MS + BUILD_LAG);
          }),
      );
    },

    // ---------- страница игры — участки работ на лунном грунте ----------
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

      root.classList.add("ms");
      root.innerHTML = pageHtml();
      const site = root.querySelector(".ms-site");
      const patches = [...root.querySelectorAll(".ms-patch")];

      layout();
      pictures();
      const globe = globeScene();
      const field = motion && ctx.finePointer ? dustField() : null;
      if (total) {
        sweepIn();
        // картинки декодировать, пока экран закрыт: иначе на прокрутке они проявляются с запозданием
        later(() => root.querySelectorAll(".ms-screen img, .ms-gal img").forEach((im) => im.decode?.().catch(() => {})), 300);
      }
      if (motion) {
        ctx.loop((now, dt) => {
          globe?.draw(now);
          field?.step(dt);
        });
      } else globe?.draw(0);
      intro();

      return () => root.classList.remove("ms");

      // ---------- разметка ----------
      function pageHtml() {
        const nb = ctx.neighbors ?? {};
        return `
          <div class="ms-page">
            <canvas class="ms-field" aria-hidden="true"></canvas>
            <header class="ms-head">
              <a class="ms-back" href="#/"><span>К списку игр</span></a>
              <h1 class="ms-logo">${logoHtml(game, esc, "ms-logo-img", esc(game.title))}</h1>
              ${
                total
                  ? `<div class="ms-console" role="img" aria-label="Выполнено ${done} из ${total} условий закрытия">
                      <div class="ms-holo"><i class="ms-holo-beam" aria-hidden="true"></i><canvas class="ms-globe" aria-hidden="true"></canvas></div>
                      <div class="ms-desk" aria-hidden="true">
                        <div class="ms-lcd"><span class="num"><b>${done}</b><i>/${total}</i></span><span class="cap">условий закрытия</span></div>
                      </div>
                    </div>`
                  : ""
              }
            </header>
            ${total ? `<main class="ms-site" aria-label="Условия закрытия">${items.map((g, i) => patchHtml(g, i)).join("")}</main>` : `<main class="ms-site ms-empty"><p>Условия закрытия для этой игры ещё не заданы.</p></main>`}
            <nav class="ms-nav" aria-label="Другие игры">
              ${nb.prev ? `<a class="ms-sign prev" href="${esc(nb.prev.href)}"><span>${esc(nb.prev.title)}</span></a>` : ""}
              <a class="ms-sign home" href="#/"><span>К списку игр</span></a>
              ${nb.next ? `<a class="ms-sign next" href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span></a>` : ""}
            </nav>
          </div>`;
      }

      function patchHtml(g, i) {
        const img = ctx.safeUrl(g.image);
        const icon = /\/community_assets\//.test(img);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const cap = esc(g.title);
        const lists = (g.checklist ?? [])
          .filter((c) => (c.items ?? []).length)
          .map((c) => {
            const on = c.items.filter((it) => it.done).length;
            return `<div class="ms-list">
              <p class="ms-list-label">${c.label ? `${esc(c.label)} ` : ""}<b>${on}/${c.items.length}</b></p>
              <ul>${c.items.map((it) => `<li class="${it.done ? "on" : ""}"><i aria-hidden="true"></i>${esc(it.title)}</li>`).join("")}</ul>
            </div>`;
          })
          .join("");
        const wide = (g.checklist ?? []).some((c) => (c.items ?? []).length > 6);
        return `
          <section class="ms-patch ${g.done ? "done" : "todo"} ${icon ? "icon" : "shot"} ${wide ? "wide" : ""}" style="--r:${((rnd(i, 1) - 0.5) * 3.4).toFixed(2)}deg;--bx:${Math.round(rnd(i, 2) * 400)}px;--by:${Math.round(rnd(i, 3) * 400)}px;--shape:${[4, 5, 6, 7, 8, 9, 10, 11].map((k) => Math.round(18 + Math.pow(rnd(i, k), 0.7) * 120) + "px").join(" ").replace(/^((?:\S+ ){3}\S+) /, "$1 / ")}" aria-label="№${esc(g.n)}${g.done ? ", выполнено" : ", не выполнено"}" data-gallery>
            <div class="ms-ground" aria-hidden="true"><i class="ms-cover-dust"></i></div>
            ${g.done ? `<img class="ms-sweeper" src="${assets}broom.webp" alt="" aria-hidden="true">` : ""}
            <div class="ms-body">
              ${img ? `<figure class="ms-screen"><img src="${esc(img)}" alt="" decoding="async" data-zoom data-caption="${cap}"></figure>` : ""}
              <div class="ms-info">
                <p class="ms-tag"><span class="ms-hex">${esc(g.n)}</span>${g.done ? `<span class="ms-clean" aria-hidden="true"></span>` : ""}</p>
                <h2 class="ms-title">${cap}</h2>
                ${g.note ? `<blockquote class="ms-note">${esc(g.note)}</blockquote>` : ""}
                ${g.details ? `<p class="ms-details">${esc(g.details)}</p>` : ""}
                ${lists}
                ${gallery.length ? `<div class="ms-gal">${gallery.map((u) => `<img class="${/\/community_assets\//.test(u) ? "ico" : ""}" src="${esc(u)}" alt="" decoding="async" data-zoom data-caption="${cap}">`).join("")}</div>` : ""}
                ${link ? `<a class="ms-link" href="${esc(link)}" target="_blank" rel="noopener">Подробнее&nbsp;↗</a>` : ""}
              </div>
            </div>
          </section>`;
      }

      // ---------- участки — рядами разной ширины; на телефоне по одному ----------
      function layout() {
        if (!site || !patches.length) return;
        let mode = "";
        const place = () => {
          const next = site.clientWidth >= 820 ? "wide" : "narrow";
          if (next === mode) return;
          mode = next;
          let k = 0;
          let row = [];
          const rows = [];
          for (const p of patches) {
            if (mode === "narrow" || p.classList.contains("wide")) {
              if (row.length) rows.push(row);
              rows.push([p]);
              row = [];
              continue;
            }
            row.push(p);
            if (row.length === 2) {
              rows.push(row);
              row = [];
            }
          }
          if (row.length) rows.push(row);
          rows.forEach((r) => {
            const first = k++ % 2 === 0;
            r.forEach((p, j) => {
              const span = r.length === 1 ? 12 : (j === 0) === first ? 7 : 5;
              p.style.gridColumn = `span ${span}`;
            });
          });
        };
        place();
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(place);
          ro.observe(site);
          ctx.onCleanup(() => ro.disconnect());
        }
      }

      // почти квадратные картинки (карты, значки) — в квадратном экране
      function pictures() {
        root.querySelectorAll(".ms-patch.shot .ms-screen img").forEach((im) => {
          const mark = () => im.naturalWidth && im.closest(".ms-patch").classList.toggle("sq", im.naturalWidth / im.naturalHeight < 1.25);
          if (im.complete) mark();
          else ctx.listen(im, "load", mark);
        });
      }

      // ---------- голограмма Луны: проволочный шар, выметенные секторы — оранжевые ----------
      function globeScene() {
        const cv = root.querySelector(".ms-globe");
        if (!cv) return null;
        const g = cv.getContext("2d");
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        let size = 0;
        const fit = () => {
          size = cv.clientWidth;
          cv.width = cv.height = Math.round(size * dpr);
        };
        fit();
        ctx.listen(window, "resize", fit);
        // секторы — точки по сфере (спираль Фибоначчи); выметенные — ближайшие к стартовой точке
        const M = 420;
        const pts = Array.from({ length: M }, (_, i) => {
          const y = 1 - ((i + 0.5) / M) * 2;
          const rr = Math.sqrt(1 - y * y);
          const a = i * 2.399963;
          return [Math.cos(a) * rr, y, Math.sin(a) * rr];
        });
        const seed = [0.35, -0.2, 0.92];
        const order = pts.map((p, i) => [p[0] * seed[0] + p[1] * seed[1] + p[2] * seed[2], i]).sort((a, b) => b[0] - a[0]);
        const clean = new Set(order.slice(0, Math.round((M * done) / Math.max(total, 1))).map((o) => o[1]));
        const tilt = 0.32;
        const proj = (x, y, z, rot) => {
          const c = Math.cos(rot);
          const s = Math.sin(rot);
          const x1 = x * c + z * s;
          const z1 = -x * s + z * c;
          const y2 = y * Math.cos(tilt) - z1 * Math.sin(tilt);
          const z2 = y * Math.sin(tilt) + z1 * Math.cos(tilt);
          return [x1, y2, z2];
        };
        return {
          draw(now) {
            if (!size) return;
            const W = cv.width;
            const R = W * 0.4;
            const cx = W / 2;
            const cy = W / 2;
            const rot = now * 0.00018 + window.scrollY * 0.002;
            g.clearRect(0, 0, W, W);
            // свечение шара
            const halo = g.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.25);
            halo.addColorStop(0, "rgba(111,195,255,0.18)");
            halo.addColorStop(1, "rgba(111,195,255,0)");
            g.fillStyle = halo;
            g.fillRect(0, 0, W, W);
            g.lineWidth = Math.max(1, W / 360);
            // параллели и меридианы
            const line = (fn, steps) => {
              let prev = null;
              for (let k = 0; k <= steps; k++) {
                const [x, y, z] = fn(k / steps);
                const front = z > 0;
                if (prev) {
                  g.strokeStyle = `rgba(150,215,255,${front && prev[2] > 0 ? 0.75 : 0.16})`;
                  g.beginPath();
                  g.moveTo(cx + prev[0] * R, cy + prev[1] * R);
                  g.lineTo(cx + x * R, cy + y * R);
                  g.stroke();
                }
                prev = [x, y, z];
              }
            };
            for (let lat = -75; lat <= 75; lat += 15) {
              const la = (lat * Math.PI) / 180;
              line((u) => proj(Math.cos(la) * Math.cos(u * Math.PI * 2), Math.sin(la), Math.cos(la) * Math.sin(u * Math.PI * 2), rot), 48);
            }
            for (let lon = 0; lon < 180; lon += 15) {
              const lo = (lon * Math.PI) / 180;
              line((u) => {
                const a = u * Math.PI * 2;
                return proj(Math.cos(a) * Math.cos(lo), Math.sin(a), Math.cos(a) * Math.sin(lo), rot);
              }, 48);
            }
            // секторы
            for (let i = 0; i < M; i++) {
              const [x, y, z] = proj(pts[i][0], pts[i][1], pts[i][2], rot);
              if (z < -0.05) continue;
              const px = cx + x * R;
              const py = cy + y * R;
              const k = 0.4 + z * 0.6;
              if (clean.has(i)) {
                const hr = W * 0.016 * (0.6 + z * 0.4);
                g.fillStyle = `rgba(255,140,40,${(0.55 + z * 0.45).toFixed(3)})`;
                g.beginPath();
                for (let j = 0; j < 6; j++) {
                  const a = (Math.PI / 3) * j + Math.PI / 6;
                  g[j ? "lineTo" : "moveTo"](px + Math.cos(a) * hr, py + Math.sin(a) * hr);
                }
                g.fill();
              } else {
                g.fillStyle = `rgba(170,225,255,${(0.25 * k).toFixed(3)})`;
                g.fillRect(px - W * 0.003, py - W * 0.003, W * 0.006, W * 0.006);
              }
            }
          },
        };
      }

      // ---------- грунт в пыли: курсор-швабра метёт её, пылинки в низкой гравитации ----------
      function dustField() {
        const page = root.querySelector(".ms-page");
        const cv = root.querySelector(".ms-field");
        const g = cv.getContext("2d");
        const S = 0.5;
        const dust = imgOf(assets + "dust.webp");
        const fill = () => {
          cv.width = Math.ceil(page.clientWidth * S);
          cv.height = Math.ceil(page.scrollHeight * S);
          g.clearRect(0, 0, cv.width, cv.height);
          if (!(dust.complete && dust.naturalWidth)) return;
          g.globalAlpha = 0.78;
          g.fillStyle = g.createPattern(dust, "repeat");
          g.save();
          g.scale(0.5, 0.5);
          g.fillRect(0, 0, cv.width * 2, cv.height * 2);
          g.restore();
          g.globalAlpha = 1;
        };
        dust.decode?.().then(fill).catch(() => {});
        fill();
        let rt = 0;
        const refill = () => {
          clearTimeout(rt);
          rt = setTimeout(fill, 120);
        };
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(refill);
          ro.observe(page);
          ctx.onCleanup(() => ro.disconnect());
        }
        ctx.onCleanup(() => clearTimeout(rt));

        // швабра вместо курсора
        const broom = ctx.layer("ms-broom");
        broom.innerHTML = `<img src="${assets}broom.webp" alt="">`;
        const motes = ctx.layer("ms-motes");
        const mc = document.createElement("canvas");
        motes.append(mc);
        const m = mc.getContext("2d");
        const size = () => {
          mc.width = window.innerWidth;
          mc.height = window.innerHeight;
        };
        size();
        ctx.listen(window, "resize", size);
        root.classList.add("ms-broomed");

        let last = null;
        let ang = 0;
        const parts = [];
        ctx.listen(page, "pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          broom.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(${ang.toFixed(1)}deg)`;
          broom.classList.add("on");
          const r = page.getBoundingClientRect();
          const x = (e.clientX - r.left) * S;
          const y = (e.clientY - r.top) * S;
          if (last) {
            const dx = x - last[0];
            const dy = y - last[1];
            const d = Math.hypot(dx, dy);
            if (d > 0.5) {
              ang = ang * 0.8 + (dx < 0 ? 12 : -12) * 0.2;
              // мазок швабры — широкая мягкая полоса поперёк движения
              g.save();
              g.globalCompositeOperation = "destination-out";
              const steps = Math.ceil(d / 3);
              for (let k = 0; k <= steps; k++) {
                const px = last[0] + (dx * k) / steps;
                const py = last[1] + (dy * k) / steps;
                const grd = g.createRadialGradient(px, py, 0, px, py, 26);
                grd.addColorStop(0, "rgba(0,0,0,0.5)");
                grd.addColorStop(1, "rgba(0,0,0,0)");
                g.fillStyle = grd;
                g.beginPath();
                g.ellipse(px, py, 30, 18, 0, 0, Math.PI * 2);
                g.fill();
              }
              g.restore();
              if (Math.random() < Math.min(1, d / 6) && parts.length < 160) {
                for (let k = 0; k < 2; k++) parts.push({ x: e.clientX + (Math.random() - 0.5) * 30, y: e.clientY + 10, vx: dx * 4 + (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 50, s: 1.5 + Math.random() * 3, life: 0, max: 1.4 + Math.random() * 1.4 });
              }
            }
          }
          last = [x, y];
        });
        ctx.listen(page, "pointerover", (e) => broom.classList.toggle("over", !!e.target.closest?.("a, img[data-zoom], button")));
        ctx.listen(page, "pointerleave", () => {
          last = null;
          broom.classList.remove("on");
        });
        ctx.onCleanup(() => root.classList.remove("ms-broomed"));

        return {
          step(dt) {
            const s = Math.min(dt, 50) / 1000;
            m.clearRect(0, 0, mc.width, mc.height);
            for (const p of parts) {
              p.life += s;
              p.vx *= Math.pow(0.3, s);
              p.vy += 14 * s; // лунная гравитация: пылинки висят долго
              p.x += p.vx * s;
              p.y += p.vy * s;
              const q = p.life / p.max;
              m.globalAlpha = Math.max(0, q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85) * 0.7;
              m.fillStyle = "#9da2ab";
              m.beginPath();
              m.arc(p.x, p.y, p.s, 0, Math.PI * 2);
              m.fill();
            }
            m.globalAlpha = 1;
            for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life >= parts[i].max) parts.splice(i, 1);
          },
        };
      }

      // ---------- выполненный участок, впервые показавшись, выметает швабра ----------
      function sweepIn() {
        const doneP = patches.filter((p) => p.classList.contains("done"));
        if (!motion || !("IntersectionObserver" in window)) {
          doneP.forEach((p) => p.classList.add("swept"));
          return;
        }
        root.classList.add("ms-anim");
        const io = new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              if (!e.isIntersecting) continue;
              io.unobserve(e.target);
              e.target.classList.add("swept");
            }
          },
          { threshold: 0.35 },
        );
        later(() => doneP.forEach((p) => io.observe(p)), ctx.handoff ? 1300 : 1500);
        ctx.onCleanup(() => io.disconnect());
      }

      // ---------- вход: пыль закручивается воронкой и её всасывает ----------
      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("ms-dust"));
        const handedTitle = ctx.handoff?.layers.find((l) => l.classList.contains("ms-dust-title"));
        if (!motion) {
          handed?.msDust?.stop();
          handed?.remove();
          handedTitle?.remove();
          return;
        }
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let layer = handed;
        let title = handedTitle;
        let hold;
        if (layer?.msDust && title) {
          const since = performance.now() - (ctx.handoff.data.started ?? performance.now());
          hold = Math.max(HOLD.handoff, PUFF_MS + (ctx.handoff.data.seen ? HOLD.repeat : HOLD.first) - since);
          layer.msDust.full();
          title.classList.add("in");
        } else {
          // прямой заход: экран уже в пыли, название проступает, когда страница соберётся
          layer?.msDust?.stop();
          layer?.remove();
          title?.remove();
          layer = ctx.layer("ms-dust");
          dustScene(layer, assets, vw, vh).full();
          title = ctx.layer("ms-dust-title");
          title.innerHTML = logoHtml(game, esc, "ms-dust-logo");
          const T = title;
          decoded([...T.querySelectorAll("img")], 350).then(() => later(() => T.classList.add("in"), BUILD_LAG));
          hold = BUILD_LAG + (seenBefore() ? HOLD.repeat : HOLD.direct);
        }
        const L = layer;
        const T = title;
        root.classList.add("ms-intro");
        let opened = false;
        const open = () => {
          if (opened) return;
          opened = true;
          later(() => root.classList.remove("ms-intro"), 820);
          T.classList.add("out");
          const holo = root.querySelector(".ms-holo")?.getBoundingClientRect();
          const inView = holo && holo.width && holo.bottom > 0 && holo.top < vh;
          const vx = inView ? holo.left + holo.width / 2 : vw / 2;
          const vy = inView ? holo.top + holo.height / 2 : vh * 0.46;
          L.msDust.vortex(vx, vy, VORTEX_MS, () => {
            L.msDust.stop();
            L.remove();
          });
          if (inView) later(() => root.querySelector(".ms-console")?.classList.add("charged"), Math.round(VORTEX_MS * 0.82));
          later(() => T.remove(), 900);
          later(() => {
            L.msDust?.stop();
            L.isConnected && L.remove();
          }, VORTEX_MS + 600);
        };
        later(open, hold);
        ctx.onCleanup(() => {
          L.msDust?.stop();
          L.remove();
          T.remove();
          root.classList.remove("ms-intro");
        });
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
