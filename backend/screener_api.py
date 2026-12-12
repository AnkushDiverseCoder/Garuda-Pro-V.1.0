"""screener_api.py — Stock Screener (owner approved 12 Dec 2026).

    GET    /api/screener/meta            -> filter list, ranges + spread of every number, status
    POST   /api/screener/run             -> filtered, sorted page of stocks
    GET    /api/screener/export?q=       -> the same result as an Excel file (all matching rows)
    GET    /api/screener/status          -> when the data was last built / build progress
    POST   /api/admin/screener/build     -> Admin: download today's data now
    GET    /api/screener/screens         -> my saved screens + the team's shared ones
    POST   /api/screener/screens         -> save (or update) one of mine
    DELETE /api/screener/screens/{id}    -> delete one of mine (Admin: any shared one)

A universal screener over all NSE stocks, in the style of Tickertape: pick
filters from a list, set a range on each, see every match in a table whose
columns follow the filters. All numbers come from screener_data's nightly
snapshot; this file only describes them, filters them and keeps saved screens.
"""
import datetime as dt
import io
import json
import threading
from pathlib import Path

from fastapi import APIRouter, Body, Request
from fastapi.responses import Response

import config
import market_hours as mh
import screener_data as data

router = APIRouter()

# ---------------------------------------------------------------- the filter list
# kind: range (min / max) or select (tick boxes). unit: shown after the value.
CATEGORIES = [
    "Stock Universe & Sector", "Price & Returns", "52-Week Range", "Volume & Liquidity",
    "Moving Averages", "Momentum Oscillators", "Trend Strength", "Volatility & Risk",
    "Relative Strength",
]
F = lambda key, label, cat, unit="", desc="", kind="range": {
    "key": key, "label": label, "cat": cat, "unit": unit, "desc": desc, "kind": kind}
