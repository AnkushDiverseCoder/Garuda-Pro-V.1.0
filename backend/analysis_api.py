"""analysis_api.py — My Analysis (owner, 13 Dec 2026).

    GET  /api/analysis/quality          -> Part 1: the NIFTY 500 graded by the 6 company checks
    POST /api/analysis/quality/refresh  -> rebuild that list now (at most every 10 minutes)

Part 2 (the technical entry scan on the Part 1 list) is added here once its
rules are settled with the owner.
"""
from fastapi import APIRouter

import quality_list

router = APIRouter()


@router.get("/api/analysis/quality")
def quality():
    return quality_list.get()


@router.post("/api/analysis/quality/refresh")
def quality_refresh():
    started = quality_list.start(force=True)
    return {"started": started, **({} if started else {"note": "The list was refreshed a few minutes ago, or is being refreshed now."})}
