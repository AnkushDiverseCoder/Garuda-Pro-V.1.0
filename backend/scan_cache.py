"""
scan_cache.py — remember the last scan result so a report does not vanish.

A scan costs time (and sometimes money), and the owner's rule is simple: once a
report is produced it should still be on screen when he comes back to the page,
for the rest of that trading day — the same behaviour BTST/STBT already had.

One entry per (user, scan key). Anything from an earlier IST day is treated as
stale and dropped, because a yesterday's scan shown as today's would be worse
than showing nothing.
"""

import datetime
import json
from pathlib import Path

import config

_FILE = Path(config.data_path("scan_cache.json"))
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
_MAX_ENTRIES = 200          # plenty for a 6-person desk; keeps the file small


def _today() -> str:
    return datetime.datetime.now(_IST).strftime("%Y-%m-%d")


def _now() -> str:
    return datetime.datetime.now(_IST).strftime("%Y-%m-%d %H:%M:%S")


def _read() -> dict:
    try:
        d = json.loads(_FILE.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except Exception:
        return {}


def _write(d: dict) -> None:
    try:
        _FILE.write_text(json.dumps(d), encoding="utf-8")
    except Exception:
        pass


def save(uid: str, key: str, payload: dict) -> None:
    """Remember this result as the user's latest `key` scan for today."""
    if not uid or not key or not isinstance(payload, dict):
        return
    d = _read()
    # drop anything not from today before writing, so the file self-cleans
    today = _today()
    d = {k: v for k, v in d.items() if (v or {}).get("day") == today}
    d[f"{uid}|{key}"] = {"day": today, "at": _now(), "payload": payload}
    if len(d) > _MAX_ENTRIES:
        for k in sorted(d, key=lambda k: d[k].get("at", ""))[:len(d) - _MAX_ENTRIES]:
            d.pop(k, None)
    _write(d)


def get(uid: str, key: str):
    """The user's latest `key` scan IF it was run today, else None."""
    row = _read().get(f"{uid}|{key}")
    if not row or row.get("day") != _today():
        return None
    return {"at": row.get("at"), "payload": row.get("payload")}


def clear(uid: str, key: str) -> bool:
    d = _read()
    if d.pop(f"{uid}|{key}", None) is None:
        return False
    _write(d)
    return True
