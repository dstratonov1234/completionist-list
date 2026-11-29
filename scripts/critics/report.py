"""Sleek dark HTML & Markdown report builder for Completionist List Critic Panels."""
from __future__ import annotations

import html
import json
from pathlib import Path
from typing import Any

from .schemas import CRITIC_ROLE_LABELS, ROLE_SCORE_KEYS, SCORE_LABELS, average_score, issue_counts


def _esc(val: Any) -> str:
    return html.escape("" if val is None else str(val))


def _score_color(score: float) -> str:
    if score >= 8:
        return "#4ad28a"
    if score >= 6:
        return "#f0b44c"
    return "#ef5f67"


def _render_issue_list(issues: list[dict[str, Any]]) -> str:
    if not issues:
        return '<p class="muted">Замечаний нет.</p>'
    rows: list[str] = []
    for it in issues:
        sev = str(it.get("severity") or "minor").lower()
        cat = _esc(it.get("category") or "")
        loc = _esc(it.get("location") or "—")
        prob = _esc(it.get("problem") or "")
        fix = _esc(it.get("fix") or "")
        corr = it.get("corroborated_by") or ([it.get("critic")] if it.get("critic") else [])
        who = f' <span class="tag">{_esc("/".join(str(x) for x in corr if x))}</span>' if corr else ""
        rows.append(
            f'<li class="issue sev-{_esc(sev)}">'
            f'<div class="issue-head"><span class="badge sev-{_esc(sev)}">{_esc(sev.upper())}</span>'
            f'<span class="tag">{cat}</span>{who}<span class="loc">{loc}</span></div>'
            f'<div class="issue-prob"><b>Проблема:</b> {prob}</div>'
            f'<div class="issue-fix"><b>Правка:</b> {fix}</div>'
            f"</li>"
        )
    return f'<ul class="issues">{"".join(rows)}</ul>'


def _render_critic_cards(critique: dict[str, Any]) -> str:
    critics = critique.get("critics") or {}
    cards: list[str] = []
    for role, rep in critics.items():
        if not isinstance(rep, dict):
            continue
        label = _esc(CRITIC_ROLE_LABELS.get(role, role))
        ok = bool(rep.get("approved", False))
        avg = average_score(rep)
        cnt = issue_counts(rep)
        scores = rep.get("scores") or {}
        score_rows: list[str] = []
        for k in ROLE_SCORE_KEYS.get(role, tuple(scores.keys())):
            val = int(scores.get(k, 0))
            pct = max(0, min(100, val * 10))
            col = _score_color(val)
            score_rows.append(
                f'<div class="srow"><span>{_esc(SCORE_LABELS.get(k, k))}</span>'
                f'<div class="bar"><i style="width:{pct}%;background:{col}"></i></div>'
                f'<b style="color:{col}">{val}/10</b></div>'
            )
        strengths = rep.get("strengths") or []
        st_html = (
            "<ul>" + "".join(f"<li>{_esc(s)}</li>" for s in strengths) + "</ul>"
            if strengths
            else '<p class="muted">—</p>'
        )
        cards.append(
            f'<section class="card">'
            f'<div class="card-head"><h3>{label} <code>{_esc(role)}</code></h3>'
            f'<div class="pills">'
            f'<span class="badge {"ok" if ok else "rej"}">{"APPROVED" if ok else "REJECTED"}</span>'
            f'<span class="pill" style="color:{_score_color(avg)}">{avg:.1f}/10</span>'
            f'<span class="pill">C:{cnt["critical"]} M:{cnt["major"]} m:{cnt["minor"]}</span>'
            f"</div></div>"
            f'<p class="summary">{_esc(rep.get("summary") or "")}</p>'
            f'<div class="scores">{"".join(score_rows)}</div>'
            f'<details open><summary>Замечания ({len(rep.get("issues") or [])})</summary>'
            f'{_render_issue_list(rep.get("issues") or [])}</details>'
            f'<details><summary>Сильные стороны ({len(strengths)})</summary>{st_html}</details>'
            f"</section>"
        )
    return "\n".join(cards)


