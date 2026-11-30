"""Unit tests for sandbox isolation, staging security, panel merging, and HTML/MD reports."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

from scripts.critics.agy_cli import _build_settings_payload, _sanitized_env
from scripts.critics.panel import (
    CriticTurn,
    _format_conditions_snapshot,
    _format_guide_snapshot,
    _stage_theme_files_for_role,
    load_prompt,
    merge_panel_reports,
)
from scripts.critics.report import write_reports
from scripts.critics.schemas import ALL_CRITIC_ROLES, ROLE_SCORE_KEYS


def test_prompts_exist_for_all_roles() -> None:
    for role in ALL_CRITIC_ROLES:
        txt = load_prompt(role)
        assert len(txt) > 200


def test_sandbox_permissions_and_env(monkeypatch) -> None:
    ro = _build_settings_payload(allow_web_search=False)
    assert ro["allowNonWorkspaceAccess"] is False
    assert ro["permissions"]["allow"] == ["read_file(*)"]
    assert "search_web(*)" in ro["permissions"]["deny"]
    assert "write_file(*)" in ro["permissions"]["deny"]
    assert "command(*)" in ro["permissions"]["deny"]

    fc = _build_settings_payload(allow_web_search=True)
    assert fc["allowNonWorkspaceAccess"] is False
    assert "search_web(*)" in fc["permissions"]["allow"]
    assert "write_file(*)" in fc["permissions"]["deny"]

    monkeypatch.setenv("OPENAI_API_KEY", "dummy-test-token-not-a-real-key")
    env = _sanitized_env()
    assert "OPENAI_API_KEY" not in env


def test_conditions_snapshot_loads_game_id_and_raw_md(tmp_path: Path) -> None:
    slug, title, md = _format_conditions_snapshot("legend-of-grimrock")
    assert slug == "legend-of-grimrock"
    assert "Grimrock" in title
    assert "#1" in md

    draft = tmp_path / "УСЛОВИЯ_ЗАКРЫТИЯ.md"
    draft.write_text("# Тестовая игра\n1. Убить дракона\n", encoding="utf-8")
    slug2, title2, md2 = _format_conditions_snapshot(draft, game_title="Dragon Test")
    assert title2 == "Dragon Test"
    assert "Убить дракона" in md2


def test_theme_staging_never_leaks_code(tmp_path: Path) -> None:
    bundle = tmp_path / "bundle"
    (bundle / "shots").mkdir(parents=True)
    (bundle / "peers").mkdir(parents=True)
    (bundle / "media").mkdir(parents=True)
    (bundle / "reference").mkdir(parents=True)

    # Simulate rogue code files inside bundle (should never be copied)
    (bundle / "theme.js").write_text("console.log('secret');", encoding="utf-8")
    (bundle / "theme.css").write_text("body {}", encoding="utf-8")

    for rel in (
        "shots/banner-idle.png",
        "shots/banner-hover.png",
        "shots/page-desktop.png",
        "shots/page-full.png",
        "shots/transition_sheet.jpg",
        "peers/peer_banners.jpg",
        "peers/peer_pages.jpg",
        "media/goal_media_sheet.jpg",
        "reference/hero.jpg",
    ):
        p = bundle / rel
        Image.new("RGB", (64, 48), (20, 40, 60)).save(p)

    work = tmp_path / "critic_work"
    work.mkdir()
    staged = _stage_theme_files_for_role("uniqueness", bundle, work)
    staged_rels = {r for r, _ in staged}
    assert "peers/peer_banners.jpg" in staged_rels
    assert "peers/peer_pages.jpg" in staged_rels
    assert "shots/transition_sheet.jpg" in staged_rels
    assert not (work / "theme.js").exists()
    assert not (work / "theme.css").exists()


def test_merge_and_write_reports(tmp_path: Path) -> None:
    out_dir = tmp_path / "out"
    iter_dir = out_dir / "iterations" / "iter_01"
    iter_dir.mkdir(parents=True)

    t1 = CriticTurn(
        report={
            "approved": True,
            "raw_approved": True,
            "summary": "Без душнины",
            "scores": {k: 9 for k in ROLE_SCORE_KEYS["antigrind"]},
            "strengths": ["Бодрый темп"],
            "issues": [],
        },
        approved=True,
        conversation_id="c1",
        duration_seconds=12.0,
        usage={},
        critic_conversations={"antigrind": "c1"},
    )
    t2 = CriticTurn(
        report={
            "approved": False,
            "raw_approved": False,
            "summary": "Есть неточность",
            "scores": {k: 7 for k in ROLE_SCORE_KEYS["factcheck"]},
            "strengths": ["Хорошая структура"],
            "issues": [
                {
                    "severity": "major",
                    "category": "factual_error",
                    "location": "#4",
                    "problem": "Босс открывается только в NG+",
                    "fix": "Указать требование NG+",
                }
            ],
        },
        approved=False,
        conversation_id="c2",
        duration_seconds=18.0,
        usage={},
        critic_conversations={"factcheck": "c2"},
    )
    merged = merge_panel_reports(
        {"antigrind": t1, "factcheck": t2},
        panel_kind="conditions",
        ordered_roles=("antigrind", "factcheck"),
    )
    assert not merged.approved

    payload = {
        "panel_kind": "conditions",
        "slug": "demo",
        "title": "Demo Game",
        "iteration": 1,
        "approved": merged.approved,
        "average_score": 8.0,
        "issue_counts": {"critical": 0, "major": 1, "minor": 0},
        "regression": {"detected": False, "note": ""},
        "focus_batch": {
            "track": "facts_rules",
            "track_label": "Факты",
            "guidance": "Проверить NG+",
            "selected_issues": merged.report["issues"],
        },
        "critique": merged.report,
        "duration_seconds": 18.0,
        "out_dir": str(out_dir),
        "iter_dir": str(iter_dir),
    }
    html_path, md_path = write_reports(payload)
    assert html_path.is_file() and md_path.is_file()
    html_txt = html_path.read_text(encoding="utf-8")
    assert "Demo Game" in html_txt and "REJECTED" in html_txt and "NG+" in html_txt


def test_guide_snapshot_renders_all_sections() -> None:
    slug, title, cond_md, guide_md = _format_guide_snapshot("grand-theft-auto-vi")
    assert slug == "grand-theft-auto-vi"
    assert "Grand Theft Auto VI" in title
    assert "#1" in cond_md
    assert "Цель #1" in guide_md and "Раздел 1: Не пропустить" in guide_md
