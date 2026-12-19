"""analysis_api.py — My Analysis (owner, 13 Dec 2026).

    GET  /api/analysis/quality              -> Part 1: the NIFTY 500 graded by the 6 company checks (?source=ipo: mainboard IPOs)
    POST /api/analysis/quality/refresh      -> rebuild that list now (at most every 10 minutes)
    GET  /api/analysis/quality/export.xlsx  -> the list (optionally ?grade= / ?symbols=A,B) as Excel
    GET  /api/analysis/tags                 -> Part 1 information tags (F&O, lot, ban, results, liquidity)
    GET  /api/analysis/stars                -> my starred stocks (each person their own)
    POST /api/analysis/stars                -> {symbol, on} star / un-star one
    POST /api/analysis/stars/clear          -> {symbols} remove many stars at once
    GET  /api/analysis/mystocks             -> Part 3: my stocks + daily next step (Admin: ?member=<id>|all)
    POST /api/analysis/mystocks             -> add one {symbol, pair, kind, buy_date, price, qty, stop, note}
    GET  /api/analysis/mystocks/suggest     -> ?symbol=&pair= suggested stop (2nd swing low)
    GET  /api/analysis/mystocks/zerodha     -> my own Zerodha holdings (cash / MTF) to add as an old holding
    GET  /api/analysis/company/{symbol}/more -> shareholding by quarter, 5 years of results, dividends, peers
    GET  /api/analysis/company/{symbol}     -> short company card: sector, size, market cap, PE, board meetings, corporate actions
    POST /api/analysis/mystocks/check       -> work out the next step now
    GET|PUT|DELETE /api/analysis/mystocks/{id}, POST /api/analysis/mystocks/{id}/sell {date, qty, price}
    GET /api/analysis/mystocks/{id}/options, POST …/{id}/legs, POST …/{id}/legs/{leg}/close, DELETE …/{id}/legs/{leg}

Part 2 (the technical entry scan on the Part 1 list) is added here once its
rules are settled with the owner.
"""
from fastapi import APIRouter, Body, HTTPException, Request
from fastapi.responses import Response

import company_info
import ipo_list
import market_hours as mh
import my_stocks
import quality_list
import stock_tags

router = APIRouter()


def _uid(request: Request) -> str:
    return (getattr(request.state, "user", None) or {}).get("id", "unknown")


def _src(source: str):
    """Part 1 list: the NIFTY 500 (default) or the IPO list (owner, 19 Dec 2026)."""
    return ipo_list if source == "ipo" else quality_list


@router.get("/api/analysis/quality")
def quality(source: str = ""):
    return _src(source).get()


@router.post("/api/analysis/quality/refresh")
def quality_refresh(source: str = ""):
    started = _src(source).start(force=True)
    return {"started": started, **({} if started else {"note": "The list was refreshed a few minutes ago, or is being refreshed now."})}


@router.get("/api/analysis/quality/export.xlsx")
def quality_export(grade: str = "", symbols: str = "", label: str = "", source: str = ""):
    d = _src(source).get()
    rows = d.get("rows") or []
    if symbols:
        want = [s.strip().upper() for s in symbols.split(",") if s.strip()]
        by = {r["symbol"]: r for r in rows}
        rows = [by[s] for s in want if s in by]
    elif grade in ("investable", "watch", "avoid"):
        rows = [r for r in rows if r["grade"] == grade]
    name = label or (quality_list.grade_word(grade) if grade else "All IPOs" if source == "ipo" else "All NIFTY 500")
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


@router.post("/api/analysis/stars/clear")
def stars_clear(request: Request, payload: dict = Body(...)):
    syms = payload.get("symbols")
    return {"stars": quality_list.clear_stars(_uid(request), syms if isinstance(syms, list) else [])}


# ---------------------------------------------------------------- Part 3: my stocks
def _admin(request: Request) -> bool:
    return (getattr(request.state, "user", None) or {}).get("role") == "admin"


