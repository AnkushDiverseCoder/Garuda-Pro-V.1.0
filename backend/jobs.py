"""
jobs.py — the background clock for the new automatic checks (owner, 14 Dec 2026).
One thread, waking every 30 seconds:

  every minute            market bells due now · phone alerts for new bell items
  12:30 and 15:35         open-trade watch (swing / positional trades)
  from 15:50              swing scan (once a day; retried until 18:00 if Zerodha
                          was not connected)
  15:40, then every 15 min best / worst / if-held for today's closed intraday
          until 20:00         journal trades (and any still waiting from the week)
  16:05                   holdings events
  Saturday 10:00          reminder: write the weekly review (Trade Journal)
  02:30                   nightly backup (newest 14 kept)

Trading-day jobs skip weekends and NSE holidays. Each job runs at most once
per slot; a failure in one never stops the others.
"""

import json
import threading
import time
import traceback
from pathlib import Path

import config
import market_hours as mh
import secure_store as ss

_STATE = Path(config.data_path("jobs_state.json"))
_started = False
log = []        # last few runs, shown to the Admin


def _done(slot: str) -> bool:
    try:
        return json.loads(_STATE.read_text(encoding="utf-8")).get(slot) == mh.today_ist().isoformat()
    except Exception:
        return False


def _mark(slot: str) -> None:
    try:
        d = json.loads(_STATE.read_text(encoding="utf-8"))
    except Exception:
        d = {}
    d[slot] = mh.today_ist().isoformat()
    ss.write_text_atomic(_STATE, json.dumps(d, indent=1))


def _run(name: str, fn):
    t0 = time.time()
    try:
        out = fn()
        log.append({"job": name, "at": mh.now_ist().isoformat(timespec="seconds"), "ok": True, "result": str(out)[:120], "secs": round(time.time() - t0, 1)})
    except Exception as e:
        log.append({"job": name, "at": mh.now_ist().isoformat(timespec="seconds"), "ok": False, "result": str(e)[:200]})
        traceback.print_exc()
    del log[:-30]


def _users() -> list:
    import auth
    return [u["id"] for u in auth.list_users() if u.get("active", True)]


def _feed_for(uid: str) -> list:
    import auth
    import notifications
    users = auth.list_users()
    names = {u["id"]: u.get("name") or u["id"] for u in users}
    role = next((u.get("role", "") for u in users if u["id"] == uid), "")
    return notifications.feed(uid, role, names)["items"]


def _swing() -> str:
    import kite_client as kite
    import swing_trades
    if not kite.is_connected(uid="admin").get("connected"):
        return "waiting for the Admin's Zerodha login"
    r = swing_trades.run("auto")
    if r.get("ok"):
        _mark("swing")
        import alerts
        n = r.get("found", 0)
        for uid in _users():
            alerts.add(uid, "swing", f"📊 Swing scan ready — {n} pick{'s' if n != 1 else ''} for tomorrow",
                       "Breakout and pullback stocks with buy-above, stop loss and target", "/app/swing",
                       key=f"swing:{r.get('day')}")
    return str(r)


def _review_reminder() -> str:
    import alerts
    wk = (mh.today_ist() - __import__("datetime").timedelta(days=5)).isoformat()   # this week's Monday
    n = 0
    for uid in _users():
        n += alerts.add(uid, "reminder", "📝 Weekly review — how did this week go?",
                        "Your week's numbers are ready. Write what went well, what went wrong and one rule for next week.",
                        "/app/journal?tab=review", key=f"review:{wk}")
    return f"{n} reminders"


def _loop():
    import backup
    import bells
    import push
    import trade_watch
    import holdings_events
    last_min = last_table = ""
    while True:
        try:
            now = mh.now_ist()
            hm = now.strftime("%H:%M")
            trading = now.weekday() < 5 and not mh.nse_holiday(now.date())
            if hm != last_min:
                last_min = hm
                _run("bells", lambda: bells.ring(_users()))
                _run("push", lambda: push.send_new(_feed_for))
            if trading and "12:30" <= hm < "13:30" and not _done("watch1"):
                _mark("watch1"); _run("trade-watch", trade_watch.check)
            if trading and "15:35" <= hm < "18:00" and not _done("watch2"):
                _mark("watch2"); _run("trade-watch", trade_watch.check)
            if trading and "15:50" <= hm < "18:00" and not _done("swing") and now.minute % 10 == 0:
                _run("swing-scan", _swing)
            if trading and "15:40" <= hm < "20:00" and now.minute % 15 == 10 and last_table != hm:
                last_table = hm
                import trade_excursion
                _run("journal-table", trade_excursion.run_due)
            if trading and "16:05" <= hm < "20:00" and not _done("holdings"):
                _mark("holdings"); _run("holdings", holdings_events.check)
            if now.weekday() == 5 and "10:00" <= hm < "13:00" and not _done("review"):
                _mark("review"); _run("review-reminder", _review_reminder)
            if "02:30" <= hm < "05:00" and not _done("backup"):
                _mark("backup"); _run("backup", backup.save_nightly)
        except Exception:
            traceback.print_exc()
        time.sleep(30)


def start():
    global _started
    if not _started:
        _started = True
        threading.Thread(target=_loop, daemon=True, name="garuda-jobs").start()
