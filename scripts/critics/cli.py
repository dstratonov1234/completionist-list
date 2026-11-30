"""CLI entry point for Completionist List Blind Multi-Critic System.

Usage:
  .venv/bin/python -m scripts.critics conditions <game-id-or-md-path> [--game-title "..."] [--open]
  .venv/bin/python -m scripts.critics theme <game-id> [--no-peers] [--reuse-bundle <dir>] [--open]
  .venv/bin/python -m scripts.critics capture <game-id> [--out <dir>] [--no-peers]
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

from .agy_cli import DEFAULT_LLM_MODEL
from .capture import REPO_ROOT, capture_theme_bundle
from .panel import critique_conditions, critique_guides, critique_theme
from .report import write_reports
from .schemas import CONDITIONS_CRITIC_ROLES, GUIDES_CRITIC_ROLES, MIN_APPROVAL_SCORE, THEME_CRITIC_ROLES


def _open_file(path: Path) -> None:
    if sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])


def _print_summary(payload: dict, html_path: Path, md_path: Path) -> None:
    cnt = payload["issue_counts"]
    verdict = "APPROVED" if payload["approved"] else "REJECTED"
    print(
        f"\n=== {payload['title']} [{payload['panel_kind']}] · Iter {payload['iteration']:02d} ===\n"
        f"Вердикт: {verdict} | Средняя: {payload['average_score']}/10 | "
        f"C:{cnt['critical']} M:{cnt['major']} m:{cnt['minor']} | {payload['duration_seconds']} с"
    )
    for role, sc in (payload["critique"].get("panel_scores") or {}).items():
        r_ok = "OK" if payload["critique"]["critics"][role]["approved"] else "REJECTED"
        print(f"  - {role:10s}: {r_ok:8s} ({sc:.2f}/10)")
    if payload["regression"]["detected"]:
        print(f"  ! REGRESSION GUARD: {payload['regression']['note']}")
    print(f"HTML: {html_path}\nMD:   {md_path}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m scripts.critics",
        description="Коллегия независимых слепых критиков для Completionist List",
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    # 1. conditions
    p_cond = sub.add_parser("conditions", help="Прогнать коллегию условий (анти-душнина + фактчек)")
    p_cond.add_argument("target", help="ID игры из data/conditions/<id>.json или путь к УСЛОВИЯ_ЗАКРЫТИЯ.md")
    p_cond.add_argument("--game-title", help="Название игры (если передан .md файл)")
    p_cond.add_argument("--critics", nargs="+", choices=CONDITIONS_CRITIC_ROLES, default=list(CONDITIONS_CRITIC_ROLES))
    p_cond.add_argument("--out", type=Path, help="Папка вывода (по умолчанию out/conditions/<slug>)")
    p_cond.add_argument("--model", default=DEFAULT_LLM_MODEL)
    p_cond.add_argument("--min-score", type=int, default=MIN_APPROVAL_SCORE)
    p_cond.add_argument("--allow-minor", action=argparse.BooleanOptionalAction, default=True)
    p_cond.add_argument("--timeout", type=float, default=None)
    p_cond.add_argument("--open", action="store_true", help="Открыть report.html в браузере")

    # 2. theme
    p_theme = sub.add_parser("theme", help="Прогнать дизайн-коллегию (красота + уникальность + UX/медиа)")
    p_theme.add_argument("game_id", help="ID игры из data/games.json")
    p_theme.add_argument("--critics", nargs="+", choices=THEME_CRITIC_ROLES, default=list(THEME_CRITIC_ROLES))
    p_theme.add_argument("--out", type=Path, help="Папка вывода (по умолчанию out/theme/<id>)")
    p_theme.add_argument("--reuse-bundle", type=Path, help="Переиспользовать уже снятую папку скриншотов")
    p_theme.add_argument("--no-peers", action="store_true", help="Не снимать сравнительную галерею остальных игр")
    p_theme.add_argument("--model", default=DEFAULT_LLM_MODEL)
    p_theme.add_argument("--min-score", type=int, default=MIN_APPROVAL_SCORE)
    p_theme.add_argument("--allow-minor", action=argparse.BooleanOptionalAction, default=True)
    p_theme.add_argument("--timeout", type=float, default=None)
    p_theme.add_argument("--open", action="store_true", help="Открыть report.html в браузере")

    # 3. guides
    p_guides = sub.add_parser("guides", help="Прогнать коллегию путеводителя (полнота без вопросов + фактчек)")
    p_guides.add_argument("game_id", help="ID игры из data/guides/<id>.json")
    p_guides.add_argument("--critics", nargs="+", choices=GUIDES_CRITIC_ROLES, default=list(GUIDES_CRITIC_ROLES))
    p_guides.add_argument("--out", type=Path, help="Папка вывода (по умолчанию out/guides/<id>)")
    p_guides.add_argument("--model", default=DEFAULT_LLM_MODEL)
    p_guides.add_argument("--min-score", type=int, default=MIN_APPROVAL_SCORE)
    p_guides.add_argument("--allow-minor", action=argparse.BooleanOptionalAction, default=True)
    p_guides.add_argument("--timeout", type=float, default=None)
    p_guides.add_argument("--open", action="store_true", help="Открыть report.html в браузере")

    # 4. capture only
    p_cap = sub.add_parser("capture", help="Только снять визуальный пакет и контакт-листы для темы (без LLM)")
    p_cap.add_argument("game_id", help="ID игры из data/games.json")
    p_cap.add_argument("--out", type=Path, help="Папка вывода")
    p_cap.add_argument("--no-peers", action="store_true")

    args = parser.parse_args(argv)

    if args.cmd == "capture":
        out_dir = (args.out or (REPO_ROOT / "out" / "capture" / args.game_id)).resolve()
        res = capture_theme_bundle(args.game_id, out_dir, include_peers=not args.no_peers)
        print(json.dumps(res["telemetry"], ensure_ascii=False, indent=2))
        print(f"Пакет сохранён: {out_dir}")
        return 0

    if args.cmd == "conditions":
        payload = critique_conditions(
            args.target,
            game_title=args.game_title,
            out_dir=args.out,
            critics=args.critics,
            model=args.model,
            min_score=args.min_score,
            allow_minor=args.allow_minor,
            timeout=args.timeout,
        )
        html_path, md_path = write_reports(payload)
        _print_summary(payload, html_path, md_path)
        if args.open:
            _open_file(html_path)
        return 0 if payload["approved"] else 2

    if args.cmd == "guides":
        payload = critique_guides(
            args.game_id,
            out_dir=args.out,
            critics=args.critics,
            model=args.model,
            min_score=args.min_score,
            allow_minor=args.allow_minor,
            timeout=args.timeout,
        )
        html_path, md_path = write_reports(payload)
        _print_summary(payload, html_path, md_path)
        if args.open:
            _open_file(html_path)
        return 0 if payload["approved"] else 2

    if args.cmd == "theme":
        payload = critique_theme(
            args.game_id,
            out_dir=args.out,
            critics=args.critics,
            include_peers=not args.no_peers,
            reuse_bundle_dir=args.reuse_bundle,
            model=args.model,
            min_score=args.min_score,
            allow_minor=args.allow_minor,
            timeout=args.timeout,
        )
        html_path, md_path = write_reports(payload)
        _print_summary(payload, html_path, md_path)
        if args.open:
            _open_file(html_path)
        return 0 if payload["approved"] else 2

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
