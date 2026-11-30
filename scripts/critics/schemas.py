"""Strict JSON schemas, scoring dimensions, approval gates, and regression guard."""
from __future__ import annotations

from typing import Any

CONDITIONS_CRITIC_ROLES: tuple[str, ...] = ("antigrind", "factcheck")
THEME_CRITIC_ROLES: tuple[str, ...] = ("beauty", "uniqueness", "ux_media")
GUIDES_CRITIC_ROLES: tuple[str, ...] = ("guide_clarity", "guide_factcheck")
ALL_CRITIC_ROLES: tuple[str, ...] = CONDITIONS_CRITIC_ROLES + THEME_CRITIC_ROLES + GUIDES_CRITIC_ROLES

CRITIC_ROLE_LABELS: dict[str, str] = {
    "antigrind": "Критик анти-душнины, темпа и удовольствия",
    "factcheck": "Критик фактов, правдоподобности и правил",
    "beauty": "Арт-директор красоты, эстетики и вкуса",
    "uniqueness": "Критик уникальности и ДНК игры",
    "ux_media": "Критик UX, переходов, картинок целей и правил сайта",
    "guide_clarity": "Критик полноты гайда («ноль оставшихся вопросов»)",
    "guide_factcheck": "Фактчекер гайда (анти-галлюцинации и точность шагов)",
}

ANTIGRIND_SCORE_KEYS: tuple[str, ...] = (
    "no_grind_tedium",
    "content_uniqueness",
    "pacing_and_scope",
    "scale_balance",
    "replay_efficiency",
    "fun_preservation",
)

FACTCHECK_SCORE_KEYS: tuple[str, ...] = (
    "factual_accuracy",
    "save_feasibility_and_missables",
    "verifiability_clarity",
    "completeness_of_key_content",
    "site_rules_compliance",
    "editorial_cleanliness",
)

BEAUTY_SCORE_KEYS: tuple[str, ...] = (
    "visual_beauty_and_taste",
    "typography_and_readability",
    "art_integration_and_contrast",
    "reward_hierarchy",
    "mobile_and_responsive_craft",
    "polish_and_cleanliness",
)

UNIQUENESS_SCORE_KEYS: tuple[str, ...] = (
    "game_identity_without_logo",
    "anti_template_originality",
    "banner_and_hover_invention",
    "page_metaphor_cohesion",
    "transition_cinematography",
    "cross_site_differentiation",
)

UX_MEDIA_SCORE_KEYS: tuple[str, ...] = (
    "transition_smoothness",
    "accessibility_and_states",
    "goal_media_accuracy",
    "site_taboos_compliance",
    "layout_and_clipping_integrity",
    "console_and_leak_cleanliness",
)

GUIDE_CLARITY_SCORE_KEYS: tuple[str, ...] = (
    "zero_open_questions",
    "exact_triggers_and_locations",
    "step_by_step_walkthrough_depth",
    "missables_and_fomo_protection",
    "tactics_and_boss_actionability",
    "structure_and_scannability",
)

GUIDE_FACTCHECK_SCORE_KEYS: tuple[str, ...] = (
    "factual_accuracy",
    "trigger_and_sequence_truth",
    "missables_and_endings_truth",
    "tactics_and_mechanics_truth",
    "conditions_alignment",
    "site_rules_cleanliness",
)

ROLE_SCORE_KEYS: dict[str, tuple[str, ...]] = {
    "antigrind": ANTIGRIND_SCORE_KEYS,
    "factcheck": FACTCHECK_SCORE_KEYS,
    "beauty": BEAUTY_SCORE_KEYS,
    "uniqueness": UNIQUENESS_SCORE_KEYS,
    "ux_media": UX_MEDIA_SCORE_KEYS,
    "guide_clarity": GUIDE_CLARITY_SCORE_KEYS,
    "guide_factcheck": GUIDE_FACTCHECK_SCORE_KEYS,
}