def _render_theme_gallery(iter_dir: Path, *, rel_prefix: str) -> str:
    items: list[tuple[str, str]] = [
        ("shots/banner-idle.png", "Баннер 1280px (покой)"),
        ("shots/banner-hover.png", "Баннер + сцена (hover)"),
        ("shots/banner-focus.png", "Баннер (фокус Tab)"),
        ("shots/banner-mobile.png", "Баннер 375px"),
        ("shots/page-desktop.png", "Страница 1280px"),
        ("shots/page-mobile.png", "Страница 375px"),
        ("shots/page-reduced.png", "Reduced motion"),
        ("shots/list-after-return.png", "После возврата (утечки)"),
        ("shots/transition_sheet.jpg", "Скринкаст заставки"),
        ("media/goal_media_sheet.jpg", "Картинки всех целей"),
        ("shots/page-full.png", "Страница 1280px (полная)"),
        ("peers/peer_banners.jpg", "Баннеры других игр"),
        ("peers/peer_pages.jpg", "Страницы других игр"),
    ]
    figures: list[str] = []
    for rel, cap in items:
        if (iter_dir / rel).is_file():
            href = _esc(f"{rel_prefix}{rel}")
            figures.append(
                f'<figure class="shot"><a href="{href}" target="_blank">'
                f'<img src="{href}" alt="{_esc(cap)}" loading="lazy"></a>'
                f"<figcaption>{_esc(cap)}</figcaption></figure>"
            )
    if not figures:
        return ""
    return f'<section class="card"><h2>Снимки и контакт-листы</h2><div class="gallery">{"".join(figures)}</div></section>'


def _collect_history(out_dir: Path) -> list[dict[str, Any]]:
    iters_dir = out_dir / "iterations"
    if not iters_dir.is_dir():
        return []
    rows: list[dict[str, Any]] = []
    for d in sorted(iters_dir.glob("iter_*")):
        rfile = d / "result.json"
        if not rfile.is_file():
            continue
        try:
            rows.append(json.loads(rfile.read_text(encoding="utf-8")))
        except json.JSONDecodeError:
            continue
    return rows


