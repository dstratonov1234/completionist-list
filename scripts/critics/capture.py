"""Automated headless Chrome capture harness & contact-sheet builder for Theme Critics.

Captures a rich visual & diagnostic bundle for any game `<id>` using the repo's
existing `scripts/shots.mjs` over an ephemeral local HTTP server:
- Banner idle, hover, keyboard Tab-focus, and mobile 375px shots + `.cat-inner` clipping telemetry
- Entrance screencast (20–50fps) from `#/` -> `cover()` -> `#/game/<id>` -> `history.back()` + DOM leak check -> `transition_sheet.jpg`
- Direct-load desktop page (viewport + full page), mobile 375px (viewport + full page), and `prefers-reduced-motion`
- Peer comparison grids (`peer_banners.jpg` & `peer_pages.jpg`, cached across runs) so `uniqueness` critic checks cross-site differentiation
- Numbered goal illustrations contact sheet (`goal_media_sheet.jpg` + `goal_media_manifest.json`) with Cyrillic captions
- Official `hero` and `logo` reference images
"""
from __future__ import annotations

import hashlib
import http.server
import io
import json
import math
import os
import random
import socketserver
import subprocess
import textwrap
import threading
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[2]
SHOTS_SCRIPT = REPO_ROOT / "scripts" / "shots.mjs"

LEAK_CHECK_JS = """(() => {
  const keep = new Set(["stage", "list-view", "game-view", "lightbox"]);
  const extra = [...document.body.children].filter(
    (e) => !keep.has(e.id) && !["SCRIPT", "NOSCRIPT"].includes(e.tagName) && !/^fx-/.test(e.className)
  );
  return {
    hash: location.hash,
    htmlClass: document.documentElement.className,
    game: document.documentElement.dataset.game ?? null,
    leaked: extra.map((e) => e.tagName + "." + e.className),
  };
})()"""


class _QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


class LocalSiteServer:
    """Ephemeral localhost HTTP server bound to an OS-assigned free port."""

    def __init__(self, directory: Path = REPO_ROOT) -> None:
        self.directory = directory
        self._httpd: socketserver.TCPServer | None = None
        self._thread: threading.Thread | None = None
        self.port: int = 0

    def __enter__(self) -> "LocalSiteServer":
        root_str = str(self.directory)

        class _BoundHandler(_QuietHandler):
            def __init__(self, *args: Any, **kwargs: Any) -> None:
                super().__init__(*args, directory=root_str, **kwargs)

        socketserver.ThreadingTCPServer.allow_reuse_address = True
        self._httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), _BoundHandler)
        self.port = int(self._httpd.server_address[1])
        self._thread = threading.Thread(target=self._httpd.serve_forever, daemon=True)
        self._thread.start()
        return self

    def __exit__(self, *exc: Any) -> None:
        if self._httpd is not None:
            self._httpd.shutdown()
            self._httpd.server_close()
        if self._thread is not None:
            self._thread.join(timeout=3.0)


