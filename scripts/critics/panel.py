"""Blind Multi-Critic Panel Orchestrator for Completionist List.

Runs both specialist panels in strict read-only isolated sandboxes (parallel via ThreadPoolExecutor):
1. `critique_conditions(...)`: `antigrind` + `factcheck` (the latter gets `search_web(*)`)
2. `critique_theme(...)`: `beauty` + `uniqueness` + `ux_media` (ZERO access to `theme.js`/`theme.css`)
"""
from __future__ import annotations

import json
import shutil
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Sequence

from .agy_cli import AgyResult, DEFAULT_LLM_MODEL, ask_json
from .capture import REPO_ROOT, capture_theme_bundle, strip_image_metadata
from .schemas import (
    CONDITIONS_CRITIC_ROLES,
    CRITIC_ROLE_LABELS,
    GUIDES_CRITIC_ROLES,
    MIN_APPROVAL_SCORE,
    ROLE_CRITIC_SCHEMAS,
    ROLE_SCORE_KEYS,
    THEME_CRITIC_ROLES,
    average_score,
    critique_rank_key,
    effective_approved,
    effective_approved_single,
    is_regression,
    issue_counts,
)
from .triage import format_focus_batch_markdown, select_focus_batch

PROMPTS_DIR = Path(__file__).resolve().parent / "prompts"

_PROMPT_FILES: dict[str, str] = {
    "antigrind": "CRITIC_ANTIGRIND.md",
    "factcheck": "CRITIC_FACTCHECK.md",
    "beauty": "CRITIC_BEAUTY.md",
    "uniqueness": "CRITIC_UNIQUENESS.md",
    "ux_media": "CRITIC_UX_MEDIA.md",
    "guide_clarity": "CRITIC_GUIDE_CLARITY.md",
    "guide_factcheck": "CRITIC_GUIDE_FACTCHECK.md",
}


@dataclass
class CriticTurn:
    report: dict[str, Any]
    approved: bool
    conversation_id: str
    duration_seconds: float
    usage: dict[str, Any]
    critic_conversations: dict[str, str] = field(default_factory=dict)


def load_prompt(role: str) -> str:
    fname = _PROMPT_FILES[role]
    return (PROMPTS_DIR / fname).read_text(encoding="utf-8").strip()


def _merge_usage(usages: Sequence[dict[str, Any]]) -> dict[str, Any]:
    merged: dict[str, Any] = {}
    for u in usages:
        if not isinstance(u, dict):
            continue
        for k, v in u.items():
            if isinstance(v, (int, float)):
                merged[k] = merged.get(k, 0) + v
    return merged


def merge_panel_reports(
    role_turns: dict[str, CriticTurn],
    *,
    panel_kind: str,
    ordered_roles: Sequence[str],
    min_score: int = MIN_APPROVAL_SCORE,
    allow_minor: bool = True,
) -> CriticTurn:
    roles = [r for r in ordered_roles if r in role_turns] + [r for r in role_turns if r not in ordered_roles]
    critics_dict: dict[str, dict[str, Any]] = {}
    merged_issues: list[dict[str, Any]] = []
    merged_strengths: list[str] = []
    summary_parts: list[str] = []
    panel_scores: dict[str, float] = {}
    conv_map: dict[str, str] = {}

    for role in roles:
        turn = role_turns[role]
        rep = dict(turn.report)
        critics_dict[role] = rep
        avg = average_score(rep)
        panel_scores[role] = round(avg, 2)
        conv_map[role] = turn.conversation_id
        label = CRITIC_ROLE_LABELS.get(role, role)
        verdict = "OK" if turn.approved else "REJECTED"
        c = issue_counts(rep)
        summary_parts.append(
            f"[{label}: {verdict}, {avg:.1f}/10, C={c['critical']} M={c['major']} m={c['minor']}] "
            f"{str(rep.get('summary') or '').strip()}"
        )
        for st in rep.get("strengths") or []:
            merged_strengths.append(f"[{role}] {st}")
        for issue in rep.get("issues") or []:
            tagged = dict(issue)
            tagged["critic"] = role
            merged_issues.append(tagged)

    all_approved = all(role_turns[r].approved for r in roles)
    combined: dict[str, Any] = {
        "approved": all_approved,
        "raw_approved": all(bool(critics_dict[r].get("raw_approved", False)) for r in roles),
        "panel_kind": panel_kind,
        "active_critics": roles,
        "summary": " | ".join(summary_parts),
        "panel_scores": panel_scores,
        "strengths": merged_strengths,
        "issues": merged_issues,
        "critics": critics_dict,
    }
    final_approved = effective_approved(combined, min_score=min_score, allow_minor=allow_minor)
    combined["approved"] = final_approved

    return CriticTurn(
        report=combined,
        approved=final_approved,
        conversation_id=next(iter(conv_map.values()), ""),
        duration_seconds=max((t.duration_seconds for t in role_turns.values()), default=0.0),
        usage=_merge_usage([t.usage for t in role_turns.values()]),
        critic_conversations=conv_map,
    )


