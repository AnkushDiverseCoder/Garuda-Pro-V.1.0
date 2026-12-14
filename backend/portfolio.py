"""
portfolio.py — "My Zerodha": the logged-in user's OWN Zerodha account.

Privacy (owner, 12 Dec 2026: "must be user specific, should not be visible to
any other user"):
  * every call goes through kite_client with the CURRENT user's own Kite login
    (the auth middleware sets who that is), so a user can only ever read the
    account they logged in with — there is no way to ask for someone else's;
  * nothing here is admin-readable: there is no admin endpoint for it;
  * the only thing saved is one line per day per user (date, invested, value)
    for the history chart, and that line is ENCRYPTED on disk (secure_store).

Two parts, so the page opens fast:
  summary() — live holdings, mutual funds, SIPs, cash, positions, today's
              orders, allocation, health checks, saved daily history.
  trend()   — needs one year of daily prices per holding (cached for the day):
              52-week high/low, 200-day average, and "your current holdings
              over the last year vs Nifty 50".
"""

import json
import time
import datetime
import threading
from pathlib import Path

import config
import market_hours
import kite_client as kite
import dhan_client
import kite_history
import secure_store as ss
import stock_universe
from ctx import current_user
from sectors import NIFTY50, NIFTY_NEXT50

NIFTY_TOKEN = 256265            # NSE:NIFTY 50

# ---- the per-user daily history (encrypted) ----
_HFILE = Path(config.data_path("portfolio_history.json"))
_HIST = ss.SecureRows(_HFILE, ("hist",))


def _history(uid: str) -> list[dict]:
    row = _HIST.read().get(uid) or {}
    try:
        return json.loads(row.get("hist") or "[]")
    except Exception:
        return []


def _save_today(uid: str, invested: float, value: float, stocks: float, mf: float) -> list[dict]:
    """Keep one line per day (the latest reading of the day wins)."""
    today = market_hours.today_ist().isoformat()
    with _HIST.lock:
        d = _HIST.read()
        row = d.get(uid) or {}
        try:
            hist = json.loads(row.get("hist") or "[]")
        except Exception:
            hist = []
        hist = [h for h in hist if h.get("date") != today]
        hist.append({"date": today, "invested": round(invested, 2), "value": round(value, 2),
                     "stocks": round(stocks, 2), "mf": round(mf, 2)})
        hist.sort(key=lambda h: h["date"])
        hist = hist[-3650:]
        row["hist"] = json.dumps(hist, separators=(",", ":"))
        d[uid] = row
        _HIST.write(d)
    return hist


# ---- company size: Nifty 100 = large, Midcap 150 = mid, rest = small ----
_CAPS_FILE = Path(config.data_path("portfolio_caps.json"))
_MID_URL = "https://nsearchives.nseindia.com/content/indices/ind_niftymidcap150list.csv"
_caps_lock = threading.Lock()
_caps_mem: dict = {}


def _midcaps() -> set:
    with _caps_lock:
        if _caps_mem.get("ts", 0) > time.time() - 7 * 86400:
            return _caps_mem["mid"]
        try:
            c = json.loads(_CAPS_FILE.read_text())
            if c.get("ts", 0) > time.time() - 7 * 86400 and c.get("mid"):
                _caps_mem.update(ts=c["ts"], mid=set(c["mid"]))
                return _caps_mem["mid"]
        except Exception:
            pass
        rows = stock_universe._fetch_csv(_MID_URL) or []
        mid = {str(r.get("Symbol") or "").strip().upper() for r in rows} - {""}
        if mid:
            try:
                ss.write_text_atomic(_CAPS_FILE, json.dumps({"ts": time.time(), "mid": sorted(mid)}))
            except Exception:
                pass
            _caps_mem.update(ts=time.time(), mid=mid)
        return mid or _caps_mem.get("mid", set())


_LARGE = set(NIFTY50) | set(NIFTY_NEXT50)


