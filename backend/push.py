"""
push.py — phone alerts (owner, 14 Dec 2026).

A member presses "Turn on alerts on this phone" in Settings → Alerts; the
browser gives a subscription, saved here. Every minute the sender looks at
that member's bell list (notifications.feed) and sends anything new as a
phone notification — only the kinds the member ticked.

Works on Android (Chrome) and computers straight away. On iPhone the site
must first be added to the Home Screen (Safari → Share → Add to Home Screen).
"""

import json
import threading
from pathlib import Path

import config
import market_hours as mh
import secure_store as ss
import webpush

_FILE = Path(config.data_path("push_subs.json"))
_LOCK = threading.Lock()

# what a member can switch on / off (all on by default)
KINDS = {
    "bell": "Market bells (9:45 scan, 3:00 exit…)",
    "scan": "New team scans",
    "result": "Evening results (won / lost)",
    "reminder": "Scan-time reminders",
    "watch": "My swing trades (stop loss / target)",
    "price": "My watchlist price alerts",
    "holding": "News on shares I hold",
    "alert": "Account alerts (AI balance, Zerodha)",
}
# bell item kind → setting it belongs to
_GROUP = {"bell": "bell", "scan": "scan", "swing": "scan", "win": "result", "loss": "result", "reminder": "reminder",
          "watch": "watch", "price": "price", "holding": "holding", "alert": "alert"}


def _read() -> dict:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def _write(d: dict) -> None:
    ss.write_text_atomic(_FILE, json.dumps(d, indent=1))


def settings(uid: str) -> dict:
    row = _read().get(uid) or {}
    on = row.get("kinds") or {}
    return {"public_key": webpush.public_key(), "devices": [
                {"id": s["id"], "name": s.get("name", "This device"), "added": s.get("added", "")} for s in row.get("subs", [])],
            "kinds": [{"id": k, "label": v, "on": on.get(k, True)} for k, v in KINDS.items()]}


def subscribe(uid: str, sub: dict, name: str, origin: str) -> dict:
    ep = str((sub or {}).get("endpoint") or "")
    keys = (sub or {}).get("keys") or {}
    if not ep.startswith("https://") or not keys.get("p256dh") or not keys.get("auth"):
        return {"error": "This browser did not give a valid alert subscription."}
    now = mh.now_ist().isoformat(timespec="seconds")
    with _LOCK:
        d = _read()
        row = d.setdefault(uid, {})
        subs = [s for s in row.get("subs", []) if s.get("endpoint") != ep]
        subs.append({"id": webpush.b64u(ep.encode()[-18:]), "endpoint": ep, "keys": {"p256dh": keys["p256dh"], "auth": keys["auth"]},
                     "name": (name or "This device")[:60], "added": now, "origin": origin})
        row["subs"] = subs[-6:]
        row.setdefault("last_sent", now)      # start from now — no flood of old items
        _write(d)
    return settings(uid)


def unsubscribe(uid: str, dev_id: str = "", endpoint: str = "") -> dict:
    with _LOCK:
        d = _read()
        row = d.get(uid) or {}
        row["subs"] = [s for s in row.get("subs", []) if s["id"] != dev_id and s.get("endpoint") != endpoint]
        d[uid] = row
        _write(d)
    return settings(uid)


def set_kinds(uid: str, kinds: dict) -> dict:
    with _LOCK:
        d = _read()
        row = d.setdefault(uid, {})
        row["kinds"] = {k: bool(kinds.get(k, True)) for k in KINDS}
        _write(d)
    return settings(uid)


def _deliver(uid: str, msg: dict) -> int:
    """Send to every device of this member; drop devices the push service says are gone."""
    row = _read().get(uid) or {}
    sent, gone = 0, []
    for s in row.get("subs", []):
        code = webpush.send(s, msg, s.get("origin", ""))
        if code in (200, 201, 202):
            sent += 1
        elif code in (404, 410):
            gone.append(s["endpoint"])
    if gone:
        with _LOCK:
            d = _read()
            r = d.get(uid) or {}
            r["subs"] = [s for s in r.get("subs", []) if s["endpoint"] not in gone]
            d[uid] = r
            _write(d)
    return sent


def test(uid: str) -> dict:
    if not (_read().get(uid) or {}).get("subs"):
        return {"error": "Turn on alerts on this phone first."}
    n = _deliver(uid, {"title": "Garuda Pro — test alert", "body": "Phone alerts are working. 🎯", "link": "/app/dashboard", "tag": "test"})
    return {"ok": n > 0, "sent": n,
            **({} if n else {"error": "The alert could not be delivered. Turn alerts off and on again on this phone."})}


def send_new(feed_for) -> None:
    """One round of the sender: new bell items → phones. `feed_for(uid)` gives
    that member's bell list."""
    d = _read()
    for uid, row in d.items():
        if not row.get("subs"):
            continue
        since = row.get("last_sent", "")
        try:
            items = feed_for(uid)
        except Exception:
            continue
        on = row.get("kinds") or {}
        done = set(row.get("sent_ids") or [])   # same-second items are not lost or sent twice
        new = sorted((i for i in items if i.get("ts", "") >= since and i.get("id") not in done), key=lambda i: i["ts"])
        newest = since
        for i in new[-5:]:                    # never more than 5 at once
            newest = max(newest, i["ts"])
            if not on.get(_GROUP.get(i.get("kind"), "alert"), True):
                continue
            _deliver(uid, {"title": i["title"], "body": i.get("text", ""), "link": i.get("link") or "/app/dashboard", "tag": i["id"]})
        if new:
            newest = max(newest, new[-1]["ts"])
            with _LOCK:
                dd = _read()
                if uid in dd:
                    dd[uid]["last_sent"] = newest
                    dd[uid]["sent_ids"] = ([i["id"] for i in new] + list(row.get("sent_ids") or []))[:200]
                    _write(dd)
