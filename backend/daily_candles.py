"""
daily_candles.py — one year of daily candles per NSE stock, read once a day
from the team's Zerodha data and kept in memory. Used by the swing scan, the
watchlist (200-day average, 52-week low) and holdings events.
"""

import threading

import kite_client as kite
import kite_history
import market_hours as mh

_CACHE: dict = {}          # symbol -> (date, candles)
_LOCK = threading.Lock()


def candles(symbol: str, days: int = 400) -> list[dict]:
    sym = (symbol or "").upper().strip()
    today = mh.today_ist().isoformat()
    hit = _CACHE.get(sym)
    if hit and hit[0] == today:
        return hit[1]
    tok = kite.get_token(sym)
    if not tok:
        return []
    with _LOCK:                                  # one Kite call at a time (rate limit)
        rows = kite_history.fetch_days(tok, days, "day", throttle=0.34)
    _CACHE[sym] = (today, rows)
    return rows


def ema(vals: list, n: int) -> list:
    if not vals:
        return []
    k, out = 2 / (n + 1), [vals[0]]
    for v in vals[1:]:
        out.append(v * k + out[-1] * (1 - k))
    return out


def rsi(closes: list, n: int = 14) -> float | None:
    if len(closes) <= n:
        return None
    gains = losses = 0.0
    for i in range(1, n + 1):
        d = closes[i] - closes[i - 1]
        gains += max(d, 0); losses += max(-d, 0)
    ag, al = gains / n, losses / n
    for i in range(n + 1, len(closes)):
        d = closes[i] - closes[i - 1]
        ag = (ag * (n - 1) + max(d, 0)) / n
        al = (al * (n - 1) + max(-d, 0)) / n
    return 100.0 if al == 0 else 100 - 100 / (1 + ag / al)


def atr(rows: list, n: int = 14) -> float | None:
    if len(rows) <= n:
        return None
    trs = [max(r["high"] - r["low"], abs(r["high"] - p["close"]), abs(r["low"] - p["close"])) for p, r in zip(rows, rows[1:])]
    a = sum(trs[:n]) / n
    for t in trs[n:]:
        a = (a * (n - 1) + t) / n
    return a


def levels(symbol: str) -> dict:
    """52-week high / low and the 200-day average for one stock (or {})."""
    rows = candles(symbol)
    if len(rows) < 30:
        return {}
    yr = rows[-252:]
    closes = [r["close"] for r in rows]
    dma = sum(closes[-200:]) / 200 if len(closes) >= 200 else None
    prev_dma = sum(closes[-201:-1]) / 200 if len(closes) >= 201 else None
    return {"high52": max(r["high"] for r in yr), "low52": min(r["low"] for r in yr),
            "dma200": dma, "prev_dma200": prev_dma, "prev_close": closes[-2] if len(closes) > 1 else None,
            "last_date": str(rows[-1]["date"])[:10]}
