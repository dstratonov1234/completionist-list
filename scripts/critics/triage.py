"""Issue deduplication, domain focus-batching, and Russian revision brief formatting.

Adapted from blenderConceptPipeline's triage engine for Completionist List's two panels:
- `conditions`: `tedium_pacing` | `facts_rules`
- `theme`: `banner_stage` | `page_visuals` | `transition_ux` | `goal_media`
"""
from __future__ import annotations

import re
from typing import Any, Sequence

CONDITIONS_TRACKS: tuple[str, ...] = ("facts_rules", "tedium_pacing")
THEME_TRACKS: tuple[str, ...] = ("banner_stage", "page_visuals", "transition_ux", "goal_media")
GUIDES_TRACKS: tuple[str, ...] = ("guide_facts", "guide_depth")

TRACK_LABELS: dict[str, str] = {
    # conditions
    "facts_rules": "Факты, выполнимость, missables и правила сайта",
    "tedium_pacing": "Анти-душнина, темп и баланс масштаба целей",
    # theme
    "banner_stage": "Баннер на главной, форма, hover и сцена",
    "page_visuals": "Страница игры: уникальность, красота, типографика и 375 px",
    "transition_ux": "Заставка, бесшовный переход, доступность и техчистота",
    "goal_media": "Картинки целей (точность, без заглушек и дублей)",
    # guides
    "guide_facts": "Фактчекинг гайда, реальность шагов, триггеров и правил",
    "guide_depth": "Пошаговая глубина гайда (ноль оставшихся вопросов)",
    "final_polish": "Финальная доводка всех оставшихся замечаний",
}

TRACK_GUIDANCE: dict[str, str] = {
    "facts_rules": (
        "Сначала исправь фактические ошибки, несовместимости/missables и нарушения правил сайта — "
        "только после этого обсуждай сокращение объёма."
    ),
    "tedium_pacing": (
        "Сфокусируйся на снятии душнины: сокращение однотипных пачек, объединение/перенос повторных ранов "
        "и выравнивание масштаба целей. Финальное «режем / оставляем» утверждает пользователь."
    ),
    "banner_stage": (
        "Сфокусируйся на `banner(b)` и `stage(s)`: форма плашки, выделение `:is(:hover, .picked)` / `:focus-visible`, "
        "видимость арта/логотипа/прогресса и отсутствие обрезки краем `.cat-inner`. Не ломай страницу и заставку."
    ),
    "page_visuals": (
        "Сфокусируйся на `page(ctx)` и `theme.css`: уникальная композиция по мотивам игры, типографика с кириллицей, "
        "контраст, иерархия наград и чистая адаптация под 375 px. Не трогай баннер и заставку без нужды."
    ),
    "transition_ux": (
        "Сфокусируйся на `cover(t)` + `ctx.handoff`, плавном начале заставки с главной, клавиатуре, `reduced-motion`, "
        "отсутствии запрещённых подписей (статус/даты/слоганы) и 0 ошибок/утечек."
    ),
    "goal_media": (
        "Сфокусируйся на замене неподходящих, битых, заглушечных или дублирующихся картинок в `data/conditions/<id>.json` "
        "(через `scripts/wiki.js --images` или Steam) и проверке их контакт-листа."
    ),
    "guide_facts": (
        "Сначала вычисти фактические ошибки, выдуманные ориентиры/шаги, неверные триггеры, концовки и сырой markdown, "
        "сверяя каждый спорный шаг через веб-поиск."
    ),
    "guide_depth": (
        "Закрой ВСЕ оставшиеся у игрока вопросы («а что делать дальше?»): распиши точные места старта, "
        "триггеры переходов, пошаговые `steps` и `subguides` для каждого квеста/подцели без телепортов через стрелочку."
    ),
    "final_polish": (
        "Осталось немного замечаний — хирургически закрой все оставшиеся пункты, не сломав сильные стороны."
    ),
}

_SEVERITY_RANK = {"critical": 0, "major": 1, "minor": 2}

_BANNER_HINTS = (
    "баннер", "главн", "сцен", "наведен", "hover", "focus", "cat-inner", "gbanner",
    "banner", "stage", "списк", "плашк",
)
_TRANSITION_HINTS = (
    "заставк", "переход", "cover", "handoff", "скринкаст", "кадр", "утечк", "консол",
    "reduced", "табу", "статус", "дат", "слоган", "transition", "leak", "console",
)
_MEDIA_HINTS = (
    "картинк", "цел", "заглушк", "goal_media", "thumbnail", "дубл", "иконк", "иллюстрац",
    "goal-media", "goal_image",
)


