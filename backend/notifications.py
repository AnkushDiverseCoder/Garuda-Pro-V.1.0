"""
notifications.py — the bell (owner, 14 Dec 2026).

Nothing new is stored for the feed: it is read from what the app already keeps.
  scan      every Options Buying / Selling scan of the last 3 days (who, call, strikes)
  result    the evening Won / Lost of those scans (after 3:45 pm)
  reminder  first scan window opens (9:40–9:45); no Nifty50 scan yet after 10:00
  alert     Admin: company AI balance low, Zerodha not connected today
            Member: own AI wallet low
  + personal alerts (alerts.py): swing / watch / price / holding
  setup     Intraday 5: a BUY / SELL setup on one of the five stocks (18 Dec 2026)
            Admin: on the 1st–3rd of a month, "recheck the Intraday 5 list"
Read state: the time this person last opened the bell (notif_seen.json);
anything newer is "unread".
"""

import datetime
import json
from pathlib import Path

import alerts
import config
import history
import intraday_five
import kite_client as kite
import market_hours as mh
import secure_store as ss
import usage

_SEEN = Path(config.data_path("notif_seen.json"))
_DAYS = 3
_SLUG = {"NIFTY": "", "BANKNIFTY": "banknifty", "SENSEX": "sensex", "STOCK": "stock"}


def _seen_all() -> dict:
    try:
        return json.loads(_SEEN.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def mark_seen(uid: str) -> dict:
    d = _seen_all()
    d[uid] = mh.now_ist().isoformat(timespec="seconds")
    ss.write_text_atomic(_SEEN, json.dumps(d, indent=1))
    return {"ok": True, "seen_at": d[uid]}


def _link(side: str, target: str) -> str:
    slug = _SLUG.get((target or "").upper(), "")
    return f"/app/scanner/options/{side}" + (f"?t={slug}" if slug else "")


def _legs(m: dict) -> str:
    legs = (((m.get("card") or {}).get("trade") or {}).get("legs") or [])[:4]
    return " · ".join(f'{str(l.get("action", "")).upper()} {l.get("strike", "")} {l.get("option_type", "")}'.strip() for l in legs)


def feed(uid: str, role: str, names: dict) -> dict:
    now = mh.now_ist()
    today = now.date()
    cutoff = (now - datetime.timedelta(days=_DAYS)).isoformat(timespec="seconds")
    items = []

    scanned_today = set()
    for r in history._read():
        m = r.get("meta") or {}
        if not m.get("side") or str(r.get("created_at", "")) < cutoff:
            continue
        side, target = m["side"], (m.get("target") or "").upper()
        if str(r.get("created_at", ""))[:10] == today.isoformat():
            scanned_today.add((side, target))
        dec = (m.get("card") or {}).get("decision") or m.get("decision") or "Report ready"
        who = names.get(r.get("user_id"), r.get("user_id") or "")
        title = r.get("title") or target.title()
        link = _link(side, target)
        legs = _legs(m) if "NO TRADE" not in dec.upper() else ""
        items.append({"id": f"scan:{r['id']}", "ts": r.get("created_at", ""), "kind": "scan",
                      "title": f"{title} — {dec}",
                      "text": " · ".join(x for x in (legs, f"by {who}" if who else "") if x), "link": link})
        res = m.get("result") or {}
        if res.get("status") in ("win", "loss"):
            won = res["status"] == "win"
            pnl = res.get("pnl_inr")
            amt = f' {"+" if (pnl or 0) > 0 else "−"}₹{abs(pnl):,.0f}' if pnl is not None else ""
            items.append({"id": f"result:{r['id']}", "ts": res.get("checked_at") or r.get("created_at", ""),
                          "kind": "win" if won else "loss",
                          "title": f"Result: {title} — {'Won' if won else 'Lost'}{amt}",
                          "text": f"{dec} scan of {r.get('date', '')}", "link": "/app/history"})

    trading = now.weekday() < 5 and not mh.nse_holiday(today)
    mins = mh.minutes(now)
    stamp = lambda h, m: datetime.datetime.combine(today, datetime.time(h, m)).isoformat() + "+05:30"
    if trading and 9 * 60 + 40 <= mins < 9 * 60 + 45:
        items.append({"id": f"remind:first:{today}", "ts": stamp(9, 40), "kind": "reminder",
                      "title": "First scan window opens at 9:45", "text": "9:45–10:00 · Options Buying / Selling",
                      "link": "/app/scanner/options/buying"})
    if trading and 10 * 60 <= mins < 15 * 60 + 30:
        missing = [s for s in ("buying", "selling") if (s, "NIFTY") not in scanned_today]
        if missing:
            items.append({"id": f"remind:nifty:{today}:{'-'.join(missing)}", "ts": stamp(10, 0), "kind": "reminder",
                          "title": "No Nifty50 scan yet today",
                          "text": " and ".join(f"Options {s.title()}" for s in missing) + " not scanned",
                          "link": _link(missing[0], "NIFTY")})

    day0 = datetime.datetime.combine(today, datetime.time(0, 0)).isoformat() + "+05:30"
    try:
        if role == "admin":
            w = usage.team_wallet()
            if w.get("has_company_key") and w.get("is_low"):
                items.append({"id": f"alert:ai:{today}", "ts": day0, "kind": "alert",
                              "title": f"Company AI balance low — ₹{w['balance_inr']:,.0f} left",
                              "text": "Record a recharge in Settings → AI", "link": "/app/settings?tab=ai"})
            if trading and mins >= 8 * 60 and not kite.is_connected(uid=uid).get("connected"):
                items.append({"id": f"alert:kite:{today}", "ts": day0, "kind": "alert",
                              "title": "Zerodha not connected today", "text": "Live data and scans need it",
                              "link": "/app/settings?tab=zerodha"})
        else:
            w = usage.my_wallet(uid)
            if w.get("is_low"):
                items.append({"id": f"alert:myai:{today}", "ts": day0, "kind": "alert",
                              "title": f"Your AI balance is low — ₹{w['balance_inr']:,.0f} left",
                              "text": "See Settings → AI", "link": "/app/settings?tab=ai"})
    except Exception:
        pass

    # Intraday 5 setups (everyone) + the Admin's monthly list recheck
    try:
        items += intraday_five.bell_items(today)
        if role == "admin" and today.day <= 3:
            items.append({"id": f"remind:intra5:{today:%Y-%m}", "ts": f"{today:%Y-%m}-01T08:00:00+05:30", "kind": "reminder",
                          "title": "Recheck the Intraday 5 list", "text": "Run the 5-year check in Settings → Intraday 5",
                          "link": "/app/settings?tab=intraday"})
    except Exception:
        pass

    # personal alerts from the background checks: swing trades,
    # holdings, swing scan (alerts.py, 14 Dec 2026)
    try:
        items += alerts.items(uid, cutoff)
    except Exception:
        pass

    items.sort(key=lambda i: i["ts"], reverse=True)
    items = items[:40]
    seen = _seen_all().get(uid, "")
    for i in items:
        i["unread"] = i["ts"] > seen
    return {"items": items, "unread": sum(1 for i in items if i["unread"]), "seen_at": seen}
