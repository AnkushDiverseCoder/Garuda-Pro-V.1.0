"""
swing_trades.py — Swing Scan (owner, 14 Dec 2026): 2–15 day trades in F&O stocks.

Runs by itself once a day after the close (about 3:50 pm, when the day's
candle is final), on the team's Zerodha daily data. Rule-based — no AI cost.
Buy side only. Two setups:

  Breakout   today closed above the highest high of the last 20 days, with
             volume at least 1.5× its 20-day average, the stock above its
             50-day average, RSI 55–75 and a close in the top part of the day.
  Pullback   Garuda's own Swing Pullback logic (swing_scan.py, same as the
             old app): close > 50 > 200-day averages, today's low touched the
             20-day average, RSI 40–50, a green reversal candle on volume.

Every pick: Buy above (today's high + 0.1%), Stop loss (pullback: the old
scanner's swing-low stop), Target = 2 × risk.
Follow-up every evening on real candles:
  waiting   → not bought yet; cancelled if the price never crosses "buy above"
              within 3 trading days
  open      → bought; WON at target, LOST at stop loss (if both on one day,
              counted as lost), else after 15 trading days closed at that
              day's close (flat result)
"""

import datetime
import json
import threading
import time
from pathlib import Path

import config
import daily_candles as dc
import market_hours as mh
import secure_store as ss

_FILE = Path(config.data_path("swing_trades.json"))
_LOCK = threading.Lock()
_state = {"running": False, "done": 0, "total": 0, "started": ""}
MAX_EACH = 8


def _read() -> dict:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def _write(d: dict) -> None:
    ss.write_text_atomic(_FILE, json.dumps(d, indent=1))


def _r1(v):
    return round(v + 1e-9, 1)


def _check(sym: str, rows: list) -> dict | None:
    if len(rows) < 210:
        return None
    t, y = rows[-1], rows[-2]
    closes = [r["close"] for r in rows]
    e20, e50, e200 = dc.ema(closes, 20), dc.ema(closes, 50), dc.ema(closes, 200)
    r = dc.rsi(closes[-120:])
    a = dc.atr(rows[-60:])
    if r is None or not a:
        return None
    rng = (t["high"] - t["low"]) or 1e-9
    vol20 = sum(x["volume"] for x in rows[-21:-1]) / 20 or 1
    hi20 = max(x["high"] for x in rows[-21:-1])
    entry = _r1(t["high"] * 1.001)
    pick = None
    if (t["close"] > hi20 and t["volume"] >= 1.5 * vol20 and t["close"] > e50[-1] and e20[-1] > e50[-1]
            and 55 <= r <= 75 and t["close"] >= t["low"] + 0.6 * rng):
        sl = _r1(entry - 1.5 * a)
        pick = {"setup": "Breakout", "why": f"Closed above the 20-day high ₹{hi20:,.1f} with {t['volume'] / vol20:.1f}× volume",
                "score": t["volume"] / vol20}
    else:
        # Pullback = Garuda's own swing pullback logic (swing_scan.py, the old
        # app's Swing Pullback scanner): up-trend, dip to the 20 EMA, RSI 40–50,
        # reversal candle, volume — only the "triggered" ones, buy side.
        try:
            import swing_scan as old
            hits = [h for h in old._analyze(sym, rows, None, {"long": True, "short": False, "rel": False, "vol": True})
                    if h.get("bucket") == "triggered" and h.get("direction") == "Long"]
        except Exception:
            hits = []
        if not hits:
            return None
        h = hits[0]
        sl = _r1(h["stop"])
        if entry - sl > 3 * a:
            return None
        pick = {"setup": "Pullback", "why": f"Up-trend; dipped to the 20-day average ₹{h['ema20']:,.1f} and turned up (RSI {h['rsi']})",
                "score": h.get("score", 0) / 100 + 1}
    if not pick or entry - sl <= 0:
        return None
    risk = entry - sl
    return {**pick, "symbol": sym, "close": round(t["close"], 2), "entry": entry, "stop_loss": sl,
            "target": _r1(entry + 2 * risk), "risk_pct": round(risk / entry * 100, 2), "rsi": round(r, 1),
            "date": str(t["date"])[:10]}