SCORE_LABELS: dict[str, str] = {
    # antigrind
    "no_grind_tedium": "Отсутствие гринда и душнины",
    "content_uniqueness": "Уникальность геймплея в каждой цели",
    "pacing_and_scope": "Здоровый объём и темп",
    "scale_balance": "Соразмерность масштаба целей",
    "replay_efficiency": "Без лишних повторных прохождений",
    "fun_preservation": "Сохранён кайф от игры",
    # factcheck
    "factual_accuracy": "Фактическая точность названий и контента",
    "save_feasibility_and_missables": "Выполнимость и учёт missables/NG+",
    "verifiability_clarity": "Чёткость и проверяемость формулировок",
    "completeness_of_key_content": "Полнота ключевого контента без дыр",
    "site_rules_compliance": "Соблюдение правил сайта (только цели)",
    "editorial_cleanliness": "Чистота структуры и отсутствие дублей",
    # beauty
    "visual_beauty_and_taste": "Визуальная красота и вкус",
    "typography_and_readability": "Типографика, кириллица и читаемость",
    "art_integration_and_contrast": "Видимость арта и контраст",
    "reward_hierarchy": "Выполненные цели выглядят как награда",
    "mobile_and_responsive_craft": "Качество мобильной версии (375 px)",
    "polish_and_cleanliness": "Аккуратность деталей и выравнивание",
    # uniqueness
    "game_identity_without_logo": "Узнаваемость игры без логотипа",
    "anti_template_originality": "Отказ от общего каркаса и шаблонов",
    "banner_and_hover_invention": "Оригинальность баннера, формы и hover",
    "page_metaphor_cohesion": "Цельность игровой метафоры страницы",
    "transition_cinematography": "Кинематографичность и идея заставки",
    "cross_site_differentiation": "Отличие от остальных игр на сайте",
    # ux_media
    "transition_smoothness": "Плавность заставки и бесшовный вход",
    "accessibility_and_states": "Клавиатура, reduced-motion и состояния",
    "goal_media_accuracy": "Точность картинок к целям (без заглушек)",
    "site_taboos_compliance": "Отсутствие статусов, дат и запрещённого",
    "layout_and_clipping_integrity": "Нет обрезаний, наложений и скролла",
    "console_and_leak_cleanliness": "Чистая консоль и 0 утечек после выхода",
    # guide_clarity
    "zero_open_questions": "Ноль оставшихся вопросов («а что дальше?»)",
    "exact_triggers_and_locations": "Точные локации, ориентиры, персонажи и триггеры",
    "step_by_step_walkthrough_depth": "Пошаговая глубина без «телепортов → финал»",
    "missables_and_fomo_protection": "Точки невозврата, сейвы и защита от FOMO",
    "tactics_and_boss_actionability": "Прикладные тактики, билды и разбор концовок",
    "structure_and_scannability": "Удобная структура для чтения с геймпадом",
    # guide_factcheck
    "trigger_and_sequence_truth": "Реальность триггеров и порядка шагов",
    "missables_and_endings_truth": "Точность точек невозврата и условий концовок",
    "tactics_and_mechanics_truth": "Точность тактик, слабостей и игровых механик",
    "conditions_alignment": "100% соответствие целям и чек-листам условий",
    "site_rules_cleanliness": "Нет дат, статус-слов и сырого markdown",
}

MIN_APPROVAL_SCORE = 8


def make_critic_schema(
    score_keys: tuple[str, ...],
    *,
    categories: tuple[str, ...],
    approved_description: str,
    location_description: str,
    fix_description: str,
) -> dict[str, Any]:
    return {
        "type": "object",
        "additionalProperties": False,
        "properties": {
            "approved": {
                "type": "boolean",
                "description": approved_description,
            },
            "summary": {
                "type": "string",
                "description": "Concise Russian specialist critic verdict summarizing overall quality.",
            },
            "scores": {
                "type": "object",
                "additionalProperties": False,
                "properties": {
                    key: {"type": "integer", "minimum": 1, "maximum": 10}
                    for key in score_keys
                },
                "required": list(score_keys),
            },
            "strengths": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Concrete strengths in Russian that MUST be preserved during edits.",
            },
            "issues": {
                "type": "array",
                "items": {
                    "type": "object",
                    "additionalProperties": False,
                    "properties": {
                        "severity": {
                            "type": "string",
                            "enum": ["critical", "major", "minor"],
                        },
                        "category": {
                            "type": "string",
                            "enum": list(categories),
                        },
                        "location": {
                            "type": "string",
                            "description": location_description,
                        },
                        "problem": {
                            "type": "string",
                            "description": "Exact observed problem in Russian with concrete evidence.",
                        },
                        "fix": {
                            "type": "string",
                            "description": fix_description,
                        },
                    },
                    "required": ["severity", "category", "location", "problem", "fix"],
                },
            },
        },
        "required": ["approved", "summary", "scores", "strengths", "issues"],
    }


