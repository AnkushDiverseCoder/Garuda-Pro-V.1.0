"""momentum_check.py — the momentum check beside an intraday option report (owner, 17 Dec 2026).

INFORMATION ONLY. It never changes the scan, the prompt, the report, its PDF or
the evening result check. Team members who follow the momentum lines compare it
with the report by hand: same direction → go ahead, not matching → wait.

  1 hour  = the trend,  5 minutes = the entry (the owner trades 5-min).
  Lines   = RSI 9 (black), EMA 3 of it (green), WMA 21 of it (red) — hm_calc.hm().
  Only candles that had CLOSED by the scan time are used, so an old report from
  Scan History shows the momentum as it was when that scan ran.

  RSI > EMA > WMA : buying  — "confirmed" when the WMA is above 50, else "started"
  RSI < EMA < WMA : selling — "confirmed" when the WMA is below 50, else "started"
  neither order   : "resting above 50" (RSI and EMA above 50), "resting below 50"
                    (both below), else "mixed".

GET /api/pro/momentum?id=<scan history id>. The answer for a scan never changes,
so it is kept in memory once worked out.
"""

import datetime

import history
import hm_calc as hc
import kite_client as kc
import option_data
from ctx import set_current_user

_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
_CACHE: dict = {}
FRAMES = (("hour", "60minute", 60, 45), ("5min", "5minute", 5, 7))   # key, kite interval, minutes, days back
BULL = ("CALL BUY", "PUT SELL", "BULL")
BEAR = ("PUT BUY", "CALL SELL", "BEAR")


def _state(r, g, b) -> dict:
    if None in (r, g, b):
        return {"state": "none", "side": 0}
    if r > g > b:
        return {"state": "buy_confirmed" if b > 50 else "buy_started", "side": 1}
    if r < g < b:
        return {"state": "sell_confirmed" if b < 50 else "sell_started", "side": -1}
    if r > 50 and g > 50:
        return {"state": "rest_above", "side": 0}
    if r < 50 and g < 50:
        return {"state": "rest_below", "side": 0}
    return {"state": "mixed", "side": 0}


def _frame(k, token, scan_dt, interval, mins, days) -> dict:
    start = (scan_dt - datetime.timedelta(days=days)).replace(tzinfo=None)
    rows = k.historical_data(token, start, scan_dt.replace(tzinfo=None), interval) or []
    closed = []
    for c in rows:
        d = c["date"]
        if d.tzinfo is None:
            d = d.replace(tzinfo=_IST)
        d = d.astimezone(_IST)
        end = min(d + datetime.timedelta(minutes=mins), d.replace(hour=15, minute=30))
        if end <= scan_dt:
            closed.append((d, c["close"]))
    if len(closed) < 40:
        return {"state": "none", "side": 0}
    r, g, b = hc.hm([c for _, c in closed])
    out = _state(r[-1], g[-1], b[-1])
    return {**out, "rsi": round(r[-1], 1), "ema": round(g[-1], 1), "wma": round(b[-1], 1),
            "candle": closed[-1][0].strftime("%d %b %H:%M")}


def check(item_id: str, uid: str) -> dict:
    if item_id in _CACHE:
        return _CACHE[item_id]
    rec = history.get(item_id)
    if not rec:
        return {"status": "missing", "note": "That report is no longer saved."}
    m = rec.get("meta") or {}
    card = m.get("card") or {}
    decision = (card.get("decision") or m.get("decision") or "").upper()
    try:
        scan_dt = datetime.datetime.fromisoformat(rec["created_at"])
        scan_dt = (scan_dt if scan_dt.tzinfo else scan_dt.replace(tzinfo=_IST)).astimezone(_IST)
        info = option_data.resolve(m.get("target") or "", rec.get("subject") or rec.get("title") or "")
    except Exception:
        return {"status": "none", "note": "This report has no scan time or instrument to check."}

    k = None
    for w in dict.fromkeys((uid, "admin")):
        set_current_user(w)
        if kc.is_connected(uid=w).get("connected"):
            k = kc.get_kite(w)
            break
    if k is None:
        return {"status": "offline", "note": "Connect Zerodha to see the momentum check."}
    try:
        token = (k.ltp([info["spot"]]).get(info["spot"]) or {}).get("instrument_token")
        frames = {key: _frame(k, token, scan_dt, iv, mins, days) for key, iv, mins, days in FRAMES}
    except Exception as e:
        return {"status": "error", "note": f"Zerodha price history not available ({str(e)[:80]})."}
    if all(f["state"] == "none" for f in frames.values()):
        return {"status": "none", "note": "Zerodha has no 5-minute prices for this date (it keeps about 60 days)."}

    want = 1 if any(x in decision for x in BULL) else -1 if any(x in decision for x in BEAR) else 0
    h, f = frames["hour"]["side"], frames["5min"]["side"]
    if not want:
        match = "none"
    elif h == want and f == want:
        match = "same"
    elif h == -want or f == -want:
        match = "against"
    else:
        match = "partly"
    out = {"status": "ok", "at": scan_dt.strftime("%d %b %Y %H:%M"), "decision": decision,
           "want": want, "match": match, **frames}
    _CACHE[item_id] = out
    return out