def _follow(p: dict, rows: list) -> dict:
    """Move one pick forward on the candles after its scan day."""
    if p.get("status") in ("win", "loss", "flat", "no-trade"):
        return p
    after = [x for x in rows if str(x["date"])[:10] > p["date"]]
    status, bought, buy_day = p.get("status", "waiting"), p.get("bought"), p.get("bought_on")
    for i, x in enumerate(after):
        d = str(x["date"])[:10]
        if status == "waiting":
            if i >= 3:
                return {**p, "status": "no-trade", "closed_on": d, "note": "Never crossed the buy price in 3 days"}
            if x["high"] >= p["entry"]:
                status, bought, buy_day = "open", max(p["entry"], x["open"]), d
            else:
                continue
        if x["low"] <= p["stop_loss"]:
            return {**p, "status": "loss", "bought": bought, "bought_on": buy_day, "closed_on": d, "exit": p["stop_loss"],
                    "pnl_pct": round((p["stop_loss"] - bought) / bought * 100, 2)}
        if x["high"] >= p["target"]:
            return {**p, "status": "win", "bought": bought, "bought_on": buy_day, "closed_on": d, "exit": p["target"],
                    "pnl_pct": round((p["target"] - bought) / bought * 100, 2)}
        held = [y for y in after if buy_day <= str(y["date"])[:10] <= d]
        if len(held) >= 15:
            return {**p, "status": "flat", "bought": bought, "bought_on": buy_day, "closed_on": d, "exit": x["close"],
                    "pnl_pct": round((x["close"] - bought) / bought * 100, 2), "note": "15 days up — closed at the day's price"}
    return {**p, "status": status, "bought": bought, "bought_on": buy_day,
            "last": round(after[-1]["close"], 2) if after else p.get("close")}


def run(by: str = "auto") -> dict:
    """Scan every F&O stock (about a minute). Also moves older picks forward."""
    import option_data
    if _state["running"]:
        return {"running": True}
    _state.update(running=True, done=0, total=0, started=mh.now_ist().isoformat(timespec="seconds"))
    try:
        stocks = option_data.fno_stocks()
        _state["total"] = len(stocks)
        d = _read()
        picks = d.get("picks", [])
        open_syms = {p["symbol"] for p in picks if p.get("status", "waiting") in ("waiting", "open")}
        found, day = [], ""
        for sym in stocks:
            try:
                rows = dc.candles(sym)
            except Exception:
                rows = []
            _state["done"] += 1
            if not rows:
                continue
            day = max(day, str(rows[-1]["date"])[:10])
            if sym in open_syms:
                picks = [_follow(p, rows) if p["symbol"] == sym else p for p in picks]
            hit = _check(sym, rows)
            if hit:
                found.append(hit)
        found = [f for f in found if f["date"] == day]
        top = (sorted([f for f in found if f["setup"] == "Breakout"], key=lambda f: -f["score"])[:MAX_EACH]
               + sorted([f for f in found if f["setup"] == "Pullback"], key=lambda f: -f["score"])[:MAX_EACH])
        with _LOCK:
            d = _read()
            old = [p for p in picks if p["date"] != day]
            new = [{**f, "id": f"swing:{day}:{f['symbol']}", "status": "waiting"} for f in top]
            d["picks"] = (old + new)[-600:]
            d.setdefault("runs", {})[day] = {"made_at": mh.now_ist().isoformat(timespec="seconds"), "checked": len(stocks),
                                             "found": len(new), "by": by}
            d["runs"] = dict(sorted(d["runs"].items())[-60:])
            d["last_day"] = day
            _write(d)
        return {"ok": True, "day": day, "found": len(new)}
    finally:
        _state["running"] = False


def start(by: str = "admin") -> dict:
    if _state["running"]:
        return status()
    threading.Thread(target=run, args=(by,), daemon=True, name="swing-scan").start()
    time.sleep(0.2)
    return status()


def status() -> dict:
    return {"running": _state["running"], "done": _state["done"], "total": _state["total"]}


def today_view() -> dict:
    d = _read()
    day = d.get("last_day", "")
    picks = d.get("picks", [])
    latest = [p for p in picks if p["date"] == day]
    open_ = [p for p in picks if p["date"] != day and p.get("status") in ("waiting", "open")]
    done = [p for p in picks if p.get("status") in ("win", "loss", "flat", "no-trade")]
    done.sort(key=lambda p: p.get("closed_on", ""), reverse=True)
    return {"day": day, "run": (d.get("runs") or {}).get(day), "picks": latest, "following": open_,
            "closed": done[:40], "status": status()}


def results(since: str = "") -> list[dict]:
    return [p for p in _read().get("picks", []) if p.get("status") in ("win", "loss", "flat") and p["date"] >= (since or "")]


def get(pid: str) -> dict | None:
    return next((p for p in _read().get("picks", []) if p.get("id") == pid), None)


def made_today() -> bool:
    return (_read().get("runs") or {}).get(mh.today_ist().isoformat()) is not None
