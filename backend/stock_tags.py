"""stock_tags.py — My Analysis, Part 1 small additions (owner, 18 Dec 2026).

Information tags shown beside each Part 1 stock. NOT part of the 6 checks or the
grade, and separate from quality_list.py so it can be removed on its own.

  * F&O + lot size        NSE fo_mktlots.csv (via results_cal._fno)
  * F&O ban today         NSE fo_secban.csv — no NEW F&O positions in the stock today
  * next results date     NSE board-meeting calendar, the next 100 days
                          (companies announce the date only ~1-2 weeks ahead)
  * average daily trade   TradingView: 90-day average volume x price, in Rs crore
  * "Best liquidity · Covered-call ready" badge:
                          F&O listed AND average daily trade >= LIQUID_CR
                          (busy stocks whose monthly options normally have buyers
                          and sellers near the price). Live option open interest
                          is NOT checked here (that needs Zerodha).
All free, public, no login. Cached in memory; whole team shares one copy.
"""
import csv
import datetime as dt
import io
import threading
import time

import requests

import market_hours as mh
import nse_client as nse
import results_cal
import stock_universe

LIQUID_CR = 200            # Rs crore of shares traded on an average day
_BAN = "https://nsearchives.nseindia.com/content/fo/fo_secban.csv"
_EV = "https://www.nseindia.com/api/event-calendar?index=equities&from_date={a}&to_date={b}"
_TV = "https://scanner.tradingview.com/india/scan"

_mem: dict = {}
_lock = threading.Lock()


def _memo(key, ttl, fn):
    hit = _mem.get(key)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    try:
        val = fn()
    except Exception:
        val = None
    if val is not None:
        _mem[key] = (time.time(), val)
        return val
    return hit[1] if hit else None       # keep the last good copy if a source fails


def _ban() -> list:
    def load():
        st, txt = nse.fetch_text(_BAN)
        if st != 200:
            return None
        out = []
        for row in list(csv.reader(io.StringIO(txt)))[1:]:
            if len(row) >= 2 and row[1].strip():
                out.append(row[1].strip().upper())
        return out
    return _memo(f"ban-{mh.today_ist()}", 1800, load) or []


def _results() -> dict:
    """symbol -> next results date (ISO), from today on."""
    today = mh.today_ist()

    def load():
        a, b = today.strftime("%d-%m-%Y"), (today + dt.timedelta(days=100)).strftime("%d-%m-%Y")
        data = nse._fetch(_EV.format(a=a, b=b))
        if not isinstance(data, list):
            return None
        out = {}
        for e in data:
            if not results_cal._is_result(e):
                continue
            d = results_cal._d(e.get("date"))
            sym = (e.get("symbol") or "").strip().upper()
            if d and sym and d >= today and (sym not in out or d.isoformat() < out[sym]):
                out[sym] = d.isoformat()
        return out
    return _memo(f"res-{today}", 3 * 3600, load) or {}


def _turnover(symbols: list) -> dict:
    """symbol -> average daily traded value (Rs crore, last 90 days)."""
    def load():
        tvname = {s.replace("-", "_"): s for s in symbols}
        body = {"filter": [{"left": "exchange", "operation": "equal", "right": "NSE"},
                           {"left": "name", "operation": "in_range", "right": list(tvname)}],
                "markets": ["india"], "columns": ["name", "close", "average_volume_90d_calc"],
                "range": [0, len(symbols) + 50]}
        r = requests.post(_TV, json=body, timeout=30,
                          headers={"User-Agent": "Mozilla/5.0", "Content-Type": "application/json"})
        r.raise_for_status()
        out = {}
        for row in r.json().get("data") or []:
            name, close, vol = (row.get("d") or [None, None, None])[:3]
            sym = tvname.get(str(name or "").upper())
            if sym and close and vol and sym not in out:
                out[sym] = round(close * vol / 1e7, 1)
        return out or None
    return _memo(f"turn-{mh.today_ist()}", 12 * 3600, load) or {}


def lots_ahead() -> dict:
    """symbol -> {"now": lot this month, "next": lot of the next month, "next_month": "JAN-27"}.
    NSE revises lot sizes; a covered call sold for next month uses next month's lot
    (owner, 18 Dec 2026: ITC 1,725 in Dec-26 → 1,975 from Jan-27)."""
    def load():
        st, txt = nse.fetch_text(results_cal._LOTS)
        if st != 200:
            return None
        rows = list(csv.reader(io.StringIO(txt)))
        if not rows:
            return None
        months = [h.strip() for h in rows[0][2:]]
        out = {}
        for row in rows[1:]:
            if len(row) < 4:
                continue
            vals = []
            for m, v in zip(months, row[2:]):
                try:
                    vals.append((m, int(float(v.strip()))))
                except ValueError:
                    pass
            if vals:
                nxt = vals[1] if len(vals) > 1 else vals[0]
                out[row[1].strip().upper()] = {"now": vals[0][1], "now_month": vals[0][0], "next": nxt[1], "next_month": nxt[0]}
        return out or None
    return _memo("lots-ahead", 6 * 3600, load) or {}


def _quarter_due(today: dt.date) -> str:
    """Plain line on when the coming results are due (SEBI: 45 days after a
    quarter ends; the March quarter / full year: 60 days)."""
    ends = [dt.date(today.year - 1, 12, 31)] + [dt.date(today.year, m, d) for m, d in ((3, 31), (6, 30), (9, 30), (12, 31))]
    last = max(e for e in ends if e < today)
    due = last + dt.timedelta(days=60 if last.month == 3 else 45)
    if due < today:                       # that season is over → the next quarter
        nxt = min(e for e in ends + [dt.date(today.year + 1, 3, 31)] if e >= today)
        last, due = nxt, nxt + dt.timedelta(days=60 if nxt.month == 3 else 45)
    return f"Results for the quarter ended {last.strftime('%d %b %Y')} are due by {due.strftime('%d %b %Y')}."


def get() -> dict:
    with _lock:
        stocks = stock_universe.nifty500() or []
        syms = [s["symbol"] for s in stocks]
        lots, ban, res = results_cal._fno(), set(_ban()), _results()
        ahead = lots_ahead()
        turn = _turnover(syms) if syms else {}
    tags = {}
    for s in syms:
        lot = lots.get(s)
        fno = s in lots
        t = turn.get(s)
        la = ahead.get(s) or {}
        tags[s] = {"fno": fno, "lot": lot, "ban": s in ban, "results": res.get(s),
                   "lot_next": la.get("next") if la.get("next") != lot else None, "lot_next_month": la.get("next_month"),
                   "turnover_cr": t, "liquid": bool(fno and t is not None and t >= LIQUID_CR)}
    return {"tags": tags, "as_of": mh.stamp("%d %b %Y %H:%M"), "liquid_cr": LIQUID_CR,
            "ban_list": sorted(ban), "results_note": _quarter_due(mh.today_ist()),
            "sources": {"fno": bool(lots), "ban": True, "results": bool(res), "turnover": bool(turn)}}
