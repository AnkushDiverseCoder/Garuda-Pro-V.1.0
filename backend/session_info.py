"""
session_info.py — the extra facts on the Dashboard's Market Session card.

  calendar       is today a trading day, the next trading day, the next NSE holiday
                 (from market_hours.NSE_HOLIDAYS — no Kite needed)
  nifty          today's NIFTY 50 open / high / low / previous close / gap at the open
                 (live quote, only once today's session has started)
  opening_range  high / low of the first 15-minute candle (9:15–9:30) and where
                 NIFTY is now: above, below or inside it
  expiry         the next NIFTY option expiry and the days left
  last_session   when the market is closed: the last finished day's O/H/L/C and change

Nothing is invented: a figure that cannot be read comes back as None and the
card shows "—".
"""

import datetime
import time

import kite_client as kc
import kite_history
import market_hours as mh
import nifty_options as no

_NIFTY = "NIFTY 50"
_NIFTY_TOKEN = 256265          # Kite's token for NIFTY 50, used if the lookup fails
_cache: dict = {}


def _cached(key, secs, fn):
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < secs:
        return hit[1]
    val = fn()
    _cache[key] = (time.time(), val)
    return val


def _token():
    try:
        return kc.get_token(_NIFTY) or _NIFTY_TOKEN
    except Exception:
        return _NIFTY_TOKEN


def _trading_day(d: datetime.date) -> bool:
    return d.weekday() < 5 and not mh.nse_holiday(d)


def _calendar(today: datetime.date) -> dict:
    """Today / next trading day / next holiday from the NSE holiday list."""
    known = mh.holidays_known(today.year)
    nxt, d = None, today
    for _ in range(15):
        d += datetime.timedelta(days=1)
        if d.weekday() < 5 and not mh.holidays_known(d.year):
            nxt = {"date": d.isoformat(), "sure": False}   # that year's list is not in yet
            break
        if _trading_day(d):
            nxt = {"date": d.isoformat(), "sure": True}
            break
    holiday = None
    for year in (today.year, today.year + 1):
        for ds, name in sorted(mh.NSE_HOLIDAYS.get(year, {}).items()):
            hd = datetime.date.fromisoformat(ds)
            if hd > today:
                holiday = {"date": ds, "name": name, "days": (hd - today).days}
                break
        if holiday:
            break
    missing = None if mh.holidays_known(today.year + 1) else today.year + 1
    return {"today": today.isoformat(), "trading_today": _trading_day(today) if known else today.weekday() < 5,
            "holiday_today": mh.nse_holiday(today), "next_trading": nxt,
            "next_holiday": holiday, "list_missing_for": missing}


def _expiry():
    def read():
        exps = no._expiries()
        if not exps:
            return None
        e, dte = exps[0]
        return {"date": e.isoformat(), "days": dte}
    return _cached("expiry", 3600, read)


def _last_session(today: datetime.date):
    """The last FINISHED trading day from daily candles (today only once it is final)."""
    def read():
        rows = kite_history.fetch_days(_token(), 12, "day", throttle=0)
        rows = [r for r in rows if r.get("close")]
        if rows and mh.to_ist(rows[-1]["date"]).date() >= today and not mh.daily_candle_final():
            rows = rows[:-1]
        if len(rows) < 2:
            return None
        c, p = rows[-1], rows[-2]
        ch = c["close"] - p["close"]
        return {"date": mh.to_ist(c["date"]).date().isoformat(), "open": c["open"], "high": c["high"],
                "low": c["low"], "close": c["close"], "prev_close": p["close"],
                "ch": round(ch, 2), "pct": round(ch / p["close"] * 100, 2)}
    return _cached(f"last:{today}:{mh.daily_candle_final()}", 600, read)


def _opening_range(today: datetime.date):
    """First 15-minute candle of today (final once it is 9:30)."""
    def read():
        rows = kite_history.fetch(_token(), today, today + datetime.timedelta(days=1), "15minute", throttle=0)
        for r in rows:
            t = mh.to_ist(r["date"])
            if t.date() == today and t.hour == 9 and t.minute == 15:
                return {"high": r["high"], "low": r["low"]}
        return None
    hit = _cache.get(f"or:{today}")
    if hit and hit[1]:
        return hit[1]
    return _cached(f"or:{today}", 60, read)


def info() -> dict:
    now = mh.now_ist()
    today, m = now.date(), mh.minutes(now)
    out = {"as_of": mh.stamp(), "calendar": _calendar(today), "nifty": None, "opening_range": None,
           "expiry": None, "last_session": None, "connected": False, "errors": []}
    if not kc.is_connected().get("connected"):
        return out
    out["connected"] = True
    session_started = out["calendar"]["trading_today"] and m >= 9 * 60 + 15

    try:
        out["expiry"] = _expiry()
    except Exception as e:
        out["errors"].append(f"expiry: {e}")

    if session_started:
        try:
            d = (kc.get_kite().quote([f"NSE:{_NIFTY}"]).get(f"NSE:{_NIFTY}") or {})
            o = d.get("ohlc") or {}
            ltp, prev = d.get("last_price"), o.get("close")
            if ltp and prev:
                gap = (o.get("open") or 0) - prev if o.get("open") else None
                out["nifty"] = {"ltp": ltp, "open": o.get("open"), "high": o.get("high"), "low": o.get("low"),
                                "prev_close": prev, "ch": round(ltp - prev, 2), "pct": round((ltp - prev) / prev * 100, 2),
                                "gap": round(gap, 2) if gap is not None else None,
                                "gap_pct": round(gap / prev * 100, 2) if gap is not None else None}
        except Exception as e:
            out["errors"].append(f"nifty: {e}")
        n = out["nifty"]
        if m >= 9 * 60 + 30:
            try:
                r = _opening_range(today)
                if r and n:
                    r["status"] = "above" if n["ltp"] > r["high"] else "below" if n["ltp"] < r["low"] else "inside"
                out["opening_range"] = r
            except Exception as e:
                out["errors"].append(f"opening range: {e}")
        elif n:
            out["opening_range"] = {"forming": True, "high": n["high"], "low": n["low"]}

    if not session_started or mh.daily_candle_final():
        try:
            out["last_session"] = _last_session(today)
        except Exception as e:
            out["errors"].append(f"last session: {e}")
    return out
