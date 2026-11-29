// Shin Megami Tensei III: Nocturne HD Remaster — «Терминал Амалы и Метки Полудемона».
// Всё своё, из визуальной ДНК SMT III: Nocturne:
//  · баннер — вытянутый шестиугольник: логотип на тёмном поле, Полудемон в центре, тату-ленты
//    от его рук к скульптурной 3D Магатаме со счётом; при наведении зажигаются золотые глаза
//    и татуировки (0 overflow), бежит ток;
//  · сцена наведения — Вихревой мир: багровая корона Кагуцути, волны сот, контур Магатамы, вены;
//  · заставка — бесшовное раскрытие из баннера в пробуждение Полудемона с официальным логотипом,
//    затем шестигранный портал Сети Амалы открывает страницу игры;
//  · страница — диегетический Терминал Амалы и Собор Теней: верхний HUD (назад, сфера Кагуцути
//    с фазами 0/8–8/8, логотип, кристаллы Press Turn), камера Полудемона + живой экран «Анализ»,
//    сотовая матрица условий, соединённая светящимися каналами Сети Амалы, и гекс-навигация.
(() => {
  "use strict";

  const ID = "shin-megami-tensei-iii-nocturne-hd-remaster";
  const CLOSE_MS = 520;
  // Стремительная кинематографичная выдержка: пик татуировок сразу прорывает портал Сети Амалы
  const HOLD = { direct: 540, repeat: 360, handoff: 320, first: 360 };
  const MG = "M28,97 C10,86 4,62 18,38 A34,34 0 1 1 52,72 C42,73 33,82 28,97 Z";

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

  function seenBefore() {
    try {
      const seen = sessionStorage.getItem("sn-mark") === "1";
      sessionStorage.setItem("sn-mark", "1");
      return seen;
    } catch {
      return false;
    }
  }

  const rnd = (i, k) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  let uid = 0;

  // Fandom thumbnail (800px) для быстрого декодирования; полная — для лайтбокса
  const thumb = (u) => {
    const m = /^(https:\/\/static\.wikia\.nocookie\.net\/.+?\/revision\/latest)(?:\/scale-to-width-down\/\d+)?(\?.*)?$/.exec(u ?? "");
    return m ? `${m[1]}/thumbnail-down/width/800/height/800${m[2] ?? ""}` : u;
  };

  // Прозрачные PNG-фигуры демонов (вкл. Dante, Pixie, Pyro Jack) всегда вписываем целиком без обрезки голов
  const isFig = (g, url) => g.imageFit === "contain" || /\.png(?:\/|\?|$)/i.test(url ?? "");

  // ---------- полоса татуировки: тёмная лента с бирюзовым контуром, сужается к острию ----------
  const bez = (c, t) => {
    const u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, d = 3 * u * t * t, e = t * t * t;
    return [
      a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0],
      a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1],
    ];
  };
  const bezD = (c, t) => {
    const u = 1 - t;
    const a = 3 * u * u, b = 6 * u * t, d = 3 * t * t;
    return [
      a * (c[1][0] - c[0][0]) + b * (c[2][0] - c[1][0]) + d * (c[3][0] - c[2][0]),
      a * (c[1][1] - c[0][1]) + b * (c[2][1] - c[1][1]) + d * (c[3][1] - c[2][1]),
    ];
  };

  function band(c, w, steps = 18, tin = 0) {
    const L = [];
    const R = [];
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const p = bez(c, t);
      const d = bezD(c, t);
      const len = Math.hypot(d[0], d[1]) || 1;
      const k = tin ? Math.min(1, t / tin) : 1;
      const hw = (w / 2) * Math.pow(1 - t, 0.62) * k * k * (3 - 2 * k);
      L.push([p[0] - (d[1] / len) * hw, p[1] + (d[0] / len) * hw]);
      R.push([p[0] + (d[1] / len) * hw, p[1] - (d[0] / len) * hw]);
    }
    const line = (pts) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
    return { fill: `${line(L)}${line(R.slice().reverse()).replace(/^M/, "L")}Z`, left: line(L), right: line(R) };
  }

  function bandSvg(b, cls, attrs = "", flow = false) {
    const edge = (k) => `<path class="${k}" d="${b.left}" pathLength="1"/><path class="${k}" d="${b.right}" pathLength="1"/>`;
    return `<g class="sn-b ${cls}" ${attrs}><path class="f" d="${b.fill}"/>${edge("g")}${edge("e")}${flow ? edge("c") : ""}</g>`;
  }

  function banBands(n) {
    const out = [];
    const w = Math.max(6, Math.min(18, 200 / n));
    const spread0 = Math.min(100, n * w * 0.94);
    for (let i = 0; i < n; i++) {
      const f = n === 1 ? 0.5 : i / (n - 1);
      const y0 = 105 + (f - 0.5) * spread0;
      const y3 = 140 + (f - 0.5) * 110 + (rnd(i, 1) - 0.5) * 8;
      const x3 = 104 + rnd(i, 2) * 38 + (1 - f) * 56;
      const c = [
        [454, y0],
        [342, y0 + (rnd(i, 3) - 0.5) * 24],
        [x3 + 118, y3 - (f - 0.5) * 68 + (rnd(i, 4) - 0.5) * 16],
        [x3, y3],
      ];
      out.push(band(c, w));
    }
    return out;
  }

  // Деления-узлы прогресса по внешнему сияющему хребту 3D Магатамы на баннере (не перекрывают медальон со счётом)
  function mgTicksSvg(done, total) {
    if (!total) return "";
    const count = Math.min(20, total);
    const lit = Math.round((done / total) * count);
    let dots = "";
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      // Изящная дуга вдоль внешнего левого/верхнего гребня Магатамы (viewBox 118×164)
      const a = Math.PI * (0.88 + t * 0.78);
      const x = 66 + Math.cos(a) * 63;
      const y = 78 + Math.sin(a) * 74;
      dots += `<rect class="sn-mg-tick ${i < lit ? "on" : ""}" x="${(x - 2.1).toFixed(1)}" y="${(y - 2.1).toFixed(1)}" width="4.2" height="4.2" transform="rotate(45 ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    return `<svg class="sn-ban-mg-ticks" viewBox="0 0 118 164" aria-hidden="true">${dots}</svg>`;
  }

  // ---------- заставка «Пробуждение»: плавный canvas-переход без letterbox-полос ----------
  const ART_W = 3840;
  const ART_H = 1240;
  const hero2x = (u) => (u ?? "").replace(/library_hero\.jpg(\?.*)?$/, "library_hero_2x.jpg");
  const bitmaps = new Map();

  function prep(url) {
    if (!url) return Promise.resolve(null);
    let e = bitmaps.get(url);
    if (!e) {
      const im = new Image();
      im.decoding = "async";
      im.src = url;
      e = { bmp: null };
      e.ready = im
        .decode()
        .then(() => (window.createImageBitmap ? createImageBitmap(im) : im))
        .then((b) => (e.bmp = b))
        .catch(() => null);
      bitmaps.set(url, e);
    }
    return e.ready;
  }

  const bmp = (url) => bitmaps.get(url)?.bmp ?? null;
  const within = (promises, ms) => Promise.race([Promise.all(promises), new Promise((res) => setTimeout(res, ms))]);

  function easing(x1, y1, x2, y2) {
    const bx = (t) => 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3;
    const by = (t) => 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let lo = 0;
      let hi = 1;
      let t = x;
      for (let i = 0; i < 16; i++) {
        t = (lo + hi) / 2;
        if (bx(t) < x) lo = t;
        else hi = t;
      }
      return by(t);
    };
  }

  const EASE = easing(0.25, 0.1, 0.25, 1);
  const EASE_OPEN = easing(0.22, 0.85, 0.24, 1); // быстрое раскрытие по высоте — без чёрных полос letterbox!
  const EASE_PUSH = easing(0.32, 0.05, 0.2, 1);
  const EASE_LIT = easing(0.25, 0.1, 0.25, 1);
  const EASE_RETREAT = easing(0.42, 0, 0.65, 0.72);
  const EASE_REVEAL = easing(0.45, 0, 0.2, 1);
  const LINEAR = (k) => k;

  function bannerMap(ban) {
    const box = (ban.querySelector(".sn-ban-in") ?? ban).getBoundingClientRect();
    const img = ban.querySelector(".sn-ban-hero");
    const [px, py] = (img ? getComputedStyle(img).objectPosition : "50% 22%").split(" ").map((v) => parseFloat(v) / 100);
    const sc = Math.max(box.width / ART_W, box.height / ART_H);
    const x = box.left + (box.width - ART_W * sc) * (Number.isFinite(px) ? px : 0.5);
    const y = box.top + (box.height - ART_H * sc) * (Number.isFinite(py) ? py : 0.22);
    return [sc, x, y];
  }

  // Полное покрытие вьюпорта без чёрных полос сверху/снизу на десктопе и мобильном
  function faceMap(vw, vh, k = 1) {
    const sc = Math.max(vw / ART_W, vh / ART_H) * (vw < vh ? 1.06 : 1.24) * k;
    const x = Math.min(0, Math.max(vw - ART_W * sc, vw * 0.5 - ART_W * sc * 0.487));
    const y = Math.min(0, Math.max(vh - ART_H * sc, vh * 0.52 - ART_H * sc * 0.39));
    return [sc, x, y];
  }

  const screenHex = (vw, vh) => [-0.36 * vw, -0.36 * vh, 1.36 * vw, 1.36 * vh, 0.28 * vw];

  const EYES = [
    [0.453, 0.39],
    [0.521, 0.345],
  ];

  const ART_SHADE = [[0, 0.88], [0.22, 0.64], [0.37, 0.14], [0.46, 0], [0.58, 0], [0.7, 0.58], [0.78, 0.8], [1, 0.92]];
  const ART_SHADE_DEEP = [[0, 0.94], [0.22, 0.84], [0.37, 0.38], [0.45, 0.04], [0.57, 0.04], [0.65, 0.46], [0.72, 0.82], [1, 0.95]];

  function wakeScene(layer, vw, vh, init, sources) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement("canvas");
    cv.className = "sn-wake-cv";
    cv.setAttribute("aria-hidden", "true");
    cv.width = Math.round(vw * dpr);
    cv.height = Math.round(vh * dpr);
    layer.append(cv);
    const g = cv.getContext("2d");
    g.imageSmoothingQuality = "high";

    const buf = document.createElement("canvas");
    buf.width = cv.width;
    buf.height = cv.height;
    const bg = buf.getContext("2d");
    bg.imageSmoothingQuality = "high";

    const vign = g.createRadialGradient(vw / 2, vh * 0.48, Math.min(vw, vh) * 0.28, vw / 2, vh * 0.48, Math.hypot(vw, vh) * 0.64);
    vign.addColorStop(0, "rgba(2, 6, 8, 0)");
    vign.addColorStop(1, "rgba(2, 5, 7, 0.72)");

    const fixed = (v) => ({ from: v, to: v, t0: 0, dur: 0, ease: LINEAR });
    const tw = {
      clip: fixed(init.clip),
      map: fixed(init.map),
      dark: fixed(init.dark),
      ink: fixed(init.ink),
      lit: fixed(init.lit ?? 0),
      flare: fixed(init.flare ?? 0),
      deep: fixed(init.deep ?? 0),
      hole: fixed([0, 0, 0]),
    };

    const at = (t, n) => {
      const k = t.dur ? t.ease(Math.min(1, Math.max(0, (n - t.t0) / t.dur))) : 1;
      return Array.isArray(t.from) ? t.from.map((v, i) => v + (t.to[i] - v) * k) : t.from + (t.to - t.from) * k;
    };

    const hexAt = (cx, cy, r) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        if (i) g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
        else g.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
      g.closePath();
    };

    let litDir = 1;
    let holeMax = 1;

    const paint = (n) => {
      const [l, t, r, b, c] = at(tw.clip, n);
      const [sc, x, y] = at(tw.map, n);
      const dark = at(tw.dark, n);
      const glow = at(tw.ink, n);
      const lit = at(tw.lit, n);
      const flare = at(tw.flare, n);
      const deep = at(tw.deep, n);
      const [hx, hy, hr] = at(tw.hole, n);
      const w = ART_W * sc;
      const h = ART_H * sc;
      const { art, ink } = sources();

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, vw, vh);
      g.save();

      g.beginPath();
      g.moveTo(l + c, t);
      g.lineTo(r - c, t);
      g.lineTo(r, (t + b) / 2);
      g.lineTo(r - c, b);
      g.lineTo(l + c, b);
      g.lineTo(l, (t + b) / 2);
      g.closePath();
      g.clip();

      g.fillStyle = "#030709";
      g.fillRect(0, 0, vw, vh);

      if (art) {
        if (dark > 0.002) g.filter = `brightness(${(1 - 0.24 * dark).toFixed(3)}) saturate(${(1 - 0.72 * dark).toFixed(3)})`;
        g.drawImage(art, x, y, w, h);
        g.filter = "none";
      }

      const artShade = g.createLinearGradient(x, 0, x + w, 0);
      ART_SHADE.forEach(([o, a], i) => {
        const [o2, a2] = ART_SHADE_DEEP[i];
        artShade.addColorStop(o + (o2 - o) * deep, `rgba(3, 8, 11, ${(a + (a2 - a) * deep).toFixed(3)})`);
      });
      g.fillStyle = artShade;
      g.fillRect(0, 0, vw, vh);
      g.fillStyle = vign;
      g.fillRect(0, 0, vw, vh);

      // Затенение вокруг лица с мягким багровым отблеском Кагуцути сверху — никогда не проваливается в пустую черноту
      if (dark > 0.002) {
        const fx = x + w * 0.487;
        const fy = y + h * 0.42;
        const face = g.createRadialGradient(fx, fy, 0, fx, fy, w * 0.24);
        face.addColorStop(0, "rgba(3, 8, 10, 0.56)");
        face.addColorStop(0.35, "rgba(3, 8, 10, 0.72)");
        face.addColorStop(0.7, "rgba(3, 6, 8, 0.90)");
        face.addColorStop(1, "rgba(2, 5, 7, 0.95)");
        g.globalAlpha = dark;
        g.fillStyle = face;
        g.fillRect(0, 0, vw, vh);

        const kag = g.createRadialGradient(vw / 2, vh * 0.16, 10, vw / 2, vh * 0.16, vw * 0.42);
        kag.addColorStop(0, "rgba(216, 36, 42, 0.22)");
        kag.addColorStop(0.55, "rgba(120, 18, 26, 0.07)");
        kag.addColorStop(1, "rgba(0, 0, 0, 0)");
        g.fillStyle = kag;
        g.fillRect(0, 0, vw, vh);
        g.globalAlpha = 1;
      }

      if (ink && glow > 0.002 && lit > 0.002) {
        const cx = x + w * 0.487;
        const cy = y + h * 0.4;
        const ex = Math.max(Math.abs(x + w * 0.33 - cx), Math.abs(x + w * 0.67 - cx));
        const ey = Math.max(Math.abs(y + h * 0.1 - cy), Math.abs(y + h * 0.98 - cy));
        const reach = Math.max(1, (lit * Math.hypot(ex, ey)) / 0.68);
        const full = lit >= 0.999;

        const waved = (stops) => {
          bg.setTransform(dpr, 0, 0, dpr, 0, 0);
          bg.globalCompositeOperation = "source-over";
          bg.clearRect(0, 0, vw, vh);
          bg.drawImage(ink, x, y, w, h);
          bg.globalCompositeOperation = "destination-in";
          const gr = bg.createRadialGradient(cx, cy, 0, cx, cy, reach);
          for (const [o, a] of stops) gr.addColorStop(o, `rgba(0, 0, 0, ${a})`);
          bg.fillStyle = gr;
          bg.fillRect(0, 0, vw, vh);
          return buf;
        };

        const lines = full ? null : waved(litDir < 0 ? [[0, 1], [0.42, 1], [1, 0]] : [[0, 1], [0.7, 1], [1, 0]]);
        const put = () => (full ? g.drawImage(ink, x, y, w, h) : g.drawImage(lines, 0, 0, vw, vh));

        g.globalCompositeOperation = "screen";
        g.globalAlpha = glow * 0.85;
        g.filter = `blur(${Math.max(18, Math.round(w / 68))}px)`;
        put();
        g.globalAlpha = glow * 0.8;
        g.filter = `blur(${Math.max(4, Math.round(w / 420))}px)`;
        put();
        g.filter = "none";
        g.globalAlpha = glow;
        put();
        if (!full) {
          g.globalCompositeOperation = "lighter";
          g.globalAlpha = glow * (litDir < 0 ? 0.45 : 0.85);
          g.drawImage(waved(litDir < 0 ? [[0, 0], [0.38, 0], [0.7, 1], [1, 0]] : [[0, 0], [0.62, 0], [0.84, 1], [1, 0]]), 0, 0, vw, vh);
        }
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
      }

      if (ink && flare > 0.002) {
        const rr = w * 0.025;
        bg.setTransform(dpr, 0, 0, dpr, 0, 0);
        bg.globalCompositeOperation = "source-over";
        bg.clearRect(0, 0, vw, vh);
        for (const [ex, ey] of EYES) {
          const px = x + w * ex;
          const py = y + h * ey;
          const sp = bg.createRadialGradient(px, py, 0, px, py, rr);
          sp.addColorStop(0, "rgba(0, 0, 0, 1)");
          sp.addColorStop(0.55, "rgba(0, 0, 0, 0.85)");
          sp.addColorStop(1, "rgba(0, 0, 0, 0)");
          bg.fillStyle = sp;
          bg.fillRect(px - rr, py - rr, rr * 2, rr * 2);
        }
        bg.globalCompositeOperation = "source-in";
        bg.drawImage(ink, x, y, w, h);
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = Math.min(1, flare);
        g.filter = `blur(${Math.max(6, Math.round(w / 300))}px)`;
        g.drawImage(buf, 0, 0, vw, vh);
        g.filter = "none";
        g.globalAlpha = Math.min(1, flare) * 0.88;
        g.drawImage(buf, 0, 0, vw, vh);
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
      }

      // Шестигранный портал Сети Амалы раскрывает страницу из центра с двойным бирюзово-алым сиянием по краю
      if (hr > 0.5) {
        g.globalCompositeOperation = "destination-out";
        g.fillStyle = "#000";
        g.globalAlpha = 1;
        hexAt(hx, hy, hr);
        g.fill();
        g.globalCompositeOperation = "source-over";
        const fade = Math.max(0, 1 - hr / Math.max(1, holeMax));
        if (fade > 0.02) {
          hexAt(hx, hy, hr);
          g.lineJoin = "round";
          g.strokeStyle = `rgba(196, 255, 252, ${(0.95 * fade).toFixed(3)})`;
          g.lineWidth = 3;
          g.shadowColor = "rgba(47, 230, 224, 0.95)";
          g.shadowBlur = 24;
          g.stroke();
          hexAt(hx, hy, hr * 1.03);
          g.strokeStyle = `rgba(216, 36, 42, ${(0.55 * fade).toFixed(3)})`;
          g.lineWidth = 1.6;
          g.shadowBlur = 10;
          g.stroke();
          g.shadowBlur = 0;
        }
      }

      g.restore();
    };

    let raf = 0;
    const frame = () => {
      raf = 0;
      if (!layer.isConnected) return;
      const n = performance.now();
      paint(n);
      if (Object.values(tw).some((t) => n < t.t0 + t.dur)) raf = requestAnimationFrame(frame);
    };

    layer.snWake = {
      go(prop, to, dur, ease = EASE, delay = 0) {
        const n = performance.now();
        tw[prop] = { from: at(tw[prop], n), to, t0: n + delay, dur, ease };
        if (prop === "lit") litDir = to < tw.lit.from ? -1 : 1;
        if (prop === "hole") holeMax = Math.max(1, to[2]);
        if (!raf) raf = requestAnimationFrame(frame);
      },
      set(prop, v) {
        tw[prop] = fixed(v);
      },
      repaint: () => paint(performance.now()),
    };

    paint(performance.now());
  }

  const titleHtml = (game, esc) => (game.logo ? `<img src="${esc(game.logo)}" alt="">` : `<span>${esc(game.title)}</span>`);

  const hexPath = (s) => {
    const cx = 50;
    const cy = 57.735;
    const pts = [[50, 0], [100, 28.87], [100, 86.6], [50, 115.47], [0, 86.6], [0, 28.87]];
    return `M${pts.map(([x, y]) => `${(cx + (x - cx) * s).toFixed(2)},${(cy + (y - cy) * s).toFixed(2)}`).join(" L")} Z`;
  };
  const RIM_OUT = hexPath(0.974);
  const RIM_IN = hexPath(0.916);

  GameThemes.register("shin-megami-tensei-iii-nocturne-hd-remaster", {
    // ---------- главная: баннер ----------
    banner(b) {
      const { done, total } = b.progress;
      const n = Math.max(1, total);
      const mid = `sn-bm-${++uid}`;
      const bands = banBands(n).map((bd, i) => bandSvg(bd, i < done ? "on" : "off", `style="--i:${i}"`, true)).join("");
      const logo = b.art.logo('alt=""');
      b.el.innerHTML = `
        <span class="sn-ban">
          <span class="sn-ban-in">
            <span class="sn-ban-art">
              ${b.art.hero('class="sn-ban-hero" alt="" loading="lazy"')}
              <img class="sn-ban-glow-ink" src="${b.assets}tattoos.webp" alt="" aria-hidden="true" loading="lazy">
            </span>
            <span class="sn-ban-hex" aria-hidden="true"></span>
            <span class="sn-ban-shade" aria-hidden="true"></span>
            <span class="sn-ban-logo">${logo || `<span class="sn-ban-name">${b.esc(b.game.title)}</span>`}</span>
            <svg class="sn-ban-ink" viewBox="0 0 560 210" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
              <defs>
                <linearGradient id="${mid}-g" x1="0" x2="560" y1="0" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0.62" stop-color="#fff"/><stop offset="0.82" stop-color="#000"/></linearGradient>
                <mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="560" height="210"><rect width="560" height="210" fill="url(#${mid}-g)"/></mask>
              </defs>
              <g mask="url(#${mid})">${bands}</g>
            </svg>
            <span class="sn-ban-mg" aria-hidden="true">
              ${mgTicksSvg(done, total)}
              <img class="sn-ban-mg-art" src="${b.assets}magatama-3d.webp" alt="">
              ${total ? `<span class="sn-ban-mg-val">${done}</span><span class="sn-ban-mg-tot">/${total}</span>` : ""}
            </span>
            <span class="sn-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
          </span>
        </span>`;
    },

    // ---------- главная: при наведении — пробуждение Магатамы и Вихревого мира ----------
    stage(s) {
      const ring = (k) => `<i class="sn-st-ring" style="--k:${k}"></i>`;
      const vine = (i) => {
        const y0 = 170 + rnd(i, 4) * 220;
        const len = 220 + rnd(i, 5) * 300;
        const bend = (rnd(i, 6) - 0.5) * 260;
        const c = [[-140, y0], [len * 0.3, y0 + bend * 0.12], [len * 0.7, y0 + bend], [len, y0 + bend * 0.7]];
        return bandSvg(band(c, 12 + rnd(i, 7) * 10, 22, 0.14), "on", `style="--d:${(0.08 + (i % 7) * 0.07).toFixed(2)}s"`);
      };
      const vines = (side) => Array.from({ length: 7 }, (_, i) => vine(i + (side === "r" ? 7 : 0))).join("");
      prep(hero2x(s.game.hero));
      prep(`${s.assets}tattoos.webp`);
      warm([`${s.assets}vortex-bg.webp`, `${s.assets}kagutsuchi-orb.webp`, `${s.assets}magatama-3d.webp`]);
      s.el.innerHTML = `
        <div class="sn-st">
          <i class="sn-st-vortex"></i>
          <i class="sn-st-hex"></i>
          ${[0, 1, 2, 3].map(ring).join("")}
          <svg class="sn-st-mg" viewBox="-4 -4 108 108" aria-hidden="true">
            <path class="glow" d="${MG}" pathLength="1"/>
            <path class="core" d="${MG}" pathLength="1"/>
            <circle class="glow" cx="56" cy="34" r="9" pathLength="1"/>
            <circle class="core" cx="56" cy="34" r="9" pathLength="1"/>
            <circle class="red-arc" cx="56" cy="34" r="15" pathLength="1"/>
          </svg>
          <svg class="sn-st-vines l" viewBox="0 0 520 560" aria-hidden="true">${vines("l")}</svg>
          <svg class="sn-st-vines r" viewBox="0 0 520 560" aria-hidden="true">${vines("r")}</svg>
        </div>`;
    },

    // ---------- главная: плавная заставка пробуждения с официальным логотипом ----------
    cover(t) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const ban = document.querySelector(`.gbanner.picked[data-game="${ID}"] .sn-ban`);
      const r = ban?.getBoundingClientRect();
      const fallback = ban?.querySelector(".sn-ban-hero");
      const big = hero2x(t.game.hero);
      const inkUrl = `${t.assets}tattoos.webp`;
      const wake = t.layer("sn-wake");
      const cut = (ban && parseFloat(getComputedStyle(ban).getPropertyValue("--cut"))) || 36;

      wakeScene(
        wake,
        vw,
        vh,
        {
          clip: r && r.width ? [r.left, r.top, r.right, r.bottom, cut] : [vw * 0.12, vh * 0.38, vw * 0.88, vh * 0.62, cut],
          map: r && r.width ? bannerMap(ban) : faceMap(vw, vh, 0.96),
          dark: 0,
          ink: 0,
        },
        () => ({ art: bmp(big) ?? (fallback?.complete ? fallback : null), ink: bmp(inkUrl) }),
      );
      void wake.offsetWidth;
      wake.classList.add("in");

      const title = t.layer("sn-title");
      title.innerHTML = titleHtml(t.game, t.esc);

      fetch(`data/conditions/${ID}.json`)
        .then((res) => (res.ok ? res.json() : null))
        .then((c) => warm((c?.groups ?? []).flatMap((gr) => gr.goals ?? []).slice(0, 6).map((g) => thumb(g.image))))
        .catch(() => {});

      t.data.started = performance.now();
      t.data.seen = seenBefore();
      const imgs = [...title.querySelectorAll("img")].map((im) => im.decode?.().catch(() => {}));

      return new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        within([prep(big), prep(inkUrl), ...imgs], 150).then(() => {
          if (!wake.isConnected) return finish();
          const s = wake.snWake;
          s.repaint();
          // Быстрое и бесшовное раскрытие гекс-окна на весь экран без горизонтальных letterbox-полос
          s.go("clip", screenHex(vw, vh), 240, EASE_OPEN);
          s.go("map", faceMap(vw, vh), 520, EASE_PUSH);
          s.go("deep", 1, 540, EASE);
          s.go("dark", 0.52, 560, EASE, 120);
          s.go("flare", 1, 260, EASE, 90);
          s.go("ink", 0.92, 420, EASE, 150);
          s.go("lit", 0.62, 520, EASE_LIT, 140);
          // Официальный логотип игры появляется уже во время заставки cover()!
          setTimeout(() => title.isConnected && title.classList.add("in"), 220);
          setTimeout(finish, CLOSE_MS);
        });
        setTimeout(finish, CLOSE_MS + 350);
      });
    },

    // ---------- страница игры: Терминал Амалы и Собор Теней ----------
    page(ctx) {
      const { root, esc, assets, game } = ctx;
      const cond = ctx.conditions;
      const groups = (cond?.groups ?? []).filter((gr) => (gr.goals ?? []).length);
      const items = groups.flatMap((gr, gi) => gr.goals.map((g) => ({ ...g, _gi: gi })));
      const done = items.filter((g) => g.done).length;
      const total = items.length;
      const kagPhase = total ? Math.round((done / total) * 8) : 0;
      const motion = !ctx.reducedMotion;

      let selected = 0;
      let activeGroup = -1; // -1 = все группы
      let placeNow = () => {};

      const timers = new Set();
      const later = (fn, ms) => {
        const id = setTimeout(() => (timers.delete(id), fn()), ms);
        timers.add(id);
        return id;
      };
      ctx.onCleanup(() => timers.forEach(clearTimeout));

      root.classList.add("sn");
      root.innerHTML = pageHtml();

      const comb = root.querySelector(".sn-comb");
      const conduitsSvg = root.querySelector(".sn-conduits");
      const deckEl = root.querySelector(".sn-deck");
      const allCells = [...root.querySelectorAll(".sn-cell")];

      backdrop();
      if (total) {
        pictures();
        renderDeck(selected);
        syncSelection();
        layout();
        lens();
        interactions();
      }
      intro();

      return () => root.classList.remove("sn");

      // ---------- разметка страницы ----------
      function pageHtml() {
        const logo = ctx.art.logo('alt=""');
        const hero = ctx.art.hero('alt=""');
        const nb = ctx.neighbors ?? {};
        const kagBars = Array.from({ length: 8 }, (_, i) => `<i class="${i < kagPhase ? "on" : ""}"></i>`).join("");
        const turns = items
          .map(
            (g, i) =>
              `<button class="sn-turn ${g.done ? "done" : "todo"} ${i === 0 ? "active" : ""}" type="button" data-pick="${i}" title="№${i + 1}: ${esc(g.title)}" aria-label="Условие №${i + 1}"></button>`,
          )
          .join("");
        const grpBtns =
          groups.length > 1
            ? `<div class="sn-groups" role="tablist" aria-label="Группы условий">
                <button class="sn-grp-btn on" type="button" data-grp="-1">Все (${total})</button>
                ${groups.map((gr, gi) => `<button class="sn-grp-btn" type="button" data-grp="${gi}">${esc(gr.title)} (${gr.goals.length})</button>`).join("")}
              </div>`
            : "";

        return `
          <div class="sn-page ${total ? "" : "sn-page-empty"}">
            <header class="sn-hud">
              <div class="sn-hud-left">
                <a class="sn-back" href="#/"><span>← К списку игр</span></a>
                <div class="sn-kag" aria-hidden="true">
                  <span class="sn-kag-orb"><img src="${assets}kagutsuchi-orb.webp" alt=""></span>
                  <div class="sn-kag-info">
                    <span class="sn-kag-row">
                      <span class="sn-kag-label">Kagutsuchi</span>
                      <span class="sn-kag-phase">${kagPhase}/8</span>
                    </span>
                    <span class="sn-kag-bars">${kagBars}</span>
                  </div>
                </div>
              </div>

              <a class="sn-head-logo" href="#/" aria-label="К списку игр">${logo || `<span class="sn-head-name">${esc(game.title)}</span>`}</a>
              <h1 class="sn-sr">${esc(game.title)}</h1>

              <div class="sn-hud-right">
                ${
                  total
                    ? `<div class="sn-turns-wrap">
                        <span class="sn-turns-cap" aria-hidden="true">Press Turn</span>
                        <div class="sn-turns">${turns}</div>
                      </div>
                      <div class="sn-hud-stat" aria-label="Выполнено ${done} из ${total} условий закрытия">
                        <span class="sn-hud-count"><b>${done}</b><span>/${total}</span></span>
                        <span class="sn-hud-sub">условий</span>
                      </div>`
                    : `<div class="sn-hud-stat"><span class="sn-hud-count"><b>0</b><span>/0</span></span></div>`
                }
              </div>
            </header>

            <section class="sn-chamber" aria-label="Собор Теней и прогресс">
              <div class="sn-fiend">
                <div class="sn-fiend-art">${hero}</div>
                <div class="sn-fiend-shade" aria-hidden="true"></div>
                <div class="sn-fiend-mg" aria-hidden="true">
                  <span class="sn-fiend-mg-wrap">
                    <img src="${assets}magatama-3d.webp" alt="">
                  </span>
                  <span class="sn-fiend-mg-tag">Магатама</span>
                </div>
              </div>
              <div class="sn-deck" aria-live="polite"></div>
            </section>

            ${
              total
                ? `<div class="sn-amala-head">
                    <h2 class="sn-amala-title">Сеть Амалы · Условия закрытия</h2>
                    <span class="sn-amala-line" aria-hidden="true"></span>
                    ${grpBtns}
                  </div>
                  <main class="sn-comb" aria-label="Условия закрытия">
                    <svg class="sn-conduits" aria-hidden="true"></svg>
                    ${items.map(cellHtml).join("")}
                  </main>`
                : `<main class="sn-comb sn-comb-empty"><p class="sn-empty">Условия закрытия для этой игры ещё не заданы.</p></main>`
            }

            <nav class="sn-nav" aria-label="Другие игры">
              ${nb.prev ? `<a class="prev" href="${esc(nb.prev.href)}"><span>${esc(nb.prev.title)}</span></a>` : ""}
              <a class="home" href="#/"><span>К списку игр</span></a>
              ${nb.next ? `<a class="next" href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span></a>` : ""}
            </nav>

            <dialog class="sn-analyze" aria-labelledby="sn-an-title"></dialog>
          </div>`;
      }

      function rimHtml() {
        return `
        <svg class="sn-rim" viewBox="0 0 100 115.47" preserveAspectRatio="none" aria-hidden="true">
          <path class="band" d="${RIM_OUT} ${RIM_IN}" fill-rule="evenodd"/>
          <path class="glow" d="${RIM_OUT}"/>
          <path class="out" d="${RIM_OUT}"/>
          <path class="in" d="${RIM_IN}"/>
        </svg>`;
      }

      function extraOf(g) {
        return !!(g.note || g.details || (g.checklist ?? []).some((c) => (c.items ?? []).length));
      }

      function cellHtml(g, i) {
        const seq = i + 1;
        const img = ctx.safeUrl(g.image);
        const fig = isFig(g, img);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const len = (g.title ?? "").length;
        const size = len > 180 ? "xxl" : len > 115 ? "xl" : len > 74 ? "l" : len > 42 ? "m" : "s";
        const cap = esc(g.title);
        const hasExtra = extraOf(g);
        return `
          <article class="sn-cell ${g.done ? "done" : "todo"} t-${size}" id="goal-${esc(g.n)}" data-goal="${esc(g.n)}" data-idx="${i}" data-grp="${g._gi}" aria-label="№${seq}${g.done ? ", выполнено" : ", не выполнено"}" data-gallery>
            <div class="sn-hex" tabindex="0" role="button" aria-pressed="${i === 0 ? "true" : "false"}" data-select="${i}">
              <div class="sn-pic ${fig ? "fig" : ""}">
                ${img ? `<img class="sn-face" src="${esc(thumb(img))}" data-full="${esc(img)}" alt="" decoding="async"><img class="sn-full" src="${esc(img)}" alt="" loading="lazy" hidden data-zoom data-caption="${cap}">` : ""}
                ${gallery.map((u) => `<img class="sn-more" src="${esc(u)}" alt="" loading="lazy" hidden data-zoom data-caption="${cap}">`).join("")}
              </div>
              <div class="sn-meta-rail">
                <span class="sn-n" aria-hidden="true"><i class="sn-n-gem"></i>${seq}</span>
                ${gallery.length ? `<span class="sn-plus" title="Ещё картинок: ${gallery.length}" aria-hidden="true"><svg viewBox="0 0 16 16"><rect x="1.5" y="4.5" width="10" height="10" rx="1"/><path d="M4.5 1.5h9a1 1 0 0 1 1 1v9"/></svg>${gallery.length}</span>` : ""}
                ${hasExtra ? `<button class="sn-note-ico" type="button" data-an="${i}" title="Открыть досье условия" aria-label="Открыть досье условия №${seq}"><svg viewBox="0 0 16 16"><path d="M2.5 4h11M2.5 8h11M2.5 12h7"/></svg></button>` : ""}
              </div>
              <div class="sn-txt ${size}">
                <i class="sn-sl l" aria-hidden="true"></i><i class="sn-sl r" aria-hidden="true"></i>
                <h3>${cap}</h3>
                ${link ? `<a class="sn-lore" href="${esc(link)}" target="_blank" rel="noopener">Подробнее&nbsp;↗</a>` : ""}
              </div>
            </div>
            ${rimHtml()}
          </article>`;
      }

      // ---------- живой экран «Собор Теней · Анализ» ----------
      function renderDeck(idx) {
        if (!deckEl || !items.length) return;
        const g = items[idx] ?? items[0];
        const seq = idx + 1;
        const pad2 = (v) => String(v).padStart(2, "0");
        const img = ctx.safeUrl(g.image);
        const fig = isFig(g, img);
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const cap = esc(g.title);
        const hasExtra = extraOf(g) || gallery.length > 0;
        const clItems = (g.checklist ?? []).flatMap((c) => c.items ?? []);
        deckEl.className = `sn-deck ${g.done ? "done" : "todo"}`;
        deckEl.innerHTML = `
          <div class="sn-deck-bar">
            <span class="sn-deck-num">№ ${seq}</span>
            <span class="sn-deck-tag">Собор Теней · Анализ</span>
            <span class="sn-deck-state"><i></i>${g.done ? "Выполнено" : "Не выполнено"}</span>
            <div class="sn-deck-step">
              <span class="sn-step-idx" aria-hidden="true">${pad2(seq)} / ${pad2(total)}</span>
              <button class="sn-step-btn" type="button" data-step="-1" aria-label="Предыдущее условие">‹</button>
              <button class="sn-step-btn" type="button" data-step="1" aria-label="Следующее условие">›</button>
            </div>
          </div>
          <div class="sn-deck-body" data-gallery>
            <div class="sn-deck-stage ${fig ? "fig" : ""}">
              ${img ? `<img class="sn-deck-img" src="${esc(thumb(img))}" data-full="${esc(img)}" alt=""><img src="${esc(img)}" alt="" hidden data-zoom data-caption="${cap}">` : ""}
              ${gallery.map((u) => `<img src="${esc(u)}" alt="" hidden data-zoom data-caption="${cap}">`).join("")}
            </div>
            <div class="sn-deck-info">
              <h3 class="sn-deck-title">${cap}</h3>
              ${g.note ? `<blockquote class="sn-deck-note">«${esc(g.note)}»</blockquote>` : ""}
              ${g.details ? `<p class="sn-deck-details">${esc(g.details)}</p>` : ""}
              <div class="sn-deck-actions">
                ${hasExtra ? `<button class="sn-cmd crimson" type="button" data-an="${idx}">Открыть досье</button>` : ""}
                ${link ? `<a class="sn-cmd" href="${esc(link)}" target="_blank" rel="noopener">Статья вики&nbsp;↗</a>` : ""}
              </div>
            </div>
            <aside class="sn-deck-side" aria-label="Сводка узла">
              <div class="sn-deck-kv"><span>Узел сети</span><b>${pad2(seq)} / ${pad2(total)}</b></div>
              <div class="sn-deck-kv"><span>Галерея</span><b>${gallery.length ? `+${gallery.length}` : "—"}</b></div>
              ${clItems.length ? `<div class="sn-deck-kv"><span>Чек-лист</span><b>${clItems.filter((it) => it.done).length}/${clItems.length}</b></div>` : ""}
              ${
                gallery.length
                  ? `<div class="sn-deck-gal-grid ${gallery.length === 1 ? "one" : ""}">${gallery
                      .slice(0, 2)
                      .map((u) => `<img src="${esc(thumb(u))}" alt="" data-zoom data-caption="${cap}">`)
                      .join("")}</div>`
                  : `<div class="sn-deck-kv"><span>Заметки</span><b>${g.note || g.details ? "Есть" : "—"}</b></div>`
              }
            </aside>
          </div>`;
        const deckImg = deckEl.querySelector(".sn-deck-img");
        if (deckImg) {
          deckImg.addEventListener("error", () => {
            if (deckImg.dataset.full && deckImg.src !== deckImg.dataset.full) deckImg.src = deckImg.dataset.full;
          }, { once: true });
        }
      }

      function syncSelection() {
        allCells.forEach((c, i) => {
          const isSel = i === selected;
          c.classList.toggle("selected", isSel);
          c.querySelector(".sn-hex")?.setAttribute("aria-pressed", String(isSel));
        });
        root.querySelectorAll(".sn-turn").forEach((b, i) => {
          b.classList.toggle("active", i === selected);
        });
      }

      function selectGoal(idx) {
        if (!items.length) return;
        selected = ((idx % items.length) + items.length) % items.length;
        renderDeck(selected);
        syncSelection();
      }

      // ---------- фон Вихревого мира ----------
      function backdrop() {
        const bg = ctx.layer("sn-backdrop");
        bg.innerHTML = `<i class="sn-backdrop-vortex"></i><i class="sn-backdrop-vign"></i><b class="sn-backdrop-splat a"></b><b class="sn-backdrop-splat b"></b>`;
      }

      function pictures() {
        const markTall = (im) => {
          if (im.naturalWidth && im.naturalHeight / im.naturalWidth > 1.25 && !im.closest(".fig")) {
            im.classList.add("tall");
          }
        };
        for (const im of root.querySelectorAll(".sn-face")) {
          if (im.complete) markTall(im);
          else ctx.listen(im, "load", () => markTall(im), { once: true });
          ctx.listen(im, "error", () => {
            if (im.dataset.full && im.src !== im.dataset.full) im.src = im.dataset.full;
          }, { once: true });
        }
        later(() => root.querySelectorAll(".sn-face").forEach((im) => im.decode?.().catch(() => {})), 220);
      }

      // ---------- сотовая раскладка + динамические энергетические каналы Сети Амалы ----------
      function visibleCells() {
        return activeGroup < 0 ? allCells : allCells.filter((c) => +c.dataset.grp === activeGroup);
      }

      function layout() {
        let queued = false;
        const place = () => {
          queued = false;
          const W = comb.clientWidth;
          const cols = W >= 960 ? 3 : W >= 640 ? 2 : 1;
          comb.classList.toggle("list", cols === 1);
          const vis = visibleCells();
          allCells.forEach((c) => (c.hidden = !vis.includes(c)));

          if (cols === 1) {
            vis.forEach((c) => (c.style.cssText = ""));
            comb.style.height = "";
            if (conduitsSvg) conduitsSvg.innerHTML = "";
            return;
          }

          const gap = 16;
          const w = Math.min(cols === 3 ? 356 : 318, (W - (cols - 1) * gap - gap / 2) / (cols + 0.5));
          const h = w * 1.13;
          const rowH = h * 0.75 + gap * 0.88;
          const used = cols * w + (cols - 1) * gap + (w + gap) / 2;
          const left0 = (W - used) / 2;

          const centers = [];
          vis.forEach((c, idx) => {
            const row = Math.floor(idx / cols);
            const col = idx % cols;
            // Если в последнем ряду меньше ячеек — центрируем их гармонично по оси
            const rowCount = Math.min(cols, vis.length - row * cols);
            const extraShift = rowCount < cols ? ((cols - rowCount) * (w + gap)) / 2 : 0;
            const stagger = row % 2 && rowCount === cols ? (w + gap) / 2 : row % 2 ? (w + gap) / 4 : 0;
            const x = left0 + col * (w + gap) + stagger + extraShift;
            const y = row * rowH;
            c.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`;
            centers.push([x + w / 2, y + h / 2, row, col]);
          });

          const totalRows = Math.ceil(vis.length / cols);
          const totalH = Math.max(0, (totalRows - 1) * rowH + h);
          comb.style.height = `${totalH.toFixed(0)}px`;

          // Отрисовка связующей сети энергетических каналов Сети Амалы между соседними сотами
          if (conduitsSvg && centers.length > 1) {
            conduitsSvg.setAttribute("viewBox", `0 0 ${W.toFixed(0)} ${totalH.toFixed(0)}`);
            const paths = [];
            for (let i = 0; i < centers.length; i++) {
              const [x1, y1] = centers[i];
              for (let j = i + 1; j < centers.length; j++) {
                const [x2, y2] = centers[j];
                const dist = Math.hypot(x2 - x1, y2 - y1);
                if (dist <= w * 1.24) {
                  paths.push(`M${x1.toFixed(1)},${y1.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)}`);
                }
              }
            }
            const d = paths.join(" ");
            const nodes = centers
              .map(([cx, cy]) => `<circle class="sn-conduit-node" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4"/>`)
              .join("");
            conduitsSvg.innerHTML = `<path class="sn-conduit-glow" d="${d}"/><path class="sn-conduit-core" d="${d}"/>${nodes}`;
          }
        };

        placeNow = place;
        const queue = () => {
          if (queued) return;
          queued = true;
          requestAnimationFrame(place);
        };
        place();
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(queue);
          ro.observe(comb);
          ctx.onCleanup(() => ro.disconnect());
        }
      }

      // ---------- линза сот под курсором ----------
      function lens() {
        if (!ctx.finePointer || !motion) return;
        const el = ctx.layer("sn-lens");
        el.innerHTML = "<i></i>";
        const tile = el.firstChild;
        let tx = -999;
        let ty = -999;
        let x = -999;
        let y = -999;
        ctx.listen(window, "pointermove", (e) => {
          tx = e.clientX;
          ty = e.clientY;
          el.classList.add("on");
        }, { passive: true });
        ctx.listen(document, "pointerleave", () => el.classList.remove("on"));
        ctx.loop((now, dt) => {
          const k = 1 - Math.pow(0.0006, dt);
          x += (tx - x) * k;
          y += (ty - y) * k;
          const R = 160;
          el.style.transform = `translate3d(${(x - R).toFixed(1)}px, ${(y - R).toFixed(1)}px, 0)`;
          tile.style.transform = `translate3d(${(-(x - R) % 52).toFixed(1)}px, ${(-(y - R) % 90).toFixed(1)}px, 0)`;
        });
      }

      // ---------- интерактив: выбор условия, кристаллы Press Turn, группы и модалка «Анализ» ----------
      function interactions() {
        const dlg = root.querySelector(".sn-analyze");
        let from = null;

        const openModal = (g, btn, seqNum) => {
          const img = ctx.safeUrl(g.image);
          const fig = isFig(g, img);
          const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
          const link = ctx.safeUrl(g.link);
          const cap = esc(g.title);
          const lists = (g.checklist ?? [])
            .filter((c) => (c.items ?? []).length)
            .map(
              (c) =>
                `<div class="sn-an-list">${c.label ? `<h4>${esc(c.label)}</h4>` : ""}<ul>${c.items
                  .map((it) => `<li class="${it.done ? "on" : ""}">${esc(it.title)}</li>`)
                  .join("")}</ul></div>`,
            )
            .join("");
          const pics = [img, ...gallery].filter(Boolean);
          dlg.innerHTML = `
            <div class="sn-an ${g.done ? "done" : "todo"}" data-gallery>
              <header class="sn-an-head">
                <span class="sn-an-n">${seqNum}</span>
                <span class="sn-an-cap">Собор Теней · Досье</span>
                <button class="sn-an-close" type="button" aria-label="Закрыть">✕</button>
              </header>
              <div class="sn-an-body">
                ${img ? `<div class="sn-an-pic ${fig ? "fig" : ""}"><img src="${esc(thumb(img))}" alt=""></div>` : ""}
                <div class="sn-an-txt">
                  <h2 id="sn-an-title">${cap}</h2>
                  <p class="sn-an-state">${g.done ? "Выполнено" : "Не выполнено"}</p>
                  ${g.note ? `<blockquote class="sn-an-note">«${esc(g.note)}»</blockquote>` : ""}
                  ${g.details ? `<p class="sn-an-details">${esc(g.details)}</p>` : ""}
                  ${lists}
                  ${link ? `<a class="sn-cmd" href="${esc(link)}" target="_blank" rel="noopener">Статья вики&nbsp;↗</a>` : ""}
                </div>
              </div>
              ${pics.length > 1 ? `<div class="sn-an-gal">${pics.map((u) => `<img src="${esc(thumb(u))}" alt="" data-zoom data-caption="${cap}">`).join("")}</div>` : ""}
            </div>`;
          from = btn;
          dlg.showModal();
        };

        ctx.listen(root, "click", (e) => {
          const anBtn = e.target.closest("[data-an]");
          if (anBtn) {
            e.stopPropagation();
            const i = +anBtn.dataset.an;
            if (items[i]) openModal(items[i], anBtn, i + 1);
            return;
          }
          const stepBtn = e.target.closest("[data-step]");
          if (stepBtn) {
            selectGoal(selected + Number(stepBtn.dataset.step));
            return;
          }
          const pickBtn = e.target.closest("[data-pick]");
          if (pickBtn) {
            const idx = +pickBtn.dataset.pick;
            selectGoal(idx);
            allCells[idx]?.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: "nearest" });
            return;
          }
          const grpBtn = e.target.closest("[data-grp]");
          if (grpBtn) {
            activeGroup = +grpBtn.dataset.grp;
            root.querySelectorAll(".sn-grp-btn").forEach((b) => b.classList.toggle("on", +b.dataset.grp === activeGroup));
            placeNow();
            const firstVis = visibleCells()[0];
            if (firstVis) selectGoal(+firstVis.dataset.idx);
            return;
          }
          // Не перехватываем клик по картинке (лайтбокс) или внешней ссылке
          if (e.target.closest("a, .sn-pic, img[data-zoom]")) return;
          const hex = e.target.closest("[data-select]");
          if (hex) {
            const idx = +hex.dataset.select;
            selectGoal(idx);
            // На мобильном (где компактная панель превью скрыта) тап по карточке открывает «Анализ» при наличии деталей
            if (window.innerWidth <= 640 && items[idx] && extraOf(items[idx])) {
              openModal(items[idx], hex, idx + 1);
            }
          }
        });

        ctx.listen(root, "keydown", (e) => {
          if (dlg.open) return;
          const hex = e.target.closest?.("[data-select]");
          if (hex && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            const idx = +hex.dataset.select;
            selectGoal(idx);
            if (window.innerWidth <= 640 && items[idx] && extraOf(items[idx])) openModal(items[idx], hex, idx + 1);
          }
        });

        ctx.listen(document, "keydown", (e) => {
          if (dlg.open || document.querySelector("#lightbox[open]")) return;
          if (e.target?.closest?.("input, textarea, select")) return;
          if (e.key === "ArrowLeft") selectGoal(selected - 1);
          else if (e.key === "ArrowRight") selectGoal(selected + 1);
        });

        ctx.listen(dlg, "click", (e) => {
          if (e.target === dlg || e.target.closest(".sn-an-close")) dlg.close();
        });
        ctx.listen(dlg, "keydown", (e) => {
          if (e.key === "Escape") e.stopPropagation();
        });
        ctx.listen(dlg, "close", () => from?.focus());
        ctx.onCleanup(() => dlg.open && dlg.close());
      }

      // ---------- быстрая и надёжная заставка входа (гарантированное снятие всех оверлеев < 2.1 с!) ----------
      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("sn-wake"));
        const handedTitle = ctx.handoff?.layers.find((l) => l.classList.contains("sn-title"));
        if (!motion) {
          handed?.remove();
          handedTitle?.remove();
          return;
        }

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        let wake = handed;
        let title = handedTitle;
        let hold;
        let ready;

        if (wake?.snWake && title) {
          const since = performance.now() - (ctx.handoff.data.started ?? 0);
          hold = Math.max(260, (ctx.handoff.data.seen ? HOLD.repeat : HOLD.handoff) - Math.max(0, since - CLOSE_MS));
          ready = Promise.resolve();
        } else {
          wake?.remove();
          title?.remove();
          const big = hero2x(game.hero);
          const inkUrl = `${assets}tattoos.webp`;
          wake = ctx.layer("sn-wake in direct");
          wakeScene(
            wake,
            vw,
            vh,
            { clip: screenHex(vw, vh), map: faceMap(vw, vh), dark: 0.72, ink: 0, deep: 1 },
            () => ({ art: bmp(big), ink: bmp(inkUrl) }),
          );
          title = ctx.layer("sn-title");
          title.innerHTML = titleHtml(game, esc);
          hold = seenBefore() ? HOLD.repeat : HOLD.direct;
          ready = within(
            [prep(big), prep(inkUrl), ...[...title.querySelectorAll("img")].map((im) => im.decode?.().catch(() => {}))],
            320,
          );
        }

        const w = wake;
        const ttl = title;
        root.classList.add("sn-intro");

        const cleanupAll = () => {
          w.remove();
          ttl.remove();
          root.classList.remove("sn-intro");
        };

        ready.then(() => {
          if (!w.isConnected) return;
          const s = w.snWake;
          s.go("dark", 0.78, 360);
          s.go("ink", 1, 340);
          s.go("lit", 1, 560, EASE_LIT);
          s.go("flare", 0.9, 260, EASE);
          s.go("map", faceMap(vw, vh, 1.04), 1200, LINEAR);
          ttl.classList.add("in");
        });

        let opened = false;
        const open = () => {
          if (opened) return;
          opened = true;
          const s = w.snWake;
          if (s) {
            s.go("lit", 0, 420, EASE_RETREAT);
            s.go("flare", 0, 460, EASE_RETREAT);
            const hx = vw / 2;
            const hy = vh * 0.44;
            const rMax = Math.hypot(Math.max(hx, vw - hx), Math.max(hy, vh - hy)) / Math.cos(Math.PI / 6) + 28;
            s.set("hole", [hx, hy, 0]);
            s.go("hole", [hx, hy, rMax], 680, EASE_REVEAL, 120);
          }
          flyTitle(ttl);
          later(() => root.classList.remove("sn-intro"), 440);
          later(() => ttl.remove(), 760);
          later(cleanupAll, 860);
        };

        function flyTitle(el) {
          const from = el.querySelector("img, span");
          const to = root.querySelector(".sn-head-logo img, .sn-head-logo .sn-head-name");
          if (!from || !to) {
            el.classList.add("out");
            return;
          }
          const a = from.getBoundingClientRect();
          const b = to.getBoundingClientRect();
          if (!a.width || !b.width) {
            el.classList.add("out");
            return;
          }
          from.style.transformOrigin = "0 0";
          from.style.transition = "transform 0.56s cubic-bezier(0.55, 0, 0.25, 1), opacity 0.56s ease";
          from.style.transform = `translate(${(b.left - a.left).toFixed(1)}px, ${(b.top - a.top).toFixed(1)}px) scale(${(b.width / a.width).toFixed(4)})`;
          later(() => el.classList.add("out"), 380);
        }

        later(open, hold);
        // Жёсткая страховка: даже при медленной загрузке заставка никогда не застрянет поверх страницы!
        later(cleanupAll, hold + 1150);

        ctx.onCleanup(cleanupAll);
        for (const type of ["pointerdown", "keydown", "wheel"]) {
          ctx.listen(window, type, open, { passive: true, once: true });
        }
      }
    },
  });
})();
