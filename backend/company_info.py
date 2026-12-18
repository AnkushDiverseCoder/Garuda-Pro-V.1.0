"""
company_info.py — the short company card on a My Stocks page (owner, 18 Dec 2026).

For ONE NSE stock, any size (not only NIFTY 500):
  * TradingView free screener: name, sector, industry, price, market cap, PE, PB,
    ROE, debt to equity, 52-week high / low
  * size group by market cap rank among NSE stocks (SEBI way): Large cap = top 100,
    Mid cap = 101–250, Small cap = the rest
  * NSE: board meetings (next one and its purpose) and corporate actions
    (dividend, bonus, split … with ex-dates)
Everything is kept in memory for 6 hours; a source that fails is left out, never guessed.
"""

import datetime as dt
import re
import threading
import time

import requests

import market_hours as mh
import nse_client as nse

_TV = "https://scanner.tradingview.com/india/scan"
_HDR = {"User-Agent": "Mozilla/5.0", "Content-Type": "application/json"}
_COLS = ["name", "description", "close", "sector", "industry", "market_cap_basic", "price_earnings_ttm",
         "price_book_fq", "return_on_equity", "debt_to_equity", "price_52_week_high", "price_52_week_low"]
_BM = "https://www.nseindia.com/api/corporate-board-meetings?index=equities&symbol={s}"
_CA = "https://www.nseindia.com/api/corporates-corporateActions?index=equities&symbol={s}"
TTL = 6 * 3600
CR = 1e7

_memo, _lock = {}, threading.Lock()


def _cached(key, ttl, fn):
    with _lock:
        hit = _memo.get(key)
        if hit and time.time() - hit[0] < ttl:
            return hit[1]
    try:
        val = fn()
    except Exception:
        val = None
    if val is not None:
        with _lock:
            _memo[key] = (time.time(), val)
    return val


def _num(v, d=2):
    try:
        return round(float(v), d)
    except (TypeError, ValueError):
        return None


def _date(s):
    for f in ("%d-%b-%Y", "%d-%b-%Y %H:%M:%S"):
        try:
            return dt.datetime.strptime(str(s).strip(), f).date()
        except ValueError:
            pass
    return None


def _cutoffs():
    """(market cap of the 100th, of the 250th) NSE stock, in rupees."""
    def load():
        body = {"filter": [{"left": "exchange", "operation": "equal", "right": "NSE"},
                           {"left": "type", "operation": "equal", "right": "stock"}],
                "markets": ["india"], "columns": ["name", "market_cap_basic"],
                "sort": {"sortBy": "market_cap_basic", "sortOrder": "desc"}, "range": [0, 250]}
        d = requests.post(_TV, json=body, headers=_HDR, timeout=30).json().get("data") or []
        return (d[99]["d"][1], d[249]["d"][1]) if len(d) >= 250 else None
    return _cached("cutoffs", 24 * 3600, load)


def _tv(sym):
    def load():
        body = {"filter": [{"left": "exchange", "operation": "equal", "right": "NSE"},
                           {"left": "name", "operation": "equal", "right": sym.replace("-", "_")}],
                "markets": ["india"], "columns": _COLS, "range": [0, 5]}
        rows = requests.post(_TV, json=body, headers=_HDR, timeout=30).json().get("data") or []
        return dict(zip(_COLS, rows[0]["d"])) if rows else {}
    return _cached(f"tv:{sym}", TTL, load)


def _purpose(text: str) -> str:
    """Plain purpose of a board meeting from NSE's long sentence."""
    t = (text or "").lower()
    words = [w for k, w in (("result", "Results"), ("dividend", "Dividend"), ("bonus", "Bonus"),
                            ("split", "Split"), ("sub-division", "Split"), ("buy", "Buyback"),
                            ("fund", "Fund raising"), ("preferential", "Fund raising"), ("qip", "Fund raising"),
                            ("rights", "Rights issue"), ("merger", "Merger"), ("amalgamation", "Merger"))
             if k in t]
    return " · ".join(dict.fromkeys(words)) or "Other matters"


def _board(sym, today):
    def load():
        d = nse._fetch(_BM.format(s=requests.utils.quote(sym)))
        return d if isinstance(d, list) else None
    rows = _cached(f"bm:{sym}", TTL, load) or []
    out = []
    for r in rows:
        day = _date(r.get("bm_date"))
        if day:
            out.append({"date": day.isoformat(), "purpose": _purpose(r.get("bm_desc") or r.get("bm_purpose")),
                        "text": re.sub(r"\s+", " ", (r.get("bm_desc") or "").strip())[:300]})
    out.sort(key=lambda x: x["date"])
    nxt = [x for x in out if x["date"] >= today.isoformat()]
    past = [x for x in out if x["date"] < today.isoformat()]
    return nxt[:2], past[-1:]


def _actions(sym, today):
    def load():
        d = nse._fetch(_CA.format(s=requests.utils.quote(sym)))
        return d if isinstance(d, list) else None
    rows = _cached(f"ca:{sym}", TTL, load) or []
    out = []
    for r in rows:
        day = _date(r.get("exDate"))
        if day and (r.get("series") or "EQ") in ("EQ", "BE", "SM", "ST"):
            out.append({"ex_date": day.isoformat(), "what": (r.get("subject") or "").strip()})
    out.sort(key=lambda x: x["ex_date"], reverse=True)
    coming = [x for x in out if x["ex_date"] >= today.isoformat()]
    return coming[::-1], [x for x in out if x["ex_date"] < today.isoformat()][:3]


def company(symbol: str) -> dict:
    sym = (symbol or "").strip().upper()
    if not re.fullmatch(r"[A-Z0-9&\-]{1,20}", sym):
        raise ValueError("Unknown symbol")
    today = mh.today_ist()
    tv = _tv(sym) or {}
    mcap = _num(tv.get("market_cap_basic"), 0)
    cut = _cutoffs()
    size = None
    if mcap and cut:
        size = "Large cap" if mcap >= cut[0] else "Mid cap" if mcap >= cut[1] else "Small cap"
    close, hi, lo = _num(tv.get("close")), _num(tv.get("price_52_week_high")), _num(tv.get("price_52_week_low"))
    nb, lb = _board(sym, today)
    ca_next, ca_past = _actions(sym, today)
    return {
        "symbol": sym, "name": tv.get("description") or "", "sector": tv.get("sector") or "",
        "industry": tv.get("industry") or "", "size": size,
        "mcap_cr": round(mcap / CR) if mcap else None, "price": close,
        "pe": _num(tv.get("price_earnings_ttm"), 1), "pb": _num(tv.get("price_book_fq"), 1),
        "roe": _num(tv.get("return_on_equity"), 1), "de": _num(tv.get("debt_to_equity")),
        "high52": hi, "low52": lo,
        "from_high": round((close / hi - 1) * 100, 1) if close and hi else None,
        "from_low": round((close / lo - 1) * 100, 1) if close and lo else None,
        "board_next": nb, "board_last": lb, "actions_next": ca_next, "actions_past": ca_past,
        "checked": mh.stamp("%d %b %H:%M"),
    }