def _render_html_doc(
    payload: dict[str, Any],
    *,
    iter_dir: Path,
    rel_prefix: str,
    history: list[dict[str, Any]],
) -> str:
    title = _esc(payload.get("title") or payload.get("slug"))
    kind = str(payload.get("panel_kind") or "theme")
    kind_ru = "Условия закрытия" if kind == "conditions" else "Тема, дизайн и UX"
    ok = bool(payload.get("approved", False))
    avg = float(payload.get("average_score", 0.0))
    cnt = payload.get("issue_counts") or {"critical": 0, "major": 0, "minor": 0}
    reg = payload.get("regression") or {}
    focus = payload.get("focus_batch") or {}
    critique = payload.get("critique") or {}

    reg_html = (
        f'<div class="alert"><b>Regression Guard:</b> {_esc(reg.get("note"))}</div>'
        if reg.get("detected")
        else ""
    )
    focus_html = (
        f'<section class="card"><h2>Фокус-пакет: {_esc(focus.get("track_label") or "")}</h2>'
        f'<p class="muted">{_esc(focus.get("guidance") or "")}</p>'
        f'{_render_issue_list(focus.get("selected_issues") or [])}</section>'
    )
    gallery_html = _render_theme_gallery(iter_dir, rel_prefix=rel_prefix) if kind == "theme" else ""
    cond_html = ""
    if kind == "conditions" and (iter_dir / "conditions.md").is_file():
        cond_txt = (iter_dir / "conditions.md").read_text(encoding="utf-8")
        cond_html = f'<section class="card"><details><summary>Проверяемый список условий</summary><pre>{_esc(cond_txt)}</pre></details></section>'

    hist_html = ""
    if len(history) > 1:
        trs: list[str] = []
        for h in history:
            idx = int(h.get("iteration", 0))
            hc = h.get("issue_counts") or {}
            hok = bool(h.get("approved", False))
            link = f"iterations/iter_{idx:02d}/report.html" if rel_prefix else f"../iter_{idx:02d}/report.html"
            trs.append(
                f'<tr><td><a href="{_esc(link)}">Iter {idx:02d}</a></td>'
                f'<td><span class="badge {"ok" if hok else "rej"}">{"APPROVED" if hok else "REJECTED"}</span></td>'
                f'<td>{float(h.get("average_score", 0)):.2f}/10</td>'
                f'<td>C:{hc.get("critical", 0)} M:{hc.get("major", 0)} m:{hc.get("minor", 0)}</td></tr>'
            )
        hist_html = (
            '<section class="card"><h2>История итераций</h2>'
            '<table><thead><tr><th>Итерация</th><th>Вердикт</th><th>Средний балл</th><th>Замечания</th></tr></thead>'
            f'<tbody>{"".join(trs)}</tbody></table></section>'
        )

    return f"""<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} — Коллегия критиков ({kind_ru})</title>
<style>
:root{{--bg:#0d1017;--card:#151924;--line:#252c3f;--txt:#e8ecf5;--muted:#96a1b8}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--txt);font:15px/1.5 Inter,system-ui,sans-serif;padding:28px 20px 64px}}
.wrap{{max-width:1280px;margin:0 auto;display:grid;gap:18px}}
.top{{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid var(--line);padding-bottom:16px}}
h1{{margin:0;font-size:24px}}h2{{margin:0 0 12px;font-size:18px}}h3{{margin:0;font-size:16px}}
.pills{{display:flex;flex-wrap:wrap;gap:8px;align-items:center}}
.pill,.badge,.tag{{display:inline-block;padding:3px 9px;border-radius:999px;font-size:12px;font-weight:700}}
.pill{{background:#1e2433;border:1px solid var(--line)}}.badge.ok{{background:#19422e;color:#62e6a2}}.badge.rej{{background:#471d23;color:#ff848b}}
.badge.sev-critical{{background:#5e1b22;color:#ff8a90}}.badge.sev-major{{background:#4d3414;color:#ffc46b}}.badge.sev-minor{{background:#1d2e47;color:#8cc4ff}}
.tag{{background:#202739;color:#b9c4dc;font-weight:600}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px}}
.card-head{{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:center;margin-bottom:8px}}
.muted{{color:var(--muted);margin:0 0 10px}}.summary{{margin:0 0 14px}}
.alert{{background:#472219;border:1px solid #d96b43;border-radius:10px;padding:12px 16px;color:#ffd3c2}}
.scores{{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:8px 18px;margin-bottom:14px}}
.srow{{display:grid;grid-template-columns:1fr 90px 42px;gap:8px;align-items:center;font-size:13px}}
.bar{{height:7px;background:#23293a;border-radius:999px;overflow:hidden}}.bar i{{display:block;height:100%}}
.issues{{list-style:none;padding:0;margin:10px 0 0;display:grid;gap:10px}}
.issue{{background:#10141e;border:1px solid var(--line);border-left:4px solid var(--line);border-radius:8px;padding:10px 12px}}
.issue.sev-critical{{border-left-color:#ef5f67}}.issue.sev-major{{border-left-color:#f0b44c}}.issue.sev-minor{{border-left-color:#5ba4f5}}
.issue-head{{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}}.loc{{color:#dce3f4;font-weight:600;font-size:13px}}
.issue-prob,.issue-fix{{font-size:14px;margin-top:4px}}
.gallery{{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}}
.shot{{margin:0;background:#10141e;border:1px solid var(--line);border-radius:8px;overflow:hidden}}
.shot img{{display:block;width:100%;height:175px;object-fit:cover;background:#090b10}}
.shot figcaption{{padding:7px 10px;font-size:12px;color:var(--muted)}}
details{{margin-top:8px}}summary{{cursor:pointer;font-weight:600;color:#c9d3e8}}
pre{{white-space:pre-wrap;background:#0e121b;padding:12px;border-radius:8px;overflow:auto;font-size:13px}}
table{{width:100%;border-collapse:collapse}}th,td{{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);font-size:13px}}
a{{color:#7bb8ff}}code{{font-family:ui-monospace,monospace;font-size:12px;color:#9cc2ff}}
</style></head><body><main class="wrap">
<header class="top">
  <div><h1>{title}</h1><div class="muted">{kind_ru} · Итерация {int(payload.get("iteration", 1)):02d} · {payload.get("duration_seconds", 0)} с</div></div>
  <div class="pills">
    <span class="badge {"ok" if ok else "rej"}">{"APPROVED" if ok else "REJECTED"}</span>
    <span class="pill" style="color:{_score_color(avg)}">Средняя: {avg:.2f}/10</span>
    <span class="pill">C:{cnt.get("critical", 0)} · M:{cnt.get("major", 0)} · m:{cnt.get("minor", 0)}</span>
  </div>
</header>
{reg_html}
{focus_html}
{gallery_html}
{_render_critic_cards(critique)}
{cond_html}
{hist_html}
</main></body></html>"""