def _is_etf(sym: str) -> bool:
    s = sym.upper()
    return s.endswith("BEES") or "ETF" in s or s.startswith(("SGB", "GOLD", "SILVER", "LIQUID"))


def _classify(sym: str, n500: dict, mid: set, isin: str = "") -> tuple[str, str]:
    """(sector, size) for one holding. The ISIN tells what it really is:
    INE… = a company share, INF… = an ETF / fund unit, IN0…–IN9… = a
    government bond (G-Sec / state development loan / SGB)."""
    base = sym.upper().split("-")[0]
    isin = (isin or "").upper()
    if isin[:3] == "INF":
        return "ETF / Funds", "ETF / Bonds"
    if isin[:2] == "IN" and isin[2:3].isdigit():
        return "Government bonds", "ETF / Bonds"
    if _is_etf(base):
        return "ETF / Funds", "ETF / Bonds"
    info = n500.get(base) or {}
    sector = info.get("industry") or "Sector not known (outside Nifty 500)"
    if base in _LARGE:
        size = "Large"
    elif base in mid:
        size = "Mid"
    elif info:
        size = "Small"
    else:
        size = "Small (outside Nifty 500)"
    return sector, size


# ---- latest mutual-fund NAV, from AMFI's official daily list ----
# Zerodha's mf_holdings `last_price` can be a day or more old (and its date is
# blank), so Coin and this page disagreed. AMFI publishes every scheme's NAV
# with its date in one public file; it is matched to the fund by ISIN.
_AMFI_URL = "https://portal.amfiindia.com/spages/NAVAll.txt"
_amfi = {"ts": 0.0, "map": {}}
_amfi_lock = threading.Lock()


def _parse_navs(text: str) -> dict:
    """AMFI's NAV files (latest list and date-wise history) → {isin: (nav, 'YYYY-MM-DD')}."""
    m = {}
    for line in text.splitlines():
        parts = line.split(";")
        if len(parts) < 6:
            continue
        try:
            nav = float(parts[-2])
            d = datetime.datetime.strptime(parts[-1].strip(), "%d-%b-%Y").date().isoformat()
        except Exception:
            continue
        for x in parts[1:-2]:
            x = x.strip()
            if x.startswith("INF"):
                m[x] = (nav, d)
    return m


def _get(url: str):
    import requests
    r = requests.get(url, timeout=40, headers={"User-Agent": "Mozilla/5.0"})
    return r.text if r.status_code == 200 else ""


def _amfi_navs() -> dict:
    """{isin: (nav, 'YYYY-MM-DD')} — the latest list, re-read at most every 2 hours."""
    with _amfi_lock:
        if _amfi["map"] and time.time() - _amfi["ts"] < 2 * 3600:
            return _amfi["map"]
        try:
            m = _parse_navs(_get(_AMFI_URL))
            if m:
                _amfi.update(ts=time.time(), map=m)
        except Exception:
            pass
        return _amfi["map"]


_AMFI_DAY_URL = "https://portal.amfiindia.com/DownloadNAVHistoryReport_Po.aspx?frmdt={d}&todt={d}"
_amfi_days: dict = {}        # 'YYYY-MM-DD' -> {isin: (nav, date)}  (a past day never changes)


def _amfi_day(iso: str) -> dict:
    """Every scheme's NAV for ONE date (AMFI's date-wise file)."""
    with _amfi_lock:
        if iso in _amfi_days:
            return _amfi_days[iso]
    d = datetime.date.fromisoformat(iso).strftime("%d-%b-%Y")
    try:
        m = _parse_navs(_get(_AMFI_DAY_URL.format(d=d)))
    except Exception:
        m = {}
    if m:
        with _amfi_lock:
            if len(_amfi_days) > 6:
                _amfi_days.pop(next(iter(_amfi_days)))
            _amfi_days[iso] = m
    return m