def _format_conditions_snapshot(target: str | Path, *, game_title: str | None = None) -> tuple[str, str, str]:
    """Load either a game id from `data/conditions/<id>.json` OR a raw markdown file path."""
    as_path = Path(target)
    if as_path.is_file():
        text = as_path.read_text(encoding="utf-8")
        title = game_title or as_path.stem
        slug = as_path.stem.lower().replace(" ", "-")
        return slug, title, text

    game_id = str(target).strip()
    games_data = json.loads((REPO_ROOT / "data" / "games.json").read_text(encoding="utf-8"))
    game = next((g for g in games_data.get("games", []) if g.get("id") == game_id), None)
    cond_path = REPO_ROOT / "data" / "conditions" / f"{game_id}.json"
    if not cond_path.is_file():
        raise FileNotFoundError(
            f"Не найден ни файл {target!r}, ни условия data/conditions/{game_id}.json"
        )
    cond = json.loads(cond_path.read_text(encoding="utf-8"))
    title = game_title or (game["title"] if game else cond.get("title") or game_id)

    lines: list[str] = [f"# {title}"]
    if game:
        lines.append(
            f"- Статус в данных: `{game.get('status')}`, прогресс: {game.get('goals', {}).get('done', 0)}/{game.get('goals', {}).get('total', 0)}"
            + (f", playtime: {game['playtime']} ч" if game.get("playtime") is not None else "")
        )
        if game.get("steamAppId"):
            lines.append(f"- Steam AppID: `{game['steamAppId']}`")
    lines.append("")

    for gr in cond.get("groups") or []:
        lines.append(f"## {gr.get('title', 'Цели')}")
        if gr.get("note"):
            lines.append(f"_{gr['note']}_")
        for goal in gr.get("goals") or []:
            mark = "☑" if goal.get("done") else "☐"
            lines.append(f"- {mark} **#{goal.get('n')}**: {goal.get('title')}")
            if goal.get("note"):
                lines.append(f"  - Заметка игрока: {goal['note']}")
            if goal.get("details"):
                lines.append(f"  - Подробности: {goal['details']}")
            for cl in goal.get("checklist") or []:
                lbl = cl.get("label") or "Чек-лист"
                items = ", ".join(
                    f"{'☑' if it.get('done') else '☐'} {it.get('title')}" for it in (cl.get("items") or [])
                )
                lines.append(f"  - {lbl} ({len(cl.get('items') or [])}): {items}")
        lines.append("")

    return game_id, title, "\n".join(lines)


