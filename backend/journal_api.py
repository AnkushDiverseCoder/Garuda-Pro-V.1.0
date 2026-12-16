"""
journal_api.py — the Trade Journal's web addresses (mounted by main.py).

    GET    /api/journal                    -> trades + stats + lists (filters; Admin may pass ?user=)
    POST   /api/journal/trades             -> add          PUT /api/journal/trades/{id} -> edit
    POST   /api/journal/trades/{id}/close  -> close (all, or a part)
    POST   /api/journal/trades/{id}/excursion -> best / worst / if-held now (Zerodha 5-minute candles)
    POST/GET /api/journal/trades/{id}/images, DELETE …/images/{file} -> chart pictures on a trade
    GET    /api/journal/review?week=       -> a week: numbers, days, daily notes, review
    PUT    /api/journal/notes/{day}        -> my note for a day     PUT /api/journal/review/{monday} -> my weekly review
    DELETE /api/journal/trades/{id}
    POST   /api/journal/charges            -> Zerodha charges for legs (live, in the form)
    POST   /api/journal/settings           -> my capital + risk % per trade + daily rules
    POST   /api/journal/import/zerodha     -> today's executed Zerodha trades (preview)
    POST   /api/journal/import/file        -> a broker tradebook CSV / Excel (preview)
    POST   /api/journal/import/apply       -> save the reviewed rows (scan trade / own trade per row)
    GET    /api/journal/export.xlsx        -> Excel (trades + summary)
    GET    /api/journal/from-scan/{id}     -> a new trade pre-filled from a scan report
    GET    /api/admin/journal/team         -> every member's numbers (Admin)

Each member works on their own trades only; the Admin can READ anyone's
(?user=) but changes only their own.
"""

import datetime

from fastapi import APIRouter, Body, Request
from fastapi.responses import Response

import auth
import broker_import
import charges
import history
import journal
import journal_notes
import kite_client as kite
import dhan_client
import swing_trades
import market_hours as mh

router = APIRouter()


def _me(request: Request) -> dict:
    return getattr(request.state, "user", None) or {}


def _who(request: Request, user: str = "") -> str:
    """Whose journal to read: your own, or anyone's for the Admin."""
    me = _me(request)
    if user and user != me.get("id") and me.get("role") == "admin":
        return user
    return me.get("id", "unknown")


def _names() -> dict:
    try:
        return {u["id"]: u.get("name") or u["id"] for u in auth.list_users()}
    except Exception:
        return {}


def _scan(hid: str):
    """What the linked scan said, and how the evening checker scored it."""
    if str(hid).startswith("swing:"):           # a Swing Scan pick (swing_trades.py)
        p = swing_trades.get(hid)
        if not p:
            return {"id": hid, "missing": True}
        st = p.get("status")
        return {"id": hid, "title": f"Swing Scan — {p['symbol']} ({p['setup']})", "name": "Swing Scan",
                "when": p["date"], "side": "swing", "target": p["symbol"], "decision": f"BUY above ₹{p['entry']:,}",
                "result": st if st in ("win", "loss", "flat") else None, "result_pnl": None, "result_how": p.get("note")}
    r = history.get(hid)
    if not r:
        return {"id": hid, "missing": True}
    m = r.get("meta") or {}
    res = m.get("result") or {}
    return {"id": hid, "title": r.get("title"), "name": r.get("scan_name"), "when": f"{r.get('date')} · {r.get('time')}",
            "side": m.get("side"), "target": m.get("target"), "decision": m.get("decision") or (m.get("card") or {}).get("decision"),
            "result": res.get("status"), "result_pnl": res.get("pnl_inr"), "result_how": res.get("how")}


def _filters(start="", end="", status="", underlying="", strategy="", style="", q="", kind=""):
    return {"start": start, "end": end, "status": status, "underlying": underlying, "strategy": strategy, "style": style, "q": q,
            "kind": kind if kind in ("scan", "own") else ""}


@router.get("/api/journal")
def journal_all(request: Request, start: str = "", end: str = "", status: str = "", underlying: str = "",
                strategy: str = "", style: str = "", q: str = "", user: str = "", kind: str = ""):
    uid = _who(request, user)
    trades = journal.list_trades(uid, _scan, **_filters(start, end, status, underlying, strategy, style, q, kind))
    return {"user": uid, "user_name": _names().get(uid, uid), "own": uid == _me(request).get("id"),
            "trades": trades, "stats": journal.stats(uid, trades), "meta": journal.meta(uid),
            "today": journal.guard_day(uid),
            "lessons": journal_notes.month_lessons(uid, start, end) if start and end else []}


