"""quality_list.py — My Analysis, Part 1: the "Strong company" list (owner, 13 Dec 2026).

The owner's two-step idea:
  Part 1  filter the NIFTY 500 with 6 simple company checks → a watchlist of
          good companies only (this file).
  Part 2  a technical scan (H_M Combo, Garuda KISS Pro ...) runs ONLY on the
          Part 1 list — rules to be settled with the owner later.

The 6 checks (same as the owner's "Stock Investing Rules" PDF):
  1  Sales AND net profit growing in most of the last 5 years, and higher
     than 5 years ago (yearly figures; a newer company needs 3+ years)
  2  Debt to equity below 0.5
     Banks / NBFC / insurance (lending is their business, so debt is normal):
     Return on assets above 1% instead.
  3  ROE above 15%   (banks / finance: above 12% — they earn on a thin
     margin over a very large balance sheet; NPA figures are not in any free
     list, so bad loans are not checked)
  4  Promoter holding above 50% and not falling by more than 0.5% in a
     quarter. A company with NO promoter group (ITC, HDFC Bank, L&T ...) is
     professionally run — the check is not used for it. Pledge: NSE's free
     pledge list is empty at present, so pledge is NOT checked here (the page
     says so and links to screener.in).
  5  Cash flow from operations positive in the latest financial year AND the
     last 12 months (the free screener has no older yearly cash-flow figures)
  6  Market cap above Rs 5,000 Cr
Grade:  all 6 → "investable" (shown as "Strong company")   4-5 → "watch"   0-3 → "avoid".
What changed: every rebuild compares each grade with the last build and keeps
the moves of the last 120 days (a move caused only by a figure going missing
is not recorded — that is a data gap, not a change in the company).
A number nobody published counts as NOT passed and is shown as "No data".
Price tag (not part of the grade — owner, 13 Dec 2026):
  fair value ≈ EPS (last 12 months) × the industry's middle PE (median of the
  NIFTY 500 companies in the same industry) = price × industry PE ÷ PE.
  price 20% or more BELOW fair value → "discount"  (the margin of safety)
  price 50% or more ABOVE fair value → "expensive"
  in between → "fair";  loss-making / no PE / no industry PE → no tag.
  ("costly" is kept = expensive, for older screens.)

Where the numbers come from (all free, public, no login):
  * the list itself: NSE's NIFTY 500 file (stock_universe.nifty500())
  * company figures: TradingView's public stock screener, ONE request for all
  * promoter holding: NSE's shareholding list
Results change only once a quarter, so the list is rebuilt at most once a day
(or when someone presses Refresh, at most every 10 minutes) and shared by the
whole team.
"""
import datetime as dt
import json
import re
import statistics
import threading
import time
from pathlib import Path

import requests

import config
import market_hours as mh
import stock_universe

_FILE = Path(config.data_path("quality_list.json"))
_TV = "https://scanner.tradingview.com/india/scan"
_SHP = "https://www.nseindia.com/api/corporate-share-holdings-master?index=equities&from_date={a}&to_date={b}"
_COLS = ["name", "description", "close", "market_cap_basic", "price_earnings_ttm", "return_on_equity",
         "debt_to_equity", "return_on_assets", "total_revenue_fy_h", "net_income_fy_h", "cash_f_operating_activities_ttm",
         "cash_f_operating_activities_fy", "sector", "industry"]
MAX_AGE = 20 * 3600          # rebuild when the saved list is older than this
MIN_GAP = 600                # a manual refresh at most every 10 minutes
CR = 1e7                     # one crore

RULES = {"min_mcap_cr": 5000, "max_de": 0.5, "min_roe": 15, "min_promoter": 50,
         "discount_pct": 20, "expensive_pct": 50,
         "fin_min_roa": 1, "fin_min_roe": 12}
KEEP_DAYS = 120
# Raise this whenever the checks or the saved fields change: a list saved by an
# older version is then rebuilt at once instead of being shown for up to 20 h
# (13 Dec 2026: the live page kept showing the first list — no bank checks,
# no price tag — until the daily rebuild).
VERSION = 3
_FIN = re.compile(r"bank|financ|insurance|nbfc|housing finance|investment", re.I)