def classify_issue_track(issue: dict[str, Any], *, panel_kind: str) -> str:
    critic = str(issue.get("critic") or "").strip().lower()
    category = str(issue.get("category") or "").strip().lower()

    if panel_kind == "conditions":
        if critic == "factcheck" or category in {
            "factual_error",
            "missable_or_conflict",
            "ambiguous_criterion",
            "missing_key_content",
            "non_goal_or_rule_violation",
            "duplicate_or_structure",
        }:
            return "facts_rules"
        return "tedium_pacing"

    if panel_kind == "guides":
        if critic == "guide_factcheck" or category in {
            "hallucinated_fact_or_location",
            "wrong_trigger_or_order",
            "wrong_missable_or_ending",
            "wrong_tactic_or_mechanic",
            "conditions_mismatch",
            "site_rule_or_markdown_leak",
        }:
            return "guide_facts"
        return "guide_depth"

    # theme panel
    if category == "goal_image_mismatch":
        return "goal_media"
    if category in {"generic_banner_or_hover"}:
        return "banner_stage"
    if category in {"transition_jank_or_pop", "accessibility_or_state", "console_or_leak", "site_taboo_violation", "weak_transition_concept"}:
        return "transition_ux"

    blob = f"{issue.get('location', '')} {issue.get('problem', '')}".lower()
    if any(tok in blob for tok in _MEDIA_HINTS) and ("goal_media" in blob or "цели #" in blob or "цель #" in blob or "заглушк" in blob):
        return "goal_media"
    if any(tok in blob for tok in _TRANSITION_HINTS) and ("transition" in blob or "заставк" in blob or "переход" in blob or "утечк" in blob or "reduced" in blob):
        return "transition_ux"
    if any(tok in blob for tok in _BANNER_HINTS) and not ("page-desktop" in blob or "page-full" in blob or "страниц" in blob):
        return "banner_stage"
    if critic == "ux_media":
        return "transition_ux"
    return "page_visuals"


def _issue_tokens(issue: dict[str, Any]) -> set[str]:
    text = f"{issue.get('location', '')} {issue.get('problem', '')}".lower()
    text = re.sub(r"(?:shots|peers|media)/[a-z0-9_.-]+\.(?:png|jpg|webp)", " ", text)
    words = re.findall(r"[a-zа-яё0-9]{4,}", text)
    return {w[:5] for w in words}


def _jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    inter = len(a & b)
    return inter / float(len(a | b)) if inter else 0.0


def deduplicate_issues(
    issues: Sequence[dict[str, Any]],
    *,
    similarity_threshold: float = 0.36,
) -> list[dict[str, Any]]:
    """Merge near-duplicate issues across critics, keeping highest severity and all corroborating critics."""
    sorted_issues = sorted(
        issues,
        key=lambda i: (
            _SEVERITY_RANK.get(str(i.get("severity", "minor")).lower(), 2),
            -len(str(i.get("problem", ""))),
        ),
    )
    kept: list[dict[str, Any]] = []
    kept_tokens: list[set[str]] = []

    for item in sorted_issues:
        toks = _issue_tokens(item)
        merged_into: int | None = None
        for idx, prev_toks in enumerate(kept_tokens):
            if _jaccard(toks, prev_toks) >= similarity_threshold:
                merged_into = idx
                break
        if merged_into is None:
            clone = dict(item)
            clone["corroborated_by"] = [str(item.get("critic") or "critic")]
            kept.append(clone)
            kept_tokens.append(toks)
        else:
            target = kept[merged_into]
            other = str(item.get("critic") or "critic")
            if other not in target["corroborated_by"]:
                target["corroborated_by"].append(other)
            extra_loc = str(item.get("location") or "").strip()
            if extra_loc and extra_loc not in str(target.get("location") or ""):
                target["location"] = f"{target.get('location', '')}; [{other}] {extra_loc}"
            kept_tokens[merged_into] |= toks
    return kept


