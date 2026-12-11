"""
oi_trail.py — the Option Chain's intraday trail (owner, 11 Dec 2026): total
call OI, total put OI, PCR, spot and futures price through the day, so the page
can say "PCR rose from 0.7 to 1.1 since 9:15" instead of showing one number.

Kite only gives the CURRENT OI, so the trail is recorded as the day goes:
  * every time anyone opens a chain (that contract is then followed for the
    rest of the day), and
  * by a small background poller every 3 minutes for Nifty50 / BankNifty /
    Sensex (nearest expiry) plus every followed contract.
Ported from Garuda Investment's oi_history.py (totals only — much smaller).
Files live in <data>/oi_trail/ and are pruned after 7 days.
"""

import datetime
import json
import threading
import time
from pathlib import Path

import config
import market_hours as mh

_DIR = Path(config.data_path("oi_trail"))
_lock = threading.Lock()
_MIN_GAP = 55                 # at most one point a minute
_KEEP_DAYS = 7
_POLL_SEC = 180
_FOLLOW_TTL = 6 * 3600
_follow: dict = {}
_started = False


def _safe(s):
    return "".join(c for c in str(s) if c.isalnum() or c in "-_.")


def _path(u, exp, day=None):
    return _DIR / f"{_safe(u)}_{_safe(exp)}_{day or mh.today_ist().isoformat()}.json"


def _read(p):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return []


def market_open(now=None) -> bool:
    now = now or mh.now_ist()
    return not mh.is_weekend(now) and mh.OPEN <= mh.minutes(now) <= mh.FNO_CLOSE


def record(u, exp, point: dict) -> None:
    """Add one point {spot, ce, pe, pcr, fut}; ignored outside market hours."""
    now = mh.now_ist()
    if not market_open(now):
        return
    point = {"t": now.strftime("%H:%M"), "ts": now.isoformat(timespec="seconds"), **point}
    with _lock:
        _DIR.mkdir(parents=True, exist_ok=True)
        p = _path(u, exp)
        s = _read(p)
        if s:
            try:
                if (now - datetime.datetime.fromisoformat(s[-1]["ts"])).total_seconds() < _MIN_GAP:
                    return
            except Exception:
                pass
        s.append(point)
        try:
            p.write_text(json.dumps(s, separators=(",", ":")), encoding="utf-8")
        except Exception:
            return
    cutoff = (mh.today_ist() - datetime.timedelta(days=_KEEP_DAYS)).isoformat()
    for f in _DIR.glob("*.json"):
        if f.stem.rsplit("_", 1)[-1] < cutoff:
            f.unlink(missing_ok=True)


def series(u, exp) -> list[dict]:
    return _read(_path(u, exp))


def follow(u, exp) -> None:
    _follow[(u, exp)] = time.time()


def _loop(snap):
    """`snap(u, expiry)` = option_chain.trail_point (records itself)."""
    while True:
        try:
            if market_open():
                now = time.time()
                for k in [k for k, t in _follow.items() if now - t > _FOLLOW_TTL]:
                    _follow.pop(k, None)
                todo = [(u, "") for u in ("NIFTY", "BANKNIFTY", "SENSEX")] + list(_follow)
                seen = set()
                for u, exp in todo:
                    try:
                        key = snap(u, exp)          # returns (u, expiry) actually recorded
                        if key in seen:
                            continue
                        seen.add(key)
                    except Exception:
                        pass
                    time.sleep(1)
        except Exception:
            pass
        time.sleep(_POLL_SEC)


def start(snap) -> None:
    global _started
    if not _started:
        _started = True
        threading.Thread(target=_loop, args=(snap,), daemon=True, name="oi-trail").start()
