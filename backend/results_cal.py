"""
results_cal.py — Stock Result Calendar (Garuda Pro, 11 Dec 2026).

All from NSE's free public pages:
  * api/event-calendar            — upcoming board meetings (results, dividend, bonus…)
  * content/fo/fo_mktlots.csv     — which stocks trade in F&O (and their lot size)
  * NIFTY 500 list (stock_universe) — company industry
  * api/event-calendar?symbol=…   — a company's PAST result dates
  * api/results-comparision       — its last quarters (Rs lakh → shown in Rs crore)
Zerodha (only when connected): live price, and how far the stock moved around
each past result date — the "expected move" options traders look at.
"""

import csv
import io
import time
import datetime

import market_hours as mh
import nse_client as nse
import kite_client as kite
import kite_history
import stock_universe

_EV = "https://www.nseindia.com/api/event-calendar?index=equities&from_date={a}&to_date={b}"
_EV_SYM = "https://www.nseindia.com/api/event-calendar?index=equities&symbol={s}&from_date={a}&to_date={b}"
_LOTS = "https://nsearchives.nseindia.com/content/fo/fo_mktlots.csv"
_CMP = "https://www.nseindia.com/api/results-comparision?symbol={s}"

_mem: dict = {}


def _memo(key, ttl, fn):
    hit = _mem.get(key)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    val = fn()
    if val is not None:
        _mem[key] = (time.time(), val)
    return val


def _d(s: str):
    for f in ("%d-%b-%Y", "%d-%b-%y", "%d-%B-%Y"):
        try:
            return datetime.datetime.strptime((s or "").strip().title(), f).date()
        except ValueError:
            continue
    return None


def _is_result(e: dict) -> bool:
    t = f"{e.get('purpose') or ''} {e.get('bm_desc') or ''}".lower()
    return "result" in t


def _fno() -> dict:
    """symbol -> current-month lot size, for every F&O stock."""
    def load():
        st, txt = nse.fetch_text(_LOTS)
        if st != 200:
            return None
        out = {}
        for row in list(csv.reader(io.StringIO(txt)))[1:]:
            if len(row) < 3:
                continue
            sym = row[1].strip().upper()
            try:
                out[sym] = int(float(row[2].strip() or 0))
            except ValueError:
                out[sym] = None
        return out or None
    return _memo("fno", 6 * 3600, load) or {}


def _industry() -> dict:
    def load():
        try:
            return {s["symbol"]: s.get("industry") for s in stock_universe.nifty500()}
        except Exception:
            return None
    return _memo("industry", 6 * 3600, load) or {}


def _when(d: datetime.date, today: datetime.date) -> str:
    if d == today:
        return "Today"
    if d == today + datetime.timedelta(days=1):
        return "Tomorrow"
    week_end = today + datetime.timedelta(days=6 - today.weekday())
    if d <= week_end:
        return "This week"
    if d <= week_end + datetime.timedelta(days=7):
        return "Next week"
    return "Later"


def calendar(days_ahead: int = 60) -> dict:
    today = mh.now_ist().date()

    def load():
        a, b = today.strftime("%d-%m-%Y"), (today + datetime.timedelta(days=days_ahead)).strftime("%d-%m-%Y")
        data = nse._fetch(_EV.format(a=a, b=b))
        return data if isinstance(data, list) else None

    raw = _memo(f"cal-{today}", 3600, load)
    if raw is None:
        return {"error": "Could not reach NSE right now. Please try again in a few minutes."}
    fno, ind = _fno(), _industry()
    events, seen = [], set()
    for e in raw:
        d = _d(e.get("date"))
        sym = (e.get("symbol") or "").strip().upper()
        if not d or not sym or d < today or (sym, d) in seen:
            continue
        seen.add((sym, d))
        purpose = (e.get("purpose") or "").strip()
        events.append({
            "symbol": sym, "company": (e.get("company") or sym).strip(),
            "date": d.isoformat(), "when": _when(d, today),
            "is_result": _is_result(e),
            "purpose": purpose or "Board meeting",
            "detail": (e.get("bm_desc") or "").strip(),
            "dividend": "dividend" in f"{purpose} {e.get('bm_desc') or ''}".lower(),
            "fno": sym in fno, "lot": fno.get(sym),
            "industry": ind.get(sym), "nifty500": sym in ind,
        })
    events.sort(key=lambda x: (x["date"], not x["fno"], x["company"]))
    prices = {}
    if kite.is_connected().get("connected"):
        try:
            prices = {r["sym"]: r for r in kite.sector_heatmap([e["symbol"] for e in events])}
        except Exception:
            prices = {}
    for e in events:
        p = prices.get(e["symbol"])
        e["ltp"], e["pct"] = (p["ltp"], p["pct"]) if p else (None, None)
    res = [e for e in events if e["is_result"]]
    return {"events": events, "as_of": mh.now_ist().strftime("%d %b %Y, %I:%M %p"),
            "counts": {"results": len(res), "fno": sum(e["fno"] for e in res),
                       "today": sum(e["when"] == "Today" for e in res),
                       "week": sum(e["when"] in ("Today", "Tomorrow", "This week") for e in res),
                       "other": len(events) - len(res)},
            "live": bool(prices)}