FIELDS = [
    F("universe", "Stock Universe", CATEGORIES[0], kind="select",
      desc="Which NSE index the stock belongs to. Tick several to combine them."),
    F("sector", "Sector", CATEGORIES[0], kind="select", desc="The sector NSE gives the company."),
    F("fno", "F&O Stock", CATEGORIES[0], kind="select", desc="Whether the stock has futures and options."),
    F("close", "Close Price", CATEGORIES[1], "₹", "Last closing price."),
    F("r1d", "1D Return", CATEGORIES[1], "%", "Change from the day before."),
    F("r1w", "1W Return", CATEGORIES[1], "%", "Change over 5 trading days."),
    F("r1m", "1M Return", CATEGORIES[1], "%", "Change over 21 trading days."),
    F("r3m", "3M Return", CATEGORIES[1], "%", "Change over 63 trading days."),
    F("r6m", "6M Return", CATEGORIES[1], "%", "Change over 126 trading days."),
    F("r1y", "1Y Return", CATEGORIES[1], "%", "Change over 250 trading days."),
    F("gap", "Gap at Open", CATEGORIES[1], "%", "Today's open compared with yesterday's close."),
    F("hi52", "52W High", CATEGORIES[2], "₹", "Highest price in the last 250 trading days."),
    F("lo52", "52W Low", CATEGORIES[2], "₹", "Lowest price in the last 250 trading days."),
    F("from_hi52", "% From 52W High", CATEGORIES[2], "%", "0 = at the high; -10 = 10% below it."),
    F("from_lo52", "% From 52W Low", CATEGORIES[2], "%", "0 = at the low; 50 = 50% above it."),
    F("days_hi52", "Days Since 52W High", CATEGORIES[2], "days", "Trading days since the 52-week high was made."),
    F("volume", "Volume", CATEGORIES[3], "shares", "Shares traded on the last day."),
    F("avg_vol20", "Avg Volume (20D)", CATEGORIES[3], "shares", "Average shares traded a day over 20 days."),
    F("rel_vol", "Relative Volume", CATEGORIES[3], "x", "Last day's volume ÷ 20-day average. 2 = twice the usual."),
    F("turnover", "Turnover", CATEGORIES[3], "₹ Cr", "Value traded on the last day."),
    F("avg_turnover20", "Avg Turnover (20D)", CATEGORIES[3], "₹ Cr", "Average value traded a day — how easy it is to buy and sell."),
    F("obv_1w", "1W Change in OBV", CATEGORIES[3], "x avg vol", "On-Balance Volume change over 5 days, in days of average volume. Above 0 = buying volume."),
    F("vs_ema20", "% Price above EMA 20", CATEGORIES[4], "%", "Price compared with its 20-day exponential average."),
    F("vs_ema50", "% Price above EMA 50", CATEGORIES[4], "%", "Price compared with its 50-day exponential average."),
    F("vs_ema200", "% Price above EMA 200", CATEGORIES[4], "%", "Price compared with its 200-day exponential average."),
    F("vs_sma50", "% Price above SMA 50", CATEGORIES[4], "%", "Price compared with its 50-day simple average."),
    F("vs_sma200", "% Price above SMA 200", CATEGORIES[4], "%", "Price compared with its 200-day simple average."),
    F("vs_vwap20", "% Price above VWAP (20D)", CATEGORIES[4], "%", "Price compared with the 20-day volume-weighted average price."),
    F("ema_stack", "EMA Alignment", CATEGORIES[4], kind="select", desc="Price, 20, 50 and 200 EMA all in order up or down."),
    F("cross", "50 / 200 EMA Cross", CATEGORIES[4], kind="select", desc="Golden cross / death cross in the last 20 days, or which side 50 EMA is on."),
    F("rsi", "RSI (14D)", CATEGORIES[5], "", "Relative Strength Index. Above 70 overbought, below 30 oversold."),
    F("stoch_k", "Stochastic %K", CATEGORIES[5], "", "14-day slow stochastic. Above 80 overbought, below 20 oversold."),
    F("will_r", "Williams %R", CATEGORIES[5], "", "14-day. Above -20 overbought, below -80 oversold."),
    F("cci", "CCI (20D)", CATEGORIES[5], "", "Commodity Channel Index. Above 100 strong, below -100 weak."),
    F("mfi", "MFI (14D)", CATEGORIES[5], "", "Money Flow Index — RSI with volume. Above 80 overbought, below 20 oversold."),
    F("macd", "MACD Line", CATEGORIES[5], "₹", "12 EMA minus 26 EMA."),
    F("macd_hist", "MACD Histogram", CATEGORIES[5], "₹", "MACD line minus its 9-day signal. Above 0 = bullish."),
    F("macd_state", "MACD Signal", CATEGORIES[5], kind="select", desc="Recent MACD cross, or which side of the signal line it is."),
    F("adx", "ADX (14D)", CATEGORIES[6], "", "Trend strength, not direction. Above 25 = a real trend."),
    F("plus_di", "+DI (14D)", CATEGORIES[6], "", "Upward pressure. Above -DI = buyers in control."),
    F("minus_di", "-DI (14D)", CATEGORIES[6], "", "Downward pressure. Above +DI = sellers in control."),
    F("supertrend", "Supertrend (10, 3)", CATEGORIES[6], kind="select", desc="Up or Down."),
    F("atr", "ATR (14D)", CATEGORIES[7], "₹", "Average daily range in rupees."),
    F("atr_pct", "ATR %", CATEGORIES[7], "%", "Average daily range as % of price."),
    F("volatility", "Volatility (1Y)", CATEGORIES[7], "%", "Yearly standard deviation of daily returns."),
    F("beta", "Beta (1Y)", CATEGORIES[7], "", "Move vs Nifty 50. 1.5 = moves 1.5 times Nifty."),
    F("alpha", "Alpha (1Y)", CATEGORIES[7], "%", "Yearly return beyond what its beta explains."),
    F("bb_pctb", "Bollinger %B", CATEGORIES[7], "", "Position inside the 20/2 bands: 0 = lower, 100 = upper band."),
    F("bb_from_upper", "% From Upper Bollinger Band", CATEGORIES[7], "%", "Price compared with the upper band."),
    F("bb_width", "Bollinger Band Width", CATEGORIES[7], "%", "Band width as % of the middle band. Low = a squeeze."),
    F("rs_3m", "Relative Strength vs Nifty (3M)", CATEGORIES[8], "%", "3-month return minus Nifty 50's."),
    F("rs_1y", "Relative Strength vs Nifty (1Y)", CATEGORIES[8], "%", "1-year return minus Nifty 50's."),
]
BY_KEY = {f["key"]: f for f in FIELDS}
DEFAULT_COLUMNS = ["close", "r1d", "r1w", "r1m", "r1y", "rsi", "rel_vol"]
ALL_NSE = "All NSE stocks"


def _uid(request: Request) -> dict:
    return getattr(request.state, "user", None) or {"id": "unknown", "name": "", "role": "user"}


# ---------------------------------------------------------------- meta
def _spread(vals: list) -> dict:
    """Range + a 24-bar histogram between the 1st and 99th percentile."""
    v = sorted(vals)
    if not v:
        return {}
    p = lambda q: v[min(len(v) - 1, max(0, int(q * (len(v) - 1))))]
    lo, hi = p(0.01), p(0.99)
    bins = [0] * 24
    if hi > lo:
        for x in v:
            if lo <= x <= hi:
                bins[min(23, int((x - lo) / (hi - lo) * 24))] += 1
    return {"min": v[0], "max": v[-1], "p1": lo, "p99": hi, "median": p(0.5), "hist": bins}