_lock = threading.Lock()
_state = {"building": False, "error": "", "last_try": 0.0}
_mem = {"mtime": None, "data": None}


# ---------------------------------------------------------------- disk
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


# ---------------------------------------------------------------- sources
def _tradingview(symbols: list) -> dict:
    """{symbol: {column: value}} for the given NSE symbols, one request.
    TradingView's NSE names write '-' as '_' (BAJAJ-AUTO → BAJAJ_AUTO); '&' stays (M&M)."""
    tvname = {s.replace("-", "_"): s for s in symbols}
    body = {"filter": [{"left": "exchange", "operation": "equal", "right": "NSE"},
                       {"left": "name", "operation": "in_range", "right": list(tvname)}],
            "markets": ["india"], "columns": _COLS, "range": [0, len(symbols) + 50]}
    r = requests.post(_TV, json=body, timeout=30,
                      headers={"User-Agent": "Mozilla/5.0", "Content-Type": "application/json"})
    r.raise_for_status()
    out = {}
    for row in r.json().get("data") or []:
        d = dict(zip(_COLS, row.get("d") or []))
        sym = tvname.get(str(d.get("name") or "").upper(), "")
        if sym and sym not in out:
            out[sym] = d
    return out


def _nse(url):
    import nse_client as nse
    return nse._fetch(url)


def _promoters() -> dict:
    """{symbol: (promoter %, change vs about a quarter before or None)}."""
    today = mh.today_ist()
    fmt = lambda d: d.strftime("%d-%m-%Y")
    rows = _nse(_SHP.format(a=fmt(today - dt.timedelta(days=300)), b=fmt(today))) or []
    by = {}
    for r in rows if isinstance(rows, list) else []:
        try:
            by.setdefault(str(r["symbol"]).upper(), []).append(
                (dt.datetime.strptime(str(r["date"]).title(), "%d-%b-%Y").date(), float(r["pr_and_prgrp"])))
        except Exception:
            continue
    out = {}
    for s, pts in by.items():
        pts.sort()
        last = pts[-1]
        prev = next((p for p in reversed(pts) if (last[0] - p[0]).days >= 80), None)
        out[s] = (last[1], round(last[1] - prev[1], 2) if prev else None)
    return out


# ---------------------------------------------------------------- the checks
def _num(v):
    try:
        f = float(v)
        return f if f == f else None
    except (TypeError, ValueError):
        return None


def _hist(v, n=6):
    """Yearly history, newest first, only real numbers, at most n years."""
    if not isinstance(v, list):
        return []
    out = []
    for x in v[:n]:
        f = _num(x)
        if f is None:
            break
        out.append(f)
    return out


def _growth(h):
    """(ok or None, years rising, years compared, change % first→latest)."""
    if len(h) < 3:
        return None, None, None, None
    ups = sum(1 for a, b in zip(h, h[1:]) if a > b)      # newest first
    n = len(h) - 1
    chg = (h[0] - h[-1]) / abs(h[-1]) * 100 if h[-1] else None
    return ups * 2 > n and h[0] > h[-1], ups, n, chg


def _check(ok, value, need, label, na=False):
    """ok: True / False / None (no data)."""
    return {"label": label, "ok": True if na else ok, "value": value, "need": need, "na": na}