ANTIGRIND_CRITIC_SCHEMA = make_critic_schema(
    ANTIGRIND_SCORE_KEYS,
    categories=(
        "grind_repetition",
        "excessive_replay",
        "checklist_bloat",
        "scale_mismatch",
        "tedious_runback_or_chore",
        "burnout_risk",
    ),
    approved_description=(
        "True ONLY if all 6 scores >= 8 and there are ZERO blocking grind/tedium issues "
        "(0 critical, 0 major; minor suggestions allowed only if explicitly permitted), "
        "meaning the completion list respects the player's time and delivers unique gameplay without chores."
    ),
    location_description="Goal number(s) (#N) or group title in Russian.",
    fix_description="Concrete alternative in Russian: cut, cap (e.g. pick 3-5 best), merge, or relax condition.",
)

FACTCHECK_CRITIC_SCHEMA = make_critic_schema(
    FACTCHECK_SCORE_KEYS,
    categories=(
        "factual_error",
        "missable_or_conflict",
        "ambiguous_criterion",
        "missing_key_content",
        "non_goal_or_rule_violation",
        "duplicate_or_structure",
    ),
    approved_description=(
        "True ONLY if all 6 scores >= 8 and there are ZERO blocking factual, feasibility, "
        "missable/lockout, or site-rule violations (0 critical, 0 major; minor allowed only if permitted), "
        "with every checked boss/quest/DLC name verified."
    ),
    location_description="Goal number(s) (#N), checklist item, or group title in Russian.",
    fix_description="Exact factual correction, missable/NG+ warning, or rule-compliant rewrite in Russian.",
)

BEAUTY_CRITIC_SCHEMA = make_critic_schema(
    BEAUTY_SCORE_KEYS,
    categories=(
        "visual_beauty",
        "typography_cyrillic",
        "contrast_and_art",
        "reward_hierarchy",
        "mobile_375",
        "visual_polish",
    ),
    approved_description=(
        "True ONLY if all 6 scores >= 8 and there are ZERO blocking aesthetic, readability, "
        "art-cropping, contrast, reward-hierarchy, or mobile-layout defects (0 critical, 0 major)."
    ),
    location_description="Exact screenshot filename(s) and UI zone in Russian (e.g. `shots/page-desktop.png`, шапка).",
    fix_description="Concrete visual/CSS/layout upgrade instruction in Russian.",
)

UNIQUENESS_CRITIC_SCHEMA = make_critic_schema(
    UNIQUENESS_SCORE_KEYS,
    categories=(
        "template_reskin",
        "cross_site_repetition",
        "generic_banner_or_hover",
        "weak_game_identity",
        "weak_transition_concept",
        "metaphor_break",
    ),
    approved_description=(
        "True ONLY if all 6 scores >= 8 and there are ZERO blocking originality/identity failures "
        "(0 critical, 0 major): the game is recognizable without its logo, does not reskin the generic "
        "shell, and does not copy the banner, hover, page layout, or transition of other site games."
    ),
    location_description="Exact screenshot filename(s) and peer game name if repeating a motif (e.g. `shots/banner-idle.png` vs `peers/peer_banners.jpg`).",
    fix_description="Concrete game-specific creative redesign instruction grounded in this game's actual UI/world in Russian.",
)

