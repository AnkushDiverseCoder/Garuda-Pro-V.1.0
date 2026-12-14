"""
alerts.py — personal alerts made by the background checks (owner, 14 Dec 2026):
swing trade watch, watchlist price alerts, holdings events, swing scan ready.

Each alert belongs to one member and is made once (a `key` stops repeats).
The bell shows them next to the scans; phone alerts send them too.
Kept for 14 days.
"""

import datetime
import json
import threading
from pathlib import Path

import config
import market_hours as mh
import secure_store as ss

_FILE = Path(config.data_path("alerts.json"))
_LOCK = threading.Lock()
_KEEP_DAYS = 14
_MAX = 300


def _read() -> dict:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def add(uid: str, kind: str, title: str, text: str = "", link: str = "", key: str = "") -> bool:
    """Add one alert for this member. Same key again → ignored. True if new."""
    now = mh.now_ist()
    key = key or f"{kind}:{title}:{now.date()}"
    cutoff = (now - datetime.timedelta(days=_KEEP_DAYS)).isoformat(timespec="seconds")
    with _LOCK:
        d = _read()
        rows = [r for r in d.get(uid, []) if r.get("ts", "") >= cutoff]
        if any(r.get("key") == key for r in rows):
            return False
        rows.append({"id": f"a:{uid}:{len(rows)}:{int(now.timestamp())}", "key": key, "ts": now.isoformat(timespec="seconds"),
                     "kind": kind, "title": title[:160], "text": text[:300], "link": link})
        d[uid] = rows[-_MAX:]
        ss.write_text_atomic(_FILE, json.dumps(d, ensure_ascii=False, indent=1))
    return True


def items(uid: str, since: str = "") -> list[dict]:
    return [{k: r[k] for k in ("id", "ts", "kind", "title", "text", "link")}
            for r in _read().get(uid, []) if r.get("ts", "") >= since]