def _grade(stock: dict, tv: dict, prom) -> dict:
    sym = stock["symbol"]
    ind = stock.get("industry") or tv.get("industry") or ""
    fin = bool(_FIN.search(f'{ind} {tv.get("industry") or ""}'))
    mcap = _num(tv.get("market_cap_basic"))
    mcap_cr = mcap / CR if mcap is not None else None
    s_ok, s_up, s_n, s_chg = _growth(_hist(tv.get("total_revenue_fy_h")))
    p_ok, p_up, p_n, p_chg5 = _growth(_hist(tv.get("net_income_fy_h")))
    de, roe, roa = _num(tv.get("debt_to_equity")), _num(tv.get("return_on_equity")), _num(tv.get("return_on_assets"))
    min_roe = RULES["fin_min_roe"] if fin else RULES["min_roe"]
    cfo_fy, cfo_ttm = _num(tv.get("cash_f_operating_activities_fy")), _num(tv.get("cash_f_operating_activities_ttm"))
    known = [x for x in (cfo_fy, cfo_ttm) if x is not None]
    p_hold, p_chg = (prom or (None, None))

    c1 = None if s_ok is None or p_ok is None else (s_ok and p_ok)
    no_promoter = p_hold is not None and p_hold <= 0
    c4 = None
    if p_hold is not None and not no_promoter:
        c4 = p_hold > RULES["min_promoter"] and (p_chg is None or p_chg >= -0.5)
    checks = [
        _check(c1, {"sales_up": s_up, "profit_up": p_up, "years": s_n, "profit_years": p_n,
                    "sales_chg": s_chg, "profit_chg": p_chg5},
               "Rising in most years and higher than 5 years ago", "Sales & profit growth"),
        (_check(None if roa is None else roa > RULES["fin_min_roa"], roa, "Above 1% (banks & finance)", "Return on assets (ROA)")
         if fin else _check(None if de is None else de < RULES["max_de"], de, "Below 0.5", "Debt to equity")),
        _check(None if roe is None else roe > min_roe, roe, f"Above {min_roe}%" + (" (banks & finance)" if fin else ""),
               "Return on equity (ROE)"),
        _check(c4, {"promoter": p_hold, "change": p_chg, "none": no_promoter}, "Above 50% and not falling",
               "Promoter holding", na=no_promoter),
        _check(all(x > 0 for x in known) if known else None,
               {"fy_cr": cfo_fy / CR if cfo_fy is not None else None,
                "ttm_cr": cfo_ttm / CR if cfo_ttm is not None else None} if known else None,
               "Positive (latest year and last 12 months)", "Cash from operations"),
        _check(None if mcap_cr is None else mcap_cr > RULES["min_mcap_cr"], mcap_cr, "Above ₹5,000 Cr", "Market cap"),
    ]
    passed = sum(1 for c in checks if c["ok"])
    grade = "investable" if passed == 6 else "watch" if passed >= 4 else "avoid"
    return {"symbol": sym, "company": stock.get("company") or tv.get("description") or sym,
            "industry": ind, "sector": tv.get("sector") or "", "tv_industry": tv.get("industry") or "", "price": _num(tv.get("close")),
            "pe": _num(tv.get("price_earnings_ttm")), "mcap_cr": mcap_cr, "financial": fin,
            "checks": checks, "passed": passed, "grade": grade,
            "missing": sum(1 for c in checks if c["ok"] is None)}


def build() -> dict:
    stocks = stock_universe.nifty500()
    if not stocks:
        raise RuntimeError("NSE's NIFTY 500 list could not be read just now.")
    tv = _tradingview([s["symbol"] for s in stocks])
    if len(tv) < len(stocks) * 0.5:
        raise RuntimeError("Company figures could not be read just now (TradingView).")
    try:
        prom = _promoters()
    except Exception:
        prom = {}
    rows = [_grade(s, tv.get(s["symbol"], {}), prom.get(s["symbol"])) for s in stocks]

    # price sense: PE against the middle PE of the same industry
    by_ind = {}
    for r in rows:
        if r["pe"] and r["pe"] > 0:
            by_ind.setdefault(r["tv_industry"] or r["industry"], []).append(r["pe"])
            by_ind.setdefault("~" + r["industry"], []).append(r["pe"])
    for r in rows:
        peers = by_ind.get(r["tv_industry"] or r["industry"]) or []
        if len(peers) < 5:                           # too few close peers → the broader NSE sector
            peers = by_ind.get("~" + r["industry"]) or []
        med = statistics.median(peers) if len(peers) >= 5 else None
        r["peers"] = len(peers)
        r["industry_pe"] = med
        r["loss_making"] = r["pe"] is not None and r["pe"] <= 0
        r["fair_value"] = r["value_gap"] = r["price_tag"] = None
        if med and r["pe"] and r["pe"] > 0 and r["price"]:
            fair = r["price"] * med / r["pe"]
            gap = (r["price"] - fair) / fair * 100            # + above fair value, − below
            r.update(fair_value=fair, value_gap=gap,
                     price_tag="discount" if gap <= -RULES["discount_pct"]
                     else "expensive" if gap >= RULES["expensive_pct"] else "fair")
        r["costly"] = r["price_tag"] == "expensive"

    counts = {g: sum(1 for r in rows if r["grade"] == g) for g in ("investable", "watch", "avoid")}
    data = {"built_at": mh.stamp("%d %b %Y %H:%M"), "built_ts": time.time(), "total": len(rows),
            "counts": counts, "rules": RULES, "promoter_found": len(prom) > 0, "rows": rows,
            "changes": _changes(_read(), rows), "version": VERSION}
    _write(data)
    return data


