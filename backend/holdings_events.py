"""
holdings_events.py — news on the shares a member holds (owner, 14 Dec 2026).
Once a day after the close, for the shares a member HOLDS (taken from their own
My Zerodha / My Dhan page the last time it was opened): fell 5% or more today,
near the 52-week low, crossed the 200-day average, results in the next 3 days.
Goes to the bell list and the phone (alert kind "holding").
"""

import json
import threading
from pathlib import Path

import alerts
import config
import daily_candles as dc
import kite_client as kite
import market_hours as mh
import secure_store as ss

_HOLD = Path(config.data_path("holdings_seen.json"))
_LOCK = threading.Lock()


def _read(p: Path) -> dict:
    try:
        return json.loads(p.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def _quotes(syms: list) -> dict:
    keys = [f"NSE:{s}" for s in syms]
    out = {}
    try:
        k = kite.get_kite("admin")
        for i in range(0, len(keys), 200):
            out.update(k.quote(keys[i:i + 200]) or {})
    except Exception:
        pass
    return {k.split(":", 1)[1]: v for k, v in out.items()}


def remember_holdings(uid: str, stocks: list) -> None:
    """Called when a member opens My Zerodha / My Dhan: which shares they hold."""
    try:
        with _LOCK:
            d = _read(_HOLD)
            d[uid] = {"date": mh.today_ist().isoformat(),
                      "stocks": {s["symbol"]: s.get("qty", 0) for s in stocks if s.get("symbol")}}
            ss.write_text_atomic(_HOLD, json.dumps(d, indent=1))
    except Exception:
        pass


def check() -> int:
    """Once a day after the close, for every member's held shares."""
    import datetime
    d = _read(_HOLD)
    today = mh.today_ist()
    keep = (today - datetime.timedelta(days=10)).isoformat()
    owners = {uid: v["stocks"] for uid, v in d.items() if v.get("date", "") >= keep and v.get("stocks")}
    if not owners:
        return 0
    syms = sorted({s for st in owners.values() for s in st})
    q = _quotes(syms)
    results = {}
    try:
        import results_cal
        for e in (results_cal.calendar(7).get("events") or []):
            if e.get("is_result") and e["date"] <= (today + datetime.timedelta(days=3)).isoformat():
                results.setdefault(e["symbol"], e)
    except Exception:
        pass
    made = 0
    for uid, st in owners.items():
        for sym, qty in st.items():
            x = q.get(sym) or {}
            ltp, prev = x.get("last_price"), (x.get("ohlc") or {}).get("close")
            say = []
            if ltp and prev and (prev - ltp) / prev >= 0.05:
                say.append(("fall", f"📉 {sym} (you hold {qty:g}) fell {(prev - ltp) / prev * 100:.1f}% today", f"Now ₹{ltp:,.2f}"))
            try:
                lv = dc.levels(sym) if ltp else {}
            except Exception:
                lv = {}
            if ltp and lv.get("low52") and ltp <= lv["low52"] * 1.03:
                say.append(("low52", f"⚠️ {sym} (you hold {qty:g}) is near its 52-week low", f"Low ₹{lv['low52']:,.2f} · now ₹{ltp:,.2f} — check the reason before averaging"))
            if ltp and lv.get("dma200") and lv.get("prev_close") and lv.get("prev_dma200"):
                was, now_ = lv["prev_close"] > lv["prev_dma200"], ltp > lv["dma200"]
                if now_ and not was:
                    say.append(("up200", f"📈 {sym} crossed above its 200-day average", f"₹{lv['dma200']:,.2f} — the trend may be turning up"))
                elif was and not now_:
                    say.append(("dn200", f"📉 {sym} fell below its 200-day average", f"₹{lv['dma200']:,.2f} — the trend is weakening"))
            if sym in results:
                e = results[sym]
                say.append(("res", f"📅 Results of {sym} (you hold {qty:g}) — {e.get('when', e['date'])}", "Prices can move sharply that day"))
            for kind, title, text in say:
                if alerts.add(uid, "holding", title, text, "/app/zerodha", key=f"hold:{sym}:{kind}:{today}"):
                    made += 1
    return made