UX_MEDIA_CRITIC_SCHEMA = make_critic_schema(
    UX_MEDIA_SCORE_KEYS,
    categories=(
        "transition_jank_or_pop",
        "clipping_or_overflow",
        "goal_image_mismatch",
        "site_taboo_violation",
        "accessibility_or_state",
        "console_or_leak",
    ),
    approved_description=(
        "True ONLY if all 6 scores >= 8 and there are ZERO blocking transition pops, clipping/overflow bugs, "
        "wrong/broken/duplicate goal images, site-taboo leaks (status/dates/notes/about-game), "
        "accessibility regressions, or console/DOM leaks (0 critical, 0 major)."
    ),
    location_description="Exact screenshot/contact-sheet filename(s), frame timestamp, or goal `#N` in Russian.",
    fix_description="Concrete UX, transition timing, media replacement, or rule-fix instruction in Russian.",
)

GUIDE_CLARITY_CRITIC_SCHEMA = make_critic_schema(
    GUIDE_CLARITY_SCORE_KEYS,
    categories=(
        "unanswered_next_step",
        "vague_location_or_trigger",
        "shallow_walkthrough",
        "missing_missable_guard",
        "weak_tactics_or_endings",
        "poor_scannability",
    ),
    approved_description=(
        "True ONLY if all 6 scores >= 8 and there are ZERO blocking unanswered player questions, "
        "teleport-arrow summaries, vague locations/triggers, missing missable warnings, or weak tactics "
        "(0 critical, 0 major)."
    ),
    location_description="Exact goal `#N`, sub-quest/NPC name, or section (`missables`, `roadmap`) in Russian.",
    fix_description="Exact missing questions to answer and concrete step-by-step details to add in Russian.",
)

GUIDE_FACTCHECK_CRITIC_SCHEMA = make_critic_schema(
    GUIDE_FACTCHECK_SCORE_KEYS,
    categories=(
        "hallucinated_fact_or_location",
        "wrong_trigger_or_order",
        "wrong_missable_or_ending",
        "wrong_tactic_or_mechanic",
        "conditions_mismatch",
        "site_rule_or_markdown_leak",
    ),
    approved_description=(
        "True ONLY if all 6 scores >= 8 and there are ZERO blocking factual errors, hallucinated "
        "locations/steps/triggers, wrong missables/endings, conditions mismatches, or site-rule/markdown leaks "
        "(0 critical, 0 major), verified via search_web."
    ),
    location_description="Exact goal `#N`, sub-quest/NPC name, or section (`missables`, `roadmap`) in Russian.",
    fix_description="Exact verified factual correction from real game sources in Russian.",
)

ROLE_CRITIC_SCHEMAS: dict[str, dict[str, Any]] = {
    "antigrind": ANTIGRIND_CRITIC_SCHEMA,
    "factcheck": FACTCHECK_CRITIC_SCHEMA,
    "beauty": BEAUTY_CRITIC_SCHEMA,
    "uniqueness": UNIQUENESS_CRITIC_SCHEMA,
    "ux_media": UX_MEDIA_CRITIC_SCHEMA,
    "guide_clarity": GUIDE_CLARITY_CRITIC_SCHEMA,
    "guide_factcheck": GUIDE_FACTCHECK_CRITIC_SCHEMA,
}


def issue_counts(report: dict[str, Any]) -> dict[str, int]:
    counts = {"critical": 0, "major": 0, "minor": 0}
    for issue in report.get("issues", []):
        if not isinstance(issue, dict):
            continue
        severity = str(issue.get("severity") or "").lower()
        if severity in counts:
            counts[severity] += 1
    return counts


def _single_report_score_values(
    report: dict[str, Any],
    expected_keys: tuple[str, ...] | None = None,
) -> list[int]:
    scores = report.get("scores", {})
    if not isinstance(scores, dict):
        return []
    if expected_keys:
        preferred = [int(scores[k]) for k in expected_keys if k in scores]
        if len(preferred) == len(expected_keys):
            return preferred
    for candidate_keys in ROLE_SCORE_KEYS.values():
        preferred = [int(scores[k]) for k in candidate_keys if k in scores]
        if len(preferred) == len(candidate_keys):
            return preferred
    return [int(v) for v in scores.values() if isinstance(v, (int, float))]


def score_values(report: dict[str, Any]) -> list[int]:
    sub_critics = report.get("critics")
    if isinstance(sub_critics, dict) and sub_critics:
        all_vals: list[int] = []
        for role, sub in sub_critics.items():
            if isinstance(sub, dict):
                all_vals.extend(_single_report_score_values(sub, ROLE_SCORE_KEYS.get(role)))
        if all_vals:
            return all_vals
    return _single_report_score_values(report)


