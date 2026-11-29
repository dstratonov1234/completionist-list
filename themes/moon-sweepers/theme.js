// Moon Sweepers — Модульная лунная станция: панорамный купол с консолью горизонта и извилистый лунный полигон.
//  · баннер на главной: 3-отсечная бело-оранжевая капсула NASA (фрезерованный логотип-отсек, чистый панорамный
//    иллюминатор с деликатным порогом пыли и тёплым бликом на ховере, правый пульт с LCD и 13 сотами,
//    синхронизированными с реальными выполненными целями);
//  · фон при наведении (stage): звёздный космос, голубая Земля, гекс-радар вокруг капсулы, лунный горизонт
//    с голубой секторной сеткой, едущий робот-пылесос и старты грузовых капсул;
//  · заставка (cover + handoff): плавная волна реголита с гекс-сеткой, логотип с импульсом, затем крупная
//    оранжевая швабра чисто сметает пыль по диагонали (полностью исчезая до открытия кадра);
//  · страница: полноширинный смотровой купол с ярким hero.jpg (без коробки и наложений), встроенная в горизонт
//    единая консоль (силос пыли + пьедестал голографической Луны + LCD и кликабельная 13-гексовая карта) и
//    асимметричный лунный полигон с извилистым конвейером (обходящим SEC-11 сбоку!) и роботами-пылесосами на грунте.
(() => {
  "use strict";

  const ID = "moon-sweepers";
  const PUFF_MS = 600;
  const BUILD_LAG = 260;
  const SWEEP_MS = 1040;
  const HOLD = { direct: 600, repeat: 300, handoff: 240, first: 440 };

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

  const rnd = (i, k) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const f1 = (v) => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);
  const easeInOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  function decoded(imgs, ms) {
    return Promise.race([
      Promise.all(imgs.map((im) => im.decode?.().catch(() => {}))),
      new Promise((r) => setTimeout(r, ms)),
    ]);
  }

  const logoHtml = (game, esc, cls, alt = "") =>
    game.logo
      ? `<img class="${cls}" src="${esc(game.logo)}" alt="${alt}">`
      : `<span class="${cls} ms-title-txt">${esc(game.title)}</span>`;

  const hexPts = (cx, cy, R) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = ((60 * k - 90) * Math.PI) / 180;
      return `${f1(cx + R * Math.cos(a))},${f1(cy + R * Math.sin(a))}`;
    }).join(" ");

  // ---------- аккуратная сотовая панель из N гексов (баннер или интерактивная карта пульта страницы) ----------
  function hexStripSvg(done, total, cls, items = null, esc = null) {
    const n = items ? items.length : Math.max(total, 0);
    if (!n) return "";
    const rows = n > 7 ? 2 : 1;
    const topCount = rows === 2 ? Math.ceil(n / 2) : n;
    const botCount = n - topCount;
    const R = n > 20 ? 7.5 : n > 14 ? 8.8 : 10;
    const dx = Math.sqrt(3) * R + 2.4;
    const dy = 1.5 * R + 2.2;
    const padX = R + 4;
    const padY = R + 4;
    const w = padX * 2 + Math.max(0, topCount - 1) * dx;
    const h = padY * 2 + (rows - 1) * dy;
    const firstTodo = items ? items.findIndex((g) => !g.done) : done;
    const cells = [];
    for (let i = 0; i < n; i++) {
      const isTop = i < topCount;
      const col = isTop ? i : i - topCount;
      const rowLen = isTop ? topCount : botCount;
      const rowOffset = ((topCount - rowLen) * dx) / 2;
      const cx = padX + rowOffset + col * dx;
      const cy = padY + (isTop ? 0 : dy);
      if (items && esc) {
        const g = items[i];
        const state = g.done ? "on" : "";
        const label = esc(`Сектор ${g.n}: ${g.title}`);
        cells.push(
          `<g class="ms-hex-jump" role="button" tabindex="0" data-jump="ms-sec-${g.n}" aria-label="${label}"><title>${label}</title><polygon class="${state}" style="--i:${i}" points="${hexPts(cx, cy, R - 1)}"/></g>`,
        );
      } else {
        const isDone = items ? !!items[i].done : i < done;
        const state = isDone ? "on" : i === firstTodo ? "next" : "";
        cells.push(`<polygon class="${state}" style="--i:${i}" points="${hexPts(cx, cy, R - 1)}"/>`);
      }
    }
    return `<svg class="${cls}" viewBox="0 0 ${f1(w)} ${f1(h)}" ${items && esc ? 'role="group" aria-label="Карта секторов"' : 'aria-hidden="true"'}>${cells.join("")}</svg>`;
  }

  // ---------- плавный скруглённый путь для извилистого конвейера ----------
  function roundedPolyline(pts, radius = 28) {
    if (pts.length < 2) return "";
    let d = `M ${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[i + 1];
      const d1 = Math.hypot(x1 - x0, y1 - y0);
      const d2 = Math.hypot(x2 - x1, y2 - y1);
      if (d1 < 1 || d2 < 1) continue;
      const r = Math.min(radius, d1 * 0.45, d2 * 0.45);
      const ax = x1 - ((x1 - x0) / d1) * r;
      const ay = y1 - ((y1 - y0) / d1) * r;
      const bx = x1 + ((x2 - x1) / d2) * r;
      const by = y1 + ((y2 - y1) / d2) * r;
      d += ` L ${f1(ax)} ${f1(ay)} Q ${f1(x1)} ${f1(y1)} ${f1(bx)} ${f1(by)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${f1(last[0])} ${f1(last[1])}`;
    return d;
  }

  // ---------- заставка: волна реголита с гекс-сеткой → логотип с импульсом → чистое сметание шваброй ----------
  function sweepScene(layer, assets, vw, vh) {
    const cv = document.createElement("canvas");
    cv.className = "ms-dust-cv";
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.ceil(vw * dpr);
    const h = Math.ceil(vh * dpr);
    cv.width = w;
    cv.height = h;
    layer.append(cv);
    const g = cv.getContext("2d");

    const sheet = document.createElement("canvas");
    sheet.width = w;
    sheet.height = h;
    const sg = sheet.getContext("2d");

    const paintSheet = () => {
      const grd = sg.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.6);
      grd.addColorStop(0, "#cfd4de");
      grd.addColorStop(0.65, "#9ea5b3");
      grd.addColorStop(1, "#798294");
      sg.fillStyle = grd;
      sg.fillRect(0, 0, w, h);

      const reg = imgOf(assets + "regolith.webp");
      const dust = imgOf(assets + "dust.webp");
      if (reg.complete && reg.naturalWidth) {
        sg.save();
        sg.globalAlpha = 0.52;
        sg.globalCompositeOperation = "multiply";
        sg.fillStyle = sg.createPattern(reg, "repeat");
        sg.scale(0.65 * dpr, 0.65 * dpr);
        sg.fillRect(0, 0, w / (0.65 * dpr), h / (0.65 * dpr));
        sg.restore();
      }
      if (dust.complete && dust.naturalWidth) {
        sg.save();
        sg.globalAlpha = 0.42;
        sg.fillStyle = sg.createPattern(dust, "repeat");
        sg.scale(0.85 * dpr, 0.85 * dpr);
        sg.fillRect(0, 0, w / (0.85 * dpr), h / (0.85 * dpr));
        sg.restore();
      }

      for (let i = 0; i < 12; i++) {
        const x = rnd(i, 21) * w;
        const y = rnd(i, 22) * h;
        const r = (0.16 + rnd(i, 23) * 0.24) * Math.max(w, h);
        const light = i % 3 !== 0;
        const cg = sg.createRadialGradient(x, y, 0, x, y, r);
        cg.addColorStop(0, light ? "rgba(242,245,250,0.28)" : "rgba(74,84,104,0.24)");
        cg.addColorStop(1, "rgba(0,0,0,0)");
        sg.fillStyle = cg;
        sg.fillRect(0, 0, w, h);
      }

      const hexR = 46 * dpr;
      const stepX = Math.sqrt(3) * hexR;
      const stepY = 1.5 * hexR;
      sg.save();
      sg.strokeStyle = "rgba(111, 195, 255, 0.22)";
      sg.lineWidth = 1.25 * dpr;
      sg.beginPath();
      for (let row = -1; row < h / stepY + 2; row++) {
        for (let col = -1; col < w / stepX + 2; col++) {
          const cx = col * stepX + (row % 2 ? stepX / 2 : 0);
          const cy = row * stepY;
          for (let k = 0; k < 6; k++) {
            const a = ((60 * k - 90) * Math.PI) / 180;
            const px = cx + hexR * Math.cos(a);
            const py = cy + hexR * Math.sin(a);
            if (k === 0) sg.moveTo(px, py);
            else sg.lineTo(px, py);
          }
          sg.closePath();
        }
      }
      sg.stroke();
      sg.restore();
    };
    paintSheet();

    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const pg = sprite.getContext("2d");
    const sgr = pg.createRadialGradient(32, 32, 0, 32, 32, 32);
    sgr.addColorStop(0, "rgba(232,236,244,0.85)");
    sgr.addColorStop(0.55, "rgba(176,184,198,0.45)");
    sgr.addColorStop(1, "rgba(176,184,198,0)");
    pg.fillStyle = sgr;
    pg.fillRect(0, 0, 64, 64);

    const sparkSprite = document.createElement("canvas");
    sparkSprite.width = sparkSprite.height = 32;
    const spg = sparkSprite.getContext("2d");
    const spgr = spg.createRadialGradient(16, 16, 0, 16, 16, 16);
    spgr.addColorStop(0, "rgba(255,205,135,0.95)");
    spgr.addColorStop(0.5, "rgba(240,122,26,0.5)");
    spgr.addColorStop(1, "rgba(240,122,26,0)");
    spg.fillStyle = spgr;
    spg.fillRect(0, 0, 32, 32);

    const mw = Math.ceil(w / 6);
    const mh = Math.ceil(h / 6);
    const mask = document.createElement("canvas");
    mask.width = mw;
    mask.height = mh;
    const mg = mask.getContext("2d");

    const st = {
      mode: "idle",
      t0: 0,
      dur: 1,
      ox: w / 2,
      oy: h / 2,
      onDone: null,
      parts: [],
      last: 0,
      raf: 0,
      holdStart: performance.now(),
    };

    const maxR = (x, y) =>
      Math.max(Math.hypot(x, y), Math.hypot(w - x, y), Math.hypot(x, h - y), Math.hypot(w - x, h - y)) * 1.12;

    const drawVisorBars = (alpha, progress = 1) => {
      if (alpha <= 0.01) return;
      const barH = Math.round(9 * dpr * progress);
      if (barH <= 0) return;
      g.save();
      g.globalAlpha = alpha;
      const drawBar = (y) => {
        g.fillStyle = "#162238";
        g.fillRect(0, y, w, barH);
        g.fillStyle = "#f07a1a";
        const stripe = 16 * dpr;
        for (let x = -barH * 2; x < w + stripe * 2; x += stripe * 2) {
          g.beginPath();
          g.moveTo(x, y + barH);
          g.lineTo(x + stripe, y + barH);
          g.lineTo(x + stripe + barH, y);
          g.lineTo(x + barH, y);
          g.closePath();
          g.fill();
        }
      };
      drawBar(0);
      drawBar(h - barH);
      g.restore();
    };

    const drawHoloPulse = (now, fade = 1) => {
      if (fade <= 0.01) return;
      const elapsed = (now - st.holdStart) * 0.001;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const baseR = Math.min(w, h) * 0.25;
      g.save();
      for (let ring = 0; ring < 2; ring++) {
        const phase = (elapsed * 0.85 + ring * 0.5) % 1;
        const r = baseR * (0.72 + phase * 1.05);
        const a = Math.sin(phase * Math.PI) * 0.68 * fade;
        g.strokeStyle = ring === 0 ? `rgba(26, 152, 238, ${a.toFixed(3)})` : `rgba(240, 122, 26, ${(a * 0.92).toFixed(3)})`;
        g.lineWidth = (3.2 - phase * 1.4) * dpr;
        g.shadowColor = ring === 0 ? "rgba(111, 195, 255, 0.65)" : "rgba(240, 122, 26, 0.65)";
        g.shadowBlur = 10 * dpr;
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = ((60 * k - 30) * Math.PI) / 180 + elapsed * (ring === 0 ? 0.18 : -0.14);
          const px = cx + Math.cos(ang) * r;
          const py = cy + Math.sin(ang) * r;
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.stroke();
      }
      g.restore();
    };

    const drawPuff = (k, now) => {
      const R = maxR(st.ox, st.oy) * easeOut(k);
      mg.clearRect(0, 0, mw, mh);
      const cx = st.ox / 6;
      const cy = st.oy / 6;
      const r = R / 6;
      const grd = mg.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, r));
      grd.addColorStop(0, "#000");
      grd.addColorStop(0.7, "#000");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      mg.fillStyle = grd;
      mg.beginPath();
      mg.arc(cx, cy, Math.max(1, r), 0, Math.PI * 2);
      mg.fill();

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2 + Math.sin(now * 0.0014 + i) * 0.18;
        const rr = r * (0.22 + rnd(i, 1) * 0.18);
        const d = r * (0.76 + rnd(i, 2) * 0.1);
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
      g.drawImage(sheet, 0, 0);
      g.globalCompositeOperation = "destination-in";
      g.drawImage(mask, 0, 0, w, h);
      g.globalCompositeOperation = "source-over";
      drawVisorBars(clamp((k - 0.35) / 0.55, 0, 0.92), clamp((k - 0.2) / 0.65, 0, 1));

      if (st.mode === "puff" && Math.random() < 0.9) {
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * Math.PI * 2;
          const sp = (90 + Math.random() * 200) * dpr;
          st.parts.push({
            x: st.ox + Math.cos(a) * R * 0.82,
            y: st.oy + Math.sin(a) * R * 0.82,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            s: (12 + Math.random() * 22) * dpr,
            life: 0,
            max: 0.75 + Math.random() * 0.65,
            spark: i === 0,
          });
        }
      }
    };

    // чистое диагональное сметание шваброй (одна чёткая рукоятка, мягкая пылевая кромка, 100% исчезновение к k=0.86!)
    const drawBroomSweep = (k, now) => {
      const p = easeInOut(k);
      g.clearRect(0, 0, w, h);

      const ang = -0.44;
      const nx = Math.cos(ang);
      const ny = Math.sin(ang);
      const tx = -ny;
      const ty = nx;

      const corners = [0, w * nx, h * ny, w * nx + h * ny];
      const dMin = Math.min(...corners) - 50 * dpr;
      const dMax = Math.max(...corners) + 70 * dpr;
      const dCur = dMin + (dMax - dMin) * p;

      const fx = w * 0.5 + (dCur - (w * 0.5 * nx + h * 0.5 * ny)) * nx;
      const fy = h * 0.5 + (dCur - (w * 0.5 * nx + h * 0.5 * ny)) * ny;

      if (p < 0.985) {
        const span = Math.hypot(w, h) * 1.4;
        g.save();
        g.beginPath();
        g.moveTo(fx - tx * span, fy - ty * span);
        g.lineTo(fx + tx * span, fy + ty * span);
        g.lineTo(fx + tx * span + nx * span, fy + ty * span + ny * span);
        g.lineTo(fx - tx * span + nx * span, fy - ty * span + ny * span);
        g.closePath();
        g.clip();
        g.drawImage(sheet, 0, 0);
        drawHoloPulse(now, Math.max(0, 1 - k * 2.4));
        drawVisorBars(Math.max(0, 0.92 * (1 - k * 1.5)), 1);
        g.restore();

        // мягкий пудровый край сметённой пыли (без жёсткой «серой балки» вдоль среза!)
        g.save();
        g.translate(fx, fy);
        g.rotate(ang);
        const edgeGrd = g.createLinearGradient(-16 * dpr, 0, 38 * dpr, 0);
        edgeGrd.addColorStop(0, "rgba(255,255,255,0)");
        edgeGrd.addColorStop(0.45, "rgba(240,122,26,0.16)");
        edgeGrd.addColorStop(0.65, "rgba(220,226,236,0.45)");
        edgeGrd.addColorStop(1, "rgba(180,188,200,0)");
        g.fillStyle = edgeGrd;
        g.fillRect(-16 * dpr, -span, 54 * dpr, span * 2);
        g.restore();
      }

      const broomImg = imgOf(assets + "broom.webp");
      // швабра полностью исчезает к k=0.86, синхронно с уходом шторки (0 зависающего следа на кадре #14!)
      if (broomImg.complete && broomImg.naturalWidth && k > 0.01 && k < 0.86) {
        const sway = Math.sin(k * Math.PI * 4) * 0.035;
        const bSize = Math.min(w, h) * 0.54;
        const slideAlong = (p - 0.5) * Math.min(w, h) * 0.14;
        const bx = fx + tx * slideAlong + nx * 6 * dpr;
        const by = fy + ty * slideAlong + ny * 6 * dpr;
        const alpha = k < 0.08 ? k / 0.08 : k > 0.72 ? (0.86 - k) / 0.14 : 1;
        g.save();
        g.globalAlpha = clamp(alpha, 0, 1);
        g.translate(bx, by);
        // естественный угол ~35° вниз-влево: чёткая одна рукоятка позади щетины!
        g.rotate(ang - 1.72 + sway);
        g.shadowColor = "rgba(8, 16, 36, 0.36)";
        g.shadowBlur = 14 * dpr;
        g.shadowOffsetY = 6 * dpr;
        g.drawImage(broomImg, -bSize * 0.38, -bSize * 0.88, bSize, bSize);
        g.restore();
      }

      if (k < 0.78) {
        for (let i = 0; i < 6; i++) {
          const along = (Math.random() - 0.5) * Math.hypot(w, h) * 0.85;
          const px = fx + tx * along + nx * (10 + Math.random() * 18) * dpr;
          const py = fy + ty * along + ny * (10 + Math.random() * 18) * dpr;
          if (px < -80 || px > w + 80 || py < -80 || py > h + 80) continue;
          const sp = (140 + Math.random() * 240) * dpr;
          const spread = (Math.random() - 0.5) * 1.1;
          st.parts.push({
            x: px,
            y: py,
            vx: (nx * Math.cos(spread) - ny * Math.sin(spread)) * sp,
            vy: (nx * Math.sin(spread) + ny * Math.cos(spread)) * sp,
            s: (i % 3 === 0 ? 9 + Math.random() * 12 : 16 + Math.random() * 26) * dpr,
            life: 0,
            max: 0.38 + Math.random() * 0.36,
            spark: i % 3 === 0,
          });
        }
      }
    };

    const drawParts = (dt) => {
      g.globalCompositeOperation = "source-over";
      for (const p of st.parts) {
        p.life += dt;
        const q = p.life / p.max;
        p.vx *= Math.pow(0.14, dt);
        p.vy = p.vy * Math.pow(0.14, dt) + 12 * dpr * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = Math.max(0, Math.min(1, q < 0.18 ? q / 0.18 : 1 - (q - 0.18) / 0.82));
        g.globalAlpha = a * (p.spark ? 0.92 : 0.78);
        g.drawImage(p.spark ? sparkSprite : sprite, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      }
      g.globalAlpha = 1;
      st.parts = st.parts.filter((p) => p.life < p.max);
    };

    const tick = (now) => {
      st.raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - (st.last || now)) / 1000);
      st.last = now;
      if (st.mode === "puff" || st.mode === "sweep") {
        const k = clamp((now - st.t0) / st.dur, 0, 1);
        if (st.mode === "puff") drawPuff(k, now);
        else drawBroomSweep(k, now);
        drawParts(dt);
        if (k >= 1) {
          const done = st.onDone;
          st.onDone = null;
          if (st.mode === "puff") {
            st.mode = "full";
            st.holdStart = now;
          } else {
            st.mode = "idle";
          }
          done?.();
        }
      } else if (st.mode === "full") {
        g.clearRect(0, 0, w, h);
        g.drawImage(sheet, 0, 0);
        drawHoloPulse(now, 1);
        drawVisorBars(0.92, 1);
        if (Math.random() < 0.35 && st.parts.length < 40) {
          st.parts.push({
            x: Math.random() * w,
            y: h * (0.2 + Math.random() * 0.7),
            vx: (Math.random() - 0.5) * 34 * dpr,
            vy: (-18 - Math.random() * 34) * dpr,
            s: (6 + Math.random() * 11) * dpr,
            life: 0,
            max: 1.2 + Math.random() * 0.8,
            spark: Math.random() < 0.35,
          });
        }
        drawParts(dt);
      }
    };
    st.raf = requestAnimationFrame(tick);

    layer.msDust = {
      puff(ox, oy, ms, onDone) {
        paintSheet();
        Object.assign(st, { mode: "puff", t0: performance.now(), dur: ms, ox: ox * dpr, oy: oy * dpr, onDone });
      },
      full() {
        paintSheet();
        st.mode = "full";
        st.holdStart = performance.now();
      },
      sweep(ms, onDone) {
        Object.assign(st, { mode: "sweep", t0: performance.now(), dur: ms, onDone });
      },
      stop() {
        cancelAnimationFrame(st.raf);
      },
    };
    return layer.msDust;
  }

  GameThemes.register("moon-sweepers", {
    // ---------- главная: 3-отсечная бело-оранжевая капсула NASA (с 1-в-1 синхронизацией гексов!) ----------
    banner(b) {
      const A = b.assets;
      warm(["regolith.webp", "dust.webp", "swept.webp", "broom.webp", "earth.webp", "capsule.webp", "roomba.webp"].map((n) => A + n));
      warm([b.game.hero, b.game.logo]);
      for (const f of ['600 16px "Unbounded"', '16px "Rubik"']) document.fonts?.load(f).catch(() => {});
      const { done, total } = b.progress;
      const motes = Array.from(
        { length: 16 },
        (_, i) =>
          `<i style="--x:${f1(14 + rnd(i, 1) * 72)}%;--y:${f1(66 + rnd(i, 2) * 28)}%;--s:${f1(2.5 + rnd(i, 3) * 3.8)}px;--d:${Math.round(rnd(i, 4) * 850)}ms;--t:${(2.0 + rnd(i, 5) * 1.4).toFixed(2)}s;--dx:${Math.round((rnd(i, 6) - 0.35) * 58)}px"></i>`,
      ).join("");

      b.el.innerHTML = `
        <span class="ms-ban">
          <span class="ms-ban-wall" aria-hidden="true">
            <i class="ms-ban-pipe"></i>
            <span class="ms-ban-shell">
              <span class="ms-ban-bay-left">
                <i class="ms-ban-bolt b1"></i>
                <i class="ms-ban-bolt b2"></i>
                <span class="ms-ban-logo">${logoHtml(b.game, b.esc, "ms-ban-logo-img")}</span>
              </span>
              <span class="ms-ban-viewport">
                ${b.art.hero('class="ms-ban-art" alt=""')}
                <i class="ms-ban-sill"></i>
                <i class="ms-ban-trail"></i>
                <i class="ms-ban-scan"></i>
                <span class="ms-ban-motes">${motes}</span>
                <i class="ms-ban-glare"></i>
              </span>
              <span class="ms-ban-bay-right">
                <span class="ms-ban-mob-logo">${logoHtml(b.game, b.esc, "ms-ban-mob-logo-img")}</span>
                ${total ? `<span class="ms-ban-lcd"><b>${done}</b><i>/${total}</i></span>` : ""}
                <span class="ms-ban-hex-wrap">${hexStripSvg(done, total, "ms-ban-hexes")}</span>
              </span>
            </span>
          </span>
          <span class="ms-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>`;

      // динамическая синхронизация гексов баннера с реальными закрытыми секторами (#1 и #5 вместо абстрактных #1 и #2!)
      if (total) {
        fetch(`data/conditions/${ID}.json`)
          .then((res) => (res.ok ? res.json() : null))
          .then((cond) => {
            if (!b.el.isConnected || !cond) return;
            const list = (cond.groups ?? []).flatMap((gr) => gr.goals ?? []);
            if (!list.length) return;
            const wrap = b.el.querySelector(".ms-ban-hex-wrap");
            if (wrap) wrap.innerHTML = hexStripSvg(done, list.length, "ms-ban-hexes", list, null);
          })
          .catch(() => {});
      }
    },

    // ---------- главная (stage): космос, Земля, гекс-радар, лунный горизонт, робот-пылесос и ракеты ----------
    stage(s) {
      const A = s.assets;
      const ridge = (seed, base, amp) => {
        let d = `M0 200 L0 ${f1(base + rnd(seed, 0) * amp * 0.35)}`;
        for (let x = 0; x <= 1000; x += 40) {
          const y = base - amp * (0.5 + 0.5 * Math.sin(x * 0.0062 + seed) * Math.sin(x * 0.0021 + seed * 2)) + rnd(seed + x, 1) * 5;
          d += ` L${x} ${f1(y)}`;
        }
        return d + " L1000 200 Z";
      };
      const ridgeRim = (seed, base, amp) => {
        let d = `M0 ${f1(base + rnd(seed, 0) * amp * 0.35)}`;
        for (let x = 40; x <= 1000; x += 40) {
          const y = base - amp * (0.5 + 0.5 * Math.sin(x * 0.0062 + seed) * Math.sin(x * 0.0021 + seed * 2)) + rnd(seed + x, 1) * 5;
          d += ` L${x} ${f1(y)}`;
        }
        return d;
      };
      const stars = Array.from(
        { length: 110 },
        (_, i) =>
          `<i style="--x:${f1(rnd(i, 1) * 100)}%;--y:${f1(rnd(i, 2) * 76)}%;--s:${f1(1.3 + rnd(i, 3) * 2.5)}px;--o:${(0.45 + rnd(i, 4) * 0.55).toFixed(2)};--t:${(2 + rnd(i, 5) * 3).toFixed(2)}s;--d:${(-rnd(i, 6) * 4).toFixed(2)}s"></i>`,
      ).join("");

      const dustMotes = Array.from(
        { length: 22 },
        (_, i) =>
          `<i style="--x:${f1(4 + rnd(i, 11) * 92)}%;--y:${f1(4 + rnd(i, 12) * 24)}vh;--s:${f1(2.5 + rnd(i, 13) * 4)}px;--dx:${Math.round((rnd(i, 14) - 0.5) * 80)}px;--t:${(3.2 + rnd(i, 15) * 2.8).toFixed(2)}s;--d:${(-rnd(i, 16) * 4).toFixed(2)}s;--c:${i % 3 === 0 ? "rgba(255,172,82,0.85)" : "rgba(180,224,255,0.75)"}"></i>`,
      ).join("");

      const caps = [
        ["3.6vw", "88vh", 2],
        ["96.2vw", "84vh", -2],
        ["6.5vw", "96vh", -1.5],
        ["93.5vw", "94vh", 2.5],
      ]
        .map(([x, y, dx], i) => `<span class="ms-st-cap" style="--i:${i};--x0:${x};--y0:${y};--dx:${dx}vw"><img src="${A}capsule.webp" alt=""></span>`)
        .join("");

      const hexMesh = [];
      for (let r = -2; r <= 2; r++) {
        for (let c = -6; c <= 6; c++) {
          const cx = 700 + c * 96 + (r % 2 ? 48 : 0);
          const cy = 300 + r * 84;
          const dist = Math.hypot((cx - 700) * 0.65, cy - 300);
          if (dist < 140 || dist > 560) continue;
          hexMesh.push(`<polygon class="hex-mesh" points="${hexPts(cx, cy, 46)}"/>`);
        }
      }

      const gridLines = [
        "M0 132 L1000 132",
        "M0 162 L1000 162",
        "M0 190 L1000 190",
        "M140 105 L40 200",
        "M290 100 L210 200",
        "M430 98 L395 200",
        "M570 98 L605 200",
        "M710 100 L790 200",
        "M860 105 L960 200",
      ]
        .map((d) => `<path class="grid-line" d="${d}"/>`)
        .join("");

      s.el.innerHTML = `
        <div class="ms-st" aria-hidden="true">
          <i class="ms-st-space"></i>
          <div class="ms-st-stars">${stars}</div>
          <svg class="ms-st-radar" viewBox="0 0 1400 600" preserveAspectRatio="xMidYMid meet">
            ${hexMesh.join("")}
            <ellipse class="ring-a" cx="700" cy="300" rx="640" ry="230"/>
            <ellipse class="ring-b" cx="700" cy="300" rx="560" ry="185"/>
          </svg>
          <img class="ms-st-earth" src="${A}earth.webp" alt="">
          <div class="ms-st-ridge-wrap">
            <svg class="ms-st-ridge" viewBox="0 0 1000 200" preserveAspectRatio="none">
              <defs>
                <pattern id="ms-st-reg" patternUnits="userSpaceOnUse" width="64" height="64">
                  <image href="${A}regolith.webp" width="64" height="64"/>
                </pattern>
                <linearGradient id="ms-st-shade" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stop-color="#dfe6f2"/>
                  <stop offset="0.45" stop-color="#9ca6ba"/>
                  <stop offset="1" stop-color="#4e586d"/>
                </linearGradient>
              </defs>
              <path class="far" d="${ridge(7, 62, 34)}"/>
              <path class="near" d="${ridge(3, 102, 46)}" fill="url(#ms-st-shade)"/>
              <path d="${ridge(3, 102, 46)}" fill="url(#ms-st-reg)" opacity="0.34"/>
              <path class="rim" d="${ridgeRim(3, 102, 46)}"/>
              ${gridLines}
              <path class="swept-path" d="M120 166 Q 480 146 840 164"/>
            </svg>
            <img class="ms-st-roomba" src="${A}roomba.webp" alt="">
          </div>
          ${caps}
          <div class="ms-st-dust-motes">${dustMotes}</div>
          <i class="ms-st-vig"></i>
        </div>`;
    },

    // ---------- главная (cover): волна реголита + гекс-сетка + только официальный логотип ----------
    cover(t) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const r = document.querySelector(`.gbanner.picked[data-game="${ID}"]`)?.getBoundingClientRect();
      const ox = r && r.width ? r.left + r.width * 0.5 : vw / 2;
      const oy = r && r.width ? r.top + r.height * 0.5 : vh / 2;
      const layer = t.layer("ms-dust");
      const dust = sweepScene(layer, t.assets, vw, vh);
      const title = t.layer("ms-dust-title");
      title.innerHTML = logoHtml(t.game, t.esc, "ms-dust-logo");
      const preload = ["swept.webp", "regolith.webp", "dust.webp", "broom.webp", "roomba.webp"].map((n) => imgOf(t.assets + n));
      fetch(`data/conditions/${ID}.json`)
        .then((res) => (res.ok ? res.json() : null))
        .then((c) => warm((c?.groups ?? []).flatMap((gr) => gr.goals ?? []).slice(0, 6).map((g) => g.image)))
        .catch(() => {});
      t.data.seen = seenBefore();
      return decoded([...title.querySelectorAll("img"), ...preload], 220).then(
        () =>
          new Promise((resolve) => {
            t.data.started = performance.now();
            dust.puff(ox, oy, PUFF_MS, () => {});
            setTimeout(() => title.classList.add("in"), Math.round(PUFF_MS * 0.65));
            setTimeout(resolve, PUFF_MS + BUILD_LAG);
          }),
      );
    },

    // ---------- страница игры: панорамный купол + консоль горизонта + извилистый лунный полигон ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const groups = (ctx.conditions?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
      const items = groups.flatMap((gr) => gr.goals);
      const done = items.filter((g) => g.done).length;
      const total = items.length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      const motion = !ctx.reducedMotion;
      const timers = new Set();
      const later = (fn, ms) => {
        const id = setTimeout(() => (timers.delete(id), fn()), ms);
        timers.add(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));

      // предварительно размечаем, какие ряды получат горизонтальный сплит-макет (чтобы не было 12 одинаковых карточек!)
      const rowMeta = planRows(items);

      root.classList.add("ms");
      root.innerHTML = pageHtml();
      const deck = root.querySelector(".ms-deck");
      const depotFoot = root.querySelector(".ms-depot-foot");
      const mods = [...root.querySelectorAll(".ms-mod")];

      bindHexJumps();
      applyPolygonLayout();
      const linksUpdater = baseConduits();
      const globe = globeScene();
      const field = motion && ctx.finePointer ? dustField() : null;

      if (total) {
        sweepIn();
        later(
          () =>
            root
              .querySelectorAll(".ms-monitor img, .ms-emblem img, .ms-feature-shot img, .ms-emblem-stage img, .ms-gal img")
              .forEach((im) => im.decode?.().catch(() => {})),
          280,
        );
      }

      if (motion) {
        ctx.loop((now, dt) => {
          globe?.draw(now);
          field?.step(dt);
        });
      } else {
        globe?.draw(0);
      }

      intro();
      later(() => linksUpdater?.(), 220);

      return () => root.classList.remove("ms");

      // ---------- расчёт асимметричного плана рядов лунного полигона (без хардкода названий!) ----------
      function planRows(list) {
        const meta = new Map();
        const rows = [];
        let buf = [];
        list.forEach((g, idx) => {
          const isWide = (g.checklist ?? []).some((c) => (c.items ?? []).length > 6);
          if (isWide) {
            if (buf.length) rows.push(buf);
            rows.push([idx]);
            buf = [];
            return;
          }
          buf.push(idx);
          if (buf.length === 2) {
            rows.push(buf);
            buf = [];
          }
        });
        if (buf.length) rows.push(buf);

        let pairIdx = 0;
        for (const r of rows) {
          if (r.length === 1) {
            const idx = r[0];
            const isWide = (list[idx].checklist ?? []).some((c) => (c.items ?? []).length > 6);
            // широкий терминал (SEC-11) занимает колонки 1–20, оставляя колонки 21–24 под свободный обход конвейера!
            meta.set(idx, {
              col: isWide ? "1 / 21" : "1 / 15",
              port: "port-none",
              stagger: 0,
              horiz: false,
              bypassRight: isWide,
            });
            continue;
          }
          const [a, b] = r;
          const pattern = pairIdx % 3;
          const bIsShot = !/\/community_assets\//.test(ctx.safeUrl(list[b].image));
          if (pattern === 0) {
            // конвейер по центру-левее (колонки 12–13)
            meta.set(a, { col: "1 / 12", port: "port-r", stagger: 0, horiz: false, rowGroup: pairIdx });
            meta.set(b, { col: "14 / 25", port: "port-l", stagger: 26, horiz: false, rowGroup: pairIdx });
          } else if (pattern === 1) {
            // конвейер уходит ВЛЕВО (колонки 10–11), справа широкий горизонтальный полевой терминал!
            meta.set(a, { col: "1 / 10", port: "port-r", stagger: 12, horiz: false, rowGroup: pairIdx });
            meta.set(b, { col: "12 / 25", port: "port-l", stagger: 0, horiz: bIsShot, rowGroup: pairIdx });
          } else {
            // конвейер уходит ВПРАВО (колонки 14–15), слева широкая площадка!
            meta.set(a, { col: "1 / 14", port: "port-r", stagger: 0, horiz: false, rowGroup: pairIdx });
            meta.set(b, { col: "16 / 25", port: "port-l", stagger: 24, horiz: false, rowGroup: pairIdx });
          }
          pairIdx++;
        }
        return meta;
      }

      function applyPolygonLayout() {
        mods.forEach((m, idx) => {
          const info = rowMeta.get(idx);
          if (!info) return;
          m.style.gridColumn = info.col;
          if (info.stagger) m.style.marginTop = `${info.stagger}px`;
          m.classList.add(info.port);
        });
      }

      function bindHexJumps() {
        const jumpTo = (id) => {
          const target = root.querySelector(`#${CSS.escape(id)}`);
          if (!target) return;
          target.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "center" });
        };
        root.querySelectorAll(".ms-hex-jump").forEach((el) => {
          const id = el.dataset.jump;
          ctx.listen(el, "click", () => jumpTo(id));
          ctx.listen(el, "keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              jumpTo(id);
            }
          });
        });
      }

      // ---------- разметка страницы ----------
      function pageHtml() {
        const nb = ctx.neighbors ?? {};
        const siloTicks = Array.from({ length: 6 }, (_, k) => `<i class="${pct > (k * 100) / 6 ? "on" : ""}"></i>`).join("");
        return `
          <div class="ms-page">
            <header class="ms-dome">
              <div class="ms-dome-arch" aria-hidden="true"></div>
              <div class="ms-panorama">
                ${ctx.art.hero('class="ms-panorama-art" alt=""')}
                <div class="ms-dome-hud">
                  <a class="ms-back" href="#/"><span>К списку игр</span></a>
                  <h1 class="ms-logo">${logoHtml(game, esc, "ms-logo-img", esc(game.title))}</h1>
                </div>
              </div>
              ${
                total
                  ? `<div class="ms-console-bar">
                      <div class="ms-console" role="region" aria-label="Прогресс: ${done} из ${total}">
                        <div class="ms-silo" aria-hidden="true">
                          <div class="ms-silo-tank"><i class="ms-silo-fill" style="--fill:${Math.max(12, pct)}%"></i></div>
                          <div class="ms-silo-readout">
                            <span class="ms-silo-pct">${pct}%</span>
                            <span class="ms-silo-ticks">${siloTicks}</span>
                          </div>
                        </div>
                        <div class="ms-holo-bay" aria-hidden="true">
                          <div class="ms-holo"><canvas class="ms-globe"></canvas></div>
                          <i class="ms-holo-emitter"></i>
                        </div>
                        <div class="ms-lcd">
                          <div class="ms-lcd-left">
                            <span class="num"><b>${done}</b><i>/${total}</i></span>
                            <span class="cap">условий закрытия</span>
                          </div>
                          <div class="ms-lcd-nav">
                            ${hexStripSvg(done, total, "ms-lcd-hexes", items, esc)}
                          </div>
                        </div>
                      </div>
                    </div>`
                  : ""
              }
            </header>

            <section class="ms-deck">
              <canvas class="ms-field" aria-hidden="true"></canvas>
              <svg class="ms-links" aria-hidden="true"></svg>
              ${total > 0 ? `<img class="ms-deck-roomba r1" src="${assets}roomba.webp" alt="" aria-hidden="true">` : ""}
              ${total > 6 ? `<img class="ms-deck-roomba r2" src="${assets}roomba.webp" alt="" aria-hidden="true">` : ""}
              <div class="ms-deck-inner">
                ${
                  total
                    ? `<main class="ms-site" aria-label="Условия закрытия">${items.map((g, i) => modHtml(g, i)).join("")}</main>`
                    : `<main class="ms-site"><div class="ms-empty">Условия закрытия для этой игры ещё не заданы.</div></main>`
                }
                <footer class="ms-depot-foot">
                  <nav class="ms-nav" aria-label="Другие игры">
                    ${nb.prev ? `<a class="ms-sign prev" href="${esc(nb.prev.href)}"><span class="ms-sign-arr" aria-hidden="true">←&nbsp;</span><span>${esc(nb.prev.title)}</span></a>` : ""}
                    <a class="ms-sign home" href="#/"><span>К списку игр</span></a>
                    ${nb.next ? `<a class="ms-sign next" href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span><span class="ms-sign-arr" aria-hidden="true">&nbsp;→</span></a>` : ""}
                  </nav>
                </footer>
              </div>
            </section>
          </div>`;
      }

      function modHtml(g, i) {
        const img = ctx.safeUrl(g.image);
        const isIcon = /\/community_assets\//.test(img);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const cap = esc(g.title);
        const secCode = `SEC-${String(g.n).padStart(2, "0")}`;
        const meta = rowMeta.get(i) ?? {};

        let featureShot = "";
        const restGallery = [];
        for (const u of gallery) {
          if (isIcon && !featureShot && !/\/community_assets\//.test(u)) {
            featureShot = u;
          } else {
            restGallery.push(u);
          }
        }

        const lists = (g.checklist ?? [])
          .filter((c) => (c.items ?? []).length)
          .map((c) => {
            const on = c.items.filter((it) => it.done).length;
            return `<div class="ms-list">
              <div class="ms-list-head">
                <p class="ms-list-label">${c.label ? esc(c.label) : "Точки"}</p>
                <span class="ms-list-count">${on} / ${c.items.length}</span>
              </div>
              <ul>${c.items.map((it) => `<li class="${it.done ? "on" : ""}"><i aria-hidden="true"></i><span>${esc(it.title)}</span></li>`).join("")}</ul>
            </div>`;
          })
          .join("");

        const wide = (g.checklist ?? []).some((c) => (c.items ?? []).length > 6);
        const horiz = !wide && !isIcon && !!meta.horiz;
        const allIconsGal = restGallery.length >= 2 && restGallery.every((u) => /\/community_assets\//.test(u));

        const galHtml = restGallery.length
          ? `<div class="ms-gal ${allIconsGal ? "icons-grid" : ""}">${restGallery
              .map((u) => `<img class="${/\/community_assets\//.test(u) ? "ico" : ""}" src="${esc(u)}" alt="" decoding="async" data-zoom data-caption="${cap}">`)
              .join("")}</div>`
          : "";

        const footHtml = `
          <div class="ms-mod-foot">
            ${link ? `<a class="ms-link" href="${esc(link)}" target="_blank" rel="noopener">Подробнее&nbsp;↗</a>` : `<span></span>`}
            <span class="ms-latch" aria-hidden="true"><i></i><i></i></span>
          </div>`;

        const soloIcon = isIcon && !featureShot && !restGallery.length && !lists && !g.note && !g.details;

        let bodyInner = "";
        if (wide) {
          bodyInner = `
            <div class="ms-wide-grid">
              <div class="ms-wide-left">
                ${img ? `<figure class="ms-monitor"><img src="${esc(img)}" alt="" decoding="async" data-zoom data-caption="${cap}"></figure>` : ""}
                <h2 class="ms-title">${cap}</h2>
                ${g.note ? `<blockquote class="ms-note">${esc(g.note)}</blockquote>` : ""}
                ${g.details ? `<p class="ms-details">${esc(g.details)}</p>` : ""}
                ${galHtml}
              </div>
              <div class="ms-wide-right">
                ${lists}
              </div>
            </div>
            ${footHtml}`;
        } else if (horiz) {
          bodyInner = `
            <div class="ms-horiz-grid">
              ${img ? `<figure class="ms-monitor"><img src="${esc(img)}" alt="" decoding="async" data-zoom data-caption="${cap}"></figure>` : ""}
              <div class="ms-horiz-info">
                <h2 class="ms-title">${cap}</h2>
                ${g.note ? `<blockquote class="ms-note">${esc(g.note)}</blockquote>` : ""}
                ${g.details ? `<p class="ms-details">${esc(g.details)}</p>` : ""}
                ${lists}
                ${galHtml}
              </div>
            </div>
            ${footHtml}`;
        } else if (soloIcon) {
          bodyInner = `
            ${img ? `<figure class="ms-emblem-stage"><div class="ms-emblem-stage-inner"><img src="${esc(img)}" alt="" decoding="async" data-zoom data-caption="${cap}"></div></figure>` : ""}
            <h2 class="ms-title">${cap}</h2>
            ${footHtml}`;
        } else if (isIcon) {
          bodyInner = `
            <div class="ms-icon-row">
              ${img ? `<figure class="ms-emblem"><img src="${esc(img)}" alt="" decoding="async" data-zoom data-caption="${cap}"></figure>` : ""}
              <h2 class="ms-title">${cap}</h2>
            </div>
            ${featureShot ? `<figure class="ms-feature-shot"><img src="${esc(featureShot)}" alt="" decoding="async" data-zoom data-caption="${cap}"></figure>` : ""}
            ${g.note ? `<blockquote class="ms-note">${esc(g.note)}</blockquote>` : ""}
            ${g.details ? `<p class="ms-details">${esc(g.details)}</p>` : ""}
            ${lists}
            ${galHtml}
            ${footHtml}`;
        } else {
          bodyInner = `
            ${img ? `<figure class="ms-monitor"><img src="${esc(img)}" alt="" decoding="async" data-zoom data-caption="${cap}"></figure>` : ""}
            <h2 class="ms-title">${cap}</h2>
            ${g.note ? `<blockquote class="ms-note">${esc(g.note)}</blockquote>` : ""}
            ${g.details ? `<p class="ms-details">${esc(g.details)}</p>` : ""}
            ${lists}
            ${galHtml}
            ${footHtml}`;
        }

        return `
          <section id="ms-sec-${esc(g.n)}" class="ms-mod ${g.done ? "done" : "todo"} ${isIcon ? "icon" : "shot"} ${wide ? "wide" : ""} ${horiz ? "horiz" : ""} ${soloIcon ? "solo-icon" : ""}" style="--bx:${Math.round(rnd(i, 2) * 320)}px;--by:${Math.round(rnd(i, 3) * 320)}px" aria-label="№${esc(g.n)}${g.done ? ", выполнено" : ", не выполнено"}" data-gallery>
            <i class="ms-dock-port" aria-hidden="true"></i>
            <div class="ms-chassis-wrap">
              <div class="ms-chassis">
                <div class="ms-mod-stripe" aria-hidden="true"></div>
                <div class="ms-mod-head">
                  <p class="ms-tag">
                    <span class="ms-hex">${esc(g.n)}</span>
                    <span class="ms-sec-code">${esc(secCode)}</span>
                  </p>
                  <span class="ms-beacon" aria-hidden="true">
                    ${g.done ? `<span class="ms-clean"></span>` : `<span class="ms-standby-led"></span>`}
                  </span>
                </div>
                <div class="ms-mod-body">
                  ${bodyInner}
                </div>
              </div>
            </div>
          </section>`;
      }

      // ---------- извилистый лунный конвейер (обходит SEC-11 сбоку!) + роботы-пылесосы на грунте + трек лунохода ----------
      function baseConduits() {
        const svg = root.querySelector(".ms-links");
        const r1 = root.querySelector(".ms-deck-roomba.r1");
        const r2 = root.querySelector(".ms-deck-roomba.r2");
        if (!svg || !deck || !mods.length) return null;

        const update = () => {
          const dr = deck.getBoundingClientRect();
          const W = Math.round(dr.width);
          const H = Math.round(deck.scrollHeight);
          if (!W || !H) return;
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

          const wideMode = W > 960;
          const footTop = depotFoot ? Math.round(depotFoot.getBoundingClientRect().top - dr.top) : H - 80;
          const endY = Math.max(100, footTop + 14);
          const parts = [];

          const modRects = mods.map((m, idx) => {
            const r = m.getBoundingClientRect();
            return {
              idx,
              left: r.left - dr.left,
              right: r.right - dr.left,
              top: r.top - dr.top,
              bottom: r.bottom - dr.top,
              width: r.width,
              height: r.height,
              yPort: r.top - dr.top + 74,
              done: m.classList.contains("done"),
              wide: m.classList.contains("wide"),
              meta: rowMeta.get(idx) ?? {},
            };
          });

          if (!wideMode) {
            // мобильный / узкий режим: непрерывный конвейер за колонкой от горизонта до приёмника
            const cx = W / 2;
            parts.push(`<line x1="${f1(cx)}" y1="0" x2="${f1(cx)}" y2="${f1(endY)}" stroke="rgba(224,232,244,0.2)" stroke-width="34"/>`);
            parts.push(`<line x1="${f1(cx)}" y1="0" x2="${f1(cx)}" y2="${f1(endY)}" stroke="#d9e2ef" stroke-width="24"/>`);
            parts.push(`<line x1="${f1(cx)}" y1="0" x2="${f1(cx)}" y2="${f1(endY)}" stroke="#1b263b" stroke-width="18"/>`);
            parts.push(`<line x1="${f1(cx)}" y1="6" x2="${f1(cx)}" y2="${f1(endY - 6)}" stroke="rgba(160,180,210,0.45)" stroke-width="12" stroke-dasharray="3 11"/>`);
            svg.innerHTML = parts.join("");
            return;
          }

          // группируем прямоугольники в визуальные ряды, чтобы вычислить точную извилистую траекторию конвейера!
          const innerRect = root.querySelector(".ms-deck-inner").getBoundingClientRect();
          const innerLeft = innerRect.left - dr.left;
          const innerRight = innerRect.right - dr.left;

          const rowEntries = [];
          let i = 0;
          while (i < modRects.length) {
            const a = modRects[i];
            if (a.wide || a.meta.bypassRight) {
              // обходной лунный коридор справа от SEC-11 (конвейер НЕ режет карточку!)
              const laneX = a.right + Math.max(46, (innerRight - a.right) * 0.56);
              rowEntries.push({
                kind: "bypass",
                laneX,
                top: a.top,
                bottom: a.bottom,
                midY: (a.top + a.bottom) / 2,
                mods: [a],
              });
              i++;
            } else if (i + 1 < modRects.length && !modRects[i + 1].wide && modRects[i + 1].meta.rowGroup === a.meta.rowGroup) {
              const b = modRects[i + 1];
              const laneX = (a.right + b.left) / 2;
              rowEntries.push({
                kind: "pair",
                laneX,
                top: Math.min(a.top, b.top),
                bottom: Math.max(a.bottom, b.bottom),
                midY: (Math.min(a.top, b.top) + Math.max(a.bottom, b.bottom)) / 2,
                mods: [a, b],
              });
              i += 2;
            } else {
              const laneX = a.right + 52;
              rowEntries.push({
                kind: "single",
                laneX,
                top: a.top,
                bottom: a.bottom,
                midY: (a.top + a.bottom) / 2,
                mods: [a],
              });
              i++;
            }
          }

          // строим плавную извилистую ломаную главного конвейера от консоли горизонта до приёмника в футере
          const firstX = rowEntries[0]?.laneX ?? W / 2;
          const pts = [[firstX, 0]];
          for (let r = 0; r < rowEntries.length; r++) {
            const cur = rowEntries[r];
            const prevX = pts[pts.length - 1][0];
            if (Math.abs(cur.laneX - prevX) > 4) {
              const turnY = r === 0 ? Math.max(16, cur.top - 16) : (rowEntries[r - 1].bottom + cur.top) / 2;
              pts.push([prevX, turnY]);
              pts.push([cur.laneX, turnY]);
            }
            pts.push([cur.laneX, cur.midY]);
          }
          const lastX = pts[pts.length - 1][0];
          const depotX = W / 2;
          const lastTurnY = endY - 30;
          pts.push([lastX, lastTurnY]);
          if (Math.abs(depotX - lastX) > 4) {
            pts.push([depotX, lastTurnY]);
          }
          pts.push([depotX, endY]);

          const mainPath = roundedPolyline(pts, 26);

          // 1) мягкая выметенная тень под конвейерной трассой
          parts.push(`<path d="${mainPath}" fill="none" stroke="rgba(224,232,244,0.22)" stroke-width="50" stroke-linecap="round" stroke-linejoin="round"/>`);
          // 2) стальные борта + полотно + ребристые ролики извилистого конвейера!
          parts.push(`<path d="${mainPath}" fill="none" stroke="#dce4f0" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>`);
          parts.push(`<path d="${mainPath}" fill="none" stroke="#1b263b" stroke-width="25" stroke-linecap="round" stroke-linejoin="round"/>`);
          parts.push(`<path d="${mainPath}" fill="none" stroke="rgba(164,186,218,0.48)" stroke-width="19" stroke-dasharray="3 11" stroke-linejoin="round"/>`);
          // тонкий оранжевый кабель питания вдоль трассы
          parts.push(`<path d="${mainPath}" fill="none" stroke="rgba(240,122,26,0.72)" stroke-width="2.5" stroke-dasharray="14 20" stroke-linejoin="round"/>`);

          // 3) пакеты и кучки пыли, едущие по извилистой конвейерной ленте!
          for (let k = 0; k < pts.length - 1; k++) {
            const [x0, y0] = pts[k];
            const [x1, y1] = pts[k + 1];
            const len = Math.hypot(x1 - x0, y1 - y0);
            if (len < 70) continue;
            const steps = Math.max(1, Math.floor(len / 135));
            for (let s = 1; s <= steps; s++) {
              const t = s / (steps + 1);
              const px = x0 + (x1 - x0) * t;
              const py = y0 + (y1 - y0) * t;
              if (s % 2 === 1) {
                // кучка светлого реголита
                parts.push(`<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="7.5" ry="5" fill="#cfd6e2" stroke="#6d7a92" stroke-width="1.2"/>`);
              } else {
                // белый контейнер с оранжевой крышкой (как в игре!)
                parts.push(`<rect x="${f1(px - 5)}" y="${f1(py - 6)}" width="10" height="12" rx="3" fill="#ffffff" stroke="#14213d" stroke-width="1.3"/>`);
                parts.push(`<rect x="${f1(px - 4)}" y="${f1(py - 4)}" width="8" height="3" fill="#f07a1a"/>`);
              }
            }
          }

          // 4) ответвления к КАЖДОМУ пристыкованному модулю + трек лунохода к экспедиционному терминалу SEC-11
          let roombaSpots = [];
          for (const row of rowEntries) {
            if (row.kind === "pair") {
              const [a, b] = row.mods;
              for (const mr of [a, b]) {
                const edgeX = mr === a ? mr.right : mr.left;
                const y = mr.yPort;
                parts.push(`<line x1="${f1(edgeX)}" y1="${f1(y)}" x2="${f1(row.laneX)}" y2="${f1(y)}" stroke="${mr.done ? "#ffffff" : "#9aa7be"}" stroke-width="14"/>`);
                parts.push(`<line x1="${f1(edgeX)}" y1="${f1(y)}" x2="${f1(row.laneX)}" y2="${f1(y)}" stroke="${mr.done ? "#f07a1a" : "#25344f"}" stroke-width="${mr.done ? 6 : 8}"/>`);
                if (mr.done) {
                  parts.push(`<line x1="${f1(edgeX)}" y1="${f1(y)}" x2="${f1(row.laneX)}" y2="${f1(y)}" stroke="#ffe2ba" stroke-width="2" stroke-dasharray="5 7"/>`);
                } else {
                  parts.push(`<line x1="${f1(edgeX)}" y1="${f1(y)}" x2="${f1(row.laneX)}" y2="${f1(y)}" stroke="rgba(111,195,255,0.45)" stroke-width="2" stroke-dasharray="4 6"/>`);
                }
                parts.push(`<circle cx="${f1(row.laneX)}" cy="${f1(y)}" r="7" fill="${mr.done ? "#f07a1a" : "#1c283e"}" stroke="${mr.done ? "#ffffff" : "#6fc3ff"}" stroke-width="2.5"/>`);
              }
              // ищем открытый участок лунного грунта ПОД более короткой карточкой пары для робота-пылесоса (НЕ на конвейере!)
              const shorter = a.bottom < b.bottom ? a : b;
              const taller = a.bottom < b.bottom ? b : a;
              const freeH = taller.bottom - shorter.bottom;
              if (freeH >= 64) {
                const rx = shorter.left + shorter.width * 0.52;
                const ry = shorter.bottom + freeH * 0.56;
                roombaSpots.push({ x: rx, y: ry, fromX: shorter.left + 26, fromY: shorter.bottom + freeH * 0.62, side: shorter === a ? "l" : "r" });
              }
            } else if (row.kind === "bypass") {
              // отдельный пунктирный след колёс лунохода, подходящий к терминалу экспедиций SEC-11 (НЕ пересекая конвейер!)
              const m = row.mods[0];
              const tx = m.right + 12;
              const ty = m.top + 88;
              const trackX = Math.min(row.laneX - 42, m.right + 44);
              const roverPath1 = `M ${f1(m.right)} ${f1(ty)} Q ${f1(trackX)} ${f1(ty)} ${f1(trackX)} ${f1(m.bottom - 38)}`;
              const roverPath2 = `M ${f1(m.right)} ${f1(ty + 12)} Q ${f1(trackX - 10)} ${f1(ty + 12)} ${f1(trackX - 10)} ${f1(m.bottom - 38)}`;
              parts.push(`<path d="${roverPath1}" fill="none" stroke="rgba(220,232,248,0.45)" stroke-width="3" stroke-dasharray="5 5"/>`);
              parts.push(`<path d="${roverPath2}" fill="none" stroke="rgba(220,232,248,0.45)" stroke-width="3" stroke-dasharray="5 5"/>`);
              // радиоантенна / узел связи на границе SEC-11
              parts.push(`<circle cx="${f1(m.right)}" cy="${f1(ty + 6)}" r="6" fill="#1b2840" stroke="#7cf2c4" stroke-width="2"/>`);
            }
          }

          // 5) выметенные дуговые дорожки на ОТКРЫТОМ лунном грунте для роботов-пылесосов (строго ВНЕ конвейера!)
          const placeRoomba = (el, spot, fallback) => {
            if (!el) return;
            const s = spot ?? fallback;
            if (!s) {
              el.style.display = "none";
              return;
            }
            el.style.display = "";
            el.style.left = `${Math.round(s.x)}px`;
            el.style.top = `${Math.round(s.y)}px`;
            // рисуем светлую прометённую дугу на реголите прямо позади робота-пылесоса!
            const trail = `M ${f1(s.fromX)} ${f1(s.fromY)} Q ${f1((s.fromX + s.x) / 2)} ${f1(s.y - 18)} ${f1(s.x)} ${f1(s.y)}`;
            parts.push(`<path d="${trail}" fill="none" stroke="rgba(232,240,250,0.46)" stroke-width="24" stroke-linecap="round"/>`);
            parts.push(`<path d="${trail}" fill="none" stroke="rgba(124,242,196,0.55)" stroke-width="2" stroke-dasharray="6 6" stroke-linecap="round"/>`);
          };

          // запасная точка на свободном лунном грунте под левым/правым полем (если вдруг все пары ровной высоты)
          const fb1 = rowEntries[0]
            ? {
                x: Math.max(innerLeft + 46, rowEntries[0].mods[0].left + 64),
                y: rowEntries[0].bottom + 24,
                fromX: innerLeft + 18,
                fromY: rowEntries[0].bottom + 24,
              }
            : null;
          const fb2 = rowEntries[2]
            ? {
                x: Math.min(innerRight - 46, rowEntries[2].mods[1]?.right - 60 || innerRight - 60),
                y: rowEntries[2].bottom + 24,
                fromX: innerRight - 18,
                fromY: rowEntries[2].bottom + 24,
              }
            : null;

          placeRoomba(r1, roombaSpots[0], fb1);
          placeRoomba(r2, roombaSpots[1] ?? roombaSpots[roombaSpots.length - 1], fb2);

          // стыковочный фланец приёмника в самом низу
          parts.push(`<rect x="${f1(depotX - 26)}" y="${f1(endY - 14)}" width="52" height="16" rx="4" fill="#f07a1a" stroke="#14213d" stroke-width="2"/>`);

          svg.innerHTML = parts.join("");
        };

        update();
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(update);
          ro.observe(deck);
          ctx.onCleanup(() => ro.disconnect());
        }
        ctx.listen(window, "resize", update);
        return update;
      }

      // ---------- голограмма Луны на реальном пьедестале (без обрезания за карточкой!) ----------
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
        const M = 360;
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
            const R = W * 0.42;
            const cx = W / 2;
            const cy = W / 2;
            const rot = now * 0.00018 + window.scrollY * 0.002;
            g.clearRect(0, 0, W, W);
            const halo = g.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.18);
            halo.addColorStop(0, "rgba(111,195,255,0.26)");
            halo.addColorStop(1, "rgba(111,195,255,0)");
            g.fillStyle = halo;
            g.fillRect(0, 0, W, W);
            g.lineWidth = Math.max(1, W / 240);
            const line = (fn, steps) => {
              let prev = null;
              for (let k = 0; k <= steps; k++) {
                const [x, y, z] = fn(k / steps);
                const front = z > 0;
                if (prev) {
                  g.strokeStyle = `rgba(150,215,255,${front && prev[2] > 0 ? 0.85 : 0.22})`;
                  g.beginPath();
                  g.moveTo(cx + prev[0] * R, cy + prev[1] * R);
                  g.lineTo(cx + x * R, cy + y * R);
                  g.stroke();
                }
                prev = [x, y, z];
              }
            };
            for (let lat = -75; lat <= 75; lat += 25) {
              const la = (lat * Math.PI) / 180;
              line((u) => proj(Math.cos(la) * Math.cos(u * Math.PI * 2), Math.sin(la), Math.cos(la) * Math.sin(u * Math.PI * 2), rot), 40);
            }
            for (let lon = 0; lon < 180; lon += 30) {
              const lo = (lon * Math.PI) / 180;
              line((u) => {
                const a = u * Math.PI * 2;
                return proj(Math.cos(a) * Math.cos(lo), Math.sin(a), Math.cos(a) * Math.sin(lo), rot);
              }, 40);
            }
            for (let i = 0; i < M; i++) {
              const [x, y, z] = proj(pts[i][0], pts[i][1], pts[i][2], rot);
              if (z < -0.05) continue;
              const px = cx + x * R;
              const py = cy + y * R;
              const k = 0.4 + z * 0.6;
              if (clean.has(i)) {
                const hr = W * 0.022 * (0.65 + z * 0.35);
                g.fillStyle = `rgba(255,146,44,${(0.65 + z * 0.35).toFixed(3)})`;
                g.beginPath();
                for (let j = 0; j < 6; j++) {
                  const a = (Math.PI / 3) * j + Math.PI / 6;
                  g[j ? "lineTo" : "moveTo"](px + Math.cos(a) * hr, py + Math.sin(a) * hr);
                }
                g.fill();
              } else {
                g.fillStyle = `rgba(170,225,255,${(0.32 * k).toFixed(3)})`;
                g.fillRect(px - W * 0.004, py - W * 0.004, W * 0.008, W * 0.008);
              }
            }
          },
        };
      }

      // ---------- интерактивная пыль на лунной палубе: курсор-швабра ----------
      function dustField() {
        const cv = root.querySelector(".ms-field");
        if (!cv || !deck) return null;
        const g = cv.getContext("2d");
        const S = 0.4;
        const dust = imgOf(assets + "dust.webp");
        const fill = () => {
          cv.width = Math.ceil(deck.clientWidth * S);
          cv.height = Math.ceil(deck.scrollHeight * S);
          g.clearRect(0, 0, cv.width, cv.height);
          if (!(dust.complete && dust.naturalWidth)) return;
          g.globalAlpha = 0.24;
          g.fillStyle = g.createPattern(dust, "repeat");
          g.save();
          g.scale(0.45, 0.45);
          g.fillRect(0, 0, cv.width / 0.45, cv.height / 0.45);
          g.restore();
          g.globalAlpha = 1;
        };
        dust.decode?.().then(fill).catch(() => {});
        fill();
        let rt = 0;
        const refill = () => {
          clearTimeout(rt);
          rt = setTimeout(fill, 140);
        };
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(refill);
          ro.observe(deck);
          ctx.onCleanup(() => ro.disconnect());
        }
        ctx.onCleanup(() => clearTimeout(rt));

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
        ctx.listen(deck, "pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          broom.style.transform = `translate(${e.clientX}px, ${e.clientY}px) rotate(${ang.toFixed(1)}deg)`;
          broom.classList.add("on");
          const r = deck.getBoundingClientRect();
          const x = (e.clientX - r.left) * S;
          const y = (e.clientY - r.top) * S;
          if (last) {
            const dx = x - last[0];
            const dy = y - last[1];
            const d = Math.hypot(dx, dy);
            if (d > 0.5) {
              ang = ang * 0.8 + (dx < 0 ? 12 : -12) * 0.2;
              g.save();
              g.globalCompositeOperation = "destination-out";
              const steps = Math.ceil(d / 3);
              for (let k = 0; k <= steps; k++) {
                const px = last[0] + (dx * k) / steps;
                const py = last[1] + (dy * k) / steps;
                const grd = g.createRadialGradient(px, py, 0, px, py, 24);
                grd.addColorStop(0, "rgba(0,0,0,0.55)");
                grd.addColorStop(1, "rgba(0,0,0,0)");
                g.fillStyle = grd;
                g.beginPath();
                g.ellipse(px, py, 26, 16, 0, 0, Math.PI * 2);
                g.fill();
              }
              g.restore();
              if (Math.random() < Math.min(1, d / 6) && parts.length < 140) {
                for (let k = 0; k < 2; k++) {
                  parts.push({
                    x: e.clientX + (Math.random() - 0.5) * 26,
                    y: e.clientY + 10,
                    vx: dx * 4 + (Math.random() - 0.5) * 40,
                    vy: -20 - Math.random() * 45,
                    s: 1.5 + Math.random() * 3,
                    life: 0,
                    max: 1.3 + Math.random() * 1.2,
                  });
                }
              }
            }
          }
          last = [x, y];
        });
        ctx.listen(deck, "pointerover", (e) => broom.classList.toggle("over", !!e.target.closest?.("a, img[data-zoom], button, .ms-hex-jump")));
        ctx.listen(deck, "pointerleave", () => {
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
              p.vy += 14 * s;
              p.x += p.vx * s;
              p.y += p.vy * s;
              const q = p.life / p.max;
              m.globalAlpha = Math.max(0, q < 0.15 ? q / 0.15 : 1 - (q - 0.15) / 0.85) * 0.72;
              m.fillStyle = "#dce4f2";
              m.beginPath();
              m.arc(p.x, p.y, p.s, 0, Math.PI * 2);
              m.fill();
            }
            m.globalAlpha = 1;
            for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life >= parts[i].max) parts.splice(i, 1);
          },
        };
      }

      function sweepIn() {
        const doneM = mods.filter((m) => m.classList.contains("done"));
        if (!motion || !("IntersectionObserver" in window)) {
          doneM.forEach((m) => m.classList.add("swept"));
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
          { threshold: 0.25 },
        );
        later(() => doneM.forEach((m) => io.observe(m)), ctx.handoff ? 900 : 1200);
        ctx.onCleanup(() => io.disconnect());
      }

      // ---------- вход: швабра физически сметает пыль по диагонали, чисто уходя до открытия кадра ----------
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
          layer?.msDust?.stop();
          layer?.remove();
          title?.remove();
          layer = ctx.layer("ms-dust");
          sweepScene(layer, assets, vw, vh).full();
          title = ctx.layer("ms-dust-title");
          title.innerHTML = logoHtml(game, esc, "ms-dust-logo");
          const T = title;
          decoded([...T.querySelectorAll("img"), imgOf(assets + "broom.webp")], 350).then(() => later(() => T.classList.add("in"), BUILD_LAG));
          hold = BUILD_LAG + (seenBefore() ? HOLD.repeat : HOLD.direct);
        }
        const L = layer;
        const T = title;
        root.classList.add("ms-intro");
        let opened = false;
        const open = () => {
          if (opened) return;
          opened = true;
          later(() => root.classList.remove("ms-intro"), Math.round(SWEEP_MS * 0.42));
          later(() => T.classList.add("out"), Math.round(SWEEP_MS * 0.22));
          L.msDust.sweep(SWEEP_MS, () => {
            L.msDust.stop();
            L.remove();
          });
          later(() => root.querySelector(".ms-console")?.classList.add("charged"), Math.round(SWEEP_MS * 0.78));
          later(() => T.remove(), Math.round(SWEEP_MS * 0.72));
          later(() => {
            L.msDust?.stop();
            L.isConnected && L.remove();
          }, SWEEP_MS + 350);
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