def write_reports(payload: dict[str, Any]) -> tuple[Path, Path]:
    """Write both `report.html` (root + iter) and `report.md` summary."""
    out_dir = Path(payload["out_dir"])
    iter_dir = Path(payload["iter_dir"])
    history = _collect_history(out_dir)

    iter_html = _render_html_doc(payload, iter_dir=iter_dir, rel_prefix="", history=history)
    (iter_dir / "report.html").write_text(iter_html, encoding="utf-8")

    root_rel = f"iterations/{iter_dir.name}/"
    root_html = _render_html_doc(payload, iter_dir=iter_dir, rel_prefix=root_rel, history=history)
    root_html_path = out_dir / "report.html"
    root_html_path.write_text(root_html, encoding="utf-8")

    # Compact Markdown summary
    critique = payload.get("critique") or {}
    cnt = payload.get("issue_counts") or {}
    verdict = "APPROVED" if payload.get("approved") else "REJECTED"
    lines: list[str] = [
        f"# Коллегия критиков: {payload.get('title')} ({payload.get('panel_kind')})",
        f"- **Вердикт:** `{verdict}` · **Средняя:** `{payload.get('average_score')}/10` · "
        f"`C={cnt.get('critical', 0)} M={cnt.get('major', 0)} m={cnt.get('minor', 0)}` · {payload.get('duration_seconds')} с",
        f"- **HTML-отчёт:** `{root_html_path}`",
        "",
    ]
    for role, rep in (critique.get("critics") or {}).items():
        r_avg = average_score(rep)
        r_cnt = issue_counts(rep)
        r_ok = "APPROVED" if rep.get("approved") else "REJECTED"
        lines.append(
            f"## {CRITIC_ROLE_LABELS.get(role, role)} (`{role}`) — {r_ok} ({r_avg:.2f}/10, "
            f"C={r_cnt['critical']} M={r_cnt['major']} m={r_cnt['minor']})"
        )
        lines.append(str(rep.get("summary") or ""))
        scores = rep.get("scores") or {}
        if scores:
            lines.append("- Оценки: " + ", ".join(f"`{k}`={v}" for k, v in scores.items()))
        for idx, it in enumerate(rep.get("issues") or [], 1):
            lines.append(
                f"{idx}. **[{str(it.get('severity', '')).upper()} / {it.get('category', '')}]** {it.get('location', '')} — "
                f"{it.get('problem', '')} → _{it.get('fix', '')}_"
            )
        lines.append("")

    focus_md = iter_dir / "focus_brief.md"
    if focus_md.is_file():
        lines.append("---")
        lines.append(focus_md.read_text(encoding="utf-8"))

    root_md_path = out_dir / "report.md"
    root_md_path.write_text("\n".join(lines), encoding="utf-8")
    (iter_dir / "report.md").write_text("\n".join(lines), encoding="utf-8")
    return root_html_path, root_md_path
