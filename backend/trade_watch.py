"""
trade_watch.py — Open-trade watch (owner, 14 Dec 2026).

Twice a trading day (about 12:30 pm and 3:35 pm) every member's OPEN swing /
positional / delivery trades in the Trade Journal that have a stop loss or a
target are checked against the live price (team's Zerodha data). Alerts go to
the bell and the phone:

  near stop loss    the price has used 70% of the way from entry to stop
  stop loss hit     at or beyond the stop
  target hit        at or beyond the target
  move stop up      price moved one full risk in your favour — stop can go to entry
  not moving        12 days or more and still within 1% of entry

It only reads the Journal. It never places or changes an order.
"""

import datetime

import alerts
import auth
import journal
import kite_client as kite
import market_hours as mh

_STYLES = ("Swing", "Positional", "Delivery")


def _key(leg: dict) -> str:
    sym = str(leg.get("symbol") or "").upper().replace(" ", "")
    return f"NSE:{sym}" if (leg.get("instrument") or "EQ") == "EQ" else f"NFO:{sym}"


def _fmt(v) -> str:
    return f"₹{v:,.2f}".rstrip("0").rstrip(".")


def check() -> int:
    """One round for every member. Returns how many alerts were made."""
    users = [u["id"] for u in auth.list_users() if u.get("active", True)]
    todo = []
    for uid in users:
        for t in journal.list_trades(uid, status="Open"):
            if t.get("style") not in _STYLES or len(t.get("legs") or []) != 1:
                continue
            if t.get("stop_loss") is None and t.get("target") is None:
                continue
            todo.append((uid, t))
    if not todo:
        return 0
    keys = sorted({_key(t["legs"][0]) for _, t in todo})
    q = {}
    k = kite.get_kite("admin")
    for i in range(0, len(keys), 200):
        try:
            q.update(k.quote(keys[i:i + 200]) or {})
        except Exception:
            pass
    today = mh.today_ist().isoformat()
    made = 0
    for uid, t in todo:
        leg = t["legs"][0]
        ltp = (q.get(_key(leg)) or {}).get("last_price")
        if not ltp:
            continue
        entry, sl, tgt = float(leg["entry"]), t.get("stop_loss"), t.get("target")
        long_ = (leg.get("side") or "BUY") == "BUY"
        sym, link = leg.get("symbol") or t["underlying"], "/app/journal?tab=trades&k=own"
        sgn = 1 if long_ else -1
        say = []
        if sl is not None and sgn * (ltp - sl) <= 0:
            say.append(("sl-hit", f"🔴 {sym} hit your stop loss {_fmt(sl)}", f"Price {_fmt(ltp)} — exit as planned and close the trade in the Journal."))
        elif sl is not None and sgn * (entry - sl) > 0 and sgn * (entry - ltp) >= 0.7 * sgn * (entry - sl):
            say.append(("sl-near", f"🟠 {sym} is near your stop loss {_fmt(sl)}", f"Price {_fmt(ltp)} — be ready to exit."))
        if tgt is not None and sgn * (ltp - tgt) >= 0:
            say.append(("tgt", f"🟢 {sym} reached your target {_fmt(tgt)}", f"Price {_fmt(ltp)} — book profit, or trail the stop up."))
        elif sl is not None and sgn * (entry - sl) > 0 and sgn * (ltp - entry) >= sgn * (entry - sl) and sgn * (sl - entry) < 0:
            say.append(("trail", f"🟡 {sym} is up one full risk", f"Price {_fmt(ltp)} — you can move the stop loss to your entry {_fmt(entry)}; then this trade cannot lose."))
        try:
            age = (mh.today_ist() - datetime.date.fromisoformat(str(t.get("entry_at") or today)[:10])).days
        except ValueError:
            age = 0
        if age >= 12 and abs(ltp - entry) / entry < 0.01:
            say.append(("slow", f"⚪ {sym} has not moved in {age} days", "Time to exit and free the money?"))
        for kind, title, text in say:
            if alerts.add(uid, "watch", title, text, link, key=f"watch:{t['id']}:{kind}:{today}"):
                made += 1
    return made