def _err(e):
    return {"error": str(e)}


@router.post("/api/journal/trades")
def journal_add(request: Request, payload: dict = Body(...)):
    try:
        return {"trade": journal.add(_me(request).get("id"), payload)}
    except ValueError as e:
        return _err(e)


@router.put("/api/journal/trades/{tid}")
def journal_edit(request: Request, tid: int, payload: dict = Body(...)):
    try:
        t = journal.update(_me(request).get("id"), tid, payload)
    except ValueError as e:
        return _err(e)
    return {"trade": t} if t else {"error": "Trade not found."}


@router.post("/api/journal/trades/{tid}/close")
def journal_close(request: Request, tid: int, payload: dict = Body(...)):
    part = payload.get("part")
    try:
        part = float(part) if part not in (None, "") else None
        t = journal.close(_me(request).get("id"), tid, payload.get("exits") or [], payload.get("exit_at") or "", part)
    except (ValueError, TypeError) as e:
        return _err(e)
    return {"trade": t} if t else {"error": "That trade is not open."}


@router.post("/api/journal/trades/{tid}/excursion")
def journal_excursion(request: Request, tid: int):
    """Work out best / worst / if-held for one of my trades now (Zerodha)."""
    import trade_excursion
    t = trade_excursion.measure_one(_me(request).get("id"), tid)
    return {"trade": t} if t else {"error": "Trade not found."}


@router.post("/api/journal/trades/{tid}/images")
def journal_image_add(request: Request, tid: int, payload: dict = Body(...)):
    """Add a chart picture to one of my trades ({content_b64, kind})."""
    import journal_images
    try:
        return {"trade": journal_images.add(_me(request).get("id"), tid, payload.get("content_b64") or "", payload.get("kind") or "other")}
    except ValueError as e:
        return _err(e)


@router.get("/api/journal/trades/{tid}/images")
def journal_image_list(request: Request, tid: int, user: str = ""):
    """A trade's pictures (mine, or a member's for the Admin)."""
    import journal_images
    imgs = journal_images.listing(_who(request, user), tid)
    return {"images": imgs} if imgs is not None else {"error": "Trade not found."}


@router.delete("/api/journal/trades/{tid}/images/{name}")
def journal_image_remove(request: Request, tid: int, name: str):
    import journal_images
    t = journal_images.remove(_me(request).get("id"), tid, name)
    return {"trade": t} if t else {"error": "Trade not found."}


@router.get("/api/journal/review")
def journal_review(request: Request, week: str = "", user: str = ""):
    """One week's numbers, trades by day, daily notes and review (Monday's date)."""
    try:
        wk = week or datetime.date.today().isoformat()
        out = journal_notes.review(_who(request, user), wk)
    except ValueError as e:
        return _err(e)
    me = _me(request)
    return {**out, "own": not user or user == me.get("id")}


@router.put("/api/journal/notes/{day}")
def journal_note_save(request: Request, day: str, payload: dict = Body(...)):
    try:
        return {"note": journal_notes.save_note(_me(request).get("id"), day, payload)}
    except ValueError as e:
        return _err(e)


@router.put("/api/journal/review/{week}")
def journal_review_save(request: Request, week: str, payload: dict = Body(...)):
    try:
        return journal_notes.save_review(_me(request).get("id"), week, payload)
    except ValueError as e:
        return _err(e)


@router.delete("/api/journal/trades/{tid}")
def journal_delete(request: Request, tid: int):
    return {"ok": journal.delete(_me(request).get("id"), tid)}


@router.post("/api/journal/charges")
def journal_charges(payload: dict = Body(...)):
    return charges.for_trade(payload.get("legs") or [], payload.get("style") or "Intraday", payload.get("underlying") or "")


@router.post("/api/journal/settings")
def journal_settings(request: Request, payload: dict = Body(...)):
    return journal.set_settings(_me(request).get("id"), payload.get("capital"), payload.get("risk_pct"),
                                {k: payload[k] for k in journal.RULES if k in payload})


_UNDER = ("BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTY", "SENSEX", "BANKEX")