def _working_day(d: datetime.date) -> bool:
    return d.weekday() < 5 and not market_hours.nse_holiday(d)


def _prev_working(d: datetime.date) -> datetime.date:
    d -= datetime.timedelta(days=1)
    while not _working_day(d):
        d -= datetime.timedelta(days=1)
    return d


def _f(v) -> float:
    try:
        return float(v or 0)
    except Exception:
        return 0.0


def _monthly(amount: float, freq: str) -> float:
    f = (freq or "monthly").lower()
    if f.startswith("week"):
        return amount * 52 / 12
    if f.startswith("quart"):
        return amount / 3
    if f.startswith("half") or f.startswith("semi"):
        return amount / 6
    if f.startswith("year") or f.startswith("annual"):
        return amount / 12
    return amount


def _plain(v):
    """Kite rows as JSON — dates become text, nothing else is changed."""
    if isinstance(v, dict):
        return {k: _plain(x) for k, x in v.items()}
    if isinstance(v, list):
        return [_plain(x) for x in v]
    if isinstance(v, (datetime.date, datetime.datetime)):
        return v.isoformat(sep=" ") if isinstance(v, datetime.datetime) else v.isoformat()
    return v


def _safe(fn, default):
    try:
        return fn()
    except Exception:
        return default


# ═════════════════════════ the main read ═════════════════════════