@router.get("/api/screener/meta")
def meta():
    s = data.snapshot()
    st = data.status()
    if not s:
        return {"fields": FIELDS, "categories": CATEGORIES, "defaults": DEFAULT_COLUMNS,
                "stats": {}, "options": {}, "status": st, "empty": True}
    rows = s["rows"]
    stats, options = {}, {}
    for f in FIELDS:
        k = f["key"]
        if f["kind"] == "range":
            stats[k] = _spread([r[k] for r in rows if isinstance(r.get(k), (int, float))])
        elif k == "universe":
            cnt = {}
            for r in rows:
                for i in r.get("indices") or []:
                    cnt[i] = cnt.get(i, 0) + 1
            order = [lab for lab, _ in data.INDICES]
            options[k] = [{"value": ALL_NSE, "count": len(rows)}] + [
                {"value": lab, "count": cnt[lab]} for lab in order if cnt.get(lab)]
        else:
            cnt = {}
            for r in rows:
                if r.get(k) is not None:
                    cnt[r[k]] = cnt.get(r[k], 0) + 1
            options[k] = [{"value": a, "count": b} for a, b in sorted(cnt.items())]
    return {"fields": FIELDS, "categories": CATEGORIES, "defaults": DEFAULT_COLUMNS,
            "stats": stats, "options": options, "status": st, "nifty": s.get("nifty")}


# ---------------------------------------------------------------- the screen itself
def _num(x):
    try:
        return None if x in (None, "") else float(x)
    except (TypeError, ValueError):
        return None


def _match(r: dict, flt: list) -> bool:
    for f in flt:
        k = f.get("key")
        spec = BY_KEY.get(k)
        if not spec:
            continue
        if spec["kind"] == "select":
            vals = f.get("values") or []
            if not vals:
                continue
            if k == "universe":
                if ALL_NSE in vals:
                    continue
                if not set(vals) & set(r.get("indices") or []):
                    return False
            elif r.get(k) not in vals:
                return False
        else:
            lo, hi = _num(f.get("min")), _num(f.get("max"))
            if lo is None and hi is None:
                continue
            x = r.get(k)
            if x is None or (lo is not None and x < lo) or (hi is not None and x > hi):
                return False
    return True


def _query(body: dict) -> tuple[list, dict | None]:
    s = data.snapshot()
    if not s:
        return [], None
    flt = body.get("filters") or []
    q = str(body.get("search") or "").strip().upper()
    out = [r for r in s["rows"] if _match(r, flt)
           and (not q or q in r["symbol"] or q in str(r.get("name", "")).upper())]
    key = body.get("sort") or "symbol"
    desc = (body.get("dir") or "desc") == "desc"
    if key in ("symbol", "name", "sector"):
        out.sort(key=lambda r: str(r.get(key) or ""), reverse=desc)
    else:
        have = [r for r in out if isinstance(r.get(key), (int, float))]
        none = [r for r in out if not isinstance(r.get(key), (int, float))]
        have.sort(key=lambda r: r[key], reverse=desc)
        out = have + none                               # blanks always last
    return out, s


def _columns(body: dict) -> list:
    cols = [c for c in (body.get("columns") or DEFAULT_COLUMNS) if c in BY_KEY]
    return cols or DEFAULT_COLUMNS


@router.post("/api/screener/run")
def run(body: dict = Body(...)):
    rows, s = _query(body)
    if s is None:
        return {"rows": [], "total": 0, "empty": True, "status": data.status()}
    size = max(10, min(200, int(body.get("size") or 20)))
    page = max(1, int(body.get("page") or 1))
    cols = _columns(body)
    keep = ["symbol", "name", "sector", "fno", "lot", "indices"] + cols
    part = rows[(page - 1) * size: page * size]
    return {"rows": [{k: r.get(k) for k in keep} for r in part], "total": len(rows),
            "page": page, "size": size, "columns": cols, "of": s["count"],
            "built_at": s["built_at"], "as_of": s["as_of"]}


@router.get("/api/screener/status")
def status():
    return data.status()


@router.post("/api/admin/screener/build")
def admin_build(request: Request):
    return data.start_build(_uid(request)["id"])


