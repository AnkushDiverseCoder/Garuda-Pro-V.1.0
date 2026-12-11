"""
stock_universe.py — which stocks you can look up, and what they are.

The list is the NIFTY 500, taken from NSE's own published constituent file, so
it is the real index rather than a hand-typed copy that quietly goes stale. The
same file carries the company name and industry, which the stock page needs
anyway.

You can also ADD any listed stock that is not in the index — a company that
listed one or two years ago is exactly the case the Nifty 500 will not cover,
and it is often the one worth looking at. Every addition is checked against
Kite first, so a symbol that would later fail to return candles is refused at
the moment you add it rather than breaking the page afterwards.

If NSE is unreachable the bundled sector lists are used instead, so the search
box is never empty — with a note saying so rather than pretending the short
list is the whole index.
"""

import csv
import io
import json
import time
import datetime
from pathlib import Path

import config
import market_hours
import kite_client as kc
import sectors as sector_map

_NIFTY500_URL = "https://nsearchives.nseindia.com/content/indices/ind_nifty500list.csv"
_EQUITY_MASTER_URL = "https://nsearchives.nseindia.com/content/equities/EQUITY_L.csv"

_CACHE = Path(config.data_path("stock_universe.json"))
_CUSTOM = Path(config.data_path("custom_stocks.json"))
_TTL_DAYS = 7                 # index membership changes twice a year, not daily
# Bump when the cached SHAPE changes. Without this a cache written by an older
# build survives for a week and keeps serving its old fields — which is exactly
# how a UTC timestamp outlived the fix that replaced it.
_CACHE_VERSION = 2


# ══════════════════════════════════════════════════════════════════
#  disk
# ══════════════════════════════════════════════════════════════════

def _read(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _write(path: Path, data) -> bool:
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data), encoding="utf-8")
        return True
    except Exception:
        return False


def _fetch_csv(url: str) -> list[dict] | None:
    """NSE's archive files are plain CSV but still want a browser-ish session."""
    try:
        import nse_client as nse
        r = nse._get_session().get(url, timeout=25)
        if r.status_code != 200 or not r.text.strip():
            return None
        rows = list(csv.DictReader(io.StringIO(r.text)))
        return rows or None
    except Exception:
        return None


# ══════════════════════════════════════════════════════════════════
#  the two NSE lists
# ══════════════════════════════════════════════════════════════════

def _fallback_universe() -> list[dict]:
    """Bundled lists, used only when NSE cannot be reached."""
    seen, out = set(), []
    for group, syms in sector_map.SECTORS.items():
        for s in syms:
            if s in seen:
                continue
            seen.add(s)
            out.append({"symbol": s, "company": s, "industry": group, "isin": None})
    return sorted(out, key=lambda r: r["symbol"])


def _load(refresh: bool = False) -> dict:
    cached = _read(_CACHE, {})
    fresh = False
    try:
        fresh = (time.time() - cached.get("_ts", 0)) < _TTL_DAYS * 86400
    except Exception:
        pass
    if (cached.get("stocks") and fresh and not refresh
            and cached.get("_v") == _CACHE_VERSION):
        cached["from_cache"] = True
        return cached

    notes = []
    stocks, by_symbol = [], {}
    rows = _fetch_csv(_NIFTY500_URL)
    if rows:
        for r in rows:
            sym = str(r.get("Symbol") or "").strip().upper()
            if not sym:
                continue
            by_symbol[sym] = {
                "symbol": sym,
                "company": str(r.get("Company Name") or "").strip() or sym,
                "industry": str(r.get("Industry") or "").strip() or None,
                "isin": str(r.get("ISIN Code") or "").strip() or None,
                "in_index": True,
            }
        stocks = list(by_symbol.values())
    else:
        notes.append("NSE's NIFTY 500 file could not be read, so the search list is "
                     "the smaller bundled index list. Try Refresh in a few minutes.")
        stocks = [{**s, "in_index": False} for s in _fallback_universe()]
        by_symbol = {s["symbol"]: s for s in stocks}

    # the full NSE equity master gives listing dates — needed to be honest about
    # a company that has only existed for two years
    listings = {}
    rows = _fetch_csv(_EQUITY_MASTER_URL)
    if rows:
        for r in rows:
            sym = str(r.get("SYMBOL") or "").strip().upper()
            if not sym:
                continue
            listings[sym] = {
                "company": str(r.get("NAME OF COMPANY") or "").strip() or sym,
                "listed_on": str(r.get(" DATE OF LISTING") or "").strip() or None,
                "isin": str(r.get(" ISIN NUMBER") or "").strip() or None,
                "face_value": str(r.get(" FACE VALUE") or "").strip() or None,
            }
    else:
        notes.append("NSE's equity master could not be read, so listing dates are "
                     "unavailable for now.")

    data = {"stocks": stocks, "listings": listings, "notes": notes,
            "count": len(stocks), "listed_count": len(listings),
            "as_of": market_hours.now_ist().strftime("%Y-%m-%d %H:%M:%S"),
            "_ts": time.time(), "_v": _CACHE_VERSION, "from_cache": False}
    if stocks:
        _write(_CACHE, data)
    return data