def _load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    """Pick a TTF font with full Cyrillic glyph coverage."""
    for candidate in (
        "/System/Library/Fonts/Supplemental/Arial.ttf",
        "/System/Library/Fonts/Supplemental/Arial Unicode.ttf",
        "/System/Library/Fonts/Supplemental/Tahoma.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ):
        if Path(candidate).is_file():
            try:
                return ImageFont.truetype(candidate, size=size)
            except OSError:
                continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def strip_image_metadata(path: Path, *, max_side: int | None = None) -> bytes:
    """Re-encode PNG/JPEG cleanly (stripping EXIF/tEXt metadata and optionally capping giant full-page shots)."""
    with Image.open(path) as img:
        is_png = path.suffix.lower() == ".png"
        if is_png:
            converted = img.convert("RGBA" if "A" in img.getbands() else "RGB")
        else:
            converted = img.convert("RGB")
        if max_side and max(converted.size) > max_side:
            converted.thumbnail((max_side, max_side), Image.LANCZOS)
        buf = io.BytesIO()
        if is_png:
            converted.save(buf, "PNG", optimize=True)
        else:
            converted.save(buf, "JPEG", quality=88)
        return buf.getvalue()


def _parse_shots_output(stdout: str) -> tuple[list[Any], int, list[str]]:
    evals: list[Any] = []
    error_count = 0
    error_lines: list[str] = []
    for line in stdout.splitlines():
        if line.startswith("eval: "):
            raw = line[len("eval: "):].strip()
            try:
                evals.append(json.loads(raw))
            except json.JSONDecodeError:
                evals.append(raw)
        elif line.startswith("errors: "):
            rest = line[len("errors: "):].strip()
            parts = rest.split(" ", 1)
            try:
                error_count = int(parts[0])
            except ValueError:
                error_count = 1
            if len(parts) > 1 and parts[1].strip():
                error_lines.append(parts[1].strip())
        elif line.startswith("FAIL"):
            error_count += 1
            error_lines.append(line)
    return evals, error_count, error_lines


def _run_shots(
    url: str,
    width: int,
    height: int,
    out_prefix: Path,
    steps: list[dict[str, Any]],
    *,
    reduced: bool = False,
    timeout: int = 180,
) -> dict[str, Any]:
    out_prefix.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "node",
        str(SHOTS_SCRIPT),
        url,
        str(width),
        str(height),
        str(out_prefix),
        "reduced" if reduced else "no",
        json.dumps(steps, ensure_ascii=False),
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        cwd=str(REPO_ROOT),
        timeout=timeout,
    )
    evals, error_count, error_lines = _parse_shots_output(proc.stdout)
    return {
        "returncode": proc.returncode,
        "evals": evals,
        "errors": error_count,
        "error_lines": error_lines,
        "stderr": proc.stderr.strip()[:600],
    }


def _fetch_url_bytes(url: str, *, timeout: int = 20) -> tuple[bytes | None, str]:
    """Fetch remote image with no Referer (matching `<meta name="referrer" content="no-referrer">`)."""
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            ctype = resp.headers.get("content-type", "")
            data = resp.read()
            if not ctype.startswith("image/"):
                return None, f"non-image content-type: {ctype}"
            return data, "ok"
    except (urllib.error.URLError, OSError, TimeoutError) as err:
        return None, str(err)


