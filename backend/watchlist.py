"""
watchlist.py — My Watchlist + price alerts (owner, 14 Dec 2026).

Each member keeps their own list of NSE stocks, each with one alert rule:
  below   price at or below ₹X           ("tell me at ₹420")
  above   price at or above ₹X
  dma200  price within 1% of its 200-day average
  low52   price within 3% of its 52-week low
  fall    falls X% or more in a day
  none    just watch, no alert
Checked every 5 minutes in market hours on the team's Zerodha data. When a rule
is met: one alert to the bell + phone, and the rule pauses ("Alert sent") until
the member switches it on again.

Holdings events (same file, once a day after the close) — for the shares a
member HOLDS (taken from their own My Zerodha / My Dhan page the last time it
was opened): fell 5% or more today, near the 52-week low, crossed the 200-day
average, results in the next 3 days.
"""

import json
import re
import threading
from pathlib import Path

import alerts
import config
import daily_candles as dc
import kite_client as kite
import market_hours as mh
import secure_store as ss

_FILE = Path(config.data_path("watchlist.json"))
_HOLD = Path(config.data_path("holdings_seen.json"))
_LOCK = threading.Lock()
RULES = {"below": "Price at or below", "above": "Price at or above", "dma200": "Near its 200-day average",
         "low52": "Near its 52-week low", "fall": "Falls in a day by (%)", "none": "Just watch"}
MAX_ROWS = 60


def _read(p: Path) -> dict:
    try:
        return json.loads(p.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def _rows(uid: str) -> list:
    return _read(_FILE).get(uid, [])


def _save_rows(uid: str, rows: list) -> None:
    d = _read(_FILE)
    d[uid] = rows[:MAX_ROWS]
    ss.write_text_atomic(_FILE, json.dumps(d, indent=1))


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


def view(uid: str) -> dict:
    rows = _rows(uid)
    q = _quotes([r["symbol"] for r in rows]) if rows else {}
    out = []
    for r in rows:
        d = q.get(r["symbol"]) or {}
        ltp, prev = d.get("last_price"), (d.get("ohlc") or {}).get("close")
        lv = {}
        if r["rule"] in ("dma200", "low52"):
            try:
                lv = dc.levels(r["symbol"])
            except Exception:
                lv = {}
        level = r.get("value") if r["rule"] in ("below", "above") else lv.get("dma200") if r["rule"] == "dma200" else lv.get("low52") if r["rule"] == "low52" else None
        out.append({**r, "ltp": ltp, "change_pct": round((ltp - prev) / prev * 100, 2) if ltp and prev else None,
                    "level": round(level, 2) if level else None,
                    "away_pct": round((ltp - level) / level * 100, 2) if ltp and level else None})
    return {"rows": out, "rules": [{"id": k, "label": v} for k, v in RULES.items()], "live": bool(q)}


def save(uid: str, row: dict) -> dict:
    sym = re.sub(r"[^A-Z0-9&\-]", "", str(row.get("symbol") or "").upper())[:30]
    if not sym:
        return {"error": "Type a stock symbol, e.g. ITC."}
    if not kite.get_token(sym):
        return {"error": f"{sym} was not found on NSE — check the symbol."}
    rule = row.get("rule") if row.get("rule") in RULES else "none"
    try:
        value = float(row.get("value")) if row.get("value") not in (None, "") else None
    except (TypeError, ValueError):
        value = None
    if rule in ("below", "above", "fall") and not value:
        return {"error": "Enter the price (or % for a fall) for this alert."}
    with _LOCK:
        rows = _rows(uid)
        rid = str(row.get("id") or "") or f"w{int(mh.now_ist().timestamp())}{len(rows)}"
        new = {"id": rid, "symbol": sym, "rule": rule, "value": value, "note": str(row.get("note") or "")[:120],
               "armed": rule != "none", "hit_at": "", "added": mh.today_ist().isoformat()}
        rows = [new if r["id"] == rid else r for r in rows] if any(r["id"] == rid for r in rows) else [new] + rows
        if len(rows) > MAX_ROWS:
            return {"error": f"Up to {MAX_ROWS} stocks in one watchlist."}
        _save_rows(uid, rows)
    return view(uid)


def remove(uid: str, rid: str) -> dict:
    with _LOCK:
        _save_rows(uid, [r for r in _rows(uid) if r["id"] != rid])
    return view(uid)


def rearm(uid: str, rid: str) -> dict:
    with _LOCK:
        _save_rows(uid, [{**r, "armed": r["rule"] != "none", "hit_at": ""} if r["id"] == rid else r for r in _rows(uid)])
    return view(uid)


def check() -> int:
    """Every 5 minutes in market hours: test every armed rule of every member."""
    d = _read(_FILE)
    armed = [(uid, r) for uid, rows in d.items() for r in rows if r.get("armed")]
    if not armed:
        return 0
    q = _quotes(sorted({r["symbol"] for _, r in armed}))
    made, hit = 0, set()
    for uid, r in armed:
        x = q.get(r["symbol"]) or {}
        ltp, prev = x.get("last_price"), (x.get("ohlc") or {}).get("close")
        if not ltp:
            continue
        msg = ""
        if r["rule"] == "below" and ltp <= r["value"]:
            msg = f"reached ₹{ltp:,.2f} — your level ₹{r['value']:,.2f}"
        elif r["rule"] == "above" and ltp >= r["value"]:
            msg = f"crossed ₹{r['value']:,.2f} — now ₹{ltp:,.2f}"
        elif r["rule"] == "fall" and prev and (prev - ltp) / prev * 100 >= r["value"]:
            msg = f"fell {(prev - ltp) / prev * 100:.1f}% today — now ₹{ltp:,.2f}"
        elif r["rule"] in ("dma200", "low52"):
            try:
                lv = dc.levels(r["symbol"])
            except Exception:
                lv = {}
            if r["rule"] == "dma200" and lv.get("dma200") and abs(ltp - lv["dma200"]) / lv["dma200"] <= 0.01:
                msg = f"is at its 200-day average ₹{lv['dma200']:,.2f} — now ₹{ltp:,.2f}"
            if r["rule"] == "low52" and lv.get("low52") and ltp <= lv["low52"] * 1.03:
                msg = f"is near its 52-week low ₹{lv['low52']:,.2f} — now ₹{ltp:,.2f}"
        if msg and alerts.add(uid, "price", f"🎯 {r['symbol']} {msg}", r.get("note") or "From your watchlist",
                              "/app/watchlist", key=f"price:{r['id']}:{mh.now_ist().isoformat(timespec='minutes')}"):
            made += 1
            hit.add((uid, r["id"]))
    if hit:
        with _LOCK:
            d = _read(_FILE)
            now = mh.now_ist().isoformat(timespec="minutes")
            for uid, rows in d.items():
                d[uid] = [{**r, "armed": False, "hit_at": now} if (uid, r["id"]) in hit else r for r in rows]
            ss.write_text_atomic(_FILE, json.dumps(d, indent=1))
    return made


# ---------------- holdings events ----------------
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


def holdings_events() -> int:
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