def nifty500(refresh: bool = False) -> list[dict]:
    return _load(refresh).get("stocks") or []


def listing_info(symbol: str) -> dict | None:
    return (_load().get("listings") or {}).get(symbol.strip().upper())


# ══════════════════════════════════════════════════════════════════
#  stocks the owner adds himself
# ══════════════════════════════════════════════════════════════════

def custom_list() -> list[dict]:
    return _read(_CUSTOM, {}).get("stocks", [])


def add_custom(symbol: str) -> dict:
    sym = str(symbol or "").strip().upper()
    if not sym:
        return {"error": "Type a stock symbol first."}

    if any(s["symbol"] == sym for s in nifty500()):
        return {"error": f"{sym} is already in the NIFTY 500 list — just search for it."}

    d = _read(_CUSTOM, {})
    stocks = d.get("stocks", [])
    if any(s["symbol"] == sym for s in stocks):
        return {"error": f"{sym} has already been added."}

    # Refuse now rather than fail later: without a Kite instrument there are no
    # candles, so the stock page would open and then have nothing to show.
    if not kc.get_token(sym):
        return {"error": f"Zerodha does not list an NSE instrument called '{sym}'. "
                         "Check the exact trading symbol — it is the short code "
                         "(for example TATAMOTORS, not Tata Motors Ltd)."}

    info = listing_info(sym) or {}
    entry = {"symbol": sym,
             "company": info.get("company") or sym,
             "industry": None, "isin": info.get("isin"),
             "listed_on": info.get("listed_on"),
             "in_index": False, "added": True,
             "added_at": market_hours.now_ist().strftime("%Y-%m-%d %H:%M:%S")}
    stocks.append(entry)
    d["stocks"] = sorted(stocks, key=lambda s: s["symbol"])
    if not _write(_CUSTOM, d):
        return {"error": "Could not save the stock — the data folder is not writable."}
    return {"added": True, "stock": entry,
            "note": f"{sym} added. It will now appear in the search list."}


def remove_custom(symbol: str) -> dict:
    sym = str(symbol or "").strip().upper()
    d = _read(_CUSTOM, {})
    before = d.get("stocks", [])
    after = [s for s in before if s["symbol"] != sym]
    if len(after) == len(before):
        return {"error": f"{sym} is not in your added list."}
    d["stocks"] = after
    _write(_CUSTOM, d)
    return {"removed": True, "symbol": sym}


# ══════════════════════════════════════════════════════════════════
#  what the search box reads
# ══════════════════════════════════════════════════════════════════

def universe(refresh: bool = False) -> dict:
    d = _load(refresh)
    index = d.get("stocks") or []
    mine = custom_list()
    known = {s["symbol"] for s in index}
    merged = index + [s for s in mine if s["symbol"] not in known]
    return {
        "stocks": sorted(merged, key=lambda s: s["symbol"]),
        "index_count": len(index), "added_count": len(mine),
        "notes": d.get("notes") or [], "as_of": d.get("as_of"),
        "from_cache": d.get("from_cache", False),
        "listed_count": d.get("listed_count", 0),
    }


def search(q: str, limit: int = 40) -> list[dict]:
    """Symbol matches first, then company name. Short lists beat clever ranking."""
    ql = str(q or "").strip().upper()
    rows = universe()["stocks"]
    if not ql:
        return rows[:limit]
    starts, contains = [], []
    for s in rows:
        sym, comp = s["symbol"], str(s.get("company") or "").upper()
        if sym.startswith(ql):
            starts.append(s)
        elif ql in sym or ql in comp:
            contains.append(s)
    return (starts + contains)[:limit]


def find(symbol: str) -> dict | None:
    sym = str(symbol or "").strip().upper()
    for s in universe()["stocks"]:
        if s["symbol"] == sym:
            return s
    return None
