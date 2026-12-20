"""entry_scan_api.py — My Analysis Part 2 (ON TRIAL from 13 Dec 2026; see entry_scan.py for
how to remove it).

    GET  /api/analysis/entry?group=daily|d75   -> last scan (Monthly→Weekly + Weekly→Daily, or Daily→75 min)
    POST /api/analysis/entry/scan?group=...    -> scan now with this user's Kite connection
    GET  /api/analysis/entry/score              -> live score of the signals since 19 Dec 2026
    GET  /api/analysis/entry/reversal-score     -> Early Reversal live score (reversal_scan.py)
    GET  /api/analysis/entry/family-score       -> Family Agrees live score (family_scan.py)
    &scope=stars on both                        -> only my starred Part 1 stocks, kept for me alone
"""
from fastapi import APIRouter, Request

import entry_scan

router = APIRouter()


def _uid(request: Request) -> str:
    return (getattr(request.state, "user", None) or {}).get("id", "unknown")


def _group(g: str) -> str:
    return "d75" if g == "d75" else "daily"


@router.get("/api/analysis/entry")
def entry_get(request: Request, group: str = "daily", scope: str = ""):
    """scope=stars: my own scan of only my starred Part 1 stocks (owner, 19 Dec 2026)."""
    g, st = _group(group), scope == "stars"
    if g == "daily" or st:                # once a day, on the first visit after the close (stars: also when they change)
        entry_scan.start(g, _uid(request), stars=st)
    return entry_scan.get(g, _uid(request), st)


@router.get("/api/analysis/entry/score")
def entry_score():
    """Live score: every entry of the shared scan since 19 Dec 2026, followed to its exit."""
    return entry_scan.score()


@router.get("/api/analysis/entry/reversal-score")
def reversal_score():
    """Early Reversal live score: every signal of the shared scan since its start, followed to its exit."""
    import reversal_scan
    return reversal_scan.score()


@router.get("/api/analysis/entry/family-score")
def family_score():
    """Family Agrees live score (RSI 9 and 14): every signal of the shared scan since its start."""
    import family_scan
    return family_scan.score()


@router.post("/api/analysis/entry/scan")
def entry_scan_now(request: Request, group: str = "daily", scope: str = ""):
    return entry_scan.start(_group(group), _uid(request), force=True, stars=scope == "stars")