def _select_transition_frames(frame_paths: list[Path], max_frames: int = 16) -> list[Path]:
    """Pick frames emphasizing early cover start (first 1200ms) + smooth coverage through open."""
    if len(frame_paths) <= max_frames:
        return frame_paths
    parsed: list[tuple[int, Path]] = []
    for p in sorted(frame_paths):
        try:
            ms = int(p.stem.rsplit("_", 1)[1])
        except (IndexError, ValueError):
            ms = 0
        parsed.append((ms, p))
    parsed.sort(key=lambda x: x[0])

    # Always keep first 2 frames + last frame, plus dense samples across early/mid/late
    early = [p for ms, p in parsed if ms <= 1000]
    late = [p for ms, p in parsed if ms > 1000]

    chosen: list[Path] = []
    if early:
        target_early = min(len(early), max(6, max_frames // 2 + 2))
        idxs = sorted({round(i * (len(early) - 1) / max(1, target_early - 1)) for i in range(target_early)})
        chosen.extend(early[i] for i in idxs)
    rem = max_frames - len(chosen)
    if late and rem > 0:
        target_late = min(len(late), rem)
        idxs = sorted({round(i * (len(late) - 1) / max(1, target_late - 1)) for i in range(target_late)})
        chosen.extend(late[i] for i in idxs)
    return chosen[:max_frames]


def build_transition_sheet(cast_dir: Path, out_path: Path, *, max_frames: int = 16) -> tuple[Path | None, int]:
    frames = sorted(cast_dir.glob("*-enter*.jpg"))
    if not frames:
        return None, 0
    picked = _select_transition_frames(frames, max_frames=max_frames)
    cols = 4
    rows = math.ceil(len(picked) / cols)
    tw, th = 360, 225
    header_h = 26
    pad = 10
    canvas = Image.new("RGB", (pad + cols * (tw + pad), pad + rows * (th + header_h + pad)), (18, 20, 26))
    draw = ImageDraw.Draw(canvas)
    font = _load_font(14)

    for idx, fpath in enumerate(picked):
        col = idx % cols
        row = idx // cols
        x0 = pad + col * (tw + pad)
        y0 = pad + row * (th + header_h + pad)
        try:
            ms = int(fpath.stem.rsplit("_", 1)[1])
            label = f"#{idx + 1:02d}  +{ms} ms"
        except (IndexError, ValueError):
            label = fpath.name
        draw.rectangle([x0, y0, x0 + tw, y0 + header_h + th], fill=(28, 30, 38), outline=(70, 78, 96), width=1)
        draw.text((x0 + 8, y0 + 5), label, fill=(240, 215, 110), font=font)
        try:
            with Image.open(fpath) as im:
                rgb = im.convert("RGB")
                rgb.thumbnail((tw, th), Image.LANCZOS)
                px = x0 + (tw - rgb.width) // 2
                py = y0 + header_h + (th - rgb.height) // 2
                canvas.paste(rgb, (px, py))
        except OSError:
            draw.text((x0 + 12, y0 + header_h + 20), "IMAGE READ ERROR", fill=(255, 90, 90), font=font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, "JPEG", quality=86)
    return out_path, len(frames)


def build_goal_media_sheet(game_id: str, out_dir: Path) -> dict[str, Any]:
    """Download every goal image (no-referrer) and render a numbered Cyrillic contact sheet."""
    cond_path = REPO_ROOT / "data" / "conditions" / f"{game_id}.json"
    if not cond_path.is_file():
        return {"sheet": None, "total_goals": 0, "broken": [], "missing": [], "duplicates": []}

    cond = json.loads(cond_path.read_text(encoding="utf-8"))
    goals: list[dict[str, Any]] = []
    for gr in cond.get("groups") or []:
        for g in gr.get("goals") or []:
            goals.append(g)
    if not goals:
        return {"sheet": None, "total_goals": 0, "broken": [], "missing": [], "duplicates": []}

    url_to_goals: dict[str, list[int]] = {}
    for g in goals:
        u = str(g.get("image") or "").strip()
        if u:
            url_to_goals.setdefault(u, []).append(int(g.get("n", 0)))

    fetched: dict[str, tuple[bytes | None, str]] = {}
    unique_urls = list(url_to_goals.keys())
    if unique_urls:
        with ThreadPoolExecutor(max_workers=min(8, len(unique_urls))) as pool:
            futs = {u: pool.submit(_fetch_url_bytes, u) for u in unique_urls}
            for u, fut in futs.items():
                fetched[u] = fut.result()

    cols = 3
    rows = math.ceil(len(goals) / cols)
    tw, th = 360, 210
    cap_h = 66
    pad = 12
    canvas = Image.new("RGB", (pad + cols * (tw + pad), pad + rows * (th + cap_h + pad)), (16, 18, 24))
    draw = ImageDraw.Draw(canvas)
    font = _load_font(14)
    small_font = _load_font(12)

    broken: list[dict[str, Any]] = []
    missing: list[int] = []
    duplicates: list[dict[str, Any]] = [
        {"url": u, "goals": ns} for u, ns in url_to_goals.items() if len(ns) > 1
    ]
    manifest_items: list[dict[str, Any]] = []

    for idx, g in enumerate(goals):
        col = idx % cols
        row = idx // cols
        x0 = pad + col * (tw + pad)
        y0 = pad + row * (th + cap_h + pad)
        n = int(g.get("n", idx + 1))
        title = str(g.get("title") or "")
        done = bool(g.get("done", False))
        url = str(g.get("image") or "").strip()
        is_dup = bool(url and len(url_to_goals.get(url, [])) > 1)

        border = (78, 185, 118) if done else (85, 95, 115)
        img_status = "ok"
        im_size: tuple[int, int] | None = None

        if not url:
            border = (210, 150, 50)
            img_status = "missing"
            missing.append(n)
        else:
            raw, reason = fetched.get(url, (None, "not fetched"))
            if raw is None:
                border = (225, 70, 70)
                img_status = f"broken: {reason}"
                broken.append({"n": n, "title": title, "url": url, "reason": reason})
            else:
                try:
                    with Image.open(io.BytesIO(raw)) as im:
                        rgb = im.convert("RGB")
                        im_size = rgb.size
                        rgb.thumbnail((tw - 4, th - 4), Image.LANCZOS)
                        draw.rectangle([x0, y0, x0 + tw, y0 + th + cap_h], fill=(26, 28, 36), outline=border, width=2)
                        px = x0 + (tw - rgb.width) // 2
                        py = y0 + (th - rgb.height) // 2
                        canvas.paste(rgb, (px, py))
                except OSError as err:
                    border = (225, 70, 70)
                    img_status = f"decode error: {err}"
                    broken.append({"n": n, "title": title, "url": url, "reason": str(err)})

        if img_status != "ok":
            draw.rectangle([x0, y0, x0 + tw, y0 + th + cap_h], fill=(32, 22, 26), outline=border, width=2)
            draw.text((x0 + 12, y0 + th // 2 - 10), img_status[:44], fill=(255, 110, 110), font=font)

        if is_dup:
            draw.rectangle([x0 + tw - 84, y0 + 6, x0 + tw - 6, y0 + 26], fill=(215, 125, 25))
            draw.text((x0 + tw - 78, y0 + 9), "DUPLICATE", fill=(18, 16, 12), font=small_font)

        # Caption box
        draw.rectangle([x0 + 2, y0 + th, x0 + tw - 2, y0 + th + cap_h - 2], fill=(22, 24, 32))
        mark = "[DONE]" if done else "[TODO]"
        header = f"#{n} {mark}" + (f" ({im_size[0]}x{im_size[1]})" if im_size else "")
        draw.text((x0 + 8, y0 + th + 4), header, fill=(135, 230, 160) if done else (180, 195, 220), font=small_font)
        wrapped = textwrap.wrap(title, width=44)[:2]
        for li, line in enumerate(wrapped):
            draw.text((x0 + 8, y0 + th + 22 + li * 19), line, fill=(238, 240, 246), font=font)

        manifest_items.append(
            {
                "n": n,
                "title": title,
                "done": done,
                "image": url,
                "status": img_status,
                "size": list(im_size) if im_size else None,
                "duplicate_with": [x for x in url_to_goals.get(url, []) if x != n] if is_dup else [],
            }
        )

    out_dir.mkdir(parents=True, exist_ok=True)
    sheet_path = out_dir / "goal_media_sheet.jpg"
    canvas.save(sheet_path, "JPEG", quality=86)
    manifest = {
        "total_goals": len(goals),
        "broken_count": len(broken),
        "missing_count": len(missing),
        "duplicate_groups": duplicates,
        "broken": broken,
        "missing": missing,
        "goals": manifest_items,
    }
    (out_dir / "goal_media_manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"sheet": sheet_path, **manifest}


def _theme_cache_key(game_id: str) -> str:
    h = hashlib.sha1()
    tdir = REPO_ROOT / "themes" / game_id
    for fname in ("theme.css", "theme.js"):
        fpath = tdir / fname
        if fpath.is_file():
            h.update(fpath.read_bytes())
    return h.hexdigest()[:10]


def _capture_peers(
    target_game_id: str,
    games: list[dict[str, Any]],
    port: int,
    peers_dir: Path,
    cache_dir: Path,
) -> dict[str, Path | None]:
    """Build `peer_banners.jpg` and cached `peer_pages.jpg` of all OTHER site games."""
    peers_dir.mkdir(parents=True, exist_ok=True)
    cache_dir.mkdir(parents=True, exist_ok=True)
    peer_games = [g for g in games if g["id"] != target_game_id]
    if not peer_games:
        return {"peer_banners": None, "peer_pages": None}

    # 1. Capture full home page once & crop each peer banner via DOM rects
    list_prefix = peers_dir / "_list"
    rect_js = """(() => {
      document.querySelectorAll('.cat.collapsed .cat-toggle').forEach(b => b.click());
      return [...document.querySelectorAll('.gbanner[data-game]')].map(el => {
        const r = el.getBoundingClientRect();
        return {
          id: el.dataset.game,
          x: Math.round(r.left + window.scrollX),
          y: Math.round(r.top + window.scrollY),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
    })()"""
    res = _run_shots(
        f"http://127.0.0.1:{port}/?v={random.randint(0, 10**9)}",
        1280,
        900,
        list_prefix,
        [
            {"wait": 2400},
            {"eval": "document.querySelectorAll('.cat.collapsed .cat-toggle').forEach(b => b.click())"},
            {"wait": 600},
            {"eval": rect_js},
            {"shot": "full", "full": True},
        ],
    )
    banner_sheet: Path | None = None
    full_img_path = peers_dir / "_list-full.png"
    rects = next((ev for ev in res["evals"] if isinstance(ev, list)), [])
    if full_img_path.is_file() and rects:
        peer_rects = [r for r in rects if r.get("id") != target_game_id and r.get("w", 0) > 100]
        if peer_rects:
            with Image.open(full_img_path) as full_im:
                rgb_full = full_im.convert("RGB")
                cols = 2
                rows = math.ceil(len(peer_rects) / cols)
                tw, th = 560, 130
                hdr = 22
                pad = 10
                sheet = Image.new("RGB", (pad + cols * (tw + pad), pad + rows * (th + hdr + pad)), (14, 16, 22))
                draw = ImageDraw.Draw(sheet)
                font = _load_font(13)
                for i, r in enumerate(peer_rects):
                    c, rw = i % cols, i // cols
                    x0, y0 = pad + c * (tw + pad), pad + rw * (th + hdr + pad)
                    draw.rectangle([x0, y0, x0 + tw, y0 + hdr + th], fill=(22, 24, 32), outline=(65, 72, 88), width=1)
                    draw.text((x0 + 8, y0 + 4), str(r["id"]), fill=(240, 215, 115), font=font)
                    cx0 = max(0, r["x"] - 8)
                    cy0 = max(0, r["y"] - 20)
                    cx1 = min(rgb_full.width, r["x"] + r["w"] + 8)
                    cy1 = min(rgb_full.height, r["y"] + r["h"] + 8)
                    crop = rgb_full.crop((cx0, cy0, cx1, cy1))
                    crop.thumbnail((tw - 4, th - 4), Image.LANCZOS)
                    sheet.paste(crop, (x0 + (tw - crop.width) // 2, y0 + hdr + (th - crop.height) // 2))
                banner_sheet = peers_dir / "peer_banners.jpg"
                sheet.save(banner_sheet, "JPEG", quality=84)
        full_img_path.unlink(missing_ok=True)

    # 2. Cached desktop viewport screenshots of all peer game pages (3 parallel workers)
    def _ensure_peer_page(g: dict[str, Any]) -> tuple[str, Path | None]:
        gid = g["id"]
        ckey = _theme_cache_key(gid)
        cached = cache_dir / f"{gid}_{ckey}.png"
        if cached.is_file():
            return gid, cached
        tmp_prefix = cache_dir / f"_tmp_{gid}_{random.randint(1000, 9999)}"
        _run_shots(
            f"http://127.0.0.1:{port}/?v={random.randint(0, 10**9)}#/game/{gid}",
            1280,
            800,
            tmp_prefix,
            [{"wait": 2800}, {"shot": "p"}],
            reduced=True,  # Skip long intro animations so we immediately capture the settled game page
            timeout=90,
        )
        shot = tmp_prefix.parent / f"{tmp_prefix.name}-p.png"
        if shot.is_file():
            shot.replace(cached)
            return gid, cached
        return gid, None

    page_shots: list[tuple[str, Path]] = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        for gid, p in pool.map(_ensure_peer_page, peer_games):
            if p is not None:
                page_shots.append((gid, p))

    page_sheet: Path | None = None
    if page_shots:
        cols = 3
        rows = math.ceil(len(page_shots) / cols)
        tw, th = 400, 250
        hdr = 22
        pad = 10
        sheet = Image.new("RGB", (pad + cols * (tw + pad), pad + rows * (th + hdr + pad)), (14, 16, 22))
        draw = ImageDraw.Draw(sheet)
        font = _load_font(13)
        for i, (gid, p) in enumerate(page_shots):
            c, rw = i % cols, i // cols
            x0, y0 = pad + c * (tw + pad), pad + rw * (th + hdr + pad)
            draw.rectangle([x0, y0, x0 + tw, y0 + hdr + th], fill=(22, 24, 32), outline=(65, 72, 88), width=1)
            draw.text((x0 + 8, y0 + 4), gid, fill=(240, 215, 115), font=font)
            try:
                with Image.open(p) as im:
                    rgb = im.convert("RGB")
                    rgb.thumbnail((tw - 4, th - 4), Image.LANCZOS)
                    sheet.paste(rgb, (x0 + (tw - rgb.width) // 2, y0 + hdr + (th - rgb.height) // 2))
            except OSError:
                pass
        page_sheet = peers_dir / "peer_pages.jpg"
        sheet.save(page_sheet, "JPEG", quality=84)

    return {"peer_banners": banner_sheet, "peer_pages": page_sheet}


def capture_theme_bundle(
    game_id: str,
    out_dir: Path,
    *,
    include_peers: bool = True,
    peer_cache_dir: Path | None = None,
) -> dict[str, Any]:
    """Capture complete headless Chrome visual + diagnostic bundle for `<game_id>`."""
    games_data = json.loads((REPO_ROOT / "data" / "games.json").read_text(encoding="utf-8"))
    games = games_data.get("games") or []
    game = next((g for g in games if g.get("id") == game_id), None)
    if game is None:
        raise ValueError(f"Игра {game_id!r} не найдена в data/games.json")

    shots_dir = out_dir / "shots"
    cast_dir = out_dir / "_cast"
    media_dir = out_dir / "media"
    peers_dir = out_dir / "peers"
    ref_dir = out_dir / "reference"
    for d in (shots_dir, cast_dir, media_dir, ref_dir):
        d.mkdir(parents=True, exist_ok=True)

    sel = f'.gbanner[data-game="{game_id}"]'
    clip_check_js = f"""(() => {{
      const b = document.querySelector({json.dumps(sel)});
      if (!b) return {{ found: false }};
      const inner = b.closest('.cat-inner');
      const br = b.getBoundingClientRect();
      const ir = inner ? inner.getBoundingClientRect() : null;
      let minTop = br.top, maxBottom = br.bottom, minLeft = br.left, maxRight = br.right;
      for (const ch of b.querySelectorAll('*')) {{
        const cr = ch.getBoundingClientRect();
        if (cr.width > 0 && cr.height > 0) {{
          if (cr.top < minTop) minTop = cr.top;
          if (cr.bottom > maxBottom) maxBottom = cr.bottom;
          if (cr.left < minLeft) minLeft = cr.left;
          if (cr.right > maxRight) maxRight = cr.right;
        }}
      }}
      return {{
        found: true,
        bannerHeight: Math.round(br.height),
        clippedTopPx: ir ? Math.max(0, Math.round(ir.top - minTop)) : 0,
        clippedBottomPx: ir ? Math.max(0, Math.round(maxBottom - ir.bottom)) : 0,
        clippedLeftPx: ir ? Math.max(0, Math.round(ir.left - minLeft)) : 0,
        clippedRightPx: ir ? Math.max(0, Math.round(maxRight - ir.right)) : 0,
      }};
    }})()"""

    focus_prev_js = f"""(() => {{
      const b = document.querySelector({json.dumps(sel)});
      if (!b) return false;
      const focusables = [...document.querySelectorAll('a[href], button, input')].filter(
        el => el.offsetParent !== null && !el.closest('[inert]')
      );
      const idx = focusables.indexOf(b);
      if (idx > 0) {{ focusables[idx - 1].focus(); return true; }}
      return false;
    }})()"""

    page_diag_js = """(() => {
      const imgs = [...document.querySelectorAll('#game-view img')];
      const brokenImgs = imgs.filter(i => i.complete && i.naturalWidth === 0).map(i => i.src);
      const text = (document.querySelector('#game-view')?.innerText || '').trim();
      const dateMatches = text.match(/\\b20\\d\\d[-.]\\d\\d(?:[-.]\\d\\d)?\\b/g) || [];
      const statusWords = [];
      for (const re of [/\\bв процессе\\b/i, /\\bв планах\\b/i, /\\bзакрыто навсегда\\b/i, /\\bзакрыта\\b/i]) {
        const m = text.match(re);
        if (m) statusWords.push(m[0]);
      }
      return {
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        horizontalOverflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
        totalImages: imgs.length,
        brokenImages: brokenImgs,
        dateMatches,
        statusWordMatches: statusWords,
      };
    })()"""

    telemetry: dict[str, Any] = {"game_id": game_id, "title": game["title"], "runs": {}}

    with LocalSiteServer(REPO_ROOT) as srv:
        base_url = f"http://127.0.0.1:{srv.port}/?v={random.randint(0, 10**9)}"

        # 1. Desktop banner idle, hover, Tab focus, entrance screencast, and return leak check
        banner_steps = [
            {"wait": 2000},
            {"eval": "document.querySelectorAll('.cat.collapsed .cat-toggle').forEach(b => b.click())"},
            {"wait": 400},
            {"eval": f"document.querySelector({json.dumps(sel)})?.scrollIntoView({{block: 'center'}})"},
            {"wait": 500},
            {"eval": clip_check_js},
            {"shot": "banner-idle"},
            {"hoverSel": sel},
            {"wait": 950},
            {"eval": clip_check_js},
            {"shot": "banner-hover"},
            {"mouse": [["mouseMoved", 5, 5]]},
            {"wait": 600},
            {"eval": focus_prev_js},
            {"wait": 150},
            {"key": "Tab", "vk": 9},
            {"wait": 700},
            {"eval": f"document.activeElement?.dataset?.game === {json.dumps(game_id)}"},
            {"shot": "banner-focus"},
        ]
        r_banner = _run_shots(base_url, 1280, 800, shots_dir / "d", banner_steps)
        telemetry["runs"]["desktop_banner"] = r_banner

        # 2. Dedicated clean entrance screencast + return leak check
        enter_steps = [
            {"wait": 2000},
            {"eval": "document.querySelectorAll('.cat.collapsed .cat-toggle').forEach(b => b.click())"},
            {"wait": 300},
            {"eval": f"document.querySelector({json.dumps(sel)})?.scrollIntoView({{block: 'center'}})"},
            {"wait": 400},
            {"hoverSel": sel},
            {"wait": 800},
            {"castStart": "enter"},
            {"clickSel": sel},
            {"wait": 3400},
            {"castStop": True},
            {"shot": "after-enter"},
            {"eval": "location.hash"},
            {"mouse": [["mouseMoved", 5, 5]]},
            {"wait": 150},
            {"eval": "history.back()"},
            {"wait": 2400},
            {"eval": LEAK_CHECK_JS},
            {"shot": "after-return"},
        ]
        r_enter = _run_shots(base_url, 1280, 800, cast_dir / "t", enter_steps)
        telemetry["runs"]["entrance_screencast"] = r_enter

        # Rename key shots from entrance into shots_dir
        for src_name, dst_name in (
            ("t-after-enter.png", "page-after-enter.png"),
            ("t-after-return.png", "list-after-return.png"),
        ):
            src_f = cast_dir / src_name
            if src_f.is_file():
                src_f.replace(shots_dir / dst_name)
        for src_name, dst_name in (
            ("d-banner-idle.png", "banner-idle.png"),
            ("d-banner-hover.png", "banner-hover.png"),
            ("d-banner-focus.png", "banner-focus.png"),
        ):
            src_f = shots_dir / src_name
            if src_f.is_file():
                src_f.replace(shots_dir / dst_name)

        trans_sheet, cast_count = build_transition_sheet(cast_dir, shots_dir / "transition_sheet.jpg")
        telemetry["screencast_frames_captured"] = cast_count

        # 3. Direct desktop page load + full page + reduced motion
        page_url = f"http://127.0.0.1:{srv.port}/?v={random.randint(0, 10**9)}#/game/{game_id}"
        r_page = _run_shots(
            page_url,
            1280,
            800,
            shots_dir / "p",
            [
                {"wait": 3800},
                {"eval": page_diag_js},
                {"shot": "desktop"},
                {"shot": "full", "full": True},
            ],
        )
        telemetry["runs"]["desktop_page"] = r_page
        for src_name, dst_name in (("p-desktop.png", "page-desktop.png"), ("p-full.png", "page-full.png")):
            src_f = shots_dir / src_name
            if src_f.is_file():
                src_f.replace(shots_dir / dst_name)

        r_red = _run_shots(
            page_url,
            1280,
            800,
            shots_dir / "r",
            [{"wait": 1800}, {"eval": page_diag_js}, {"shot": "reduced"}],
            reduced=True,
        )
        telemetry["runs"]["reduced_motion"] = r_red
        if (shots_dir / "r-reduced.png").is_file():
            (shots_dir / "r-reduced.png").replace(shots_dir / "page-reduced.png")

        # 4. Mobile 375x812 (banner + page)
        r_mob_banner = _run_shots(
            base_url,
            375,
            812,
            shots_dir / "mb",
            [
                {"wait": 2000},
                {"eval": "document.querySelectorAll('.cat.collapsed .cat-toggle').forEach(b => b.click())"},
                {"wait": 300},
                {"eval": f"document.querySelector({json.dumps(sel)})?.scrollIntoView({{block: 'center'}})"},
                {"wait": 500},
                {"eval": "({scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth})"},
                {"shot": "banner"},
            ],
        )
        telemetry["runs"]["mobile_banner"] = r_mob_banner
        if (shots_dir / "mb-banner.png").is_file():
            (shots_dir / "mb-banner.png").replace(shots_dir / "banner-mobile.png")

        r_mob_page = _run_shots(
            page_url,
            375,
            812,
            shots_dir / "mp",
            [
                {"wait": 3600},
                {"eval": page_diag_js},
                {"shot": "page"},
                {"shot": "full", "full": True},
            ],
        )
        telemetry["runs"]["mobile_page"] = r_mob_page
        for src_name, dst_name in (("mp-page.png", "page-mobile.png"), ("mp-full.png", "page-mobile-full.png")):
            src_f = shots_dir / src_name
            if src_f.is_file():
                src_f.replace(shots_dir / dst_name)

        # 5. Peer comparison sheets (optional)
        peer_info: dict[str, Path | None] = {"peer_banners": None, "peer_pages": None}
        if include_peers:
            cache = peer_cache_dir or (REPO_ROOT / "out" / "_peer_cache")
            peer_info = _capture_peers(game_id, games, srv.port, peers_dir, cache)

    # 6. Goal media contact sheet
    goal_media = build_goal_media_sheet(game_id, media_dir)

    # 7. Download official hero + logo reference art
    ref_files: list[str] = []
    for key, fname in (("hero", "hero.jpg"), ("logo", "logo.png")):
        url = str(game.get(key) or "").strip()
        if not url:
            continue
        raw, status = _fetch_url_bytes(url)
        if raw is not None:
            (ref_dir / fname).write_bytes(raw)
            ref_files.append(f"reference/{fname}")

    total_console_errors = sum(int(r.get("errors", 0)) for r in telemetry["runs"].values())
    telemetry["total_console_errors"] = total_console_errors
    telemetry["goal_media_summary"] = {
        "total_goals": goal_media.get("total_goals", 0),
        "broken_count": goal_media.get("broken_count", 0),
        "missing_count": goal_media.get("missing_count", 0),
        "duplicate_groups": goal_media.get("duplicate_groups", []),
    }
    telemetry["peer_sheets"] = {
        "peer_banners": str(peer_info["peer_banners"].relative_to(out_dir)) if peer_info.get("peer_banners") else None,
        "peer_pages": str(peer_info["peer_pages"].relative_to(out_dir)) if peer_info.get("peer_pages") else None,
    }
    telemetry["reference_files"] = ref_files
    telemetry["transition_sheet"] = "shots/transition_sheet.jpg" if trans_sheet else None

    (out_dir / "telemetry.json").write_text(json.dumps(telemetry, ensure_ascii=False, indent=2), encoding="utf-8")
    return {
        "out_dir": out_dir,
        "game": game,
        "telemetry": telemetry,
        "goal_media": goal_media,
        "peer_info": peer_info,
    }