def summary() -> dict:
    uid = current_user()
    # 14 Dec 2026: the member's OWN broker — Zerodha, or Dhan through an adapter
    k, err, label = dhan_client.account(uid)
    if err:
        return {"error": err}
    notes = []

    raw = _safe(k.holdings, None)
    if raw is None:
        return {"error": f"{label} did not return your holdings just now. Please try again in a minute."}
    if label == "Dhan":
        notes.append("Dhan's API does not share mutual funds or SIPs, so only shares, cash and today's trading are shown.")
    mf_raw = _safe(k.mf_holdings, None)
    if mf_raw is None:
        notes.append("Mutual fund holdings could not be read from Zerodha Coin just now.")
        mf_raw = []
    sips_raw = _safe(k.mf_sips, None)
    if sips_raw is None:
        notes.append("SIP list could not be read just now.")
        sips_raw = []
    margins = _safe(k.margins, {}) or {}
    pos = _safe(k.positions, {}) or {}
    orders = _safe(k.orders, []) or []
    profile = _safe(k.profile, {}) or {}

    n500 = {s["symbol"]: s for s in _safe(stock_universe.nifty500, [])}
    mid = _safe(_midcaps, set())

    # ---- stocks ----
    # Zerodha's own way (checked against Kite's holdings summary, 12 Dec 2026):
    #   shares held = quantity (free) + t1_quantity (not yet delivered)
    #                 + collateral_quantity (PLEDGED — not inside `quantity`)
    #                 + mtf.quantity (bought with Zerodha's margin funding)
    #   P&L        = Zerodha's own `pnl` field  (= (last − average) × shares)
    #   today      = day_change (₹ per share) × shares
    stocks = []
    for h in raw:
        mtf = h.get("mtf") or {}
        free, t1 = int(_f(h.get("quantity"))), int(_f(h.get("t1_quantity")))
        pledged, mtf_q = int(_f(h.get("collateral_quantity"))), int(_f(mtf.get("quantity")))
        qty = free + t1 + pledged + mtf_q
        if qty <= 0:
            continue
        avg, ltp, close = _f(h.get("average_price")), _f(h.get("last_price")), _f(h.get("close_price"))
        sym = h.get("tradingsymbol", "")
        sector, size = _classify(sym, n500, mid, h.get("isin", ""))
        val = ltp * qty
        pnl = _f(h.get("pnl")) if h.get("pnl") is not None else (ltp - avg) * qty
        inv = val - pnl
        dchg = _f(h.get("day_change")) if h.get("day_change") is not None else (ltp - close)
        dpct = _f(h.get("day_change_percentage")) if h.get("day_change_percentage") is not None else ((ltp - close) / close * 100 if close else 0.0)
        stocks.append({
            "symbol": sym, "exchange": h.get("exchange", "NSE"), "isin": h.get("isin", ""),
            "token": h.get("instrument_token"),
            "company": (n500.get(sym.upper()) or {}).get("company") or sym,
            "qty": qty, "free_qty": free, "t1_qty": t1, "pledged": pledged, "mtf_qty": mtf_q,
            "mtf_value": round(_f(mtf.get("value")), 2), "mtf_margin": round(_f(mtf.get("initial_margin")), 2),
            "avg": round(avg, 2), "ltp": round(ltp, 2), "prev_close": round(close, 2),
            "invested": round(inv, 2), "value": round(val, 2),
            "pnl": round(pnl, 2), "pnl_pct": round(pnl / inv * 100, 2) if inv else 0.0,
            "day_change": round(dchg * qty, 2), "day_pct": round(dpct, 2),
            "sector": sector, "size": size,
        })

    # ---- mutual funds ----
    # Coin values every fund at the NAV of the LAST WORKING DAY. AMFI's latest
    # list also carries weekend-dated NAVs for liquid funds (they accrue every
    # calendar day), which Coin does not use until the next working day — so
    # a fund whose latest NAV is dated after that day is read from AMFI's
    # date-wise file for that day instead (owner, 12 Dec 2026: ₹24 off on
    # three liquid funds). Day's P&L = units × (NAV that day − NAV the
    # working day before), as Coin shows it.
    funds = []
    amfi = _safe(_amfi_navs, {}) if mf_raw else {}
    held = [amfi.get(m.get("tradingsymbol", "")) for m in mf_raw]
    dates = [datetime.date.fromisoformat(x[1]) for x in held if x]
    ref = max(dates) if dates else None
    while ref and not _working_day(ref):
        ref -= datetime.timedelta(days=1)
    ref_iso = ref.isoformat() if ref else ""
    need_day = bool(ref) and any(x and x[1] > ref_iso for x in held)
    day_ref = _safe(lambda: _amfi_day(ref_iso), {}) if need_day else {}
    prev_iso = _prev_working(ref).isoformat() if ref else ""
    day_prev = _safe(lambda: _amfi_day(prev_iso), {}) if ref else {}
    for m in mf_raw:
        units = _f(m.get("quantity"))
        if units <= 0:
            continue
        avg, nav = _f(m.get("average_price")), _f(m.get("last_price"))
        sym = m.get("tradingsymbol", "")
        z_nav, nav_date, src = nav, str(m.get("last_price_date") or "")[:10], "Zerodha"
        latest = amfi.get(sym)
        if latest and latest[1] > ref_iso and sym in day_ref:
            latest = day_ref[sym]
        if latest and (not nav_date or latest[1] >= nav_date):
            nav, nav_date, src = latest[0], latest[1], "AMFI"
        pv = day_prev.get(sym)
        day_chg = (nav - pv[0]) * units if (pv and src == "AMFI" and pv[1] < nav_date) else None
        inv, val = avg * units, nav * units
        funds.append({
            "symbol": m.get("tradingsymbol", ""), "fund": m.get("fund") or m.get("tradingsymbol", ""),
            "folio": m.get("folio") or "", "units": round(units, 3), "avg_nav": round(avg, 4),
            "nav": round(nav, 4), "nav_date": nav_date, "nav_source": src, "zerodha_nav": round(z_nav, 4),
            # full precision: Coin adds the funds up BEFORE rounding (rounding each
            # fund first drifts a few paise from Coin's total)
            "invested": inv, "value": val, "pnl": val - inv,
            "pnl_pct": round((val - inv) / inv * 100, 2) if inv else 0.0,
            "day_change": day_chg, "prev_nav": round(pv[0], 4) if pv else None,
        })

    # Only SIPs that are really running count: Zerodha also returns old
    # cancelled / paused / finished SIPs (owner, 12 Dec 2026: "there is no
    # SIP but it is visible"). Running = status ACTIVE with a next date ahead.
    today_iso = market_hours.today_ist().isoformat()
    sips = []
    for s in sips_raw:
        amt = _f(s.get("instalment_amount"))
        status = (s.get("status") or "").upper()
        nxt = str(s.get("next_instalment") or "")[:10]
        if status == "ACTIVE" and (not nxt or nxt < today_iso):
            status = "ACTIVE (no upcoming date)"
        sips.append({
            "id": s.get("sip_id") or "", "fund": s.get("fund") or s.get("tradingsymbol", ""),
            "status": status, "amount": amt, "frequency": s.get("frequency") or "monthly",
            "monthly": round(_monthly(amt, s.get("frequency")), 2) if status == "ACTIVE" else 0.0,
            "next": str(s.get("next_instalment") or "")[:10],
            "done": int(_f(s.get("completed_instalments"))),
            "instalment_day": s.get("instalment_day"),
        })
    sips = [x for x in sips if x["status"] == "ACTIVE"]
    sips.sort(key=lambda s: s["next"] or "9999")

    # ---- cash ----
    eq = margins.get("equity") or {}
    av = eq.get("available") or {}
    # `net` = cash + margin from PLEDGED holdings — it is trading margin, not
    # money: adding it to holdings would count the pledged shares twice.
    cash = {
        "cash": round(_f(av.get("live_balance") if av.get("live_balance") is not None else av.get("cash")), 2),
        "opening": round(_f(av.get("opening_balance")), 2),
        "collateral": round(_f(av.get("collateral")), 2),
        "margin": round(_f(eq.get("net")), 2),
        "used": round(_f((eq.get("utilised") or {}).get("debits")), 2),
        "commodity": round(_f((margins.get("commodity") or {}).get("net")), 2),
    }

    # ---- today's trading ----
    positions = []
    for p in (pos.get("net") or []):
        q = int(_f(p.get("quantity")))
        if q == 0 and abs(_f(p.get("pnl"))) < 0.005:
            continue
        positions.append({
            "symbol": p.get("tradingsymbol", ""), "exchange": p.get("exchange", ""),
            "product": p.get("product", ""), "qty": q, "avg": round(_f(p.get("average_price")), 2),
            "ltp": round(_f(p.get("last_price")), 2), "pnl": round(_f(p.get("pnl")), 2),
            "open": q != 0,
        })
    order_rows = [{
        "time": str(o.get("order_timestamp") or "")[11:16], "symbol": o.get("tradingsymbol", ""),
        "side": o.get("transaction_type", ""), "qty": int(_f(o.get("quantity"))),
        "filled": int(_f(o.get("filled_quantity"))),
        "price": round(_f(o.get("average_price")) or _f(o.get("price")), 2),
        "status": o.get("status", ""), "product": o.get("product", ""), "type": o.get("order_type", ""),
    } for o in orders]
    order_rows.sort(key=lambda o: o["time"], reverse=True)

    # ---- totals ----
    s_inv = sum(s["invested"] for s in stocks)
    s_val = sum(s["value"] for s in stocks)
    f_inv = sum(f["invested"] for f in funds)
    f_val = sum(f["value"] for f in funds)
    day = sum(s["day_change"] for s in stocks)
    total_val = s_val + f_val
    # MTF: Zerodha paid part of the price — that part is a loan, not your money
    mtf_loan = sum(max(s["mtf_value"] - s["mtf_margin"], 0) for s in stocks)
    for s in stocks:
        s["weight"] = round(s["value"] / total_val * 100, 2) if total_val else 0.0
    for f in funds:
        f["weight"] = round(f["value"] / total_val * 100, 2) if total_val else 0.0

    totals = {
        "invested": round(s_inv + f_inv, 2), "value": round(total_val, 2),
        "pnl": round(total_val - s_inv - f_inv, 2),
        "pnl_pct": round((total_val - s_inv - f_inv) / (s_inv + f_inv) * 100, 2) if (s_inv + f_inv) else 0.0,
        "stocks_invested": round(s_inv, 2), "stocks_value": round(s_val, 2),
        "mf_invested": round(f_inv, 2), "mf_value": round(f_val, 2),
        "mf_day_pnl": round(sum(f["day_change"] or 0 for f in funds), 2) if any(f["day_change"] is not None for f in funds) else None,
        "day_pnl": round(day, 2),
        "day_pct": round(day / (s_val - day) * 100, 2) if (s_val - day) else 0.0,
        "cash": cash["cash"], "margin": cash["margin"], "pledge_margin": cash["collateral"],
        "mtf_loan": round(mtf_loan, 2),
        "net_worth": round(total_val + max(cash["cash"], 0) - mtf_loan, 2),
        "monthly_sip": round(sum(s["monthly"] for s in sips), 2),
        "positions_pnl": round(sum(p["pnl"] for p in positions), 2),
        "count_stocks": len(stocks), "count_funds": len(funds),
    }

    # ---- where the money is ----
    def group(key):
        g = {}
        for s in stocks:
            g[s[key]] = g.get(s[key], 0) + s["value"]
        return sorted(({"name": k_, "value": round(v, 2),
                        "pct": round(v / s_val * 100, 2) if s_val else 0} for k_, v in g.items()),
                      key=lambda x: -x["value"])

    eq_val = sum(x["value"] for x in stocks if x["size"] != "ETF / Bonds")
    allocation = {
        "kind": [x for x in (
            {"name": "Shares", "value": round(eq_val, 2)},
            {"name": "ETFs & bonds", "value": round(s_val - eq_val, 2)},
            {"name": "Mutual funds", "value": round(f_val, 2)},
            {"name": "Cash", "value": round(max(cash["cash"], 0), 2)},
        ) if x["value"] > 0],
        "sector": group("sector"),
        "size": group("size"),
    }

    try:                       # holdings events (holdings_events.py) need to know what this member holds
        import holdings_events
        holdings_events.remember_holdings(uid, stocks)
    except Exception:
        pass
    hist = _history(uid)
    if total_val > 0:
        hist = _save_today(uid, s_inv + f_inv, total_val, s_val, f_val)

    return {
        "user": profile.get("user_name") or (kite.is_connected().get("user") if label == "Zerodha" else "") or "",
        "broker": label,
        "broker_id": profile.get("user_id") or "",
        "as_of": market_hours.stamp("%Y-%m-%d %H:%M"),
        "totals": totals, "stocks": stocks, "funds": funds, "sips": sips, "cash": cash,
        "positions": positions, "orders": order_rows[:40], "orders_count": len(order_rows),
        "allocation": allocation, "history": hist,
        # EXACTLY what Zerodha sent (owner, 12 Dec 2026: "first display all the
        # data from the Zerodha fetch exactly, then your analytics")
        "raw": {"holdings": _plain(raw), "mf_holdings": _plain(mf_raw), "sips": _plain(sips_raw),
                "margins": _plain(margins), "positions": _plain(pos.get("net") or []),
                # not from Zerodha: AMFI's latest official NAV per fund (by ISIN)
                "amfi_nav": {f["symbol"]: {"nav": f["nav"], "date": f["nav_date"], "prev": f["prev_nav"], "day": f["day_change"]} for f in funds if f["nav_source"] == "AMFI"}},
        "health": _health(stocks, funds, allocation, totals),
        "notes": notes,
    }