def _changes(old: dict, rows: list) -> list:
    """The grade moves of the last KEEP_DAYS days, newest first."""
    keep = (mh.today_ist() - dt.timedelta(days=KEEP_DAYS)).isoformat()
    log = [c for c in (old.get("changes") or []) if c.get("date", "") >= keep]
    before = {r["symbol"]: r for r in old.get("rows") or []}
    if not before or old.get("version") != VERSION:  # first build, or our rules changed —
        return log                                   # not a change in the company
    today = mh.today_ist().isoformat()
    for r in rows:
        b = before.get(r["symbol"])
        if not b:
            new = {"date": today, "symbol": r["symbol"], "company": r["company"], "from": "", "to": r["grade"]}
        elif b["grade"] == r["grade"] or r.get("missing", 0) > b.get("missing", 0):
            continue                                 # same, or only a figure went missing
        else:
            new = {"date": today, "symbol": r["symbol"], "company": r["company"], "from": b["grade"], "to": r["grade"]}
        log = [c for c in log if not (c["symbol"] == r["symbol"] and c["date"] == today)]
        if new["from"] != new["to"]:
            log.append(new)
    log.sort(key=lambda c: (c["date"], c["symbol"]), reverse=True)
    return log[:400]


def grade_word(g: str) -> str:
    return {"investable": "Strong company", "watch": "Watchlist", "avoid": "Avoid"}.get(g, g)


def workbook(rows: list, title: str) -> bytes:
    """The shown list as a tidy Excel sheet."""
    import io
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    wb = Workbook()
    ws = wb.active
    ws.title = "Stock list"
    cols = ["Symbol", "Company", "Industry", "Grade", "Checks passed", "Price ₹", "Market cap ₹ Cr", "PE",
            "Industry PE", "Fair value ₹", "Price vs fair value %", "Price tag", "Sales & profit growth", "Debt to equity / ROA", "ROE %", "Promoter %",
            "Cash from operations (latest yr) ₹ Cr", "Market cap check"]
    ws.append([title]); ws["A1"].font = Font(bold=True, size=14)
    ws.append(["Part 1 is based purely on company fundamentals. Using this filter alone suits only a holding period "
               "of 5 years or more; for swing or short-term trades, do proper technical analysis with a stop loss and target."])
    ws["A2"].font = Font(italic=True, color="777777")
    ws.append(cols)
    head = PatternFill("solid", fgColor="1F3A5F")
    for c in range(1, len(cols) + 1):
        cell = ws.cell(row=3, column=c)
        cell.font, cell.fill = Font(bold=True, color="FFFFFF"), head
        cell.alignment = Alignment(vertical="center", wrap_text=True)
    ws.row_dimensions[3].height = 32
    tint = {"investable": "E9F5EC", "watch": "FFF4DE", "avoid": "FBEAEA"}
    word = lambda c: "Not used" if c.get("na") else "No data" if c["ok"] is None else "Pass" if c["ok"] else "Fail"
    thin = Border(bottom=Side(style="thin", color="DDDDDD"))
    for r in rows:
        ch = r["checks"]
        cfo = (ch[4].get("value") or {}).get("fy_cr") if ch[4].get("value") else None
        prom = (ch[3].get("value") or {}).get("promoter")
        ws.append([r["symbol"], r["company"], r["industry"], grade_word(r["grade"]), f'{r["passed"]}/6',
                   r.get("price"), r.get("mcap_cr"), r.get("pe"), r.get("industry_pe"), r.get("fair_value"), r.get("value_gap"),
                   {"discount": "Discount", "fair": "Fair", "expensive": "Expensive"}.get(r.get("price_tag"), "—"),
                   word(ch[0]), f'{word(ch[1])} ({ch[1]["label"]})', ch[2].get("value"),
                   "No promoter group" if (ch[3].get("value") or {}).get("none") else prom, cfo, word(ch[5])])
        i = ws.max_row
        for c in range(1, len(cols) + 1):
            ws.cell(row=i, column=c).border = thin
        ws.cell(row=i, column=4).fill = PatternFill("solid", fgColor=tint.get(r["grade"], "FFFFFF"))
        pt = {"discount": "E9F5EC", "expensive": "FBEAEA"}.get(r.get("price_tag"))
        if pt:
            ws.cell(row=i, column=12).fill = PatternFill("solid", fgColor=pt)
        for c, f in ((6, "#,##0.00"), (7, "#,##0"), (8, "0.0"), (9, "0.0"), (10, "#,##0.00"), (11, "+0.0;-0.0"), (15, "0.0"), (16, "0.0"), (17, "#,##0")):
            ws.cell(row=i, column=c).number_format = f
    widths = [13, 34, 26, 15, 9, 11, 14, 8, 9, 11, 11, 10, 13, 28, 8, 17, 16, 11]
    for c, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(c)].width = w
    ws.freeze_panes = "C4"
    if rows:
        ws.auto_filter.ref = f"A3:{get_column_letter(len(cols))}{ws.max_row}"
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


