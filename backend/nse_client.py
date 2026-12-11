"""
nse_client.py — reads FREE public data from NSE's website.
-----------------------------------------------------------
NSE has no official API, so we mimic a browser: first visit the homepage to
get a session cookie, then call the data endpoints with proper headers.
Results are cached (they only update once a day) so we're gentle on NSE.

If NSE changes its site or blocks us, these functions return {"error": ...}
and the app shows a friendly message instead of crashing — this is the
"unofficial, may occasionally need a fix" trade-off the owner accepted.
"""

import time
import requests

_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/122.0 Safari/537.36",
    "Accept": "application/json, text/plain, */*",
    "Accept-Language": "en-US,en;q=0.9",
    "Referer": "https://www.nseindia.com/",
}

_session: requests.Session | None = None
_cache: dict[str, tuple[float, object]] = {}


def _get_session() -> requests.Session:
    global _session
    if _session is None:
        s = requests.Session()
        s.headers.update(_HEADERS)
        try:
            s.get("https://www.nseindia.com/", timeout=10)  # sets cookies
        except Exception:
            pass
        _session = s
    return _session


def _fetch(url: str):
    """GET JSON from NSE, refreshing the cookie session once if it fails."""
    try:
        r = _get_session().get(url, timeout=10)
        if r.status_code == 200:
            return r.json()
    except Exception:
        pass
    # cookie may have expired — rebuild the session once and retry
    global _session
    _session = None
    try:
        r = _get_session().get(url, timeout=10)
        if r.status_code == 200:
            return r.json()
    except Exception:
        pass
    return None


def fetch_text(url: str):
    """GET a plain file (CSV) from NSE's archive. Returns (status, text);
    status 404 means "not published" (a holiday, or later today)."""
    for attempt in range(2):
        try:
            r = _get_session().get(url, timeout=15)
            if r.status_code == 200:
                return 200, r.content.decode("utf-8", "replace")
            if r.status_code == 404:
                return 404, ""
        except Exception:
            pass
        global _session
        _session = None
    return 0, ""


def _cached(key: str, ttl: int, loader):
    now = time.time()
    if key in _cache and now - _cache[key][0] < ttl:
        return _cache[key][1]
    val = loader()
    if val is not None:  # only cache good results
        _cache[key] = (now, val)
    return val


def _num(x) -> float:
    try:
        return round(float(str(x).replace(",", "").strip()), 2)
    except Exception:
        return 0.0


def fii_dii() -> dict:
    """Latest provisional FII and DII cash-market figures (₹ crore)."""
    def load():
        data = _fetch("https://www.nseindia.com/api/fiidiiTradeReact")
        if not isinstance(data, list) or not data:
            return None
        out = {"date": "", "fii": None, "dii": None}
        for row in data:
            cat = (row.get("category") or "").upper()
            entry = {
                "buy": _num(row.get("buyValue")),
                "sell": _num(row.get("sellValue")),
                "net": _num(row.get("netValue")),
            }
            out["date"] = row.get("date", out["date"])
            if cat.startswith("FII"):
                out["fii"] = entry
            elif cat.startswith("DII"):
                out["dii"] = entry
        return out if (out["fii"] or out["dii"]) else None

    res = _cached("fiidii", 600, load)  # 10-minute cache
    return res or {"error": "Could not reach NSE right now. Please try again shortly."}


def result_calendar(limit: int = 60) -> dict:
    """Upcoming company board meetings for financial results."""
    def load():
        data = _fetch("https://www.nseindia.com/api/event-calendar")
        if not isinstance(data, list):
            return None
        events = []
        for e in data:
            purpose = (e.get("purpose") or "") + " " + (e.get("bm_desc") or "")
            if "result" not in purpose.lower():
                continue
            events.append({
                "symbol": e.get("symbol", ""),
                "company": e.get("company", ""),
                "date": e.get("date", ""),
                "purpose": (e.get("purpose") or "Financial Results").strip(),
            })
        return events[:limit]

    res = _cached("results", 3600, load)  # 1-hour cache
    if res is None:
        return {"error": "Could not reach NSE right now. Please try again shortly."}
    return {"events": res}