def _run_conditions_critic(
    role: str,
    game_title: str,
    snapshot_md: str,
    *,
    model: str,
    min_score: int,
    allow_minor: bool,
    timeout: float | None,
    cli_path: str | None,
) -> CriticTurn:
    guide = load_prompt(role)
    allow_web = role == "factcheck"
    minor_note = (
        f"Порог одобрения: `approved: true`, только если ВСЕ 6 оценок >= {min_score}, `0 critical` и `0 major` "
        "(единичные `minor` не блокируют пропуск)."
        if allow_minor
        else f"Порог одобрения: `approved: true`, только если ВСЕ 6 оценок >= {min_score} и `issues` полностью пуст (`0 critical`, `0 major`, `0 minor`)."
    )
    rules_line = (
        "- **Правила сайта:** `SITE_RULES.md` (открой через `read_file` параллельно с `conditions.md` для сверки правил).\n"
        if role == "factcheck"
        else ""
    )
    prompt = (
        f"{guide}\n\n"
        f"---\n\n"
        f"## Объект ревизии\n"
        f"- **Игра:** {game_title}\n"
        f"- **Файл условий в твоей песочнице:** `conditions.md` (ОБЯЗАТЕЛЬНО открой через `read_file`).\n"
        f"{rules_line}"
        f"- {minor_note}\n"
        f"- Верни подробный вердикт строго по JSON-схеме на русском языке.\n"
    )

    with tempfile.TemporaryDirectory(prefix=f"cl_cond_{role}_") as tmp:
        wdir = Path(tmp).resolve()
        (wdir / "conditions.md").write_text(snapshot_md, encoding="utf-8")
        if role == "factcheck":
            claude_md = REPO_ROOT / "CLAUDE.md"
            if claude_md.is_file():
                (wdir / "SITE_RULES.md").write_text(claude_md.read_text(encoding="utf-8"), encoding="utf-8")
        print(f"[critics:conditions] start {role} ({model})", flush=True)
        result: AgyResult = ask_json(
            prompt,
            schema=ROLE_CRITIC_SCHEMAS[role],
            workdir=wdir,
            model=model,
            allow_web_search=allow_web,
            timeout=timeout,
            cli_path=cli_path,
        )

    rep = dict(result.structured_output)
    ok = effective_approved_single(
        rep,
        score_keys=ROLE_SCORE_KEYS[role],
        min_score=min_score,
        allow_minor=allow_minor,
    )
    rep["raw_approved"] = bool(rep.get("approved", False))
    rep["approved"] = ok
    rep["role"] = role
    print(
        f"[critics:conditions] done  {role}: {'APPROVED' if ok else 'REJECTED'} "
        f"({average_score(rep):.2f}/10, {result.duration_seconds:.1f}s)",
        flush=True,
    )
    return CriticTurn(
        report=rep,
        approved=ok,
        conversation_id=result.conversation_id,
        duration_seconds=result.duration_seconds,
        usage=result.usage,
        critic_conversations={role: result.conversation_id},
    )


def _next_iter_dir(out_dir: Path) -> tuple[int, Path, dict[str, Any] | None]:
    iters = out_dir / "iterations"
    iters.mkdir(parents=True, exist_ok=True)
    existing = sorted(iters.glob("iter_*"))
    best_critique: dict[str, Any] | None = None
    best_key: tuple[Any, ...] | None = None
    max_idx = 0
    for d in existing:
        try:
            idx = int(d.name.split("_", 1)[1])
            max_idx = max(max_idx, idx)
        except (IndexError, ValueError):
            pass
        cfile = d / "critique.json"
        if cfile.is_file():
            try:
                c = json.loads(cfile.read_text(encoding="utf-8"))
                rk = critique_rank_key(c)
                if best_key is None or rk > best_key:
                    best_key = rk
                    best_critique = c
            except json.JSONDecodeError:
                pass
    next_idx = max_idx + 1
    iter_dir = iters / f"iter_{next_idx:02d}"
    iter_dir.mkdir(parents=True, exist_ok=True)
    return next_idx, iter_dir, best_critique


