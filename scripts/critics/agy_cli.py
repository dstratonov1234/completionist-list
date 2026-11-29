"""Headless Antigravity CLI (`agy`) bridge for blind read-only critics.

Enforces strict sandbox isolation per critic:
- Fresh stateless conversation (`conversation_id=None`) — zero memory across critics or runs.
- `allowNonWorkspaceAccess: False` — critic can read ONLY files staged into its temp workdir.
- Read-only (`read_file(*)` only); `factcheck` critic additionally gets `search_web(*)`
  so it can verify real boss/quest/DLC names, missables, and game rules online.
- Strips `OPENAI_API_KEY` from subprocess env.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

DEFAULT_LLM_MODEL = "gemini-4-neon-xhigh"

_BASE_DENY = (
    "command(*)",
    "write_file(*)",
    "edit_file(*)",
    "invoke_subagent(*)",
    "swarm(*)",
    "mcp(chrome-devtools/*)",
)


class AgyError(RuntimeError):
    """Raised when an Antigravity CLI invocation fails."""


@dataclass
class AgyResult:
    structured_output: dict[str, Any]
    conversation_id: str
    duration_seconds: float
    usage: dict[str, Any]
    raw_response: str


def find_cli() -> str:
    """Locate the `agy` binary: $COMPLETIONIST_AGY, PATH, or ~/.local/bin/agy."""
    explicit = os.environ.get("COMPLETIONIST_AGY", "").strip()
    if explicit:
        return explicit
    on_path = shutil.which("agy")
    if on_path:
        return on_path
    fallback = Path.home() / ".local" / "bin" / "agy"
    if fallback.is_file():
        return str(fallback)
    raise AgyError(
        "Antigravity CLI (`agy`) не найден: установите `agy` или задайте путь в $COMPLETIONIST_AGY."
    )


def _sanitized_env() -> dict[str, str]:
    """Run `agy` without leaking API keys into blind critic subprocesses."""
    return {
        key: value
        for key, value in os.environ.items()
        if key not in {"OPENAI_API_KEY", "ANTHROPIC_API_KEY"}
    }


def _build_settings_payload(*, allow_web_search: bool = False) -> dict[str, Any]:
    allow = ["read_file(*)"]
    deny = list(_BASE_DENY)
    if allow_web_search:
        allow.append("search_web(*)")
    else:
        deny.append("search_web(*)")
    return {
        "allowNonWorkspaceAccess": False,
        "permissions": {
            "allow": allow,
            "deny": deny,
        },
    }


def _parse_json_envelope(stdout: str) -> dict[str, Any]:
    text = stdout.strip()
    if not text:
        raise AgyError("`agy` вернул пустой stdout.")
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    for line in reversed(text.splitlines()):
        candidate = line.strip()
        if not candidate.startswith("{"):
            continue
        try:
            parsed = json.loads(candidate)
            if isinstance(parsed, dict) and ("status" in parsed or "structured_output" in parsed):
                return parsed
        except json.JSONDecodeError:
            continue
    raise AgyError(f"Не удалось распарсить JSON-ответ `agy`: {text[-600:]}")


_TRANSIENT_ERROR_MARKERS = (
    "failed to start conversation",
    "empty conversation id",
    "rate limit",
    "429",
    "500",
    "502",
    "503",
    "504",
    "unavailable",
    "deadline exceeded",
    "timed out",
    "timeout",
    "connection reset",
    "eof",
    "temporarily",
    "try again",
)


def _is_transient_agy_error(message: str) -> bool:
    low = message.lower()
    return any(marker in low for marker in _TRANSIENT_ERROR_MARKERS)


def ask_json(
    prompt: str,
    *,
    schema: dict[str, Any],
    workdir: str | Path,
    model: str = DEFAULT_LLM_MODEL,
    allow_web_search: bool = False,
    timeout: float | None = None,
    retries: int = 3,
    retry_base_seconds: float = 10.0,
    cli_path: str | None = None,
) -> AgyResult:
    """Run one blind stateless `agy` turn inside `workdir` and return structured JSON."""
    cli = cli_path or find_cli()
    resolved_workdir = Path(workdir).resolve()
    resolved_workdir.mkdir(parents=True, exist_ok=True)
    settings_payload = _build_settings_payload(allow_web_search=allow_web_search)
    effective_timeout = timeout if (timeout is not None and timeout > 0) else None
    max_attempts = max(1, int(retries) + 1)

    last_error: AgyError | None = None
    for attempt in range(max_attempts):
        with tempfile.TemporaryDirectory(prefix="cl_critic_ctrl_") as ctrl_tmp:
            ctrl_dir = Path(ctrl_tmp).resolve()
            schema_path = ctrl_dir / "schema.json"
            settings_path = ctrl_dir / "settings.json"
            schema_path.write_text(json.dumps(schema, ensure_ascii=False), encoding="utf-8")
            settings_path.write_text(json.dumps(settings_payload, ensure_ascii=False), encoding="utf-8")

            command = [
                cli,
                "-p",
                prompt,
                "--model",
                model,
                "--output-format",
                "json",
                "--json-schema",
                str(schema_path),
                "--disable-slash-commands",
                "--settings",
                str(settings_path),
            ]
            try:
                completed = subprocess.run(
                    command,
                    stdin=subprocess.DEVNULL,
                    capture_output=True,
                    text=True,
                    cwd=str(resolved_workdir),
                    env=_sanitized_env(),
                    timeout=effective_timeout,
                )
            except subprocess.TimeoutExpired as error:
                limit = f"{effective_timeout:.0f} с" if effective_timeout is not None else "таймаут"
                raise AgyError(f"`agy` ({model}) не ответил за {limit}.") from error
            except OSError as error:
                raise AgyError(f"Не удалось запустить `agy`: {error}") from error

        if not completed.stdout.strip():
            detail = completed.stderr.strip()[-800:]
            last_error = AgyError(f"`agy` завершился с кодом {completed.returncode} без вывода: {detail}")
            if attempt + 1 < max_attempts:
                time.sleep(retry_base_seconds * (2 ** attempt))
                continue
            raise last_error

        try:
            envelope = _parse_json_envelope(completed.stdout)
        except AgyError as error:
            last_error = error
            if attempt + 1 < max_attempts:
                time.sleep(retry_base_seconds * (2 ** attempt))
                continue
            raise

        status = envelope.get("status")
        if status != "SUCCESS":
            err = str(envelope.get("error") or completed.stderr.strip()[-800:])
            last_error = AgyError(f"`agy` ({model}) вернул статус {status!r}: {err}")
            if attempt + 1 < max_attempts and _is_transient_agy_error(err):
                time.sleep(retry_base_seconds * (2 ** attempt))
                continue
            raise last_error

        structured = envelope.get("structured_output")
        if not isinstance(structured, dict):
            raw_resp = str(envelope.get("response") or "").strip()
            try:
                parsed_resp = json.loads(raw_resp)
                if isinstance(parsed_resp, dict):
                    structured = parsed_resp
            except json.JSONDecodeError:
                structured = None
        if not isinstance(structured, dict):
            last_error = AgyError(
                f"`agy` не вернул валидный structured_output: {str(envelope)[:600]}"
            )
            if attempt + 1 < max_attempts:
                time.sleep(retry_base_seconds * (2 ** attempt))
                continue
            raise last_error

        return AgyResult(
            structured_output=structured,
            conversation_id=str(envelope.get("conversation_id") or ""),
            duration_seconds=float(envelope.get("duration_seconds") or 0.0),
            usage=dict(envelope.get("usage") or {}),
            raw_response=str(envelope.get("response") or ""),
        )

    assert last_error is not None
    raise last_error