# ---------- one company ----------
def _past_dates(sym: str, today: datetime.date) -> list[datetime.date]:
    def load():
        a = (today - datetime.timedelta(days=900)).strftime("%d-%m-%Y")
        data = nse._fetch(_EV_SYM.format(s=sym, a=a, b=today.strftime("%d-%m-%Y")))
        return data if isinstance(data, list) else None
    raw = _memo(f"past-{sym}-{today}", 6 * 3600, load) or []
    ds = sorted({d for e in raw if _is_result(e) and (d := _d(e.get("date"))) and d < today}, reverse=True)
    return ds[:8]


def _quarters(sym: str, today: datetime.date) -> dict:
    def load():
        data = nse._fetch(_CMP.format(s=sym))
        return data if isinstance(data, dict) else None
    data = _memo(f"cmp-{sym}", 6 * 3600, load) or {}
    rows = []
    for r in (data.get("resCmpData") or [])[:5]:
        to = _d(r.get("re_to_dt"))
        if not to:
            continue
        def cr(k):
            try:
                return round(float(r.get(k)) / 100, 1)   # NSE gives Rs lakh
            except (TypeError, ValueError):
                return None
        try:
            eps = float(r.get("re_basic_eps_for_cont_dic_opr") or r.get("re_basic_eps") or "x")
        except ValueError:
            eps = None
        rows.append({"quarter": to.strftime("%b %Y"), "to": to.isoformat(),
                     "revenue": cr("re_net_sale"), "profit": cr("re_net_profit"),
                     "eps": eps, "filed": (_d(r.get("re_create_dt")) or to).isoformat()})
    for i, r in enumerate(rows):            # growth vs the same quarter a year before
        ya = next((x for x in rows if x["to"][:4] == str(int(r["to"][:4]) - 1) and x["to"][5:7] == r["to"][5:7]), None)
        for k in ("revenue", "profit"):
            r[f"{k}_yoy"] = (round((r[k] - ya[k]) / abs(ya[k]) * 100, 1)
                             if ya and r[k] is not None and ya[k] else None)
    latest = datetime.date.fromisoformat(rows[0]["to"]) if rows else None
    stale = (not latest) or (today - latest).days > 200
    return {"rows": rows, "stale": stale, "latest": rows[0]["quarter"] if rows else ""}


def _moves(sym: str, dates: list[datetime.date]) -> dict | None:
    """Move from the close BEFORE each result date to the close of the next
    trading day after it — covers results given in market hours or after it."""
    if not dates or not kite.is_connected().get("connected"):
        return None
    token = kite.get_token(sym)
    if not token:
        return None
    try:
        candles = kite_history.fetch(token, min(dates) - datetime.timedelta(days=10),
                                     mh.now_ist().date() + datetime.timedelta(days=1), "day")
    except Exception:
        return None
    bars = [(c["date"].date() if hasattr(c["date"], "date") else c["date"], c["close"]) for c in candles]
    out = []
    for d in dates:
        before = [c for (dd, c) in bars if dd < d]
        after = [(dd, c) for (dd, c) in bars if dd > d]
        on = [c for (dd, c) in bars if dd == d]
        if not before or not after:
            continue
        pc = before[-1]
        out.append({"date": d.isoformat(),
                    "day": round((on[0] - pc) / pc * 100, 2) if on else None,
                    "next": round((after[0][1] - (on[0] if on else pc)) / (on[0] if on else pc) * 100, 2),
                    "move": round((after[0][1] - pc) / pc * 100, 2)})
    if not out:
        return None
    avg = round(sum(abs(m["move"]) for m in out) / len(out), 2)
    return {"items": out[:6], "avg_abs": avg, "max_abs": max(abs(m["move"]) for m in out),
            "ups": sum(m["move"] > 0 for m in out), "count": len(out)}


def company(symbol: str) -> dict:
    sym = (symbol or "").strip().upper()
    if not sym:
        return {"error": "No symbol."}
    today = mh.now_ist().date()
    dates = _past_dates(sym, today)
    q = _quarters(sym, today)
    fno = _fno()
    out = {"symbol": sym, "past_dates": [d.isoformat() for d in dates], "quarters": q,
           "fno": sym in fno, "lot": fno.get(sym), "industry": _industry().get(sym),
           "moves": _moves(sym, dates), "connected": bool(kite.is_connected().get("connected"))}
    lst = stock_universe.listing_info(sym) if hasattr(stock_universe, "listing_info") else None
    if lst:
        out["listed_on"] = lst.get("listed_on")
    return out
