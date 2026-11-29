// Granblue Fantasy: Relink — «Небесный путь Грандсайфера».
// Всё своё, в акварельно-штриховой эстетике CyDesignation и UI игры (Доска заданий Сьерокарте, Дневник Лирии,
// шкала Skybound Art и крылатый бело-золотой «Грандсайфер»):
//  · баннер на главной — облачный силуэт неба без прямоугольной рамки, курс через 6 разных островов архипелага
//    Зегагранде, бело-золотой крылатый «Грандсайфер», отдельный сапфирово-золотой медальон прогресса и логотип на
//    глубокой лазури. При наведении маршрут вспыхивает золотом, на пройденных островах зажигаются кристаллы-маяки,
//    за кораблём тянутся голубые ленты эфира;
//  · при наведении на главную — вокруг баннера раскрывается золотая небесная карта-астролябия с кольцами курса,
//    потоки лазурных лент и крыльев света, вечернее небо и летящий вдали «Грандсайфер»;
//  · заставка — Chain Burst: 5 диагональных панелей экипажа врезаются в экран сверху и снизу, поверх — логотип;
//    на странице панели разлетаются, открывая небо;
//  · страница — взгляд с бело-золотой палубы «Грандсайфера» (астролябия-штурвал с кристаллами SBA и счётчиком)
//    вдоль бесшовного многослойного небесного пути от дневной лазури к тёплому золоту Эсталюсии: задания оформлены
//    как пергаментные бланки Сьерокарте с сапфировой шапкой и звёздами-трофеями над парящими островами.
(() => {
  "use strict";

  const ID = "granblue-fantasy-relink";
  const CREW_WIDE = ["katalina", "rackam", "gran", "io", "eugen"];
  const CREW_NARROW = ["katalina", "gran", "io"];
  const SLIDE = 480;
  const STAGGER = 65;
  const HOLD = { direct: 950, repeat: 480, handoff: 520, first: 880 };

  // 6 разных островов архипелага Зегагранде для баннера (без клонирования подряд)
  const BAN_ISLES = [
    "island-folca",
    "island",
    "island-sanctuary",
    "island-mesa",
    "island-b",
    "island-snow",
  ];

  // 3 широких парящих плато для страницы: файл, пропорция (высота/ширина), уровень плато
  const ROCKS = [
    ["island-wide", 543 / 1000, 0.26],
    ["island-wide-b", 657 / 1000, 0.4],
    ["island-wide-c", 575 / 1000, 0.43],
  ];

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
      const seen = sessionStorage.getItem("gf-chain") === "1";
      sessionStorage.setItem("gf-chain", "1");
      return seen;
    } catch {
      return false;
    }
  }

  const rnd = (i, k) => ((Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
  const f1 = (v) => Math.round(v * 10) / 10;

  function curveSegs(pts, startDown = false) {
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] ?? pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] ?? p2;
      let c1x = p1[0] + (p2[0] - p0[0]) / 6;
      let c1y = p1[1] + (p2[1] - p0[1]) / 6;
      let c2x = p2[0] - (p3[0] - p1[0]) / 6;
      let c2y = p2[1] - (p3[1] - p1[1]) / 6;
      if (startDown && i === 0) {
        // Плавный выход строго вниз из-под астролябии-штурвала без бокового крюка
        const dy = Math.max(36, (p2[1] - p1[1]) * 0.55);
        c1x = p1[0];
        c1y = p1[1] + dy;
        c2x = p2[0];
        c2y = p2[1] - Math.min(48, dy * 0.6);
      }
      segs.push(` C${f1(c1x)} ${f1(c1y)} ${f1(c2x)} ${f1(c2y)} ${f1(p2[0])} ${f1(p2[1])}`);
    }
    return segs;
  }
  const pathD = (pts, segs) => (pts.length ? `M${f1(pts[0][0])} ${f1(pts[0][1])}${segs.join("")}` : "");

  const titleHtml = (game, esc, cls) =>
    game.logo ? `<img class="${cls}" src="${esc(game.logo)}" alt="">` : `<span class="${cls} gf-title-txt">${esc(game.title)}</span>`;

  function decoded(imgs, ms) {
    return Promise.race([Promise.all(imgs.map((im) => im.decode?.().catch(() => {}))), new Promise((r) => setTimeout(r, ms))]);
  }

  // Чёткий геральдический вымпел «Грандсайфера» с 8-лучевой звездой и золотой вышивкой
  const FLAG = `<svg viewBox="0 0 88 58" aria-hidden="true">
    <defs>
      <linearGradient id="gf-fl-blue" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#2b64c6"/>
        <stop offset="55%" stop-color="#173d88"/>
        <stop offset="100%" stop-color="#0f285e"/>
      </linearGradient>
      <linearGradient id="gf-fl-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fff4cc"/>
        <stop offset="50%" stop-color="#e3b24a"/>
        <stop offset="100%" stop-color="#9e6d1c"/>
      </linearGradient>
    </defs>
    <path d="M2 5 C22 0 42 9 64 5 C73 3 80 3 86 6 L73 27 L86 49 C74 46 65 46 56 49 C37 54 19 44 2 49 Z" fill="url(#gf-fl-blue)" stroke="url(#gf-fl-gold)" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M5 10 C23 6 42 14 63 10 C71 8 76 8 80 10" fill="none" stroke="#f7dc8d" stroke-width="1.3" opacity="0.9"/>
    <path d="M5 44 C23 39 41 48 61 44 C69 42 75 42 79 44" fill="none" stroke="#f7dc8d" stroke-width="1.3" opacity="0.85"/>
    <path d="M35 16 L37.6 24.4 L46 27 L37.6 29.6 L35 38 L32.4 29.6 L24 27 L32.4 24.4 Z" fill="url(#gf-fl-gold)"/>
    <circle cx="35" cy="27" r="2.2" fill="#8fd8ff"/>
  </svg>`;

  // Астролябия и небесные крылья света для фоновой сцены при наведении на баннер
  function stageAstrolabeSvg() {
    const ticks = Array.from({ length: 72 }, (_, i) => {
      const a = (i * 5 * Math.PI) / 180;
      const major = i % 6 === 0;
      const r1 = major ? 314 : 322;
      const r2 = 334;
      return `<line x1="${f1(Math.cos(a) * r1)}" y1="${f1(Math.sin(a) * r1)}" x2="${f1(Math.cos(a) * r2)}" y2="${f1(Math.sin(a) * r2)}" stroke-width="${major ? 1.8 : 0.9}" opacity="${major ? 0.8 : 0.42}"/>`;
    }).join("");
    const diamonds = Array.from({ length: 8 }, (_, i) => {
      const a = i * 45;
      return `<g transform="rotate(${a}) translate(0 -344)"><path d="M0 -10 L6 0 L0 10 L-6 0 Z" fill="#90dcff" stroke="#ffe599" stroke-width="1.4"/></g>`;
    }).join("");
    return `<svg class="gf-st-astro-svg" viewBox="-420 -420 840 840" aria-hidden="true">
      <defs>
        <linearGradient id="gf-ast-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#fff8da"/>
          <stop offset="50%" stop-color="#f0be56"/>
          <stop offset="100%" stop-color="#88dcff"/>
        </linearGradient>
      </defs>
      <g class="astro-outer" fill="none" stroke="url(#gf-ast-g)">
        <circle r="404" stroke-width="1.6" stroke-dasharray="10 10" opacity="0.72"/>
        <circle r="356" stroke-width="2.4" opacity="0.92"/>
        <circle r="320" stroke-width="1.4" opacity="0.7"/>
        ${ticks}
        ${diamonds}
      </g>
      <g class="astro-inner" fill="none" stroke="url(#gf-ast-g)">
        <circle r="264" stroke-width="2" stroke-dasharray="20 8 5 8" opacity="0.82"/>
        <circle r="208" stroke-width="1.3" opacity="0.62"/>
        <ellipse rx="360" ry="140" transform="rotate(-16)" stroke-width="1.7" opacity="0.62"/>
        <ellipse rx="360" ry="140" transform="rotate(16)" stroke-width="1.7" opacity="0.62"/>
        <path d="M0 -340 L14 -24 L340 0 L14 24 L0 340 L-14 24 L-340 0 L-14 -24 Z" stroke-width="1.6" opacity="0.55"/>
      </g>
    </svg>`;
  }

  function stageRibbonsSvg() {
    return `<svg class="gf-st-wings-svg" viewBox="0 0 1440 640" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="gf-rib-l" x1="0" y1="0.5" x2="1" y2="0.5">
          <stop offset="0%" stop-color="#60c8ff" stop-opacity="0.15"/>
          <stop offset="28%" stop-color="#8be2ff" stop-opacity="0.82"/>
          <stop offset="72%" stop-color="#fff4c8" stop-opacity="0.85"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
        <linearGradient id="gf-rib-r" x1="1" y1="0.5" x2="0" y2="0.5">
          <stop offset="0%" stop-color="#60c8ff" stop-opacity="0.15"/>
          <stop offset="28%" stop-color="#8be2ff" stop-opacity="0.82"/>
          <stop offset="72%" stop-color="#fff4c8" stop-opacity="0.85"/>
          <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <g fill="none" stroke-linecap="round">
        <path d="M720 320 C540 210 290 80 0 140" stroke="url(#gf-rib-l)" stroke-width="14" opacity="0.78"/>
        <path d="M720 320 C520 265 260 225 0 305" stroke="url(#gf-rib-l)" stroke-width="7" opacity="0.9"/>
        <path d="M720 320 C550 375 300 495 10 470" stroke="url(#gf-rib-l)" stroke-width="11" opacity="0.72"/>
        <path d="M720 320 C590 150 380 40 120 40" stroke="#ffe599" stroke-width="3.5" opacity="0.65"/>
        <path d="M720 320 C900 210 1150 80 1440 140" stroke="url(#gf-rib-r)" stroke-width="14" opacity="0.78"/>
        <path d="M720 320 C920 265 1180 225 1440 305" stroke="url(#gf-rib-r)" stroke-width="7" opacity="0.9"/>
        <path d="M720 320 C890 375 1140 495 1430 470" stroke="url(#gf-rib-r)" stroke-width="11" opacity="0.72"/>
        <path d="M720 320 C850 150 1060 40 1320 40" stroke="#ffe599" stroke-width="3.5" opacity="0.65"/>
      </g>
    </svg>`;
  }

  // ---------- острова на баннере: 6 разных силуэтов Зегагранде волной по морю облаков ----------
  function banIsles(total) {
    return Array.from({ length: total }, (_, i) => {
      const k = total > 1 ? i / (total - 1) : 0.5;
      return {
        x: 9 + k * 82,
        y: 66 + Math.sin(i * 1.55 + 0.5) * 6.5 + (rnd(i, 1) - 0.5) * 3,
        s: 0.88 + rnd(i, 2) * 0.24,
        v: BAN_ISLES[i % BAN_ISLES.length],
        flip: i >= BAN_ISLES.length && i % 2 === 1,
      };
    });
  }

  // ---------- Chain Burst: косые панели во всю высоту (9/10, сохраняем без изменений!) ----------
  function chainScene(layer, assets, vw, vh, veil) {
    const crew = vw < 640 ? CREW_NARROW : CREW_WIDE;
    const n = crew.length;
    const slant = Math.round(Math.min(vh * 0.2, vw * 0.22));
    const W = (vw + slant) / n;
    layer.style.setProperty("--sl", `${slant}px`);
    layer.innerHTML = `
      ${veil ? `<i class="gf-chain-veil"></i>` : ""}
      ${crew
        .map((k, i) => {
          const ix = i === n - 1 ? -0.42 : i === 0 ? 0.12 : 0;
          return `
        <div class="gf-cp ${i % 2 ? "up" : "down"}" style="left:${f1(-slant + i * W)}px;width:${f1(W + slant)}px;--i:${i};--o:${Math.abs(i - (n - 1) / 2)};--h:${Math.round((i - (n - 1) / 2) * 9)}deg;--ix:${ix}">
          <div class="gf-cp-in"><i class="gf-cp-burst"></i><span class="gf-cp-art"><img src="${assets}chain-${k}.webp" alt=""></span><i class="gf-cp-gloss"></i></div>
        </div>`;
        })
        .join("")}
      <i class="gf-chain-flash"></i>`;
    layer.gfCount = n;
    return [...layer.querySelectorAll("img")];
  }
  const landMs = (n) => STAGGER * (n - 1) + Math.round(SLIDE * 0.62);
  const TITLE_LEAD = 120;
  const BUILD_LAG = 300;
  const SHINE_AFTER = 450;

  GameThemes.register("granblue-fantasy-relink", {
    // ---------- главная: облачный небесный путь Зегагранде ----------
    banner(b) {
      const A = b.assets;
      warm(
        [
          "sky.webp",
          "cloud-band.webp",
          "cloud-a.webp",
          "cloud-c.webp",
          "grandcypher.webp",
          ...BAN_ISLES.map((v) => `${v}.webp`),
          ...CREW_WIDE.map((k) => `chain-${k}.webp`),
        ].map((n) => A + n),
      );
      warm([b.game.logo]);
      const { done, total } = b.progress;
      const pts = banIsles(total);
      // На 375px оставляем 5 знаковых островов (первый, последний и равномерно между ними),
      // чтобы они не слипались в кашу, а все 10 кристаллов-маяков на маршруте остаются видны
      const keepMobile = new Set();
      if (total <= 5) {
        for (let i = 0; i < total; i++) keepMobile.add(i);
      } else {
        for (let m = 0; m < 5; m++) keepMobile.add(Math.round((m * (total - 1)) / 4));
      }

      const isles = pts
        .map((p, i) => {
          const on = i < done;
          const mCls = keepMobile.has(i) ? "" : " m-hide";
          return `<i class="gf-ban-isle ${on ? "on" : ""}${mCls}" style="left:${f1(p.x)}%;top:${f1(p.y)}%;--s:${p.s.toFixed(2)};--d:${(-rnd(i, 4) * 6).toFixed(2)}s;--i:${i}">
            <img class="${p.flip ? "flip" : ""}" src="${A}${p.v}.webp" alt="">
            ${on ? `<i class="gf-ban-beacon"></i>` : ""}
          </i>`;
        })
        .join("");

      const rp = [[3, pts.length ? pts[0].y + 5 : 68], ...pts.map((p) => [p.x * 10, p.y])];
      const segs = curveSegs(rp);
      const gems = pts
        .map((p, i) => {
          const on = i < done;
          return `<i class="gf-ban-gem ${on ? "on" : ""}" style="left:${f1(p.x)}%;top:${f1(p.y)}%;--i:${i}"></i>`;
        })
        .join("");

      const k = Math.min(done, pts.length);
      const isle = k > 0 ? pts[k - 1] : { x: 8, y: pts.length ? pts[0].y + 2 : 64 };
      // Корабль держим в чистом правом небе с запасом от краёв
      const at = { x: Math.min(Math.max(isle.x - 5, 10), 82), y: Math.min(isle.y - 12, 49) };
      const to = pts[k] ?? { x: at.x + 2.5, y: at.y - 10 };
      const go = { x: (to.x - at.x) * 0.55, y: (to.y - at.y) * 0.55 };

      // Разводим логотип (в глубокой лазури), медальон счётчика и корабль так, чтобы они НИКОГДА не перекрывались
      const shipRight = at.x >= 46;
      const logoX = !total ? 50 : shipRight ? 30 : 70;
      const medCls = !total ? "" : shipRight ? "pos-mid-r" : "pos-mid-l";

      b.el.innerHTML = `
        <span class="gf-ban">
          <span class="gf-ban-scene" aria-hidden="true">
            <span class="gf-ban-air">
              <i class="gf-ban-sky"></i>
              <i class="gf-ban-logo-halo" style="left:${logoX}%"></i>
              <i class="gf-ban-ship-halo" style="left:${f1(at.x)}%;top:${f1(at.y)}%"></i>
              <i class="gf-ban-sun" style="left:${logoX}%"></i>
            </span>
            <img class="gf-ban-sea s1" src="${A}cloud-a.webp" alt="">
            <img class="gf-ban-sea s2" src="${A}cloud-band.webp" alt="">
            <img class="gf-ban-sea s3" src="${A}cloud-a.webp" alt="">
            ${
              total
                ? `<svg class="gf-ban-route" viewBox="0 0 1000 100" preserveAspectRatio="none">
                    <path class="all" d="${pathD(rp, segs)}"/>
                    <path class="past-glow" d="${pathD(rp, segs.slice(0, done))}"/>
                    <path class="past" d="${pathD(rp, segs.slice(0, done))}"/>
                  </svg>
                  ${gems}`
                : ""
            }
            ${isles}
            <img class="gf-ban-crown c1" src="${A}cloud-a.webp" alt="">
            <img class="gf-ban-crown c2" src="${A}cloud-a.webp" alt="">
            <img class="gf-ban-crown c3" src="${A}cloud-c.webp" alt="">
            <span class="gf-ban-logo" style="left:${logoX}%">${b.art.logo('class="gf-ban-logo-img" alt=""') || `<span class="gf-title-txt">${b.esc(b.game.title)}</span>`}</span>
            ${
              total
                ? `<span class="gf-ban-med ${medCls}">
                    <i class="gf-ban-med-gem l"></i>
                    <span class="gf-ban-med-num"><b>${done}</b><i>/</i><span>${total}</span></span>
                    <i class="gf-ban-med-gem r"></i>
                  </span>`
                : ""
            }
            <span class="gf-ban-ship" style="left:${f1(at.x)}%;top:${f1(at.y)}%;--gx:${f1(go.x)};--gy:${f1(go.y)}">
              <span class="gf-ban-hull">
                <svg class="gf-ban-ether" viewBox="0 0 190 74" aria-hidden="true">
                  <defs>
                    <linearGradient id="gf-eth" x1="0" y1="0.5" x2="1" y2="0.5">
                      <stop offset="0%" stop-color="#68d2ff" stop-opacity="0"/>
                      <stop offset="45%" stop-color="#8ae2ff" stop-opacity="0.92"/>
                      <stop offset="100%" stop-color="#fff8d6" stop-opacity="1"/>
                    </linearGradient>
                  </defs>
                  <path d="M4 28 C58 12 120 44 186 28" stroke="url(#gf-eth)" stroke-width="5.2" fill="none" stroke-linecap="round"/>
                  <path d="M18 46 C76 58 128 28 186 40" stroke="url(#gf-eth)" stroke-width="3.2" fill="none" stroke-linecap="round" opacity="0.9"/>
                  <path d="M34 14 C86 26 132 10 182 20" stroke="#ffe9a6" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.9"/>
                </svg>
                <img src="${A}grandcypher.webp" alt="">
              </span>
            </span>
          </span>
          <i class="gf-ban-focus" aria-hidden="true"></i>
          <span class="gf-sr">${b.esc(b.game.title)}. ${total ? `Выполнено ${done} из ${total} условий закрытия` : "Условия ещё не заданы"}</span>
        </span>`;
    },

    // ---------- главная: событие Skybound Art — золотая астролябия, крылья света и «Грандсайфер» ----------
    stage(s) {
      const A = s.assets;
      const clouds = Array.from({ length: 6 }, (_, i) => {
        const ang = (i / 6) * Math.PI * 2 + 0.35;
        const R = 44 + rnd(i, 2) * 18;
        return `<img class="gf-st-cl" src="${A}${i % 2 ? "cloud-c" : "cloud-a"}.webp" alt="" style="--dx:${f1(Math.cos(ang) * R)}vmax;--dy:${f1(Math.sin(ang) * R * 0.58)}vmax;--s:${(0.65 + rnd(i, 3) * 0.45).toFixed(2)};--f:${i % 2 ? -1 : 1};--d:${Math.round(rnd(i, 5) * 180)}ms">`;
      }).join("");
      // Размещаем яркие звёзды-искры эфира преимущественно в видимых боковых и верхних полях экрана вокруг списка
      const motes = Array.from({ length: 22 }, (_, i) => {
        const edge = i % 3 === 0 ? 2 + rnd(i, 1) * 12 : i % 3 === 1 ? 86 + rnd(i, 1) * 12 : 12 + rnd(i, 1) * 76;
        const top = i % 3 === 2 ? 2 + rnd(i, 2) * 12 : 8 + rnd(i, 2) * 84;
        return `<i class="gf-st-mote" style="--mx:${f1(edge)}vw;--my:${f1(top)}vh;--ms:${f1(6 + rnd(i, 3) * 10)}px;--md:${f1(2.8 + rnd(i, 4) * 3.4)}s;--ml:${f1(-rnd(i, 5) * 4)}s"></i>`;
      }).join("");
      s.el.innerHTML = `
        <div class="gf-st" aria-hidden="true">
          <i class="gf-st-sky"></i>
          <i class="gf-st-dusk"></i>
          <i class="gf-st-rays"></i>
          <div class="gf-st-wings">${stageRibbonsSvg()}</div>
          <div class="gf-st-astro">${stageAstrolabeSvg()}</div>
          <i class="gf-st-glow"></i>
          ${clouds}
          <div class="gf-st-motes">${motes}</div>
          <span class="gf-st-ship"><img src="${A}grandcypher.webp" alt=""></span>
          <i class="gf-st-vig"></i>
        </div>`;
    },

    // ---------- главная: Chain Burst — панели с экипажем врезаются в экран ----------
    cover(t) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const layer = t.layer("gf-chain");
      const imgs = chainScene(layer, t.assets, vw, vh, false);
      const title = t.layer("gf-chain-title");
      title.innerHTML = `<i class="gf-chain-band"></i>${titleHtml(t.game, t.esc, "gf-chain-logo")}`;
      warm(["sky.webp", "rail-gc-tile.webp", "grandcypher.webp", "filigree.webp", "island-sanctuary.webp", ...ROCKS.map((r) => `${r[0]}.webp`)].map((n) => t.assets + n));
      fetch(`data/conditions/${ID}.json`)
        .then((res) => (res.ok ? res.json() : null))
        .then((c) => warm((c?.groups ?? []).flatMap((gr) => gr.goals ?? []).slice(0, 4).map((g) => g.image)))
        .catch(() => {});
      t.data.seen = seenBefore();
      const n = layer.gfCount;
      return decoded([...imgs, ...title.querySelectorAll("img")], 120).then(
        () =>
          new Promise((resolve) => {
            t.data.started = performance.now();
            requestAnimationFrame(() => {
              void layer.offsetWidth;
              layer.classList.add("in");
            });
            setTimeout(() => {
              layer.classList.add("landed");
              title.classList.add("in");
            }, landMs(n) - TITLE_LEAD);
            setTimeout(resolve, landMs(n) + BUILD_LAG);
          }),
      );
    },

    // ---------- страница игры — с палубы «Грандсайфера» через Небесное царство ----------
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

      root.classList.add("gf");
      root.innerHTML = pageHtml();
      const voyage = root.querySelector(".gf-voyage");
      const isles = [...root.querySelectorAll(".gf-isle")];

      if (total) {
        chart();
        later(() => root.querySelectorAll(".gf-shot img, .gf-gal img").forEach((im) => im.decode?.().catch(() => {})), 300);
      }
      sky();
      intro();

      return () => root.classList.remove("gf");

      // ---------- разметка страницы ----------
      function pageHtml() {
        const nb = ctx.neighbors ?? {};
        // Распределяем 20 живописных облаков по ВСЕЙ высоте страницы (от 4% до 97%), без обрыва на первом экране
        const cloudCount = Math.max(12, Math.min(24, total * 2 + 4));
        const clouds = Array.from({ length: cloudCount }, (_, i) => {
          const yPct = 4 + (i / Math.max(1, cloudCount - 1)) * 92;
          const side = i % 2 === 0 ? 4 + rnd(i, 1) * 28 : 68 + rnd(i, 1) * 28;
          const xPct = i % 5 === 2 ? 36 + rnd(i, 2) * 28 : side;
          const kind = i % 4 === 1 ? "cloud-band" : i % 3 === 0 ? "cloud-a" : "cloud-c";
          const wPx = Math.round((kind === "cloud-band" ? 480 : kind === "cloud-a" ? 340 : 250) + rnd(i, 3) * 190);
          const warmCls = yPct > 68 ? " dusk" : "";
          const op = (0.48 + rnd(i, 4) * 0.36).toFixed(2);
          return `<img class="gf-cl${warmCls}" src="${assets}${kind}.webp" alt="" style="left:${f1(xPct)}%;top:${f1(yPct)}%;width:${wPx}px;opacity:${op};--f:${rnd(i, 5) < 0.5 ? -1 : 1};--sp:${(0.4 + rnd(i, 6) * 0.8).toFixed(2)};--ph:${(rnd(i, 7) * 6.28).toFixed(2)}">`;
        }).join("");

        return `
          <div class="gf-sky" aria-hidden="true">
            <i class="gf-sky-top"></i>
            <i class="gf-sky-glow"></i>
            <svg class="gf-sky-chart" viewBox="0 0 1200 2400" preserveAspectRatio="xMidYMin slice">
              <g fill="none" stroke="rgba(255, 245, 214, 0.34)" stroke-width="1.2">
                <circle cx="240" cy="480" r="320" stroke-dasharray="10 12"/>
                <circle cx="240" cy="480" r="240"/>
                <circle cx="980" cy="1120" r="360" stroke-dasharray="14 10"/>
                <circle cx="980" cy="1120" r="270"/>
                <circle cx="260" cy="1760" r="340" stroke-dasharray="8 12"/>
                <circle cx="600" cy="2220" r="420" stroke-dasharray="16 10"/>
                <path d="M0 320 Q600 540 1200 280"/>
                <path d="M0 980 Q600 760 1200 1040"/>
                <path d="M0 1580 Q600 1820 1200 1520"/>
              </g>
            </svg>
            ${clouds}
          </div>
          <div class="gf-page">
            <header class="gf-head">
              <a class="gf-back" href="#/"><span>К списку игр</span></a>
              <div class="gf-head-cloud" aria-hidden="true">
                <img class="c1" src="${assets}cloud-a.webp" alt="">
                <img class="c2" src="${assets}cloud-band.webp" alt="">
                <img class="c3" src="${assets}cloud-c.webp" alt="">
              </div>
              <div class="gf-logo-wrap">
                <i class="gf-logo-halo" aria-hidden="true"></i>
                <h1 class="gf-logo">${game.logo ? `<img src="${esc(game.logo)}" alt="${esc(game.title)}">` : `<span class="gf-title-txt">${esc(game.title)}</span>`}</h1>
              </div>
              <div class="gf-deck">
                <i class="gf-rail" aria-hidden="true"></i>
                ${total ? helmHtml() : ""}
              </div>
            </header>
            ${
              total
                ? `<main class="gf-voyage" aria-label="Условия закрытия">
                    <svg class="gf-route" aria-hidden="true"><path class="all"/><path class="past-glow"/><path class="past"/><g class="dots"></g></svg>
                    ${items.map((g, i) => isleHtml(g, i)).join("")}
                    <div class="gf-dest ${done === total ? "lit" : ""}" aria-hidden="true">
                      <i class="gf-dest-rays"></i>
                      <i class="gf-dest-ring"></i>
                      <img class="gf-dest-isle" src="${assets}island-sanctuary.webp" alt="">
                      <img class="gf-dest-cloud" src="${assets}cloud-band.webp" alt="">
                      <i class="gf-dest-star"></i>
                    </div>
                    <div class="gf-ship" aria-hidden="true"><div class="gf-ship-bob"><img src="${assets}grandcypher.webp" alt=""></div></div>
                  </main>`
                : `<main class="gf-voyage gf-empty"><p class="gf-empty-note">Условия закрытия для этой игры ещё не заданы.</p></main>`
            }
            <nav class="gf-nav" aria-label="Другие игры">
              ${nb.prev ? `<a class="prev" href="${esc(nb.prev.href)}"><span>${esc(nb.prev.title)}</span></a>` : ""}
              <a class="home" href="#/"><span>К списку игр</span></a>
              ${nb.next ? `<a class="next" href="${esc(nb.next.href)}"><span>${esc(nb.next.title)}</span></a>` : ""}
            </nav>
          </div>`;
      }

      // Небесный компас-астролябия и кольцо кристаллов SBA «Грандсайфера» (удобные поля для 10 / 10 на 1280 и 375px)
      function helmHtml() {
        const pct = total ? done / total : 0;
        const arcR = 86;
        const circ = 2 * Math.PI * arcR;
        const dash = (circ * pct).toFixed(1);
        const spokes = Array.from({ length: total }, (_, i) => {
          const a = (i / total) * 360;
          const on = items[i].done;
          return `<g class="sp ${on ? "on" : ""}" transform="rotate(${a.toFixed(2)})">
            <path class="arm" d="M-2.8 -52 L-1.8 -86 L1.8 -86 L2.8 -52 Z"/>
            <path class="fin" d="M-4.6 -92 L0 -122 L4.6 -92 L0 -84 Z"/>
            <path class="gem" d="M0 -114 L3.4 -101 L0 -91 L-3.4 -101 Z"/>
          </g>`;
        }).join("");
        const ticks = Array.from({ length: 36 }, (_, i) => {
          const a = (i * 10 * Math.PI) / 180;
          const r1 = i % 3 === 0 ? 73 : 76;
          const r2 = 81;
          return `<line x1="${f1(Math.sin(a) * r1)}" y1="${f1(-Math.cos(a) * r1)}" x2="${f1(Math.sin(a) * r2)}" y2="${f1(-Math.cos(a) * r2)}" stroke="${i % 3 === 0 ? "#ffe59c" : "rgba(255,235,175,0.55)"}" stroke-width="${i % 3 === 0 ? 1.5 : 0.9}"/>`;
        }).join("");

        return `
          <div class="gf-helm" role="img" aria-label="Выполнено ${done} из ${total} условий закрытия">
            <svg class="gf-helm-wheel" viewBox="-134 -134 268 268" aria-hidden="true">
              <defs>
                <linearGradient id="gf-gold" x1="0" y1="-1" x2="0" y2="1">
                  <stop offset="0%" stop-color="#fff7d6"/>
                  <stop offset="45%" stop-color="#e5b44c"/>
                  <stop offset="100%" stop-color="#8d5e14"/>
                </linearGradient>
                <linearGradient id="gf-ivory" x1="0" y1="-1" x2="0" y2="1">
                  <stop offset="0%" stop-color="#ffffff"/>
                  <stop offset="55%" stop-color="#f2e9d6"/>
                  <stop offset="100%" stop-color="#cbb894"/>
                </linearGradient>
                <linearGradient id="gf-sba" x1="0" y1="-1" x2="1" y2="1">
                  <stop offset="0%" stop-color="#9fe6ff"/>
                  <stop offset="50%" stop-color="#3592f0"/>
                  <stop offset="100%" stop-color="#17449c"/>
                </linearGradient>
                <linearGradient id="gf-muted" x1="0" y1="-1" x2="0" y2="1">
                  <stop offset="0%" stop-color="#b5c2d4"/>
                  <stop offset="100%" stop-color="#6d7d96"/>
                </linearGradient>
                <radialGradient id="gf-dial" cx="0.45" cy="0.35" r="0.72">
                  <stop offset="0%" stop-color="#1d448e"/>
                  <stop offset="72%" stop-color="#122b60"/>
                  <stop offset="100%" stop-color="#0b1c42"/>
                </radialGradient>
              </defs>
              <circle class="outer-glow" r="95"/>
              ${spokes}
              <circle class="rim-bg" r="86"/>
              <circle class="rim-sba" r="86" stroke-dasharray="${dash} ${circ.toFixed(1)}" transform="rotate(-90)"/>
              <circle class="rim-gold" r="91"/>
              <circle class="rim-inner" r="71"/>
              ${ticks}
              <circle class="hub" r="56"/>
              <circle class="hub-ring" r="50"/>
            </svg>
            <span class="gf-helm-count" aria-hidden="true"><b>${done}</b><i>/</i><span>${total}</span></span>
            <p class="gf-plate" aria-hidden="true">условий закрытия</p>
          </div>`;
      }

      function isleHtml(g, i) {
        const img = ctx.safeUrl(g.image);
        const fit = g.imageFit === "contain";
        const gallery = (g.gallery ?? []).map(ctx.safeUrl).filter(Boolean);
        const link = ctx.safeUrl(g.link);
        const cap = esc(g.title);
        const lists = (g.checklist ?? [])
          .filter((c) => (c.items ?? []).length)
          .map((c) => {
            const on = c.items.filter((it) => it.done).length;
            return `<div class="gf-bunting">
              <p class="gf-bunting-label">${c.label ? `${esc(c.label)} ` : ""}<b>${on}/${c.items.length}</b></p>
              <ul>${c.items.map((it, k) => `<li class="${it.done ? "on" : ""}" style="--r:${((rnd(i * 31 + k, 6) - 0.5) * 4).toFixed(1)}deg"><span>${esc(it.title)}</span></li>`).join("")}</ul>
            </div>`;
          })
          .join("");
        const [rock, ar, pl] = ROCKS[i % ROCKS.length];
        const flip = i % 4 === 1 || i % 4 === 2;
        return `
          <section class="gf-isle ${g.done ? "done" : "todo"} ${i % 2 ? "r" : "l"}" style="--d:${(-rnd(i, 5) * 7).toFixed(2)}s;--k:${(0.95 + rnd(i, 8) * 0.05).toFixed(3)};--off:${Math.round(rnd(i, 10) * 30)}px;--ar:${ar.toFixed(3)};--pl:${pl}" aria-label="№${esc(g.n)}${g.done ? ", выполнено" : ", не выполнено"}" data-gallery>
            <div class="gf-float">
              <img class="gf-rock ${flip ? "flip" : ""}" src="${assets}${rock}.webp" alt="" aria-hidden="true">
              ${g.done ? `<span class="gf-flag" aria-hidden="true"><i class="pole"></i>${FLAG}</span>` : ""}
              <article class="gf-card">
                <div class="gf-card-in">
                  <header class="gf-qbar">
                    <span class="gf-no"><i class="gf-no-gem" aria-hidden="true"></i>№<b>${esc(g.n)}</b></span>
                    ${
                      g.done
                        ? `<span class="gf-stars" aria-hidden="true"><i class="pip"></i><i class="star"></i><i class="star"></i><i class="star"></i><i class="pip"></i></span>`
                        : `<span class="gf-stars todo" aria-hidden="true"><i class="pip"></i><i class="pip"></i><i class="pip"></i></span>`
                    }
                  </header>
                  ${img ? `<figure class="gf-shot ${fit ? "fit" : ""}"><img src="${esc(img)}" alt="" decoding="async" data-zoom data-caption="${cap}"></figure>` : ""}
                  <div class="gf-text">
                    <h2 class="gf-title">${cap}</h2>
                    ${g.note ? `<blockquote class="gf-note">${esc(g.note)}</blockquote>` : ""}
                    ${g.details ? `<p class="gf-details">${esc(g.details)}</p>` : ""}
                    ${lists}
                    ${
                      gallery.length
                        ? `<div class="gf-gal">${gallery
                            .map((u) => {
                              const isChar = /\/characters\//i.test(u);
                              return `<span class="gf-gal-fr${isChar ? " char" : ""}"><img src="${esc(u)}" alt="" decoding="async" data-zoom data-caption="${cap}"></span>`;
                            })
                            .join("")}</div>`
                        : ""
                    }
                    ${link ? `<a class="gf-link" href="${esc(link)}" target="_blank" rel="noopener"><span>Подробнее&nbsp;↗</span></a>` : ""}
                  </div>
                  <i class="gf-fil tr" aria-hidden="true"></i><i class="gf-fil bl" aria-hidden="true"></i>
                </div>
                <i class="gf-card-anchor" aria-hidden="true"></i>
              </article>
              ${g.done ? "" : `<div class="gf-mist" aria-hidden="true"><img class="m1" src="${assets}cloud-c.webp" alt=""><img class="m2" src="${assets}cloud-a.webp" alt=""><img class="m3" src="${assets}cloud-c.webp" alt=""></div>`}
            </div>
          </section>`;
      }

      // ---------- карта: 10 островов по обе стороны курса, золотой маршрут, «Грандсайфер» и Эсталюсия ----------
      function chart() {
        const svg = voyage.querySelector(".gf-route");
        const all = svg.querySelector(".all");
        const pastGlow = svg.querySelector(".past-glow");
        const past = svg.querySelector(".past");
        const dots = svg.querySelector(".dots");
        const ship = voyage.querySelector(".gf-ship");
        const dest = voyage.querySelector(".gf-dest");
        const cards = isles.map((el) => el.querySelector(".gf-card"));
        let raf = 0;
        const place = () => {
          raf = 0;
          const W = voyage.clientWidth;
          const wide = W >= 820;
          voyage.classList.toggle("wide", wide);
          const top0 = parseFloat(getComputedStyle(voyage).paddingTop) || 0;
          let end;
          if (wide) {
            let yL = top0;
            let yR = top0;
            let prevTop = -1e9;
            let prevH = 0;
            isles.forEach((el, i) => {
              const right = i % 2 === 1;
              const h = cards[i].offsetHeight;
              const rock = el.querySelector(".gf-rock");
              const below = Math.max(0, rock.offsetTop + rock.offsetHeight - h);
              const top = Math.max(right ? yR : yL, prevTop + Math.min(prevH * 0.48, 250));
              el.style.top = `${Math.round(top)}px`;
              const bottom = top + h + below * 0.72 + 54;
              if (right) yR = bottom;
              else yL = bottom;
              prevTop = top;
              prevH = h;
            });
            const lastRight = (isles.length - 1) % 2 === 1;
            const dTop = Math.max(prevTop + prevH * 0.45, (lastRight ? yL : yR) - 30);
            const dX = lastRight ? W * 0.27 : W * 0.73;
            dest.style.left = `${Math.round(dX - dest.offsetWidth / 2)}px`;
            dest.style.top = `${Math.round(dTop)}px`;
            end = Math.max(yL, yR, dTop + dest.offsetHeight + 36);
            voyage.style.height = `${Math.round(end)}px`;
          } else {
            isles.forEach((el) => (el.style.top = ""));
            dest.style.top = "";
            dest.style.left = "";
            voyage.style.height = "";
          }
          isles.forEach((el) => {
            if (!el.classList.contains("done")) return;
            let inner = false;
            if (wide) {
              const r = el.getBoundingClientRect();
              const room = el.classList.contains("r") ? window.innerWidth - r.right : r.left;
              inner = room < r.width * 0.045 + 90;
            }
            el.classList.toggle("inner", inner);
          });
          const H = voyage.offsetHeight;
          const tops = [];
          const helm = root.querySelector(".gf-helm");
          const hr = helm?.getBoundingClientRect();
          const vr = voyage.getBoundingClientRect();
          const startX = hr ? hr.left + hr.width / 2 - vr.left : W * 0.5;
          const pts = [[Math.max(40, Math.min(W - 40, startX)), 0]];
          cards.forEach((c, i) => {
            const x = isles[i].offsetLeft + c.offsetLeft;
            const y = isles[i].offsetTop + c.offsetTop;
            tops.push(y);
            if (wide) pts.push([i % 2 ? x - 38 : x + c.offsetWidth + 38, y + Math.min(c.offsetHeight * 0.34, 155)]);
            else pts.push([i === 0 ? startX : i % 2 ? W * 0.78 : W * 0.22, y - 34]);
          });
          const destPt = [dest.offsetLeft + dest.offsetWidth / 2, dest.offsetTop + dest.offsetHeight * 0.22];
          pts.push(destPt);
          svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
          svg.setAttribute("width", W);
          svg.setAttribute("height", H);
          const segs = curveSegs(pts, true);
          const dAll = pathD(pts, segs);
          const dPast = pathD(pts, segs.slice(0, done === total ? segs.length : done));
          all.setAttribute("d", dAll);
          pastGlow.setAttribute("d", dPast);
          past.setAttribute("d", dPast);
          dots.innerHTML = pts
            .slice(1, -1)
            .map((p, i) => `<g class="${items[i].done ? "on" : ""}" transform="translate(${f1(p[0])} ${f1(p[1])})"><path d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z"/><circle r="2.2"/></g>`)
            .join("");

          const k = Math.min(done, total);
          const here = pts[k];
          let sx = here[0];
          let sy = here[1];
          let flip = false;
          if (wide) {
            const next = pts[k + 1] ?? destPt;
            if (k > 0) sx = W / 2;
            flip = next[0] < sx;
          } else {
            sy = k === 0 ? here[1] + 20 : tops[k - 1] - 18;
            sx = k === 0 ? here[0] : here[0];
            flip = k > 0 && (k - 1) % 2 === 1;
          }
          ship.style.left = `${f1(sx)}px`;
          ship.style.top = `${f1(sy)}px`;
          ship.classList.toggle("gf-flip", flip);
        };
        const ask = () => {
          if (!raf) raf = requestAnimationFrame(place);
        };
        place();
        ctx.onCleanup(() => cancelAnimationFrame(raf));
        if ("ResizeObserver" in window) {
          const ro = new ResizeObserver(ask);
          ro.observe(voyage);
          cards.forEach((c) => ro.observe(c));
          ctx.onCleanup(() => ro.disconnect());
        } else ctx.listen(window, "resize", ask);
        document.fonts?.ready.then(() => root.isConnected && ask());
      }

      // ---------- живое небо: мягкий горизонтальный дрейф облаков и поворот астролябии-штурвала ----------
      function sky() {
        const layer = root.querySelector(".gf-sky");
        const clouds = [...layer.querySelectorAll(".gf-cl")].map((el) => ({
          el,
          sp: parseFloat(el.style.getPropertyValue("--sp")) || 0.6,
          ph: parseFloat(el.style.getPropertyValue("--ph")) || 0,
        }));
        const wheel = root.querySelector(".gf-helm-wheel");
        if (!motion) return;
        const apply = (now, y) => {
          for (const c of clouds) {
            const xx = Math.sin(now * 0.00009 * c.sp + c.ph) * 24;
            c.el.style.transform = `translate3d(${xx.toFixed(1)}px, 0, 0) scaleX(var(--f))`;
          }
          if (wheel) wheel.style.transform = `rotate(${(y * 0.07).toFixed(2)}deg)`;
        };
        apply(performance.now(), window.scrollY);
        ctx.loop((now) => apply(now, window.scrollY));
      }

      // ---------- вход: панели Chain Burst разлетаются, и под ними открывается небо (9/10, сохраняем!) ----------
      function intro() {
        const handed = ctx.handoff?.layers.find((l) => l.classList.contains("gf-chain"));
        const handedTitle = ctx.handoff?.layers.find((l) => l.classList.contains("gf-chain-title"));
        if (!motion) {
          handed?.remove();
          handedTitle?.remove();
          return;
        }
        let layer = handed;
        let title = handedTitle;
        let hold;
        if (layer?.gfCount && title) {
          const since = performance.now() - (ctx.handoff.data.started ?? performance.now());
          hold = Math.max(HOLD.handoff, landMs(layer.gfCount) + (ctx.handoff.data.seen ? HOLD.repeat : HOLD.first) - since);
          layer.classList.add("landed");
          const H = layer;
          later(() => H.classList.add("shine"), SHINE_AFTER);
        } else {
          layer?.remove();
          title?.remove();
          layer = ctx.layer("gf-chain");
          const imgs = chainScene(layer, assets, window.innerWidth, window.innerHeight, true);
          title = ctx.layer("gf-chain-title");
          title.innerHTML = `<i class="gf-chain-band"></i>${titleHtml(game, esc, "gf-chain-logo")}`;
          const L = layer;
          const T = title;
          const start = performance.now();
          decoded([...imgs, ...T.querySelectorAll("img")], 350).then(() => {
            later(() => {
              if (!L.isConnected) return;
              void L.offsetWidth;
              L.classList.add("in");
              later(() => {
                L.classList.add("landed", "shine");
                T.classList.add("in");
              }, landMs(L.gfCount));
            }, Math.max(0, BUILD_LAG + 80 - (performance.now() - start)));
          });
          hold = BUILD_LAG + 80 + landMs(layer.gfCount) + 120 + (seenBefore() ? HOLD.repeat : HOLD.direct);
        }
        const L = layer;
        const T = title;
        let opened = false;
        const open = () => {
          if (opened) return;
          opened = true;
          T.classList.add("out");
          later(() => L.classList.add("landed", "out"), 140);
          later(() => T.remove(), 900);
          later(() => L.remove(), 1500);
        };
        later(open, hold);
        ctx.onCleanup(() => {
          L.remove();
          T.remove();
        });
        for (const type of ["pointerdown", "keydown", "wheel"]) ctx.listen(window, type, open, { passive: true, once: true });
      }
    },
  });
})();
