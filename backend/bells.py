"""
bells.py — market bells (owner, 14 Dec 2026).

  9:45 AM  scan time has started            (on)
  3:00 PM  exit time — close open intraday   (on)
 12:45 PM  second scan time                  (optional — off until switched on)

Each member can switch every bell on / off and change its time. On a trading
day, at the bell's time: the app plays a chime (if it is open) and the bell
goes into that member's bell list → phone alert (alerts.py / push.py).
"""

import json
import re
import threading
from pathlib import Path

import alerts
import config
import market_hours as mh
import secure_store as ss

_FILE = Path(config.data_path("bells.json"))
_LOCK = threading.Lock()

DEFAULT = [
    {"id": "scan1", "time": "09:45", "on": True, "title": "Scan time started", "text": "First scan window 9:45 — run Options Buying / Selling", "link": "/app/scanner/options/buying"},
    {"id": "exit", "time": "15:00", "on": True, "title": "Exit time", "text": "3:00 pm — close any open intraday trade", "link": "/app/journal?tab=trades"},
    {"id": "scan2", "time": "12:45", "on": False, "title": "Second scan time", "text": "Second scan window — only after a stop loss", "link": "/app/scanner/options/buying"},
]


def _read() -> dict:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def get(uid: str) -> list[dict]:
    mine = _read().get(uid) or {}
    out = []
    for b in DEFAULT:
        m = mine.get(b["id"]) or {}
        out.append({**b, "time": m.get("time", b["time"]), "on": m.get("on", b["on"])})
    return out


def save(uid: str, rows: list) -> list[dict]:
    ok = {b["id"] for b in DEFAULT}
    with _LOCK:
        d = _read()
        mine = d.get(uid) or {}
        for r in rows or []:
            if r.get("id") not in ok:
                continue
            t = str(r.get("time") or "")
            m = mine.get(r["id"], {})
            if re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", t):
                m["time"] = t
            if "on" in r:
                m["on"] = bool(r["on"])
            mine[r["id"]] = m
        d[uid] = mine
        ss.write_text_atomic(_FILE, json.dumps(d, indent=1))
    return get(uid)


def ring(user_ids) -> None:
    """Called every minute: on a trading day, put each member's bell that is
    due now into their bell list (once a day)."""
    now = mh.now_ist()
    if now.weekday() >= 5 or mh.nse_holiday(now.date()):
        return
    hm = now.strftime("%H:%M")
    for uid in user_ids:
        for b in get(uid):
            if b["on"] and b["time"] <= hm < _plus(b["time"], 10):
                alerts.add(uid, "bell", f"🔔 {b['title']}", b["text"], b["link"], key=f"bell:{b['id']}:{now.date()}")


def _plus(hm: str, mins: int) -> str:
    h, m = map(int, hm.split(":"))
    t = h * 60 + m + mins
    return f"{min(t // 60, 23):02d}:{t % 60 if t // 60 < 24 else 59:02d}"
