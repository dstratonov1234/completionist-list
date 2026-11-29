"""Blind Multi-Critic Quality Gate for Completionist List.

Two independent specialist panels built on isolated headless `agy` sandboxes:
1. Conditions panel (`conditions`): `antigrind` + `factcheck` (with web search)
2. Theme panel (`theme`): `beauty` + `uniqueness` (with peer site gallery) + `ux_media`
"""
from __future__ import annotations

from .schemas import (
    ALL_CRITIC_ROLES,
    CONDITIONS_CRITIC_ROLES,
    CRITIC_ROLE_LABELS,
    MIN_APPROVAL_SCORE,
    THEME_CRITIC_ROLES,
    average_score,
    critique_rank_key,
    effective_approved,
    effective_approved_single,
    is_regression,
    issue_counts,
)

__all__ = [
    "ALL_CRITIC_ROLES",
    "CONDITIONS_CRITIC_ROLES",
    "CRITIC_ROLE_LABELS",
    "MIN_APPROVAL_SCORE",
    "THEME_CRITIC_ROLES",
    "average_score",
    "critique_rank_key",
    "effective_approved",
    "effective_approved_single",
    "is_regression",
    "issue_counts",
]