def _do(fn):
    """Mistakes in what was typed come back as {"error": "..."} so the screen can say them."""
    try:
        return fn()
    except ValueError as e:
        return {"error": str(e)}
    except KeyError:
        return {"error": "This stock is not in your list."}


@router.get("/api/analysis/mystocks")
def mystocks(request: Request, member: str = ""):
    me = _uid(request)
    my_stocks.start(me)                       # once a day, on the first visit after the close
    return my_stocks.listing(me, member, _admin(request))


@router.post("/api/analysis/mystocks")
def mystocks_add(request: Request, payload: dict = Body(...)):
    return _do(lambda: {"row": my_stocks.add(_uid(request), payload)})


@router.get("/api/analysis/mystocks/suggest")
def mystocks_suggest(symbol: str = "", pair: str = "wd"):
    return my_stocks.suggest(symbol, pair)


@router.get("/api/analysis/mystocks/zerodha")
def mystocks_zerodha(request: Request):
    """My own broker holdings (cash and MTF apart) to pick an old holding from."""
    return my_stocks.zerodha_holdings(_uid(request))


@router.get("/api/analysis/company/{symbol}/more")
def company_more(symbol: str):
    """Shareholding by quarter, 5 years of sales / profit / dividend, and peers."""
    return _do(lambda: company_info.more(symbol))


@router.get("/api/analysis/company/{symbol}")
def company(symbol: str):
    """Short company card for one NSE stock (any size)."""
    return _do(lambda: company_info.company(symbol))


@router.post("/api/analysis/mystocks/check")
def mystocks_check(request: Request):
    return my_stocks.start(_uid(request), force=True)


@router.get("/api/analysis/mystocks/{sid}")
def mystocks_one(request: Request, sid: str, member: str = ""):
    who = member if member and _admin(request) else _uid(request)
    r = my_stocks.one(who, sid)
    if not r:
        raise HTTPException(404, "This stock is not in the list.")
    return {**r, "mine": who == _uid(request)}


@router.put("/api/analysis/mystocks/{sid}")
def mystocks_edit(request: Request, sid: str, payload: dict = Body(...)):
    return _do(lambda: {"row": my_stocks.edit(_uid(request), sid, payload)})


@router.post("/api/analysis/mystocks/{sid}/sell")
def mystocks_sell(request: Request, sid: str, payload: dict = Body(...)):
    return _do(lambda: {"row": my_stocks.sell(_uid(request), sid, payload)})


@router.get("/api/analysis/mystocks/{sid}/options")
def mystocks_options(request: Request, sid: str, member: str = ""):
    """Part 3B: option idea (covered call / collar / protective put) + my recorded legs."""
    who = member if member and _admin(request) else _uid(request)
    return _do(lambda: my_stocks.options(who, sid, _uid(request)))


@router.get("/api/analysis/mystocks/{sid}/chart")
def mystocks_chart(request: Request, sid: str, member: str = ""):
    """Candles + higher momentum lines for the stock page charts."""
    who = member if member and _admin(request) else _uid(request)
    return _do(lambda: my_stocks.chart(who, sid, _uid(request)))


@router.post("/api/analysis/mystocks/{sid}/legs")
def mystocks_leg_add(request: Request, sid: str, payload: dict = Body(...)):
    return _do(lambda: {"leg": my_stocks.add_leg(_uid(request), sid, payload)})


@router.post("/api/analysis/mystocks/{sid}/legs/{lid}/close")
def mystocks_leg_close(request: Request, sid: str, lid: str, payload: dict = Body(...)):
    return _do(lambda: {"leg": my_stocks.close_leg(_uid(request), sid, lid, payload)})


@router.delete("/api/analysis/mystocks/{sid}/legs/{lid}")
def mystocks_leg_delete(request: Request, sid: str, lid: str):
    return _do(lambda: {"deleted": my_stocks.delete_leg(_uid(request), sid, lid)})


@router.delete("/api/analysis/mystocks/{sid}")
def mystocks_delete(request: Request, sid: str):
    return {"deleted": my_stocks.delete(_uid(request), sid)}
