"""
presence.py — lightweight live presence + last meaningful action per user.

Powers the Admin "Team Activity" monitor on the dashboard. Every authenticated
request refreshes the user's "last seen"; meaningful requests (running a scan,
logging a trade, opening a tool) also update their "last action". Stored in a
tiny JSON file in the data dir so it survives across workers; presence is live
by nature, so after a restart everyone simply shows offline until they act again.
"""

import json
import datetime
from pathlib import Path

import config
import market_hours as mh

_FILE = Path(config.data_path("presence.json"))
_ONLINE_SECS = 180          # seen within 3 minutes counts as "online"
_WRITE_THROTTLE = 20        # don't rewrite more than once per 20s per user (unless action changed)

# path fragment -> friendly action label (first match wins). Fragments match the
# REAL API routes in main.py (verified), so the label actually fires.
_LABELS = [
    ("/api/monthly/", "Monthly Strategy"),
    ("btst", "Ran the BTST/STBT 3 PM scan"),
    ("nifty/option-selling", "Ran Nifty50 Option-Selling scan"),
    ("nifty/option-buying", "Ran Nifty50 Option-Buying scan"),
    ("stock/option-selling", "Ran a Stock Option-Selling scan"),
    ("stock/option-buying", "Ran a Stock Option-Buying scan"),
    ("banknifty", "Bank Nifty analysis"),
    ("swing/breakout", "Breakout swing scan"),
    ("swing/pullback", "Pullback swing scan"),
    ("golden-crossover", "Golden Crossover scan"),
    ("akhilesh", "Akhilesh scan"),
    ("fundamental", "Fundamental scan"),
    ("oi-analysis", "Viewed OI Analysis"),
    ("optionchain/chain", "Viewed Option Chain"),
    ("institutional-sr", "Institutional S/R zones"),
    ("/api/analysis/sr", "Support / Resistance"),
    ("/api/analysis/trend", "Trend analysis"),
    ("/api/journal/import", "Imported trades"),
    ("/api/history", "Viewed Scan History"),
    ("heatmap", "Viewed market heatmap"),
    ("sector-rotation", "Viewed Sector Rotation"),
    ("fii-dii", "Viewed FII / DII"),
    ("panchang", "Opened Panchang"),
]


def _load() -> dict:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _save(d: dict) -> None:
    try:
        _FILE.write_text(json.dumps(d), encoding="utf-8")
    except Exception:
        pass


def _label_for(path: str, method: str) -> str:
    p = (path or "").lower()
    if method == "POST" and "/api/journal/trades" in p:
        return "Logged a trade"
    for key, lab in _LABELS:
        if key in p:
            return lab
    return ""          # not a "meaningful" action — only refresh last-seen


def touch(uid: str, path: str = "", method: str = "GET") -> None:
    if not uid or uid == "unknown":
        return
    now = mh.now_ist()
    now_iso = now.isoformat(timespec="seconds")
    d = _load()
    row = d.get(uid, {})
    label = _label_for(path, method)
    changed = bool(label and label != row.get("action"))
    prev = row.get("seen")
    if prev and not changed:                       # throttle frequent polls
        try:
            if (now - datetime.datetime.fromisoformat(prev)).total_seconds() < _WRITE_THROTTLE:
                return
        except Exception:
            pass
    row["seen"] = now_iso
    if label:
        row["action"] = label
        row["action_at"] = now_iso
    d[uid] = row
    _save(d)


def get(uid: str) -> dict:
    return _load().get(uid, {})


def is_online(uid: str) -> bool:
    seen = (_load().get(uid) or {}).get("seen")
    if not seen:
        return False
    try:
        return (mh.now_ist() - datetime.datetime.fromisoformat(seen)).total_seconds() <= _ONLINE_SECS
    except Exception:
        return False
