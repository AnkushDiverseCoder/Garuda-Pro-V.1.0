"""ipo_list.py — My Analysis Part 1 for IPOs (owner, 19 Dec 2026: "IPO stock to be scanned the way the
system scans NIFTY 500 … recent IPOs, 1 year old, 2 year old, or a custom range").

The list: every mainboard IPO in NSE's public "past issues" file that has listed (SME left out — owner
agreed: big lots, thin trading, no F&O). Each IPO is graded with the SAME 6 checks and limits as the
NIFTY 500 (quality_list._grade), so "Strong company" means the same everywhere. Only one gap is filled:
the free screener has no ROE for most new listings, so ROE = latest yearly net profit ÷ shareholders'
equity (marked "worked out"). A company too new to have any yearly figures shows "No data".
Price tag: the industry's middle PE is taken from the NIFTY 500 list (an IPO list alone has too few peers).
Extra per IPO: listing date, issue price, price vs issue price, days since listing.
Built once a day (or Refresh, at most every 10 minutes); the screen picks the period (6 m / 1 y / 2 y / custom).
"""
import datetime as dt
import json
import re
import statistics
import threading
import time
from pathlib import Path

import config
import market_hours as mh
import quality_list as q

_FILE = Path(config.data_path("ipo_list.json"))
_PAST = "https://www.nseindia.com/api/public-past-issues"
VERSION = 1
_EXTRA = ["net_income", "total_equity_fq"]
_lock = threading.Lock()
_state = {"building": False, "error": "", "last_try": 0.0}
_mem = {"mtime": None, "data": None}


def _read() -> dict:
    try:
        m = _FILE.stat().st_mtime
    except OSError:
        return {}
    if _mem["mtime"] != m:
        try:
            _mem.update(mtime=m, data=json.loads(_FILE.read_text(encoding="utf-8")))
        except Exception:
            return {}
    return _mem["data"] or {}


def _write(data: dict) -> None:
    _FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = _FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    tmp.replace(_FILE)


def _date(s):
    try:
        return dt.datetime.strptime(str(s).strip().title(), "%d-%b-%Y").date()
    except ValueError:
        return None


def _price(s):
    m = re.findall(r"[\d.]+", str(s or "").replace(",", ""))
    try:
        return float(m[-1]) if m else None
    except ValueError:
        return None


def ipos() -> list:
    """Listed mainboard IPOs, newest first: [{symbol, company, listed, issue_price}]."""
    rows = q._nse(_PAST) or []
    out, seen = [], set()
    for r in rows if isinstance(rows, list) else []:
        if r.get("securityType") != "Equity":
            continue
        day, sym = _date(r.get("listingDate")), str(r.get("symbol") or "").upper().strip()
        if not day or not sym or sym in seen or not re.fullmatch(r"[A-Z0-9&\-]{1,20}", sym):
            continue
        seen.add(sym)
        out.append({"symbol": sym, "company": (r.get("companyName") or r.get("company") or sym).strip(),
                    "listed": day.isoformat(), "issue_price": _price(r.get("issuePrice"))})
    out.sort(key=lambda x: x["listed"], reverse=True)
    return out


def build() -> dict:
    lst = ipos()
    if not lst:
        raise RuntimeError("NSE's IPO list could not be read just now.")
    syms = [x["symbol"] for x in lst]
    cols = q._COLS
    q._COLS = cols + [c for c in _EXTRA if c not in cols]
    try:
        tv = {}
        for i in range(0, len(syms), 400):                # one request per 400 names
            tv.update(q._tradingview(syms[i:i + 400]))
    finally:
        q._COLS = cols
    try:
        prom = q._promoters()
    except Exception:
        prom = {}
    today = mh.today_ist()
    rows = []
    for x in lst:
        t = dict(tv.get(x["symbol"]) or {})
        roe_calc = False
        if t.get("return_on_equity") is None and q._num(t.get("net_income")) is not None and q._num(t.get("total_equity_fq")):
            if t["total_equity_fq"] > 0:
                t["return_on_equity"] = t["net_income"] / t["total_equity_fq"] * 100
                roe_calc = True
        r = q._grade({"symbol": x["symbol"], "company": x["company"]}, t, prom.get(x["symbol"]))
        listed = dt.date.fromisoformat(x["listed"])
        r.update(ipo=True, listed=x["listed"], issue_price=x["issue_price"], roe_calc=roe_calc,
                 age_days=(today - listed).days, no_figures=not t,
                 vs_issue=((r["price"] / x["issue_price"] - 1) * 100) if r.get("price") and x["issue_price"] else None)
        rows.append(r)

    # price tag against the NIFTY 500 industry middle PE
    base = (q._read() or {}).get("rows") or []
    by_ind = {}
    for b in base:
        if b.get("pe") and b["pe"] > 0:
            by_ind.setdefault(b.get("tv_industry") or b.get("industry"), []).append(b["pe"])
    for r in rows:
        peers = by_ind.get(r["tv_industry"] or r["industry"]) or []
        med = statistics.median(peers) if len(peers) >= 5 else None
        r.update(peers=len(peers), industry_pe=med, loss_making=r["pe"] is not None and r["pe"] <= 0,
                 fair_value=None, value_gap=None, price_tag=None)
        if med and r["pe"] and r["pe"] > 0 and r["price"]:
            fair = r["price"] * med / r["pe"]
            gap = (r["price"] - fair) / fair * 100
            r.update(fair_value=fair, value_gap=gap,
                     price_tag="discount" if gap <= -q.RULES["discount_pct"] else "expensive" if gap >= q.RULES["expensive_pct"] else "fair")
        r["costly"] = r["price_tag"] == "expensive"

    counts = {g: sum(1 for r in rows if r["grade"] == g) for g in ("investable", "watch", "avoid")}
    old = _read()
    data = {"built_at": mh.stamp("%d %b %Y %H:%M"), "built_ts": time.time(), "total": len(rows), "counts": counts,
            "rules": q.RULES, "promoter_found": len(prom) > 0, "rows": rows, "source": "ipo",
            "oldest": lst[-1]["listed"], "version": VERSION,
            # quality_list._changes looks for its own VERSION; give it our old list only when ours matches
            "changes": q._changes({**old, "version": q.VERSION} if old.get("version") == VERSION else {}, rows)}
    _write(data)
    return data


def _build_bg():
    try:
        build()
        _state["error"] = ""
    except Exception as e:
        _state["error"] = str(e) or "The IPO list could not be built."
    finally:
        _state["building"] = False


def start(force: bool = False) -> bool:
    with _lock:
        if _state["building"]:
            return False
        d = _read()
        age = time.time() - (d.get("built_ts") or 0)
        if not force and d and age < q.MAX_AGE and d.get("version") == VERSION:
            return False
        if time.time() - _state["last_try"] < q.MIN_GAP and d:
            return False
        _state.update(building=True, last_try=time.time())
    threading.Thread(target=_build_bg, daemon=True, name="ipo-list").start()
    return True


def get() -> dict:
    start()
    d = _read()
    return {**d, "building": _state["building"], "error": _state["error"]} if d else \
        {"rows": [], "building": _state["building"], "error": _state["error"], "source": "ipo"}