# ---------------------------------------------------------------- Excel
@router.get("/api/screener/export")
def export(q: str = "{}"):
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    try:
        body = json.loads(q)
    except ValueError:
        body = {}
    rows, s = _query(body)
    cols = _columns(body)
    name = str(body.get("name") or "Stock Screener").strip()[:60] or "Stock Screener"
    wb = Workbook()
    ws = wb.active
    ws.title = "Screener"
    head = ["#", "Symbol", "Company", "Sector", "F&O"] + [
        BY_KEY[c]["label"] + (f" ({BY_KEY[c]['unit']})" if BY_KEY[c]["unit"] else "") for c in cols]
    ws.append([name])
    ws.append([f"{len(rows)} stocks matched · data of {(s or {}).get('as_of', '-')} · "
               f"built {(s or {}).get('built_at', '-')}"])
    flt = [f for f in body.get("filters") or [] if f.get("key") in BY_KEY]
    desc = []
    for f in flt:
        spec = BY_KEY[f["key"]]
        if spec["kind"] == "select" and f.get("values"):
            desc.append(f"{spec['label']}: {', '.join(map(str, f['values']))}")
        elif spec["kind"] == "range" and (_num(f.get("min")) is not None or _num(f.get("max")) is not None):
            desc.append(f"{spec['label']}: {f.get('min') if _num(f.get('min')) is not None else 'any'}"
                        f" to {f.get('max') if _num(f.get('max')) is not None else 'any'}")
    ws.append(["Filters: " + ("; ".join(desc) if desc else "none")])
    ws.append([])
    ws.append(head)
    ws["A1"].font = Font(bold=True, size=14)
    thin = Side(style="thin", color="D9D9D9")
    for i, _ in enumerate(head, 1):
        c = ws.cell(row=5, column=i)
        c.font = Font(bold=True)
        c.fill = PatternFill("solid", fgColor="FFF4C2")
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        c.border = Border(top=thin, bottom=thin, left=thin, right=thin)
    for n, r in enumerate(rows, 1):
        ws.append([n, r["symbol"], r.get("name"), r.get("sector"), r.get("fno")] + [r.get(c) for c in cols])
    for i, w in enumerate([5, 14, 34, 24, 6] + [14] * len(cols), 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.freeze_panes = "C6"
    buf = io.BytesIO()
    wb.save(buf)
    fn = "Garuda_Stock_Screener_" + "".join(ch if ch.isalnum() else "_" for ch in name).strip("_") \
         + "_" + mh.today_ist().strftime("%d-%b-%Y") + ".xlsx"
    return Response(buf.getvalue(),
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{fn}"'})


# ---------------------------------------------------------------- saved screens
_FILE = Path(config.data_path("screener_screens.json"))
_lock = threading.Lock()
MAX_SCREENS = 50


def _load() -> list:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8")).get("screens") or []
    except Exception:
        return []


def _save(rows: list) -> None:
    _FILE.write_text(json.dumps({"screens": rows}, indent=1), encoding="utf-8")


@router.get("/api/screener/screens")
def screens(request: Request):
    me = _uid(request)["id"]
    rows = [r for r in _load() if r.get("owner") == me or r.get("shared")]
    rows.sort(key=lambda r: r.get("saved_at_ts", 0), reverse=True)
    return {"screens": [{**r, "mine": r.get("owner") == me} for r in rows]}


@router.post("/api/screener/screens")
def screen_save(request: Request, body: dict = Body(...)):
    u = _uid(request)
    name = str(body.get("name") or "").strip()[:60]
    if not name:
        return {"error": "Give the screen a name first."}
    with _lock:
        rows = _load()
        row = None
        if body.get("id"):
            row = next((r for r in rows if r.get("id") == body["id"]), None)
            if row and row.get("owner") != u["id"]:
                row = None                       # someone else's: save a copy as mine
        if row is None:
            row = next((r for r in rows if r.get("owner") == u["id"]
                        and r.get("name", "").lower() == name.lower()), None)
        if row is None:
            if sum(1 for r in rows if r.get("owner") == u["id"]) >= MAX_SCREENS:
                return {"error": f"You already have {MAX_SCREENS} saved screens — delete one first."}
            row = {"id": str(int(dt.datetime.now().timestamp() * 1000)), "owner": u["id"]}
            rows.append(row)
        row.update(name=name, note=str(body.get("note") or "").strip()[:240],
                   filters=body.get("filters") or [], columns=_columns(body),
                   sort=body.get("sort") or "", dir=body.get("dir") or "desc",
                   shared=bool(body.get("shared")), owner_name=u.get("name") or u["id"],
                   saved_at=mh.stamp("%d %b %Y %H:%M"),
                   saved_at_ts=dt.datetime.now().timestamp())
        _save(rows)
    return {"screen": {**row, "mine": True}}


@router.delete("/api/screener/screens/{sid}")
def screen_delete(request: Request, sid: str):
    u = _uid(request)
    with _lock:
        rows = _load()
        row = next((r for r in rows if r.get("id") == sid), None)
        if not row:
            return {"error": "That screen is already gone."}
        if row.get("owner") != u["id"] and not (u.get("role") == "admin" and row.get("shared")):
            return {"error": "Only the person who made this screen can delete it."}
        _save([r for r in rows if r.get("id") != sid])
    return {"deleted": sid}
