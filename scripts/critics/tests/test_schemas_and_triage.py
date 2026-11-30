"""Unit tests for schemas, gating, regression guard, and triage."""
from __future__ import annotations

from scripts.critics.schemas import (
    ALL_CRITIC_ROLES,
    ROLE_CRITIC_SCHEMAS,
    ROLE_SCORE_KEYS,
    effective_approved,
    effective_approved_single,
    is_regression,
)
from scripts.critics.triage import (
    classify_issue_track,
    deduplicate_issues,
    format_focus_batch_markdown,
    select_focus_batch,
)


def _good_report(role: str, *, score: int = 9, issues: list | None = None) -> dict:
    return {
        "approved": True,
        "summary": "Отлично.",
        "scores": {k: score for k in ROLE_SCORE_KEYS[role]},
        "strengths": ["Сильная работа"],
        "issues": issues or [],
    }


def test_all_roles_have_schemas_and_6_scores() -> None:
    assert set(ALL_CRITIC_ROLES) == {
        "antigrind",
        "factcheck",
        "beauty",
        "uniqueness",
        "ux_media",
        "guide_clarity",
        "guide_factcheck",
    }
    for role in ALL_CRITIC_ROLES:
        assert role in ROLE_CRITIC_SCHEMAS
        assert len(ROLE_SCORE_KEYS[role]) == 6


def test_single_and_panel_approval_gate() -> None:
    rep_ok = _good_report("beauty", score=8)
    assert effective_approved_single(rep_ok, score_keys=ROLE_SCORE_KEYS["beauty"], allow_minor=True)

    rep_low = _good_report("beauty", score=7)
    assert not effective_approved_single(rep_low, score_keys=ROLE_SCORE_KEYS["beauty"], allow_minor=True)

    minor_issue = {
        "severity": "minor",
        "category": "visual_polish",
        "location": "shots/banner-idle.png",
        "problem": "Мелкий сдвиг 2px",
        "fix": "Подровнять",
    }
    rep_minor = _good_report("beauty", score=9, issues=[minor_issue])
    assert effective_approved_single(rep_minor, score_keys=ROLE_SCORE_KEYS["beauty"], allow_minor=True)
    assert not effective_approved_single(rep_minor, score_keys=ROLE_SCORE_KEYS["beauty"], allow_minor=False)

    major_issue = dict(minor_issue, severity="major")
    rep_major = _good_report("beauty", score=9, issues=[major_issue])
    assert not effective_approved_single(rep_major, score_keys=ROLE_SCORE_KEYS["beauty"], allow_minor=True)

    panel_ok = {
        "approved": True,
        "issues": [],
        "critics": {
            "antigrind": _good_report("antigrind", score=8),
            "factcheck": _good_report("factcheck", score=9),
        },
    }
    assert effective_approved(panel_ok, allow_minor=True)

    panel_one_reject = {
        "approved": True,
        "issues": [major_issue],
        "critics": {
            "antigrind": _good_report("antigrind", score=8),
            "factcheck": _good_report("factcheck", score=9, issues=[major_issue]),
        },
    }
    assert not effective_approved(panel_one_reject, allow_minor=True)


def test_regression_guard() -> None:
    best = {
        "approved": False,
        "issues": [{"severity": "major"}],
        "critics": {"beauty": _good_report("beauty", score=8)},
    }
    worse_crit = {
        "approved": False,
        "issues": [{"severity": "critical"}],
        "critics": {"beauty": _good_report("beauty", score=7)},
    }
    reg, note = is_regression(worse_crit, best)
    assert reg and "Критических" in note

    worse_avg = {
        "approved": False,
        "issues": [],
        "critics": {"beauty": _good_report("beauty", score=7)},
    }
    reg2, _ = is_regression(worse_avg, best)
    assert reg2

    improved = {
        "approved": True,
        "issues": [],
        "critics": {"beauty": _good_report("beauty", score=9)},
    }
    reg3, _ = is_regression(improved, best)
    assert not reg3


def test_dedup_and_focus_triage() -> None:
    issues = [
        {
            "critic": "beauty",
            "severity": "major",
            "category": "contrast_and_art",
            "location": "shots/banner-idle.png",
            "problem": "Текст прогресса на баннере плохо читается на светлом фоне",
            "fix": "Добавить подложку",
        },
        {
            "critic": "ux_media",
            "severity": "critical",
            "category": "clipping_or_overflow",
            "location": "shots/banner-hover.png",
            "problem": "Текст прогресса на баннере плохо читается и обрезается краем",
            "fix": "Увеличить запас и контраст",
        },
    ]
    deduped = deduplicate_issues(issues)
    assert len(deduped) == 1
    assert set(deduped[0]["corroborated_by"]) == {"beauty", "ux_media"}
    assert deduped[0]["severity"] == "critical"

    assert classify_issue_track({"critic": "factcheck", "category": "factual_error"}, panel_kind="conditions") == "facts_rules"
    assert classify_issue_track({"critic": "ux_media", "category": "goal_image_mismatch"}, panel_kind="theme") == "goal_media"
    assert classify_issue_track({"critic": "guide_clarity", "category": "unanswered_next_step"}, panel_kind="guides") == "guide_depth"
    assert classify_issue_track({"critic": "guide_factcheck", "category": "wrong_trigger_or_order"}, panel_kind="guides") == "guide_facts"

    critique = {
        "panel_scores": {"antigrind": 6.5, "factcheck": 8.0},
        "strengths": ["[antigrind] Хорошие боссы"],
        "issues": [
            {
                "critic": "antigrind",
                "severity": "critical",
                "category": "excessive_replay",
                "location": "#1, #2",
                "problem": "Два полных прохождения с одинаковым началом",
                "fix": "Оставить один основной рут или NG+",
            }
        ],
    }
    batch = select_focus_batch(critique, panel_kind="conditions")
    assert batch["is_final_polish"] is True
    md = format_focus_batch_markdown(batch, critique)
    assert "Сильные стороны" in md and "#1, #2" in md