def average_score(report: dict[str, Any]) -> float:
    vals = score_values(report)
    return sum(vals) / len(vals) if vals else 0.0


def effective_approved_single(
    report: dict[str, Any],
    *,
    score_keys: tuple[str, ...],
    min_score: int = MIN_APPROVAL_SCORE,
    allow_minor: bool = True,
) -> bool:
    """Enforce strict zero-blocking-issues & min-score gate for one critic report."""
    if not bool(report.get("approved", False)):
        return False
    issues = report.get("issues") or []
    counts = issue_counts(report)
    if counts["critical"] > 0 or counts["major"] > 0:
        return False
    if not allow_minor and (counts["minor"] > 0 or len(issues) > 0):
        return False
    scores = report.get("scores", {})
    if not isinstance(scores, dict):
        return False
    vals = [int(scores[k]) for k in score_keys if k in scores]
    if len(vals) != len(score_keys):
        return False
    return min(vals) >= min_score


def effective_approved(
    report: dict[str, Any],
    *,
    min_score: int = MIN_APPROVAL_SCORE,
    allow_minor: bool = True,
    score_keys: tuple[str, ...] | None = None,
) -> bool:
    """Enforce strict consensus gate across one report OR a multi-critic panel report."""
    sub_critics = report.get("critics")
    if isinstance(sub_critics, dict) and sub_critics:
        if not bool(report.get("approved", False)):
            return False
        for role, sub in sub_critics.items():
            if not isinstance(sub, dict):
                return False
            keys = ROLE_SCORE_KEYS.get(role)
            if not keys:
                return False
            if not effective_approved_single(
                sub,
                score_keys=keys,
                min_score=min_score,
                allow_minor=allow_minor,
            ):
                return False
        counts = issue_counts(report)
        if counts["critical"] > 0 or counts["major"] > 0:
            return False
        if not allow_minor and (counts["minor"] > 0 or len(report.get("issues") or []) > 0):
            return False
        return True

    if score_keys is not None:
        return effective_approved_single(
            report,
            score_keys=score_keys,
            min_score=min_score,
            allow_minor=allow_minor,
        )
    scores = report.get("scores", {})
    if isinstance(scores, dict):
        for candidate in ROLE_SCORE_KEYS.values():
            if all(k in scores for k in candidate):
                return effective_approved_single(
                    report,
                    score_keys=candidate,
                    min_score=min_score,
                    allow_minor=allow_minor,
                )
    return False


def critique_rank_key(report: dict[str, Any]) -> tuple[int, int, int, int, float, int]:
    """Higher tuple means better candidate iteration."""
    counts = issue_counts(report)
    vals = score_values(report)
    min_s = min(vals) if vals else 0
    return (
        1 if effective_approved(report) else 0,
        -counts["critical"],
        -counts["major"],
        min_s,
        average_score(report),
        -counts["minor"],
    )


def is_regression(
    current: dict[str, Any],
    best: dict[str, Any] | None,
    *,
    score_drop_threshold: float = 0.5,
) -> tuple[bool, str]:
    """Regression Guard: detect material quality drop compared to best previous iteration."""
    if not best:
        return False, ""
    cur_c = issue_counts(current)
    best_c = issue_counts(best)
    cur_avg = average_score(current)
    best_avg = average_score(best)

    if cur_c["critical"] > best_c["critical"] and cur_avg < best_avg:
        return (
            True,
            f"Критических замечаний стало больше ({best_c['critical']} → {cur_c['critical']}), "
            f"а средняя оценка упала ({best_avg:.2f} → {cur_avg:.2f}). Рекомендуется откатиться к лучшей итерации.",
        )
    if (best_avg - cur_avg) >= score_drop_threshold:
        return (
            True,
            f"Средняя оценка упала на {best_avg - cur_avg:.2f} балла ({best_avg:.2f} → {cur_avg:.2f}). "
            f"Рекомендуется откатиться к лучшей итерации и применить правки точнее.",
        )
    return False, ""