def select_focus_batch(
    critique: dict[str, Any],
    *,
    panel_kind: str,
    recent_tracks: Sequence[str] = (),
    max_issues: int = 6,
    allow_minor: bool = True,
) -> dict[str, Any]:
    """Select one prioritized focus track and top `max_issues` root-cause issues."""
    raw_issues = [dict(i) for i in (critique.get("issues") or []) if isinstance(i, dict)]
    if not raw_issues:
        return {
            "track": "final_polish",
            "track_label": TRACK_LABELS["final_polish"],
            "guidance": TRACK_GUIDANCE["final_polish"],
            "selected_issues": [],
            "deferred_counts": {},
            "total_issues": 0,
            "deduped_total": 0,
            "is_final_polish": True,
        }

    actionable = [
        i for i in raw_issues
        if (not allow_minor) or str(i.get("severity", "")).lower() in ("critical", "major")
    ]
    if not actionable:
        actionable = raw_issues

    deduped_all = deduplicate_issues(actionable)
    if len(deduped_all) <= max_issues:
        return {
            "track": "final_polish",
            "track_label": TRACK_LABELS["final_polish"],
            "guidance": TRACK_GUIDANCE["final_polish"],
            "selected_issues": deduped_all,
            "deferred_counts": {},
            "total_issues": len(raw_issues),
            "deduped_total": len(deduped_all),
            "is_final_polish": True,
        }

    if panel_kind == "conditions":
        track_order = CONDITIONS_TRACKS
    elif panel_kind == "guides":
        track_order = GUIDES_TRACKS
    else:
        track_order = THEME_TRACKS
    by_track: dict[str, list[dict[str, Any]]] = {t: [] for t in track_order}
    for issue in deduped_all:
        tr = classify_issue_track(issue, panel_kind=panel_kind)
        by_track.setdefault(tr, []).append(issue)
    non_empty = {t: items for t, items in by_track.items() if items}

    last_track = recent_tracks[-1] if recent_tracks else None
    best_track = next(iter(non_empty))
    best_score = -1e9
    stats: dict[str, dict[str, Any]] = {}

    for track, items in non_empty.items():
        crit_n = sum(1 for i in items if i.get("severity") == "critical")
        maj_n = sum(1 for i in items if i.get("severity") == "major")
        min_n = sum(1 for i in items if i.get("severity") == "minor")
        priority = crit_n * 4.5 + maj_n * 2.0 + min_n * 0.5
        if track in ("facts_rules", "guide_facts") and crit_n > 0:
            priority += 2.0  # Factual errors first
        if track == last_track and len(non_empty) > 1:
            priority *= 0.55
        stats[track] = {
            "critical": crit_n,
            "major": maj_n,
            "minor": min_n,
            "deduped": len(items),
            "priority": round(priority, 2),
        }
        if priority > best_score:
            best_score = priority
            best_track = track

    selected = list(non_empty[best_track][:max_issues])
    deferred = {
        t: {
            "label": TRACK_LABELS.get(t, t),
            "critical": st["critical"],
            "major": st["major"],
            "minor": st["minor"],
        }
        for t, st in stats.items()
        if t != best_track
    }
    if len(non_empty[best_track]) > max_issues:
        overflow = non_empty[best_track][max_issues:]
        deferred[f"{best_track}_overflow"] = {
            "label": f"{TRACK_LABELS.get(best_track, best_track)} (следующий проход)",
            "critical": sum(1 for i in overflow if i.get("severity") == "critical"),
            "major": sum(1 for i in overflow if i.get("severity") == "major"),
            "minor": sum(1 for i in overflow if i.get("severity") == "minor"),
        }

    return {
        "track": best_track,
        "track_label": TRACK_LABELS.get(best_track, best_track),
        "guidance": TRACK_GUIDANCE.get(best_track, ""),
        "selected_issues": selected,
        "deferred_counts": deferred,
        "track_stats": stats,
        "total_issues": len(raw_issues),
        "deduped_total": len(deduped_all),
        "is_final_polish": False,
    }


def format_focus_batch_markdown(
    focus_batch: dict[str, Any],
    critique: dict[str, Any],
    *,
    regression_note: str | None = None,
) -> str:
    """Format a crisp Russian action brief from merged panel critique + triage."""
    track = str(focus_batch.get("track") or "final_polish")
    track_label = str(focus_batch.get("track_label") or TRACK_LABELS.get(track, track))
    guidance = str(focus_batch.get("guidance") or "")
    selected = focus_batch.get("selected_issues") or []
    deferred = focus_batch.get("deferred_counts") or {}
    panel_scores = critique.get("panel_scores") or {}
    scores_str = ", ".join(f"`{k}`={v:.2f}/10" for k, v in panel_scores.items()) or "—"

    lines: list[str] = []
    if regression_note:
        lines.append(f"## ВНИМАНИЕ: Regression Guard\n{regression_note}\n")

    lines.append(f"## Фокус-пакет правок: {track_label} (`{track}`)")
    lines.append(f"- **Оценки критиков (порог >= 8.0, 0 critical, 0 major):** {scores_str}")
    if guidance:
        lines.append(f"- **Стратегия шага:** {guidance}")
    lines.append("")

    strengths = critique.get("strengths") or []
    if strengths:
        lines.append("### Сильные стороны (сохранить и не сломать)")
        for st in strengths[:12]:
            lines.append(f"- {st}")
        lines.append("")

    if not selected:
        lines.append("### Замечаний нет — коллегия одобрила работу.")
        return "\n".join(lines) + "\n"

    lines.append(f"### Приоритетные пункты ({len(selected)} из {focus_batch.get('deduped_total', len(selected))})")
    for idx, issue in enumerate(selected, 1):
        sev = str(issue.get("severity", "major")).upper()
        cat = str(issue.get("category", ""))
        corroborated = issue.get("corroborated_by") or ([issue.get("critic")] if issue.get("critic") else [])
        tag = "/".join(str(c).upper() for c in corroborated if c)
        prefix = f"{tag} · " if tag else ""
        lines.append(
            f"{idx}. **[{prefix}{sev} / {cat}]** Где: {issue.get('location', '—')}\n"
            f"   - Проблема: {issue.get('problem', '')}\n"
            f"   - Предложение: {issue.get('fix', '')}"
        )

    if deferred:
        lines.append("")
        lines.append("### Отложено на следующий проход")
        for _k, info in deferred.items():
            lines.append(
                f"- {info.get('label', _k)}: critical={info.get('critical', 0)}, "
                f"major={info.get('major', 0)}, minor={info.get('minor', 0)}"
            )

    return "\n".join(lines) + "\n"
