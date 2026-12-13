"""entry_scan_api.py — My Analysis Part 2 (ON TRIAL from 13 Dec 2026; see entry_scan.py for
how to remove it).

    GET  /api/analysis/entry?group=daily|d75   -> last scan (Monthly→Weekly + Weekly→Daily, or Daily→75 min)
    POST /api/analysis/entry/scan?group=...    -> scan now with this user's Kite connection
"""
from fastapi import APIRouter, Request

import entry_scan

router = APIRouter()


def _uid(request: Request) -> str:
    return (getattr(request.state, "user", None) or {}).get("id", "unknown")


def _group(g: str) -> str:
    return "d75" if g == "d75" else "daily"


@router.get("/api/analysis/entry")
def entry_get(request: Request, group: str = "daily"):
    g = _group(group)
    if g == "daily":                      # once a day, on the first visit after the close
        entry_scan.start(g, _uid(request))
    return entry_scan.get(g)


@router.post("/api/analysis/entry/scan")
def entry_scan_now(request: Request, group: str = "daily"):
    return entry_scan.start(_group(group), _uid(request), force=True)
