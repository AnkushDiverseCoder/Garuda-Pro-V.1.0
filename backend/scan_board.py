"""
scan_board.py — the Dashboard's "Today's scans" + "Scan results" cards
(owner, 17 Dec 2026: each person sees THEIR OWN scans first).

`board(member, viewer, names)`:
  • member '' / 'me'  → the person looking (viewer)
  • member '<id>'     → that team member
  • member 'all'      → the whole team (the old shared board)
Per tab it gives that person's newest option scan, plus `others`: who else
scanned the same tab today (so a teammate's scan is never hidden).
`people` lists every member with how many scans they ran today, for the
picker. `month` is this month's results for the same person (or team).
Reads Scan History only; changes nothing.
"""

import history
import market_hours
import scan_ledger

SIDES = ("buying", "selling")
TARGETS = ("NIFTY", "BANKNIFTY", "SENSEX", "STOCK")


def _tab(r: dict, names: dict) -> dict:
    m = r.get("meta") or {}
    card = m.get("card") or {}
    return {"side": m.get("side"), "target": m.get("target"), "found": True,
            "label": r.get("title") or "",
            "decision": card.get("decision") or m.get("decision") or "",
            "headline": card.get("headline") or "", "run_at": r.get("created_at") or "",
            "run_by": names.get(r.get("user_id"), r.get("user_id") or ""),
            "run_by_id": r.get("user_id") or "",
            "probs": card.get("probabilities") or m.get("probs") or {}, "best": m.get("best"),
            "legs": ((card.get("trade") or {}).get("legs") or []),
            "result": m.get("result"), "history_id": r.get("id")}


def board(member: str, viewer: str, names: dict, people: list[dict]) -> dict:
    team = member == "all"
    who = viewer if member in ("", "me") else member
    if not team and who != viewer and who not in names:
        who = viewer
    today = market_hours.today_ist().isoformat()

    scans = sorted((r for r in history._read() if (r.get("meta") or {}).get("side") in SIDES),
                   key=lambda r: r.get("created_at", ""), reverse=True)
    newest, others, count = {}, {}, {}
    for r in scans:
        m = r["meta"]
        key = (m.get("side"), (m.get("target") or "").upper())
        uid = r.get("user_id") or ""
        is_today = (r.get("created_at") or "")[:10] == today
        if is_today:
            count[uid] = count.get(uid, 0) + 1
        if team or uid == who:
            newest.setdefault(key, r)
        elif is_today:
            lst = others.setdefault(key, [])
            if uid not in {o["id"] for o in lst}:
                lst.append({"id": uid, "name": names.get(uid, uid), "run_at": r.get("created_at") or "",
                            "decision": ((r["meta"].get("card") or {}).get("decision") or r["meta"].get("decision") or ""),
                            "history_id": r.get("id")})

    tabs = []
    for side in SIDES:
        for target in TARGETS:
            r = newest.get((side, target))
            t = _tab(r, names) if r else {"side": side, "target": target, "found": False}
            t["others"] = others.get((side, target), [])
            tabs.append(t)

    plist = [{"id": p["id"], "name": p.get("name") or p["id"], "today": count.get(p["id"], 0), "me": p["id"] == viewer}
             for p in people if p.get("active", True) or count.get(p["id"])]
    plist.sort(key=lambda p: (not p["me"], not p["today"], p["name"].lower()))

    day = market_hours.today_ist()
    start = day.replace(day=1).isoformat()
    rows = [scan_ledger.row(r, names) for r in scan_ledger.select(start, day.isoformat(), member_id="" if team else who)]
    s = scan_ledger.summary(rows)
    s.pop("by", None)
    return {"member": "all" if team else who, "viewer": viewer, "people": plist, "tabs": tabs,
            "month": {**s, "label": day.strftime("%B %Y"), "start": start, "end": day.isoformat()}}