# ---------------------------------------------------------------- personal stars
_STARS = Path(config.data_path("analysis_stars.json"))
_star_lock = threading.Lock()


def stars(uid: str) -> list:
    try:
        return json.loads(_STARS.read_text(encoding="utf-8")).get(uid, [])
    except Exception:
        return []


def set_star(uid: str, symbol: str, on: bool) -> list:
    sym = re.sub(r"[^A-Z0-9&_-]", "", str(symbol or "").upper())[:20]
    with _star_lock:
        try:
            all_ = json.loads(_STARS.read_text(encoding="utf-8"))
        except Exception:
            all_ = {}
        mine = [s for s in all_.get(uid, []) if s != sym]
        if on and sym:
            mine.append(sym)
        all_[uid] = mine[:500]
        _STARS.parent.mkdir(parents=True, exist_ok=True)
        tmp = _STARS.with_suffix(".tmp")
        tmp.write_text(json.dumps(all_), encoding="utf-8")
        tmp.replace(_STARS)
    return all_[uid]


def clear_stars(uid: str, symbols: list) -> list:
    """Remove many stars at once (the "Clear all stars" button, owner 19 Dec 2026)."""
    drop = {re.sub(r"[^A-Z0-9&_-]", "", str(x or "").upper())[:20] for x in symbols or []}
    with _star_lock:
        try:
            all_ = json.loads(_STARS.read_text(encoding="utf-8"))
        except Exception:
            all_ = {}
        all_[uid] = [s for s in all_.get(uid, []) if s not in drop]
        _STARS.parent.mkdir(parents=True, exist_ok=True)
        tmp = _STARS.with_suffix(".tmp")
        tmp.write_text(json.dumps(all_), encoding="utf-8")
        tmp.replace(_STARS)
        return all_[uid]


def _build_bg():
    try:
        build()
        _state["error"] = ""
    except Exception as e:
        _state["error"] = str(e) or "The list could not be built."
    finally:
        _state["building"] = False


def start(force: bool = False) -> bool:
    """Start a rebuild in the background if needed. True if one started."""
    with _lock:
        if _state["building"]:
            return False
        d = _read()
        age = time.time() - (d.get("built_ts") or 0)
        if not force and d and age < MAX_AGE and d.get("version") == VERSION:
            return False
        if time.time() - _state["last_try"] < MIN_GAP and d:
            return False
        _state.update(building=True, last_try=time.time())
    threading.Thread(target=_build_bg, daemon=True, name="quality-list").start()
    return True


def get() -> dict:
    start()
    d = _read()
    return {**d, "building": _state["building"], "error": _state["error"]} if d else \
        {"rows": [], "building": _state["building"], "error": _state["error"]}