def _health(stocks, funds, allocation, totals) -> list[dict]:
    """Plain warnings (tone: warn | info | good). Trend-based ones come from trend()."""
    out = []
    tv = totals["value"]
    # ETFs, liquid funds and government bonds are not "one company" risk
    shares = [s for s in stocks if s["size"] != "ETF / Bonds"]
    big = [s for s in shares if s["weight"] > 15]
    if big:
        out.append({"tone": "warn", "title": "One stock is a big part of your money",
                    "text": ", ".join(f"{s['symbol']} {s['weight']:.0f}%" for s in big) +
                            " — more than 15% of your portfolio in one company."})
    for sec in allocation["sector"]:
        pct = sec["value"] / tv * 100 if tv else 0
        if pct > 30 and sec["name"] not in ("ETF / Funds", "Government bonds"):
            out.append({"tone": "warn", "title": "One sector is heavy",
                        "text": f"{sec['name']} is {pct:.0f}% of your portfolio (more than 30%)."})
    losers = [s for s in shares if s["pnl_pct"] <= -20]
    if losers:
        out.append({"tone": "warn", "title": "Stocks 20% or more below your buy price",
                    "text": ", ".join(f"{s['symbol']} {s['pnl_pct']:.0f}%" for s in sorted(losers, key=lambda x: x["pnl_pct"]))})
    pledged = [s for s in stocks if s["pledged"] > 0]
    if pledged:
        out.append({"tone": "info", "title": "Pledged shares",
                    "text": ", ".join(f"{s['symbol']} {s['pledged']}" for s in pledged) + " are pledged as margin."})
    mtf = [s for s in stocks if s["mtf_qty"] > 0]
    if mtf:
        out.append({"tone": "warn", "title": "Bought with borrowed money (MTF)",
                    "text": ", ".join(f"{s['symbol']} {s['mtf_qty']}" for s in mtf) +
                            f" — about ₹{totals['mtf_loan']:,.0f} is Zerodha's funding, which carries daily interest."})
    t1 = [s for s in stocks if s["t1_qty"] > 0]
    if t1:
        out.append({"tone": "info", "title": "Shares not yet delivered (T1)",
                    "text": ", ".join(f"{s['symbol']} {s['t1_qty']}" for s in t1)})
    tiny = [s for s in shares if tv and s["weight"] < 1]
    if len(tiny) >= 5:
        out.append({"tone": "info", "title": "Many very small holdings",
                    "text": f"{len(tiny)} stocks are each less than 1% of your portfolio — they barely move your total."})
    if shares:
        top5 = sum(sorted((s["weight"] for s in shares), reverse=True)[:5])
        out.append({"tone": "info", "title": "Top 5 shares",
                    "text": f"Your {min(5, len(shares))} largest company shares are {top5:.0f}% of your portfolio."})
    etf = [s for s in stocks if s["size"] == "ETF / Bonds"]
    if etf:
        ev = sum(s["value"] for s in etf)
        out.append({"tone": "info", "title": "ETFs and bonds",
                    "text": ", ".join(s["symbol"] for s in etf) + f" — {ev / tv * 100:.0f}% of your portfolio (not counted as company risk)."})
    if not big and not losers and shares:
        out.append({"tone": "good", "title": "No single stock is too big",
                    "text": "Every company share is 15% or less of your portfolio."})
    return out


