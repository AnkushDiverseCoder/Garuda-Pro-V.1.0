"""analysis_api.py — My Analysis (owner, 13 Dec 2026).

    GET  /api/analysis/quality              -> Part 1: the NIFTY 500 graded by the 6 company checks
    POST /api/analysis/quality/refresh      -> rebuild that list now (at most every 10 minutes)
    GET  /api/analysis/quality/export.xlsx  -> the list (optionally ?grade= / ?symbols=A,B) as Excel
    GET  /api/analysis/tags                 -> Part 1 information tags (F&O, lot, ban, results, liquidity)
    GET  /api/analysis/stars                -> my starred stocks (each person their own)
    POST /api/analysis/stars                -> {symbol, on} star / un-star one

Part 2 (the technical entry scan on the Part 1 list) is added here once its
rules are settled with the owner.
"""
from fastapi import APIRouter, Body, Request
from fastapi.responses import Response

import market_hours as mh
import quality_list
import stock_tags

router = APIRouter()


def _uid(request: Request) -> str:
    return (getattr(request.state, "user", None) or {}).get("id", "unknown")


@router.get("/api/analysis/quality")
def quality():
    return quality_list.get()


@router.post("/api/analysis/quality/refresh")
def quality_refresh():
    started = quality_list.start(force=True)
    return {"started": started, **({} if started else {"note": "The list was refreshed a few minutes ago, or is being refreshed now."})}


@router.get("/api/analysis/quality/export.xlsx")
def quality_export(grade: str = "", symbols: str = "", label: str = ""):
    d = quality_list.get()
    rows = d.get("rows") or []
    if symbols:
        want = [s.strip().upper() for s in symbols.split(",") if s.strip()]
        by = {r["symbol"]: r for r in rows}
        rows = [by[s] for s in want if s in by]
    elif grade in ("investable", "watch", "avoid"):
        rows = [r for r in rows if r["grade"] == grade]
    name = label or (quality_list.grade_word(grade) if grade else "All NIFTY 500")
    title = f"Garuda Pro — My Analysis Part 1 · {name} · {len(rows)} stocks · checked {d.get('built_at', '')} IST"
    safe = "".join(c for c in name if c.isalnum() or c == " ").strip().replace(" ", "_") or "List"
    return Response(quality_list.workbook(rows, title),
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="My_Analysis_{safe}_{mh.today_ist().strftime("%d%b%y")}.xlsx"'})


@router.get("/api/analysis/tags")
def tags():
    return stock_tags.get()


@router.get("/api/analysis/stars")
def stars_list(request: Request):
    return {"stars": quality_list.stars(_uid(request))}


@router.post("/api/analysis/stars")
def stars_set(request: Request, payload: dict = Body(...)):
    return {"stars": quality_list.set_star(_uid(request), payload.get("symbol"), bool(payload.get("on")))}