def critique_conditions(
    target: str | Path,
    *,
    game_title: str | None = None,
    out_dir: Path | None = None,
    critics: Sequence[str] = CONDITIONS_CRITIC_ROLES,
    model: str = DEFAULT_LLM_MODEL,
    min_score: int = MIN_APPROVAL_SCORE,
    allow_minor: bool = True,
    timeout: float | None = None,
    cli_path: str | None = None,
) -> dict[str, Any]:
    """Run the Blind Conditions Critic Panel (`antigrind` + `factcheck`) in parallel."""
    slug, title, snapshot_md = _format_conditions_snapshot(target, game_title=game_title)
    base_out = (out_dir or (REPO_ROOT / "out" / "conditions" / slug)).resolve()
    iter_idx, iter_dir, best_prev = _next_iter_dir(base_out)
    (iter_dir / "conditions.md").write_text(snapshot_md, encoding="utf-8")

    active = [r for r in critics if r in CONDITIONS_CRITIC_ROLES] or list(CONDITIONS_CRITIC_ROLES)
    role_turns: dict[str, CriticTurn] = {}
    with ThreadPoolExecutor(max_workers=len(active)) as pool:
        futs = {
            role: pool.submit(
                _run_conditions_critic,
                role,
                title,
                snapshot_md,
                model=model,
                min_score=min_score,
                allow_minor=allow_minor,
                timeout=timeout,
                cli_path=cli_path,
            )
            for role in active
        }
        for role, fut in futs.items():
            role_turns[role] = fut.result()

    merged = merge_panel_reports(
        role_turns,
        panel_kind="conditions",
        ordered_roles=CONDITIONS_CRITIC_ROLES,
        min_score=min_score,
        allow_minor=allow_minor,
    )
    regressed, reg_note = is_regression(merged.report, best_prev)
    focus = select_focus_batch(merged.report, panel_kind="conditions", allow_minor=allow_minor)
    brief_md = format_focus_batch_markdown(focus, merged.report, regression_note=reg_note if regressed else None)

    result_payload = {
        "panel_kind": "conditions",
        "slug": slug,
        "title": title,
        "iteration": iter_idx,
        "approved": merged.approved,
        "average_score": round(average_score(merged.report), 2),
        "issue_counts": issue_counts(merged.report),
        "regression": {"detected": regressed, "note": reg_note},
        "focus_batch": focus,
        "critique": merged.report,
        "duration_seconds": round(merged.duration_seconds, 1),
        "conversations": merged.critic_conversations,
        "out_dir": str(base_out),
        "iter_dir": str(iter_dir),
    }
    (iter_dir / "critique.json").write_text(json.dumps(merged.report, ensure_ascii=False, indent=2), encoding="utf-8")
    (iter_dir / "focus_brief.md").write_text(brief_md, encoding="utf-8")
    (iter_dir / "result.json").write_text(json.dumps(result_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return result_payload


def _stage_theme_files_for_role(role: str, bundle_dir: Path, workdir: Path) -> list[tuple[str, str]]:
    """Copy ONLY metadata-stripped screenshots/sheets relevant to `role` — NEVER `theme.js`/`theme.css`."""
    staged: list[tuple[str, str]] = []

    def _copy_img(src: Path, rel_dst: str, desc: str, *, max_side: int = 2400) -> None:
        if not src.is_file():
            return
        dst = workdir / rel_dst
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(strip_image_metadata(src, max_side=max_side))
        staged.append((rel_dst, desc))

    shots = bundle_dir / "shots"
    ref = bundle_dir / "reference"
    peers = bundle_dir / "peers"
    media = bundle_dir / "media"

    # Official game art references (all visual critics get hero + logo)
    _copy_img(ref / "hero.jpg", "reference/hero.jpg", "Официальный ключевой арт игры (hero)")
    _copy_img(ref / "logo.png", "reference/logo.png", "Официальный логотип игры (logo)")

    # Core shots
    _copy_img(shots / "banner-idle.png", "shots/banner-idle.png", "Главная 1280px: баннер в покое")
    _copy_img(shots / "banner-hover.png", "shots/banner-hover.png", "Главная 1280px: баннер и фон сцены при наведении (hover)")
    _copy_img(shots / "page-desktop.png", "shots/page-desktop.png", "Страница игры 1280px (первый экран)")
    _copy_img(shots / "page-full.png", "shots/page-full.png", "Страница игры 1280px (вся страница целиком)")

    if role in ("beauty", "ux_media"):
        _copy_img(shots / "banner-focus.png", "shots/banner-focus.png", "Главная 1280px: фокус с клавиатуры (Tab)")
        _copy_img(shots / "banner-mobile.png", "shots/banner-mobile.png", "Главная 375px (мобильный баннер)")
        _copy_img(shots / "page-mobile.png", "shots/page-mobile.png", "Страница игры 375px (первый экран)")
        _copy_img(shots / "page-mobile-full.png", "shots/page-mobile-full.png", "Страница игры 375px (вся страница)")

    if role in ("uniqueness", "ux_media"):
        _copy_img(shots / "transition_sheet.jpg", "shots/transition_sheet.jpg", "Контакт-лист скринкаста заставки (вход с главной → открытие страницы)")

    if role == "uniqueness":
        _copy_img(peers / "peer_banners.jpg", "peers/peer_banners.jpg", "Галерея баннеров ОСТАЛЬНЫХ игр сайта (для проверки уникальности)")
        _copy_img(peers / "peer_pages.jpg", "peers/peer_pages.jpg", "Галерея страниц ОСТАЛЬНЫХ игр сайта (для проверки уникальности композиции)")

    if role == "ux_media":
        _copy_img(shots / "page-reduced.png", "shots/page-reduced.png", "Страница игры 1280px с prefers-reduced-motion: reduce")
        _copy_img(shots / "list-after-return.png", "shots/list-after-return.png", "Главная 1280px после возврата назад (проверка на утечки слоёв)")
        _copy_img(media / "goal_media_sheet.jpg", "media/goal_media_sheet.jpg", "Контакт-лист всех картинок целей с номерами и названиями")
        for json_src, rel_dst in (
            (bundle_dir / "telemetry.json", "telemetry.json"),
            (media / "goal_media_manifest.json", "media/goal_media_manifest.json"),
        ):
            if json_src.is_file():
                dst = workdir / rel_dst
                dst.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(json_src, dst)
                staged.append((rel_dst, "Автоматическая телеметрия браузера/картинок"))

    return staged


def _run_theme_critic(
    role: str,
    game: dict[str, Any],
    bundle_dir: Path,
    *,
    model: str,
    min_score: int,
    allow_minor: bool,
    timeout: float | None,
    cli_path: str | None,
) -> CriticTurn:
    guide = load_prompt(role)
    minor_note = (
        f"Порог одобрения: `approved: true`, только если ВСЕ 6 оценок >= {min_score}, `0 critical` и `0 major` "
        "(единичные `minor`-мелочи не блокируют пропуск)."
        if allow_minor
        else f"Порог одобрения: `approved: true`, только если ВСЕ 6 оценок >= {min_score} и `issues` полностью пуст."
    )

    with tempfile.TemporaryDirectory(prefix=f"cl_theme_{role}_") as tmp:
        wdir = Path(tmp).resolve()
        staged = _stage_theme_files_for_role(role, bundle_dir, wdir)
        file_bullets = "\n".join(f"- `{rel}` — {desc}" for rel, desc in staged)

        no_cond_note = (
            "- **Примечание (игра без файла условий, `ctx.conditions === null`):** `media/goal_media_sheet.jpg` отсутствует штатно; "
            "по критерию `goal_media_accuracy` оценивай качество и чистоту официального арта (`hero`/`cover`/`logo`) и отсутствие битых `<img>` в `telemetry.json`.\n"
            if role == "ux_media" and not (bundle_dir / "media" / "goal_media_sheet.jpg").is_file()
            else ""
        )
        prompt = (
            f"{guide}\n\n"
            f"---\n\n"
            f"## Объект визуальной ревизии\n"
            f"- **Игра:** {game['title']} (`{game['id']}`)\n"
            f"- **Прогресс в данных:** {game.get('goals', {}).get('done', 0)} из {game.get('goals', {}).get('total', 0)} условий\n"
            f"{no_cond_note}"
            f"- **Файлы в твоей песочнице (ОБЯЗАТЕЛЬНО открой КАЖДЫЙ через `read_file` — вызывай 4–6 `read_file` параллельно за ход для скорости!):**\n"
            f"{file_bullets}\n\n"
            f"- {minor_note}\n"
            f"- В каждом замечании указывай точное имя файла (например `shots/banner-hover.png`, `media/goal_media_sheet.jpg`, `peers/peer_pages.jpg`).\n"
            f"- Верни подробный вердикт строго по JSON-схеме на русском языке.\n"
        )
        print(f"[critics:theme] start {role} ({model}, {len(staged)} files)", flush=True)
        result: AgyResult = ask_json(
            prompt,
            schema=ROLE_CRITIC_SCHEMAS[role],
            workdir=wdir,
            model=model,
            allow_web_search=False,
            timeout=timeout,
            cli_path=cli_path,
        )

    rep = dict(result.structured_output)
    ok = effective_approved_single(
        rep,
        score_keys=ROLE_SCORE_KEYS[role],
        min_score=min_score,
        allow_minor=allow_minor,
    )
    rep["raw_approved"] = bool(rep.get("approved", False))
    rep["approved"] = ok
    rep["role"] = role
    print(
        f"[critics:theme] done  {role}: {'APPROVED' if ok else 'REJECTED'} "
        f"({average_score(rep):.2f}/10, {result.duration_seconds:.1f}s)",
        flush=True,
    )
    return CriticTurn(
        report=rep,
        approved=ok,
        conversation_id=result.conversation_id,
        duration_seconds=result.duration_seconds,
        usage=result.usage,
        critic_conversations={role: result.conversation_id},
    )


def critique_theme(
    game_id: str,
    *,
    out_dir: Path | None = None,
    critics: Sequence[str] = THEME_CRITIC_ROLES,
    include_peers: bool = True,
    reuse_bundle_dir: Path | None = None,
    model: str = DEFAULT_LLM_MODEL,
    min_score: int = MIN_APPROVAL_SCORE,
    allow_minor: bool = True,
    timeout: float | None = None,
    cli_path: str | None = None,
) -> dict[str, Any]:
    """Capture theme bundle (or reuse existing) and run Blind Theme Critics in parallel."""
    games_data = json.loads((REPO_ROOT / "data" / "games.json").read_text(encoding="utf-8"))
    game = next((g for g in games_data.get("games", []) if g.get("id") == game_id), None)
    if game is None:
        raise ValueError(f"Игра {game_id!r} не найдена в data/games.json")

    base_out = (out_dir or (REPO_ROOT / "out" / "theme" / game_id)).resolve()
    iter_idx, iter_dir, best_prev = _next_iter_dir(base_out)

    if reuse_bundle_dir is not None and reuse_bundle_dir.is_dir():
        src_bundle = reuse_bundle_dir.resolve()
        for sub_name in ("shots", "peers", "media", "reference"):
            src_sub = src_bundle / sub_name
            dst_sub = iter_dir / sub_name
            if src_sub.is_dir() and not dst_sub.exists():
                shutil.copytree(src_sub, dst_sub)
        if (src_bundle / "telemetry.json").is_file() and not (iter_dir / "telemetry.json").exists():
            shutil.copy2(src_bundle / "telemetry.json", iter_dir / "telemetry.json")
        bundle_dir = iter_dir
        telemetry = json.loads((bundle_dir / "telemetry.json").read_text(encoding="utf-8")) if (bundle_dir / "telemetry.json").is_file() else {}
    else:
        captured = capture_theme_bundle(
            game_id,
            iter_dir,
            include_peers=include_peers,
            peer_cache_dir=base_out.parent / "_peer_cache",
        )
        bundle_dir = iter_dir
        telemetry = captured["telemetry"]

    active = [r for r in critics if r in THEME_CRITIC_ROLES] or list(THEME_CRITIC_ROLES)
    role_turns: dict[str, CriticTurn] = {}
    with ThreadPoolExecutor(max_workers=len(active)) as pool:
        futs = {
            role: pool.submit(
                _run_theme_critic,
                role,
                game,
                bundle_dir,
                model=model,
                min_score=min_score,
                allow_minor=allow_minor,
                timeout=timeout,
                cli_path=cli_path,
            )
            for role in active
        }
        for role, fut in futs.items():
            role_turns[role] = fut.result()

    merged = merge_panel_reports(
        role_turns,
        panel_kind="theme",
        ordered_roles=THEME_CRITIC_ROLES,
        min_score=min_score,
        allow_minor=allow_minor,
    )
    regressed, reg_note = is_regression(merged.report, best_prev)
    focus = select_focus_batch(merged.report, panel_kind="theme", allow_minor=allow_minor)
    brief_md = format_focus_batch_markdown(focus, merged.report, regression_note=reg_note if regressed else None)

    result_payload = {
        "panel_kind": "theme",
        "slug": game_id,
        "title": game["title"],
        "iteration": iter_idx,
        "approved": merged.approved,
        "average_score": round(average_score(merged.report), 2),
        "issue_counts": issue_counts(merged.report),
        "regression": {"detected": regressed, "note": reg_note},
        "telemetry": telemetry,
        "focus_batch": focus,
        "critique": merged.report,
        "duration_seconds": round(merged.duration_seconds, 1),
        "conversations": merged.critic_conversations,
        "out_dir": str(base_out),
        "iter_dir": str(iter_dir),
    }
    (iter_dir / "critique.json").write_text(json.dumps(merged.report, ensure_ascii=False, indent=2), encoding="utf-8")
    (iter_dir / "focus_brief.md").write_text(brief_md, encoding="utf-8")
    (iter_dir / "result.json").write_text(json.dumps(result_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return result_payload


def _format_guide_snapshot(game_id: str) -> tuple[str, str, str, str]:
    """Load `data/guides/<id>.json` and render a clean readable Markdown snapshot alongside `conditions.md`."""
    slug, title, cond_md = _format_conditions_snapshot(game_id)
    guide_path = REPO_ROOT / "data" / "guides" / f"{slug}.json"
    if not guide_path.is_file():
        raise FileNotFoundError(f"Не найден путеводитель data/guides/{slug}.json")
    gd = json.loads(guide_path.read_text(encoding="utf-8"))

    lines: list[str] = [f"# {gd.get('title') or title}"]
    if gd.get("summary"):
        lines.append(gd["summary"])
    meta = gd.get("meta") or {}
    if meta:
        lines.append(
            f"- Прохождения: {meta.get('playthroughs', '—')} | "
            f"Сложность: {meta.get('difficulty', '—')} | "
            f"Точки внимания: {meta.get('missables', '—')}"
        )
    lines.append("")

    lines.append("## Раздел 1: Не пропустить (missables)")
    for i, m in enumerate(gd.get("missables") or [], 1):
        goals_str = ", ".join(f"#{n}" for n in (m.get("goals") or []))
        lines.append(f"### {i}. [{m.get('severity', 'warning')}] {m.get('title', '')}")
        if m.get("where"):
            lines.append(f"- Где и когда: {m['where']}")
        if goals_str:
            lines.append(f"- Связанные цели: {goals_str}")
        lines.append(m.get("detail", ""))
        lines.append("")

    lines.append("## Раздел 2: Маршрут (roadmap)")
    for idx, st in enumerate(gd.get("roadmap") or [], 1):
        goals_str = ", ".join(f"#{n}" for n in (st.get("goals") or []))
        lines.append(f"### Этап {st.get('step', idx)}: {st.get('stage', '')}" + (f" ({goals_str})" if goals_str else ""))
        if st.get("summary"):
            lines.append(st["summary"])
        for pt in st.get("points") or []:
            lines.append(f"- {pt}")
        lines.append("")

    lines.append("## Раздел 3: Разбор по целям (goals)")
    for g in gd.get("goals") or []:
        miss_tag = " [MISSABLE]" if g.get("missable") else ""
        lines.append(f"### Цель #{g.get('n')}{miss_tag}")
        if g.get("where"):
            lines.append(f"- Где и когда: {g['where']}")
        if g.get("how"):
            lines.append(f"- Как выполнить: {g['how']}")
        if g.get("steps"):
            lines.append("- Пошаговый алгоритм:")
            for si, step in enumerate(g["steps"], 1):
                lines.append(f"  {si}. {step}")
        if g.get("tactics"):
            lines.append(f"- Тактика, концовки и подводные камни: {g['tactics']}")
        if g.get("subguides"):
            lines.append("- Подробные пошаговые разборы веток (subguides):")
            for sg in g["subguides"]:
                lines.append(f"  #### {sg.get('title', '')}")
                if sg.get("unlock"):
                    lines.append(f"  - Старт и условия: {sg['unlock']}")
                for si, stp in enumerate(sg.get("steps") or [], 1):
                    lines.append(f"    {si}. {stp}")
                if sg.get("tip"):
                    lines.append(f"  - Нюанс / тактика: {sg['tip']}")
        if g.get("checklistNotes"):
            lines.append("- Подпункты и триггеры (checklistNotes):")
            for cn in g["checklistNotes"]:
                lines.append(f"  - {cn.get('item', '')}: {cn.get('tip', '')}")
        lines.append("")

    return slug, title, cond_md, "\n".join(lines)


def _run_guides_critic(
    role: str,
    game_title: str,
    cond_md: str,
    guide_md: str,
    raw_guide_json: str,
    *,
    model: str,
    min_score: int,
    allow_minor: bool,
    timeout: float | None,
    cli_path: str | None,
) -> CriticTurn:
    guide_prompt = load_prompt(role)
    allow_web = role == "guide_factcheck"
    minor_note = (
        f"Порог одобрения: `approved: true`, только если ВСЕ 6 оценок >= {min_score}, `0 critical` и `0 major` "
        "(единичные `minor` не блокируют пропуск)."
        if allow_minor
        else f"Порог одобрения: `approved: true`, только если ВСЕ 6 оценок >= {min_score} и `issues` полностью пуст."
    )
    extra_json_line = (
        "- **Исходный JSON путеводителя:** `guide_raw.json` (проверь также чистоту текста — отсутствие дат `YYYY-MM-DD`, слов статуса и сырого markdown `**`/`#`/`` ` ``).\n"
        if role == "guide_factcheck"
        else ""
    )
    prompt = (
        f"{guide_prompt}\n\n"
        f"---\n\n"
        f"## Объект ревизии\n"
        f"- **Игра:** {game_title}\n"
        f"- **Условия закрытия (эталон списка целей):** `conditions.md` (ОБЯЗАТЕЛЬНО открой через `read_file`).\n"
        f"- **Путеводитель на ревизии:** `guide.md` (ОБЯЗАТЕЛЬНО открой через `read_file` параллельно с `conditions.md`).\n"
        f"{extra_json_line}"
        f"- {minor_note}\n"
        f"- Верни подробный вердикт строго по JSON-схеме на русском языке.\n"
    )

    with tempfile.TemporaryDirectory(prefix=f"cl_guide_{role}_") as tmp:
        wdir = Path(tmp).resolve()
        (wdir / "conditions.md").write_text(cond_md, encoding="utf-8")
        (wdir / "guide.md").write_text(guide_md, encoding="utf-8")
        if role == "guide_factcheck":
            (wdir / "guide_raw.json").write_text(raw_guide_json, encoding="utf-8")
        print(f"[critics:guides] start {role} ({model})", flush=True)
        result: AgyResult = ask_json(
            prompt,
            schema=ROLE_CRITIC_SCHEMAS[role],
            workdir=wdir,
            model=model,
            allow_web_search=allow_web,
            timeout=timeout,
            cli_path=cli_path,
        )

    rep = dict(result.structured_output)
    ok = effective_approved_single(
        rep,
        score_keys=ROLE_SCORE_KEYS[role],
        min_score=min_score,
        allow_minor=allow_minor,
    )
    rep["raw_approved"] = bool(rep.get("approved", False))
    rep["approved"] = ok
    rep["role"] = role
    print(
        f"[critics:guides] done  {role}: {'APPROVED' if ok else 'REJECTED'} "
        f"({average_score(rep):.2f}/10, {result.duration_seconds:.1f}s)",
        flush=True,
    )
    return CriticTurn(
        report=rep,
        approved=ok,
        conversation_id=result.conversation_id,
        duration_seconds=result.duration_seconds,
        usage=result.usage,
        critic_conversations={role: result.conversation_id},
    )


def critique_guides(
    game_id: str,
    *,
    out_dir: Path | None = None,
    critics: Sequence[str] = GUIDES_CRITIC_ROLES,
    model: str = DEFAULT_LLM_MODEL,
    min_score: int = MIN_APPROVAL_SCORE,
    allow_minor: bool = True,
    timeout: float | None = None,
    cli_path: str | None = None,
) -> dict[str, Any]:
    """Run the Blind Guides Critic Panel (`guide_clarity` + `guide_factcheck`) in parallel."""
    slug, title, cond_md, guide_md = _format_guide_snapshot(game_id)
    raw_guide_json = (REPO_ROOT / "data" / "guides" / f"{slug}.json").read_text(encoding="utf-8")
    base_out = (out_dir or (REPO_ROOT / "out" / "guides" / slug)).resolve()
    iter_idx, iter_dir, best_prev = _next_iter_dir(base_out)
    (iter_dir / "conditions.md").write_text(cond_md, encoding="utf-8")
    (iter_dir / "guide.md").write_text(guide_md, encoding="utf-8")

    active = [r for r in critics if r in GUIDES_CRITIC_ROLES] or list(GUIDES_CRITIC_ROLES)
    role_turns: dict[str, CriticTurn] = {}
    with ThreadPoolExecutor(max_workers=len(active)) as pool:
        futs = {
            role: pool.submit(
                _run_guides_critic,
                role,
                title,
                cond_md,
                guide_md,
                raw_guide_json,
                model=model,
                min_score=min_score,
                allow_minor=allow_minor,
                timeout=timeout,
                cli_path=cli_path,
            )
            for role in active
        }
        for role, fut in futs.items():
            role_turns[role] = fut.result()

    merged = merge_panel_reports(
        role_turns,
        panel_kind="guides",
        ordered_roles=GUIDES_CRITIC_ROLES,
        min_score=min_score,
        allow_minor=allow_minor,
    )
    regressed, reg_note = is_regression(merged.report, best_prev)
    focus = select_focus_batch(merged.report, panel_kind="guides", allow_minor=allow_minor)
    brief_md = format_focus_batch_markdown(focus, merged.report, regression_note=reg_note if regressed else None)

    result_payload = {
        "panel_kind": "guides",
        "slug": slug,
        "title": title,
        "iteration": iter_idx,
        "approved": merged.approved,
        "average_score": round(average_score(merged.report), 2),
        "issue_counts": issue_counts(merged.report),
        "regression": {"detected": regressed, "note": reg_note},
        "focus_batch": focus,
        "critique": merged.report,
        "duration_seconds": round(merged.duration_seconds, 1),
        "conversations": merged.critic_conversations,
        "out_dir": str(base_out),
        "iter_dir": str(iter_dir),
    }
    (iter_dir / "critique.json").write_text(json.dumps(merged.report, ensure_ascii=False, indent=2), encoding="utf-8")
    (iter_dir / "focus_brief.md").write_text(brief_md, encoding="utf-8")
    (iter_dir / "result.json").write_text(json.dumps(result_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return result_payload