# ═════════════════════ one year of prices (cached) ═════════════════════
_candles: dict = {}          # token -> (date_iso, [(date_iso, close, high, low)])
_c_lock = threading.Lock()


def _year(token) -> list:
    today = market_hours.today_ist().isoformat()
    with _c_lock:
        hit = _candles.get(token)
        if hit and hit[0] == today:
            return hit[1]
    rows = kite_history.fetch_days(token, 380, "day", throttle=0.34)
    out = [(str(c["date"])[:10], _f(c["close"]), _f(c["high"]), _f(c["low"])) for c in rows]
    with _c_lock:
        _candles[token] = (today, out)
    return out


def trend() -> dict:
    k, err, label = dhan_client.account()
    if err:
        return {"error": err}
    raw = _safe(k.holdings, None)
    if raw is None:
        return {"error": f"{label} did not return your holdings just now."}
    def _shares(h):
        return (_f(h.get("quantity")) + _f(h.get("t1_quantity")) + _f(h.get("collateral_quantity"))
                + _f((h.get("mtf") or {}).get("quantity")))
    held = [h for h in raw if _shares(h) > 0 and h.get("instrument_token")]

    per, missing, series, full = {}, [], {}, set()
    for h in held:
        sym, tok = h["tradingsymbol"], h["instrument_token"]
        qty = _shares(h)
        try:
            rows = _year(tok)
        except Exception:
            rows = []
        if len(rows) < 30:
            missing.append(sym)
            continue
        closes = [r[1] for r in rows]
        last = _f(h.get("last_price")) or closes[-1]
        yr = rows[-252:]
        hi, lo = max(r[2] for r in yr), min(r[3] for r in yr)
        dma = sum(closes[-200:]) / len(closes[-200:]) if len(closes) >= 200 else None
        per[sym] = {
            "high52": round(hi, 2), "low52": round(lo, 2),
            "from_high": round((last - hi) / hi * 100, 2) if hi else None,
            "from_low": round((last - lo) / lo * 100, 2) if lo else None,
            "dma200": round(dma, 2) if dma else None,
            "above200": (last > dma) if dma else None,
            "ret1y": round((last - yr[0][1]) / yr[0][1] * 100, 2) if yr and yr[0][1] else None,
        }
        if len(yr) >= 240:          # a full year — newer listings stay out of the 1-year line
            full.add(sym)
            for d, c, _, _ in yr:
                series.setdefault(d, {})[sym] = c * qty

    # the Nifty line on the same days
    nifty = {}
    try:
        nifty = {r[0]: r[1] for r in _year(NIFTY_TOKEN)[-252:]}
    except Exception:
        pass
    syms = full
    days = sorted(d for d, v in series.items() if syms and set(v) >= syms)
    back = []
    if days:
        base_v = sum(series[days[0]].values())
        base_n = nifty.get(days[0])
        step = max(1, len(days) // 120)     # ~120 points is plenty for a chart
        pick = days[::step] + ([days[-1]] if days[-1] not in days[::step] else [])
        for d in pick:
            v = sum(series[d].values())
            n = nifty.get(d)
            back.append({"date": d, "value": round(v, 2),
                         "mine": round(v / base_v * 100, 2) if base_v else None,
                         "nifty": round(n / base_n * 100, 2) if (n and base_n) else None})

    health = []
    below = [s for s, p in per.items() if p["above200"] is False]
    if below:
        health.append({"tone": "warn", "title": "Below the 200-day average",
                       "text": ", ".join(sorted(below)) + " — the long-term trend is weak in these."})
    near_hi = [s for s, p in per.items() if p["from_high"] is not None and p["from_high"] > -3]
    if near_hi:
        health.append({"tone": "good", "title": "Near the 52-week high",
                       "text": ", ".join(sorted(near_hi)) + " — within 3% of their best price of the year."})
    deep = [s for s, p in per.items() if p["from_high"] is not None and p["from_high"] <= -30]
    if deep:
        health.append({"tone": "warn", "title": "30% or more below the 52-week high",
                       "text": ", ".join(sorted(deep))})

    mine_1y = back[-1]["mine"] - 100 if back and back[-1]["mine"] else None
    nifty_1y = back[-1]["nifty"] - 100 if back and back[-1]["nifty"] else None
    return {"per": per, "backtest": back, "missing": missing,
            "short_history": sorted(set(per) - full), "health": health,
            "mine_1y": round(mine_1y, 2) if mine_1y is not None else None,
            "nifty_1y": round(nifty_1y, 2) if nifty_1y is not None else None,
            "from": back[0]["date"] if back else "", "as_of": market_hours.stamp("%Y-%m-%d %H:%M")}