def _scan_match(rows):
    """14 Dec 2026: mark each imported row that matches a team scan of the SAME
    day (same index, same strike + CE/PE as a leg of the report) as a scan
    trade; everything else is the member's own trade. The member can change it."""
    by_day = {}
    for r in history._read():
        m = r.get("meta") or {}
        if not m.get("side"):
            continue
        legs = (((m.get("card") or {}).get("trade") or {}).get("legs") or [])
        keys = {f'{l.get("strike")}{str(l.get("option_type") or "").upper()}' for l in legs if l.get("strike")}
        if keys:
            by_day.setdefault(str(r.get("created_at", ""))[:10], []).append(
                (str(m.get("target") or r.get("subject") or "").upper(), keys, r))
    for row in rows:
        sym = str(row.get("symbol") or "").upper().replace(" ", "")
        day = str(row.get("entry_date") or "")[:10] or mh.today_ist().isoformat()
        under = next((u for u in _UNDER if sym.startswith(u)), "")
        hit = None
        for target, keys, r in reversed(by_day.get(day, [])):
            if under and target and not target.startswith(under) and target != "STOCK":
                continue
            if any(sym.endswith(k.replace(".0", "")) for k in keys):
                hit = r
                break
        if hit:
            row["scan_id"] = hit["id"]
            row["scan_label"] = f'{hit.get("title") or ""} · {hit.get("time") or ""}'.strip(" ·")
            row["kind"] = "scan"
        else:
            row["kind"] = "own"
    return rows


def _preview(uid, trades, note):
    trades = broker_import.annotate_against_open(trades, journal.open_single_legs(uid))
    try:
        trades = _scan_match(trades)
    except Exception:
        pass
    return {"preview": trades, "count": len(trades), "note": note}


@router.post("/api/journal/import/zerodha")
def journal_import_zerodha(request: Request):
    # 14 Dec 2026: the member's OWN broker — Zerodha, or Dhan (same shapes)
    uid = _me(request).get("id")
    k, err, label = dhan_client.account(uid)
    if err:
        return {"error": err}
    try:
        raw = k.trades()
    except Exception as e:
        return {"error": f"Could not fetch trades from {label}: {e}"}
    fills = broker_import.fills_from_kite(raw)
    if not fills:
        return {"preview": [], "count": 0, "note": f"No executed trades in your {label} account today."}
    trades = broker_import.net_to_trades(fills, source=label)
    return _preview(uid, trades, f"{len(fills)} fills from {label} netted into {len(trades)} rows (today).")


@router.post("/api/journal/import/file")
def journal_import_file(request: Request, payload: dict = Body(...)):
    parsed = broker_import.parse_upload(payload.get("filename") or "", payload.get("content_b64") or "")
    if parsed.get("error") and not parsed.get("fills"):
        return {"error": parsed["error"], "headers": parsed.get("headers", [])}
    src = (payload.get("source") or "Tradebook").strip()
    trades = broker_import.net_to_trades(parsed["fills"], source=src)
    return _preview(_me(request).get("id"), trades, f"{len(parsed['fills'])} fills netted into {len(trades)} rows.")


@router.post("/api/journal/import/apply")
def journal_import_apply(request: Request, payload: dict = Body(...)):
    return journal.apply_import(_me(request).get("id"), payload.get("rows") or [], payload.get("style") or "Intraday")


@router.get("/api/journal/export.xlsx")
def journal_export(request: Request, start: str = "", end: str = "", status: str = "", underlying: str = "",
                   strategy: str = "", style: str = "", q: str = "", user: str = "", kind: str = ""):
    uid = _who(request, user)
    trades = journal.list_trades(uid, **_filters(start, end, status, underlying, strategy, style, q, kind))
    name = _names().get(uid, uid)
    span = f"{start or 'start'} to {end or mh.today_ist().isoformat()}"
    data = journal.workbook(trades, journal.stats(uid, trades), f"Garuda Pro — Trade Journal · {name} · {span}")
    safe = "".join(c for c in name if c.isalnum()) or "Member"
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="Garuda_Trade_Journal_{safe}_{mh.today_ist().isoformat()}.xlsx"'})


