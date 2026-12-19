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


# ---- more company facts for the stock page (owner, 19 Dec 2026: "shares holding FII/DII/HNI/Retail,
# peers, last 3 to 5 year net profit, dividend") — information only, never changes the next step.

_SHP = "https://www.nseindia.com/api/corporate-share-holdings-master?index=equities&symbol={s}"
_QEND = ("31-MAR", "30-JUN", "30-SEP", "31-DEC")
_HIST = ["fiscal_period_end_fy", "total_revenue_fy_h", "net_income_fy_h", "earnings_per_share_basic_fy_h",
         "dps_common_stock_prim_issue_fy_h", "dividends_yield_current", "dividend_payout_ratio_fy", "net_margin_fy"]
_PEER = ["name", "description", "close", "market_cap_basic", "price_earnings_ttm", "return_on_equity",
         "net_margin_fy", "Perf.Y", "dividends_yield_current"]


def _shp_file(url):
    """Percent of all shares per group, from one NSE shareholding XBRL file."""
    def load():
        t = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=30).text
        pct = {m.group(1): float(m.group(2)) * 100 for m in re.finditer(
            r'ShareholdingAsAPercentageOfTotalNumberOfShares contextRef="(\w+)_ContextI"[^>]*>([-\d.]+)<', t)}
        cnt = {m.group(1): int(float(m.group(2))) for m in re.finditer(
            r'NumberOfShareholders contextRef="(\w+)_ContextI"[^>]*>([\d.]+)<', t)}
        if not pct:
            return None
        g = lambda k: round(pct.get(k, 0.0), 2)
        foreign, fdi = g("InstitutionsForeign"), g("ForeignDirectInvestment")
        retail = g("ResidentIndividualShareholdersHoldingNominalShareCapitalUpToRsTwoLakh")
        hni = g("ResidentIndividualShareholdersHoldingNominalShareCapitalInExcessOfRsTwoLakh")
        promoter, dii, govt = g("ShareholdingOfPromoterAndPromoterGroup"), g("InstitutionsDomestic"), g("Governments")
        out = {"promoter": promoter, "fii": round(foreign - fdi, 2), "fdi": fdi, "dii": dii,
               "mf": g("MutualFundsOrUTI"), "insurance": g("InsuranceCompanies"), "govt": govt,
               "retail": retail, "hni": hni,
               "holders": cnt.get("ShareholdingPattern") or cnt.get("PublicShareholding")}
        rest = 100 - sum(out[k] for k in ("promoter", "fii", "fdi", "dii", "govt", "retail", "hni"))
        out["others"] = round(max(0.0, rest), 2)
        return out
    return _cached(f"shpx:{url}", 30 * 24 * 3600, load)


def _holding(sym):
    rows = _cached(f"shp:{sym}", TTL, lambda: (lambda d: d if isinstance(d, list) else None)(
        nse._fetch(_SHP.format(s=requests.utils.quote(sym))))) or []
    seen, picks = set(), []
    for r in rows:                                   # NSE lists newest first
        d = (r.get("date") or "").upper()
        if d[:6] in _QEND and d not in seen and r.get("xbrl"):
            seen.add(d)
            picks.append(r)
        if len(picks) == 5:
            break
    out = []
    for r in reversed(picks):
        f = _shp_file(r["xbrl"].replace("nsearchives.nseindia.in/", "nsearchives.nseindia.com/"))
        day = _date(r["date"].title())
        if f and day:
            out.append({"date": day.isoformat(), **f})
    return out


def _years(sym):
    def load():
        body = {"filter": [{"left": "exchange", "operation": "equal", "right": "NSE"},
                           {"left": "name", "operation": "equal", "right": sym.replace("-", "_")}],
                "markets": ["india"], "columns": _HIST, "range": [0, 1]}
        rows = requests.post(_TV, json=body, headers=_HDR, timeout=30).json().get("data") or []
        return dict(zip(_HIST, rows[0]["d"])) if rows else {}
    h = _cached(f"tvh:{sym}", TTL, load) or {}
    end = h.get("fiscal_period_end_fy")
    if not end:
        return [], {}
    fy = dt.datetime.utcfromtimestamp(end).year
    arr = lambda k: h.get(k) or []
    years = []
    for i in range(5):
        sales, profit = (arr("total_revenue_fy_h")[i:i + 1] or [None])[0], (arr("net_income_fy_h")[i:i + 1] or [None])[0]
        if sales is None and profit is None:
            break
        years.append({"fy": f"FY{str(fy - i)[-2:]}", "sales_cr": round(sales / CR) if sales is not None else None,
                      "profit_cr": round(profit / CR) if profit is not None else None,
                      "eps": _num((arr("earnings_per_share_basic_fy_h")[i:i + 1] or [None])[0]),
                      "dps": _num((arr("dps_common_stock_prim_issue_fy_h")[i:i + 1] or [None])[0])})
    return years[::-1], {"yield": _num(h.get("dividends_yield_current"), 2),
                         "payout": _num(h.get("dividend_payout_ratio_fy"), 1), "margin": _num(h.get("net_margin_fy"), 1)}


def _peers(sym, industry):
    """The stock itself + the 5 NSE companies of the same industry closest to it in market cap."""
    if not industry:
        return []
    def load():
        body = {"filter": [{"left": "exchange", "operation": "equal", "right": "NSE"},
                           {"left": "type", "operation": "equal", "right": "stock"},
                           {"left": "industry", "operation": "equal", "right": industry}],
                "markets": ["india"], "columns": _PEER,
                "sort": {"sortBy": "market_cap_basic", "sortOrder": "desc"}, "range": [0, 150]}
        rows = requests.post(_TV, json=body, headers=_HDR, timeout=30).json().get("data") or []
        return [dict(zip(_PEER, r["d"])) for r in rows]
    rows = [r for r in (_cached(f"peer:{industry}", TTL, load) or []) if r.get("market_cap_basic")]
    own = sym.replace("-", "_")
    me = next((r for r in rows if r["name"] == own), None)
    if not me:
        return []
    import math
    near = sorted((r for r in rows if r is not me),
                  key=lambda r: abs(math.log(r["market_cap_basic"] / me["market_cap_basic"])))[:5]
    pick = sorted([me] + near, key=lambda r: -r["market_cap_basic"])
    return [{"symbol": r["name"].replace("_", "-"), "name": r.get("description") or "", "me": r is me,
             "price": _num(r.get("close")), "mcap_cr": round(r["market_cap_basic"] / CR),
             "pe": _num(r.get("price_earnings_ttm"), 1), "roe": _num(r.get("return_on_equity"), 1),
             "margin": _num(r.get("net_margin_fy"), 1), "year": _num(r.get("Perf.Y"), 1),
             "yield": _num(r.get("dividends_yield_current"), 2)} for r in pick]


def more(symbol: str) -> dict:
    sym = (symbol or "").strip().upper()
    if not re.fullmatch(r"[A-Z0-9&\-]{1,20}", sym):
        raise ValueError("Unknown symbol")
    tv = _tv(sym) or {}
    years, div = _years(sym)
    return {"symbol": sym, "holding": _holding(sym), "years": years, "dividend": div,
            "peers": _peers(sym, tv.get("industry")), "industry": tv.get("industry") or "",
            "checked": mh.stamp("%d %b %H:%M")}