def _from_swing(request: Request, hid: str):
    """A Swing Scan pick → a new Swing trade: buy-above price, stop, target, and
    a quantity that risks the member's own risk % of capital (if set)."""
    p = swing_trades.get(hid)
    if not p:
        return {"error": "That swing pick was not found."}
    qty = 1
    try:
        st = journal.settings(_me(request).get("id"))
        cap, pct = float(st.get("capital") or 0), float(st.get("risk_pct") or 2)
        if cap and p["entry"] > p["stop_loss"]:
            qty = max(1, int(cap * pct / 100 // (p["entry"] - p["stop_loss"])))
    except Exception:
        pass
    return {"prefill": {"underlying": p["symbol"], "segment": "Equity", "style": "Swing", "strategy": f"Swing {p['setup']}",
                        "legs": [{"symbol": p["symbol"], "instrument": "EQ", "side": "BUY", "qty": qty, "entry": p["entry"], "exit": None}],
                        "entry_at": datetime.datetime.now().isoformat(timespec="minutes"),
                        "stop_loss": p["stop_loss"], "target": p["target"], "risk_inr": round((p["entry"] - p["stop_loss"]) * qty, 2),
                        "scan_id": hid, "scan_followed": "followed", "source": "Scan"},
            "scan": _scan(hid)}


@router.get("/api/journal/from-scan/{hid}")
def journal_from_scan(request: Request, hid: str):
    """A new trade filled in from a scan report (legs, quantity, stop, target)."""
    if hid.startswith("swing:"):
        return _from_swing(request, hid)
    r = history.get(hid)
    if not r:
        return {"error": "That scan report was not found."}
    m = r.get("meta") or {}
    tr = ((m.get("card") or {}).get("trade")) or {}
    legs = []
    lot = tr.get("lot_size") or m.get("lot_size") or 1
    qty = tr.get("quantity") or ((tr.get("lots") or 1) * lot)
    for l in tr.get("legs") or []:
        if l.get("entry") is None:
            continue
        legs.append({"symbol": l.get("symbol") or f"{r.get('subject')} {l.get('strike')} {l.get('option_type')}",
                     "instrument": l.get("option_type") or "CE", "strike": l.get("strike"),
                     "expiry": tr.get("expiry") or m.get("expiry"), "side": l.get("action") or "BUY",
                     "qty": qty, "entry": l.get("entry"), "exit": None})
    if not legs:
        return {"error": "This scan has no trade to log (NO TRADE)."}
    risk = tr.get("max_loss")
    if risk is None and tr.get("entry_premium") is not None and tr.get("stop_loss") is not None:
        risk = round(abs(tr["entry_premium"] - tr["stop_loss"]) * qty, 2)
    when = str(r.get("created_at") or "")[:16]
    return {"prefill": {"underlying": r.get("subject") or m.get("target"), "segment": "F&O", "style": "Intraday",
                        "strategy": str(m.get("decision") or (m.get("card") or {}).get("decision") or "").strip().capitalize(),
                        "legs": legs, "entry_at": when or datetime.datetime.now().isoformat(timespec="minutes"),
                        "stop_loss": tr.get("stop_loss"), "target": tr.get("target"), "risk_inr": risk,
                        "scan_id": hid, "scan_followed": "followed", "source": "Scan"},
            "scan": _scan(hid)}


@router.get("/api/admin/journal/team")
def journal_team(start: str = "", end: str = ""):
    out = []
    for u in auth.list_users():
        trades = journal.list_trades(u["id"], start=start, end=end)
        st = journal.stats(u["id"], trades)
        last = max((t["entry_at"] or "" for t in trades), default="")
        out.append({"id": u["id"], "name": u.get("name") or u["id"], "role": u.get("role"), "active": u.get("active", True),
                    "trades": st["closed"], "open": st["open"], "win_rate": st["win_rate"], "net_pl": st["net_pl"],
                    "profit_factor": st["profit_factor"], "expectancy": st["expectancy"], "max_drawdown": st["max_drawdown"],
                    "avg_r": st["avg_r"], "mistakes_cost": st["mistakes_cost"], "risk_breaches": len(st["risk_breaches"]),
                    "followed_scan": next((x for x in st["by_scan"] if x["name"] == "Followed the scan"), None),
                    "curve": [p["cum"] for p in st["curve"]][-60:], "last_trade": last})
    out.sort(key=lambda x: -(x["net_pl"] or 0))
    tot = {"members": len(out), "trades": sum(x["trades"] for x in out), "net_pl": round(sum(x["net_pl"] for x in out), 2),
           "mistakes_cost": round(sum(x["mistakes_cost"] for x in out), 2), "risk_breaches": sum(x["risk_breaches"] for x in out)}
    return {"members": out, "total": tot}
