"""my_stocks.py — My Analysis, Part 3A: manage what you bought (owner, 18 Dec 2026).

Each person keeps their own list of stocks they bought (from a Part 2 ENTRY card or
typed in by hand, any NSE stock). After the close the app works out ONE next step per
stock with the same rules Part 2 was tested with (entry_scan._track), first match wins:

  1  the price touched your stop                        → Exit (stop hit)
  2  higher momentum Fast and Signal both below 50       → Exit, pick a new Strong stock
  3  the weekly trend turned down                       → Exit
  4  the price reached 1:5                              → Book the profit
  5  higher momentum resting (bearish order above 50)   → Hold — resting, not a sell
  6  price below your buy price                         → Hold, stop at … — never average down
  7  otherwise                                          → Hold, stop at …

NOT rules (tested 18 Dec 2026, backtests/myanalysis_bt/part3_stop_bt.py — both LOWERED
profit by about a fifth): moving the stop to cost at 1:1, booking half at 1:3 and trailing.
1:1 and 1:3 are shown as information only. Notes: results within 7 days, slow trade,
not a Strong company, Daily → 75 min not tested.

OLD HOLDING (owner, 18 Dec 2026): a stock held from before. The buy price stays your average
price (for P&L), but the rules start from the day it is added ("track_from"): old history
cannot give a false exit, the stop may be above the buy price (profit protected), and
1:1 / 1:3 / 1:5 are measured from the close on that day ("start_price") and the stop.
CASH or MTF: how it was paid for. MTF = Zerodha's margin funding (interest every day);
cash and MTF parts of one stock are kept as two rows because their average prices differ.
"Pick from my Zerodha holdings" lists the person's own holdings, cash and MTF apart.

The check reads candles from Kite with any connected login (the viewer's first, then the
Admin's, then any member's). When nobody is connected the list still shows, with
"next step not updated today". A changed next step goes to that person's bell.
"""
import datetime as dt
import json
import re
import threading
import time
import uuid
from pathlib import Path

import alerts
import auth
import config
import ctx
import entry_scan as es
import ipo_list
import kite_client as kite
import market_hours as mh
import quality_list
import stock_facts
import reversal_scan
import family_scan
import secure_store as ss
import stock_tags

_FILE = Path(config.data_path("my_stocks.json"))
_lock = threading.Lock()
_run_lock = threading.Lock()
_state = {"building": False, "done": 0, "total": 0, "error": "", "checked_day": "", "checked_at": "", "by": ""}
PAIRS = ("mw", "wd", "d75", "rev", "gfs")   # rev = Early Reversal (reversal_scan.py), gfs = Family Agrees (family_scan.py)
KINDS = ("pullback", "aggressive", "small", "reversal", "dip", "mom", "")
STEPS = {   # key: (short words, is an action)
    "exit_stop": ("Exit — stop hit", True),
    "exit_htf": ("Exit — higher momentum below 50", True),
    "exit_trend": ("Exit — weekly trend turned down", True),
    "exit_father": ("Exit — weekly RSI (the Father) below 60", True),
    "book5": ("Book the profit — 1:5 reached", True),
    "hold_resting": ("Hold — resting, not a sell", False),
    "hold_below": ("Hold — below your buy price", False),
    "hold": ("Hold", False),
}
_SYM = re.compile(r"^[A-Z0-9&_-]{1,20}$")


# ---------------------------------------------------------------- storage
def _read() -> dict:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8")) or {}
    except Exception:
        return {}


def _write(d: dict) -> None:
    ss.write_text_atomic(_FILE, json.dumps(d, ensure_ascii=False, separators=(",", ":")))


def _num(v, name: str, positive: bool = True) -> float:
    try:
        x = float(v)
    except Exception:
        raise ValueError(f"{name}: please type a number.")
    if positive and x <= 0:
        raise ValueError(f"{name} must be more than 0.")
    return x


def _date(v, name: str = "Date") -> str:
    s = str(v or "").strip()
    try:
        d = dt.date.fromisoformat(s[:10])
    except Exception:
        raise ValueError(f"{name}: please pick a date.")
    if d > mh.today_ist():
        raise ValueError(f"{name} cannot be in the future.")
    return s[:16] if len(s) > 10 else s[:10]


def _clean(p: dict, old: dict | None = None) -> dict:
    o = dict(old or {})
    if not old:
        sym = re.sub(r"\s+", "", str(p.get("symbol") or "").upper()).removeprefix("NSE:")
        if not _SYM.match(sym):
            raise ValueError("Please type the NSE symbol, for example ITC or TCS.")
        o["symbol"] = sym
    if "pair" in p or not old:
        o["pair"] = p.get("pair") if p.get("pair") in PAIRS else "wd"
    if "rsi" in p or not old or "pair" in p:
        o["rsi"] = 14 if str(p.get("rsi", o.get("rsi"))) == "14" else 9   # Family Agrees setting (RSI 9 / 14)
    if "kind" in p or not old:
        o["kind"] = p.get("kind") if p.get("kind") in KINDS else ""
    if "buy_date" in p or not old:
        o["buy_date"] = _date(p.get("buy_date"), "Buy date")
    if "price" in p or not old:
        o["price"] = round(_num(p.get("price"), "Buy price"), 2)
    if "qty" in p or not old:
        o["qty"] = int(_num(p.get("qty"), "Quantity"))
    if "stop" in p or not old:
        o["stop"] = round(_num(p.get("stop"), "Stop"), 2)
    if "old" in p or not old:
        o["old"] = bool(p.get("old"))
    if "funding" in p or not old:
        o["funding"] = "mtf" if p.get("funding") == "mtf" else "cash"
    if o["old"]:
        if "track_from" not in o:
            o["track_from"] = mh.today_ist().isoformat()
            o["start_price"] = None
    else:
        o.pop("track_from", None); o.pop("start_price", None)
        if o["stop"] >= o["price"]:
            raise ValueError("The stop must be below your buy price.")
    if "note" in p or not old:
        o["note"] = str(p.get("note") or "")[:300]
    if "addon" in p or not old:
        o["addon"] = bool(p.get("addon")) and not o["old"]    # an add-on buy on a fresh ENTRY
    sold = sum(s["qty"] for s in o.get("sales", []))
    if o["qty"] < sold:
        raise ValueError(f"You have already sold {sold}; the quantity cannot be less than that.")
    return o


def _company(sym: str) -> str:
    for r in (quality_list._read() or {}).get("rows") or []:
        if r.get("symbol") == sym:
            return r.get("company") or ""
    return ""


def add(uid: str, p: dict) -> dict:
    row = _clean(p)
    row.update(id=uuid.uuid4().hex[:10], company=_company(row["symbol"]), sales=[], steps=[], check=None,
               created=mh.now_ist().isoformat(timespec="seconds"))
    with _lock:
        d = _read()
        d.setdefault(uid, []).append(row)
        _write(d)
    start(uid, only=uid)
    return row


def edit(uid: str, sid: str, p: dict) -> dict:
    with _lock:
        d = _read()
        rows = d.get(uid, [])
        i = next((k for k, r in enumerate(rows) if r["id"] == sid), None)
        if i is None:
            raise KeyError("not found")
        rows[i] = _clean(p, rows[i])
        rows[i]["check"] = None if any(k in p for k in ("pair", "buy_date", "price", "stop", "old")) else rows[i].get("check")
        _write(d)
        row = rows[i]
    start(uid, only=uid)
    return row


def sell(uid: str, sid: str, p: dict) -> dict:
    with _lock:
        d = _read()
        row = next((r for r in d.get(uid, []) if r["id"] == sid), None)
        if not row:
            raise KeyError("not found")
        left = row["qty"] - sum(s["qty"] for s in row.get("sales", []))
        q = int(_num(p.get("qty"), "Quantity sold"))
        if q > left:
            raise ValueError(f"You hold {left}; you cannot sell more than that.")
        sale = {"date": _date(p.get("date"), "Sale date"), "qty": q, "price": round(_num(p.get("price"), "Sale price"), 2)}
        row.setdefault("sales", []).append(sale)
        row.setdefault("steps", []).append({"date": sale["date"], "step": "sold",
                                            "text": f"Sold {q} at ₹{sale['price']:,.2f}" + (" — position closed" if q == left else "")})
        _write(d)
        return row


# ---------------------------------------------------------------- option legs (Part 3B)
def _row_of(d, uid, sid):
    row = next((r for r in d.get(uid, []) if r["id"] == sid), None)
    if not row:
        raise KeyError("not found")
    return row


def add_leg(uid: str, sid: str, p: dict) -> dict:
    """Record an option I sold (call) or bought (put) against this stock."""
    typ = p.get("type") if p.get("type") in ("CE", "PE") else None
    side = p.get("side") if p.get("side") in ("sell", "buy") else None
    if not typ or not side:
        raise ValueError("Please choose Sold call or Bought put.")
    try:
        exp = dt.date.fromisoformat(str(p.get("expiry"))[:10])
    except ValueError:
        raise ValueError("Please choose the expiry date.")
    leg = {"id": uuid.uuid4().hex[:8], "type": typ, "side": side,
           "strike": round(_num(p.get("strike"), "Strike"), 2), "expiry": exp.isoformat(),
           "price": round(_num(p.get("price"), "Premium"), 2), "lots": int(_num(p.get("lots"), "Lots")),
           "lot": int(_num(p.get("lot"), "Lot size")), "date": _date(p.get("date"), "Date"), "closed": None}
    with _lock:
        d = _read()
        row = _row_of(d, uid, sid)
        leg["symbol"] = row["symbol"]
        row.setdefault("legs", []).append(leg)
        word = "Sold" if side == "sell" else "Bought"
        row.setdefault("steps", []).append({"date": leg["date"], "step": "leg",
                                            "text": f"{word} {leg['lots']} lot {leg['strike']:g} {typ} ({exp:%d %b}) at ₹{leg['price']:,.2f}"})
        _write(d)
        return leg


def close_leg(uid: str, sid: str, lid: str, p: dict) -> dict:
    """Bought back / sold / expired: the price it was closed at (0 if it expired worthless)."""
    with _lock:
        d = _read()
        row = _row_of(d, uid, sid)
        leg = next((l for l in row.get("legs", []) if l["id"] == lid), None)
        if not leg:
            raise KeyError("not found")
        px = p.get("price")
        px = 0.0 if px in (None, "") else _num(px, "Price")
        leg["closed"] = {"date": _date(p.get("date"), "Date"), "price": round(px, 2), "how": str(p.get("how") or "")[:20]}
        row.setdefault("steps", []).append({"date": leg["closed"]["date"], "step": "leg",
                                            "text": f"Closed {leg['strike']:g} {leg['type']} at ₹{px:,.2f}"})
        _write(d)
        return leg


def delete_leg(uid: str, sid: str, lid: str) -> bool:
    with _lock:
        d = _read()
        row = _row_of(d, uid, sid)
        n = len(row.get("legs", []))
        row["legs"] = [l for l in row.get("legs", []) if l["id"] != lid]
        _write(d)
        return len(row["legs"]) < n


def options(uid: str, sid: str, viewer: str) -> dict:
    """Part 3B box: the option idea + my recorded legs with live price, result and next steps."""
    import option_ideas as oi
    rows = _read().get(uid, [])
    row = next((r for r in rows if r["id"] == sid), None)
    if not row:
        raise KeyError("not found")
    held = sum(r["qty"] - sum(x["qty"] for x in r.get("sales", [])) for r in rows if r["symbol"] == row["symbol"])
    login = _data_login(viewer)
    try:
        res = (stock_tags._results() or {}).get(row["symbol"])
    except Exception:
        res = None
    idea = oi.idea(login, row, held, res) if login else {"error": "Live option prices need a connected Zerodha login."}
    legs = row.get("legs", [])
    marks = oi.leg_marks(login, legs) if login else {}
    spot = idea.get("spot") or (row.get("check") or {}).get("close")
    view_legs = []
    for l in legs:
        m = marks.get(l["id"])
        view_legs.append({**l, "mark": m, "pnl": oi.leg_pnl(l, m),
                          "next": [] if l.get("closed") else oi.guidance(l, m, row.get("check") or {}, spot)})
    booked = sum(x["pnl"] for x in view_legs if x.get("closed") and x["pnl"] is not None)
    return {"idea": idea, "legs": view_legs, "income_booked": round(booked, 2),
            "income_open": round(sum(x["pnl"] for x in view_legs if not x.get("closed") and x["pnl"] is not None), 2)}


_charts = {}


def chart(uid: str, sid: str, viewer: str) -> dict:
    """Candles of the guiding (lower) timeframe and the higher momentum lines, for the stock page
    charts (owner, 18 Dec 2026: "beautiful statistics … light colours"). Kept 10 minutes."""
    row = next((r for r in _read().get(uid, []) if r["id"] == sid), None)
    if not row:
        raise KeyError("not found")
    sym, pair = row["symbol"], row["pair"]
    key = (sym, pair, row.get("rsi", 9) if pair == "gfs" else 14)
    hit = _charts.get(key)
    if hit and time.time() - hit[0] < 600:
        return hit[1]
    login = _data_login(viewer)
    if not login:
        return {"error": "The chart needs a connected Zerodha login."}
    ctx.set_current_user(login)
    tok = kite.get_token(sym)
    if not tok:
        return {"error": f"{sym}: not found on NSE."}
    D = es._closed_daily(es._daily(sym, tok))
    W, M = es._group(D, "W"), es._group(D, "M")
    lo_rows, hi_rows = {"mw": (W, M), "wd": (D, W), "d75": (D, D), "rev": (D, D), "gfs": (D, W)}[pair]
    lo, hi = es._prep(lo_rows), es._prep(hi_rows)
    keep = {"mw": 160, "wd": 400, "d75": 400, "rev": 400, "gfs": 400}[pair]
    r1 = lambda v: None if v is None else round(v, 2)
    out = {"symbol": sym, "pair": pair,
           "candles": [{"t": str(x["t"])[:10], "o": r1(x["o"]), "h": r1(x["h"]), "l": r1(x["l"]), "c": r1(x["c"])}
                       for x in lo_rows[-keep:]],
           "momentum": [{"t": hi["t"][j][:10], "R": r1(hi["R"][j]), "G": r1(hi["G"][j]), "B": r1(hi["B"][j])}
                        for j in range(max(0, hi["n"] - 48), hi["n"])]}
    try:
        out["facts"] = stock_facts.facts(D, W, M, pair, key[2])   # reasons in the "What to do now" table
    except Exception:
        out["facts"] = None
    _charts[key] = (time.time(), out)
    return out


def _leg_bells(uid: str, row: dict) -> None:
    """Once a day: a bell for each open leg that needs action."""
    open_ = [l for l in row.get("legs", []) if not l.get("closed")]
    if not open_:
        return
    import option_ideas as oi
    login = _data_login(uid)
    marks = oi.leg_marks(login, open_) if login else {}
    c = row.get("check") or {}
    for l in open_:
        for g in oi.guidance(l, marks.get(l["id"]), c, c.get("close")):
            if g["kind"] == "info":
                continue
            alerts.add(uid, "mystock", f"{row['symbol']} {l['strike']:g} {l['type']}: {g['text'].split(':')[0]}", g["text"],
                       f"/app/analysis/mine/stock/{row['id']}", key=f"mystock:leg:{l['id']}:{g['kind']}:{mh.today_ist()}")


def delete(uid: str, sid: str) -> bool:
    with _lock:
        d = _read()
        rows = d.get(uid, [])
        keep = [r for r in rows if r["id"] != sid]
        if len(keep) == len(rows):
            return False
        d[uid] = keep
        _write(d)
        return True


# ---------------------------------------------------------------- figures for the screen
def _grades() -> dict:
    """Part 1 grade of every listed stock; Strong when either list (NIFTY 500 or IPOs) says Strong."""
    g = {r["symbol"]: r.get("grade") for r in (ipo_list._read() or {}).get("rows") or []}
    for r in (quality_list._read() or {}).get("rows") or []:
        if g.get(r["symbol"]) != "investable":
            g[r["symbol"]] = r.get("grade")
    return g


def _strong() -> set:
    return {s for s, g in _grades().items() if g == "investable"}


def _moves() -> list:
    """Part 1 grade moves of both lists, newest first."""
    log = ((quality_list._read() or {}).get("changes") or []) + ((ipo_list._read() or {}).get("changes") or [])
    return sorted(log, key=lambda c: c.get("date", ""), reverse=True)


def _strong_watch(row: dict, grades: dict, moves: list) -> bool:
    """Held stock that STOPS being Strong (owner, 19 Dec 2026): remember the day once and say so.
    Information, not a sell rule — selling on a grade drop was never tested; the chart rules
    still decide the exit, but no add-on is allowed (add-ons need a Strong company).
    Returns True the first time it is seen lost (one bell)."""
    sym, g = row["symbol"], grades.get(row["symbol"])
    if g == "investable":
        row["strong_seen"] = True
        row.pop("strong_lost", None)
        return False
    if row.get("strong_lost"):
        row["strong_lost"]["grade"] = g or ""
        return False
    move = next((c for c in moves if c.get("symbol") == sym and c.get("from") == "investable"
                 and c.get("date", "") >= (row.get("buy_date") or "")), None)
    gone = row.get("strong_seen") and sym not in grades       # left the NIFTY 500 and is not in the IPO list
    if not move and not gone:
        return False   # never Strong while held, or only a figure went missing (Part 1 does not count that as a move)
    row["strong_lost"] = {"date": (move or {}).get("date") or mh.today_ist().isoformat(), "grade": g or ""}
    return True


_q = {"at": 0.0, "data": {}}


def _quotes(symbols: list, prefer: str) -> dict:
    """Live price (LTP) for the open stocks, with any connected login; kept for 60 seconds."""
    want = sorted(set(symbols))
    if not want:
        return {}
    if time.time() - _q["at"] < 60 and all(s in _q["data"] for s in want):
        return _q["data"]
    login = _data_login(prefer)
    if not login:
        return _q["data"]
    try:
        ctx.set_current_user(login)
        res = kite.get_kite(login).quote([f"NSE:{s}" for s in want]) or {}
        _q["data"].update({k.split(":", 1)[1]: {"ltp": v.get("last_price"), "at": mh.stamp("%d %b %H:%M")}
                           for k, v in res.items() if v.get("last_price")})
        _q["at"] = time.time()
    except Exception:
        pass
    return _q["data"]


def view(row: dict, strong: set, owner: str = "", owner_name: str = "", live: dict | None = None, addon: dict | None = None) -> dict:
    sold = sum(s["qty"] for s in row.get("sales", []))
    left = row["qty"] - sold
    booked = sum((s["price"] - row["price"]) * s["qty"] for s in row.get("sales", []))
    c = row.get("check") or {}
    q = (live or {}).get(row["symbol"]) or {}
    now = q.get("ltp") or c.get("close")
    open_pnl = (now - row["price"]) * left if now is not None and left > 0 else 0.0
    ref = _ref(row)
    risk = ref - row["stop"] if ref is not None else None
    t = (lambda n: ref + n * risk) if risk and risk > 0 else (lambda n: None)
    return {**row, "addon_box": addon, "owner": owner, "owner_name": owner_name, "left": left, "ltp": q.get("ltp"), "ltp_at": q.get("at"), "price_now": now, "closed": left <= 0, "booked": booked,
            "invested": row["price"] * left, "value": (now if now is not None else row["price"]) * left,
            "open_pnl": open_pnl, "open_pct": (now - row["price"]) / row["price"] * 100 if now is not None else None,
            "ref": ref, "risk": risk if risk and risk > 0 else None, "t1": t(1), "t3": t(3), "t5": t(5),
            "strong": row["symbol"] in strong, "fresh": c.get("checked_day") == mh.today_ist().isoformat() or not _due_now(),
            "step_label": STEPS.get(c.get("step"), ("", False))[0], "action": STEPS.get(c.get("step"), ("", False))[1]}


MAX_ADDON = 3


def _open(r):
    return r["qty"] > sum(x["qty"] for x in r.get("sales", []))


def addons(rows: list, strong: set) -> dict:
    """{row id: add-on box} for one person's rows. Tested rule (sip_addon_bt, 18 Dec 2026):
    a fresh ENTRY on a Strong stock you hold, price above your average, at most 3 add-ons open;
    each add-on has its own stop. Shown on the first open row of the stock only."""
    out, by = {}, {}
    for r in rows:
        if _open(r):
            by.setdefault(r["symbol"], []).append(r)
    for sym, rs_ in by.items():
        rs_.sort(key=lambda r: (bool(r.get("addon")), r["buy_date"], r.get("created", "")))
        fe = next(((r.get("check") or {}).get("fresh_entry") for r in rs_ if (r.get("check") or {}).get("fresh_entry")), None)
        if not fe:
            continue
        left = lambda r: r["qty"] - sum(x["qty"] for x in r.get("sales", []))
        qty = sum(left(r) for r in rs_)
        avg = sum(r["price"] * left(r) for r in rs_) / qty if qty else 0
        n_add = sum(1 for r in rs_ if r.get("addon"))
        done = any(r.get("addon") and r["buy_date"] >= fe["date"][:10] for r in rs_)
        why = ("" if not done else "You have already added on this ENTRY.") or \
              ("" if sym in strong else "Not a Strong company — the add-on rule was tested on Strong companies only.") or \
              ("" if fe["price"] > avg else f"The price ₹{fe['price']:,.2f} is not above your average ₹{avg:,.2f} — no averaging down.") or \
              ("" if n_add < MAX_ADDON else f"You already hold {n_add} add-ons (the most is {MAX_ADDON}).")
        out[rs_[0]["id"]] = {**fe, "avg": round(avg, 2), "addons": n_add, "allowed": not why, "why": why}
    return out


def _ref(row: dict):
    """The price the trade plan is measured from: the buy price, or for an old holding
    the close on the day it was added (known after the first check)."""
    return row.get("start_price") if row.get("old") else row["price"]


def listing(viewer: str, member: str = "", admin: bool = False) -> dict:
    d = _read()
    strong = _strong()
    try:
        users = auth.list_users()
    except Exception:
        users = []
    names = {u["id"]: u.get("name") or u["id"] for u in users}
    who = viewer
    if admin and member:
        who = member
    owners = list(d) if who == "all" else [who]
    live = _quotes([r["symbol"] for o in owners for r in d.get(o, []) if r["qty"] > sum(x["qty"] for x in r.get("sales", []))], viewer)
    ad = {k: v for o in owners for k, v in addons(d.get(o, []), strong).items()}
    rows = [view(r, strong, o, names.get(o, o), live, ad.get(r["id"])) for o in owners for r in d.get(o, [])]
    rows.sort(key=lambda r: (r["closed"], not r["action"], r["symbol"]))
    live = [r for r in rows if not r["closed"]]
    tot = {"invested": sum(r["invested"] for r in live), "value": sum(r["value"] for r in live),
           "open_pnl": sum(r["open_pnl"] for r in live), "booked": sum(r["booked"] for r in rows),
           "act": sum(1 for r in live if r["action"]), "open": len(live), "closed": len(rows) - len(live)}
    people = []
    if admin:
        people = [{"id": u["id"], "name": names[u["id"]], "today": 0, "me": u["id"] == viewer}
                  for u in users if u.get("active", True) or d.get(u["id"])]
    last = _state["checked_at"] or _last_checked(d)
    err = _state["error"]
    if err.startswith("Next step not updated") and last.startswith(mh.stamp("%d %b %Y")):
        err = ""                                  # today's check is already there
    return {"rows": rows, "totals": tot, "people": people, "member": "all" if who == "all" else ("" if who == viewer else who),
            "building": _state["building"], "done": _state["done"], "total": _state["total"], "error": err,
            "checked_at": last, "due": _due_now()}


def one(uid: str, sid: str) -> dict | None:
    row = next((r for r in _read().get(uid, []) if r["id"] == sid), None)
    if not row:
        return None
    q = next((r for r in (quality_list._read() or {}).get("rows") or [] if r.get("symbol") == row["symbol"]), None)
    try:
        tags = stock_tags.get()
        tag = tags["tags"].get(row["symbol"]) or {}
        note = tags.get("results_note", "")
    except Exception:
        tag, note = {}, ""
    mine = [r for r in _read().get(uid, []) if _open(r)]
    live = _quotes(list(dict.fromkeys([row["symbol"]] + [r["symbol"] for r in mine])), uid)
    held = sum(r["qty"] - sum(x["qty"] for x in r.get("sales", [])) for r in mine if r["symbol"] == row["symbol"])
    strong = _strong()
    ad = addons(_read().get(uid, []), strong)
    # this stock's share of all bought stocks (the "What to do now" table: part profit)
    val = {}
    for r in mine:
        val[r["symbol"]] = val.get(r["symbol"], 0) + view(r, strong, live=live)["value"]
    tot, own = sum(val.values()), val.get(row["symbol"], 0)
    share = {"stocks": len(val), "value": round(tot, 2), "stock_value": round(own, 2), "share": round(own / tot * 100, 1) if tot else None}
    return {"row": view(row, strong, live=live, addon=ad.get(row["id"])), "held_total": held, "portfolio": share, "quality": q and {k: q.get(k) for k in ("grade", "score", "price_tag", "industry", "company")},
            "tags": tag, "results_note": note}


def suggest(sym: str, pair: str) -> dict:
    """Suggested stop for a stock typed in by hand: the Part 2 rule (2nd swing low; the
    nearest if the 2nd is more than 35 % away), from candles already on the server."""
    sym = str(sym or "").upper().strip()
    pair = pair if pair in PAIRS else "wd"
    try:
        rows = json.loads((es._DIR / f"{sym}.json").read_text(encoding="utf-8"))
    except Exception:
        return {"found": False}
    if pair == "d75" or len(rows) < 60:
        return {"found": False}
    D = es._closed_daily(rows)
    lo = es._prep(es._group(D, "W") if pair == "mw" else D)
    i = lo["n"] - 1
    e = lo["c"][i]
    p = [v for v in es._pivots(lo, i) if v < e]
    if not p:
        return {"found": False}
    s2 = p[1] if len(p) > 1 else None
    stop = s2 if s2 and (e - s2) / e * 100 <= es.MAX_STOP else p[0]
    return {"found": True, "stop": stop, "nearest": p[0], "second": s2, "close": e, "as_of": lo["t"][i],
            "company": _company(sym)}


def zerodha_holdings(uid: str) -> dict:
    """The person's OWN broker holdings, cash and MTF apart, for "Pick from my Zerodha holdings"."""
    import dhan_client
    ctx.set_current_user(uid)
    k, err, label = dhan_client.account(uid)
    if err:
        return {"error": err, "rows": []}
    try:
        raw = k.holdings() or []
    except Exception:
        return {"error": f"{label} did not return your holdings just now. Please try again in a minute.", "rows": []}
    mine = {(r["symbol"], r.get("funding", "cash")) for r in _read().get(uid, [])
            if r["qty"] > sum(x["qty"] for x in r.get("sales", []))}
    out = []
    for h in raw:
        sym = str(h.get("tradingsymbol") or "").upper()
        if not sym or (h.get("exchange") or "NSE") not in ("NSE", "BSE"):
            continue
        m = h.get("mtf") or {}
        cash = int(float(h.get("quantity") or 0) + float(h.get("t1_quantity") or 0) + float(h.get("collateral_quantity") or 0))
        mq = int(float(m.get("quantity") or 0))
        avg, ltp = float(h.get("average_price") or 0), float(h.get("last_price") or 0)
        mavg = float(m.get("average_price") or 0) or avg
        # Zerodha's average_price is for ALL the shares (cash + MTF together), so the cash
        # part's own average = (all × average − MTF × MTF average) ÷ cash shares
        cavg = (avg * (cash + mq) - mavg * mq) / cash if cash and mq else avg
        for fund, q, a in (("cash", cash, cavg), ("mtf", mq, mavg)):
            if q > 0:
                out.append({"symbol": sym, "company": _company(sym), "funding": fund, "qty": q, "avg": round(a, 2),
                            "ltp": round(ltp, 2), "added": (sym, fund) in mine})
    out.sort(key=lambda r: (r["added"], r["symbol"], r["funding"]))
    return {"rows": out, "broker": label}


def _last_checked(d: dict) -> str:
    ts = [r["check"].get("checked_at", "") for rows in d.values() for r in rows if r.get("check")]
    return max(ts) if ts else ""


# ---------------------------------------------------------------- the daily check
def _due_now() -> bool:
    """A fresh check is due: not checked today, and today's candle is final (or no trading today)."""
    if _state["checked_day"] == mh.today_ist().isoformat():
        return False
    now = mh.now_ist()
    trading = now.weekday() < 5 and not mh.nse_holiday(now.date())
    return (not trading) or mh.daily_candle_final()


def _idx(lo: dict, buy: str) -> int:
    """The lower-timeframe candle that holds the buy (its close ≈ the entry in the test)."""
    for j, t in enumerate(lo["t"]):
        if t >= buy:
            return j
    return lo["n"] - 1


def _check_rev(row: dict, D: list, results: dict, strong: set) -> dict:
    """Part 2 Early Reversal trade (owner, 20 Dec 2026): the tested exits only — stop (the panic low),
    book at 1:5, 1:3 noted on the way; after 120 trading days the test closed at that day's price."""
    sym = row["symbol"]
    start = row.get("track_from") if row.get("old") else row["buy_date"]
    t = [x["t"] for x in D]
    i = next((j for j, d in enumerate(t) if d >= start), len(t) - 1)
    if row.get("old"):
        i = max([j for j, d in enumerate(t) if d[:10] <= start] or [len(t) - 1])
        row["start_price"] = D[i]["c"]
    ref = _ref(row)
    if ref - row["stop"] <= 0:
        raise RuntimeError(f"{sym}: the stop is at or above the price the plan starts from — please edit the stop")
    f = reversal_scan.follow(D, t[i], ref, row["stop"])
    n = len(D) - 1
    risk = ref - row["stop"]
    end = t.index(f["closed"]) if f["closed"] in t and f["status"] in ("stop_hit", "target5") else n
    hit1 = next((t[j] for j in range(i + 1, end + 1) if D[j]["h"] >= ref + risk), None)
    close = D[-1]["c"]
    step = {"stop_hit": "exit_stop", "target5": "book5"}.get(f["status"]) or ("hold_below" if close < row["price"] else "hold")
    lo = es._prep(D)
    res = results.get(sym)
    soon = bool(res and 0 <= (dt.date.fromisoformat(res) - mh.today_ist()).days <= 7)
    return {"step": step, "step_date": f["closed"] if step in ("exit_stop", "book5") else t[n], "step_price": None,
            "as_of": t[n], "close": close, "lo_as_of": t[n], "htf": None, "htf_lines": None, "ltf_lines": es._lines(lo, n),
            "landed": True, "armed": True, "htf_candles": 0, "htf_short": False, "weekly": None,
            "hit1": hit1, "hit3": f["hit3"], "held": n - i, "slow": n - i >= reversal_scan.HOLD_MAX,
            "start_price": row.get("start_price"), "fresh_entry": None, "results": res, "results_soon": soon,
            "fib": es._fib(lo, n), "strong": sym in strong,
            "checked_day": mh.today_ist().isoformat(), "checked_at": mh.stamp("%d %b %Y %H:%M")}


def _check_gfs(row: dict, D: list, W: list, results: dict, strong: set) -> dict:
    """Part 2 Family Agrees trade (owner, 20 Dec 2026): exit at the stop, or when the Father (closed
    weekly RSI, the row's setting 9 / 14) falls below 60. 1:3 / 1:5 are information only."""
    sym, n = row["symbol"], row.get("rsi", 9)
    start = row.get("track_from") if row.get("old") else row["buy_date"]
    t = [x["t"] for x in D]
    i = next((j for j, d in enumerate(t) if d >= start), len(t) - 1)
    if row.get("old"):
        i = max([j for j, d in enumerate(t) if d[:10] <= start] or [len(t) - 1])
        row["start_price"] = D[i]["c"]
    ref = _ref(row)
    if ref - row["stop"] <= 0:
        raise RuntimeError(f"{sym}: the stop is at or above the price the plan starts from — please edit the stop")
    wR = family_scan.hc.rsi([x["c"] for x in W], n)
    wmap = family_scan.closed_map(t, [x["t"] for x in W])
    f = family_scan.follow(D, i, row["stop"], wR, wmap) if i < len(t) - 1 else {"status": "open", "on": None, "hit3": None}
    n_ = len(D) - 1
    risk = ref - row["stop"]
    end = f["on"] if f["on"] is not None else n_
    hit1 = next((t[j] for j in range(i + 1, end + 1) if D[j]["h"] >= ref + risk), None)
    close = D[-1]["c"]
    step = {"stop_hit": "exit_stop", "exit_father": "exit_father"}.get(f["status"]) or ("hold_below" if close < row["price"] else "hold")
    k = wmap[n_]
    fam = family_scan.check_one(D, W, es._group(D, "M"), n) or {}
    lo = es._prep(D)
    res = results.get(sym)
    soon = bool(res and 0 <= (dt.date.fromisoformat(res) - mh.today_ist()).days <= 7)
    return {"step": step, "step_date": t[f["on"]] if f["on"] is not None else t[n_], "step_price": f.get("price") if f["status"] == "exit_father" else None,
            "as_of": t[n_], "close": close, "lo_as_of": t[n_], "htf": None, "htf_lines": None, "ltf_lines": es._lines(lo, n_),
            "landed": True, "armed": True, "htf_candles": 0, "htf_short": False, "weekly": None,
            "family": {"rsi": n, "gf": fam.get("gf"), "f": fam.get("f"), "son": fam.get("son"),
                       "f_date": W[k]["t"] if k >= 0 else None},
            "hit1": hit1, "hit3": f.get("hit3"), "held": n_ - i, "slow": False,
            "start_price": row.get("start_price"), "fresh_entry": None, "results": res, "results_soon": soon,
            "fib": es._fib(lo, n_), "strong": sym in strong,
            "checked_day": mh.today_ist().isoformat(), "checked_at": mh.stamp("%d %b %Y %H:%M")}


def check_row(row: dict, results: dict, strong: set) -> dict:
    sym, pair = row["symbol"], row["pair"]
    tok = kite.get_token(sym)
    if not tok:
        raise RuntimeError(f"{sym}: not found on NSE (check the symbol)")
    D = es._closed_daily(es._daily(sym, tok))
    if len(D) < 60:
        raise RuntimeError(f"{sym}: not enough price history yet")
    W, M = es._group(D, "W"), es._group(D, "M")
    if pair == "rev":
        return _check_rev(row, D, results, strong)
    if pair == "gfs":
        return _check_gfs(row, D, W, results, strong)
    lo_rows, hi_rows = {"mw": (W, M), "wd": (D, W), "d75": (None, D)}[pair]
    if pair == "d75":
        lo_rows = es._m75(tok)
    lo, hi, Wp = es._prep(lo_rows), es._prep(hi_rows), es._prep(W)
    hmap, wv = es._closed_map(lo, hi), es._weekly_verdict(lo, Wp)
    start = row.get("track_from") if row.get("old") else row["buy_date"]
    i, n = _idx(lo, start), lo["n"] - 1
    if row.get("old"):
        # the last closed candle on or before the day it was added: the rules start there
        i = max([j for j, t in enumerate(lo["t"]) if t[:10] <= start] or [n])
        row["start_price"] = lo["c"][i]        # re-read each check: Kite may correct a late candle
    ref = _ref(row)
    risk = ref - row["stop"]
    if risk <= 0:
        raise RuntimeError(f"{sym}: the stop is at or above the price the plan starts from — please edit the stop")
    plan = {"stop": row["stop"], "t3": ref + 3 * risk, "t5": ref + 5 * risk}
    slow = es.PAIRS[pair][4]
    tr = es._track(lo, hi, hmap, wv, i, plan, 10 ** 9, slow) if i < n else {"status": "open", "held": 0, "slow": False, "hit3": None}
    landed = any(es._land(hi, hmap[j]) for j in range(i + 1, n + 1))
    armed = wv[i] != -1 or any(wv[j] != -1 for j in range(i + 1, n + 1))
    k = hmap[n]
    hl = None if k < 0 else {"date": hi["t"][k], **{x: (round(hi[x][k], 1) if hi[x][k] is not None else None) for x in ("R", "G", "B")}}
    end = lo["t"].index(tr["date"]) if tr.get("date") in lo["t"] and tr["status"] != "open" else n
    hit1 = next((lo["t"][j] for j in range(i + 1, end + 1) if lo["h"][j] >= ref + risk), None)
    htf = es._htf(hi, hmap[n])
    close = D[-1]["c"]
    st = tr["status"]
    step = {"stop_hit": "exit_stop", "exit_htf": "exit_htf", "exit_trend": "exit_trend", "target5": "book5"}.get(st)
    if not step:
        step = "hold_resting" if htf == "resting" else "hold_below" if close < row["price"] else "hold"
    # a fresh Part 2 ENTRY after the buy (or after the rules started) = an add-on chance
    fresh = None
    try:
        a = es.analyse(pair, lo_rows, hi_rows, W)
        e = (a or {}).get("entry")
        if a and a["status"] == "entry" and e and e["date"] > lo["t"][i] and step.startswith("hold"):
            fresh = {k: e.get(k) for k in ("date", "kind", "price", "stop", "risk_pct", "t3", "t5", "qty")}
    except Exception:
        fresh = None
    res = results.get(sym)
    soon = bool(res and 0 <= (dt.date.fromisoformat(res) - mh.today_ist()).days <= 7)
    return {"step": step, "step_date": tr.get("date") or lo["t"][n], "step_price": tr.get("price"),
            "as_of": D[-1]["t"], "close": close, "lo_as_of": lo["t"][n],
            "htf": htf, "htf_lines": hl, "ltf_lines": es._lines(lo, n),
            "landed": landed, "armed": armed, "htf_candles": hi["n"], "htf_short": hl is None or hl["B"] is None,
            "weekly": {1: "BULLISH", -1: "BEARISH", 0: "MIXED"}[wv[n]],
            "hit1": hit1, "hit3": tr.get("hit3"), "held": tr.get("held", n - i), "slow": bool(tr.get("slow")),
            "start_price": row.get("start_price"), "fresh_entry": fresh, "results": res, "results_soon": soon, "fib": es._fib(lo, n), "strong": sym in strong,
            "checked_day": mh.today_ist().isoformat(), "checked_at": mh.stamp("%d %b %Y %H:%M")}


def _bell(uid: str, row: dict, c: dict, first: bool) -> None:
    label, action = STEPS[c["step"]]
    if first and not action:
        return
    left = row["qty"] - sum(s["qty"] for s in row.get("sales", []))
    if left <= 0:
        return
    stop = f" Stop ₹{row['stop']:,.2f}." if not action else ""
    alerts.add(uid, "mystock", f"{row['symbol']}: {label}",
               f"Close ₹{c['close']:,.2f} on {c['as_of']}.{stop} Open My Analysis → Part 3 for why.",
               f"/app/analysis/mine/stock/{row['id']}", key=f"mystock:{row['id']}:{c['step']}:{c['step_date']}")


def _data_login(prefer: str) -> str | None:
    try:
        users = [u["id"] for u in auth.list_users() if u.get("active", True)]
    except Exception:
        users = []
    for u in [prefer, "admin"] + users:
        try:
            if u and kite.is_connected(uid=u).get("connected"):
                return u
        except Exception:
            pass
    return None


def _run(login: str, only: str | None):
    ctx.set_current_user(login)
    try:
        d = _read()
        todo = [(u, r["id"]) for u, rows in d.items() if not only or u == only
                for r in rows if r["qty"] > sum(s["qty"] for s in r.get("sales", []))]
        _state.update(total=len(todo), done=0)
        results, failed = (stock_tags._results() or {}), []
        grades, moves = _grades(), _moves()
        strong = {s for s, g in grades.items() if g == "investable"}
        for uid, sid in todo:
            row = next((r for r in _read().get(uid, []) if r["id"] == sid), None)
            if not row:
                continue
            try:
                c = check_row(row, results, strong)
            except Exception as e:
                failed.append(str(e)[:120])
                _state["done"] += 1
                continue
            prev, lost = None, False
            with _lock:
                d = _read()
                cur = next((r for r in d.get(uid, []) if r["id"] == sid), None)
                if cur:
                    prev = (cur.get("check") or {}).get("step")
                    cur["check"] = c
                    lost = _strong_watch(cur, grades, moves)
                    if cur.get("old"):
                        cur["start_price"] = c.get("start_price")
                    if prev != c["step"]:
                        cur.setdefault("steps", []).append({"date": c["step_date"], "step": c["step"], "text": STEPS[c["step"]][0]})
                        cur["steps"] = cur["steps"][-60:]
                    _write(d)
            if cur and prev != c["step"]:
                _bell(uid, cur, c, prev is None)
            if cur and lost:
                word = quality_list.grade_word(cur["strong_lost"]["grade"]) if cur["strong_lost"]["grade"] else "not in the list"
                alerts.add(uid, "mystock", f"{cur['symbol']}: no longer a Strong company",
                           f"Part 1 now says: {word} (since {cur['strong_lost']['date']}). The chart rules still decide the exit — "
                           "but do not buy more. Open My Analysis → Part 3.",
                           f"/app/analysis/mine/stock/{cur['id']}", key=f"mystock:{cur['id']}:strong_lost:{cur['strong_lost']['date']}")
            if cur and cur.get("legs"):
                try:
                    _leg_bells(uid, cur)
                except Exception:
                    pass
            if cur and c.get("fresh_entry"):
                box = addons(_read().get(uid, []), strong).get(cur["id"])
                if box and box["allowed"]:
                    alerts.add(uid, "mystock", f"{cur['symbol']}: add-on allowed",
                               f"Fresh ENTRY at ₹{box['price']:,.2f} (your average ₹{box['avg']:,.2f}). Own stop ₹{box['stop']:,.2f}. Open My Analysis → Part 3.",
                               f"/app/analysis/mine/stock/{cur['id']}", key=f"mystock:{cur['symbol']}:addon:{box['date']}")
            _state["done"] += 1
        if not only:
            _state.update(checked_day=mh.today_ist().isoformat(), checked_at=mh.stamp("%d %b %Y %H:%M"))
        _state["error"] = ("Could not check: " + "; ".join(failed[:3])) if failed else ""
    except Exception as e:
        _state["error"] = str(e) or "The check could not run."
    finally:
        _state["building"] = False


def start(prefer: str, only: str | None = None, force: bool = False) -> dict:
    """Run the next-step check in the background. only = one person's stocks (after an add/edit)."""
    with _run_lock:
        if _state["building"]:
            return {"started": False, "note": "Already checking."}
        if not only and not force and not _due_now():
            return {"started": False, "note": "Already checked today."}
        login = _data_login(prefer)
        if not login:
            _state["error"] = "Next step not updated today — nobody in the team has Zerodha (Kite) connected."
            return {"started": False, "note": _state["error"]}
        _state.update(building=True, done=0, total=0, error="")
    threading.Thread(target=_run, args=(login, only), daemon=True, name="my-stocks-check").start()
    return {"started": True}


def check_all(force: bool = False) -> str:
    """Daily job after the close (jobs.py): 16:10, and again at 19:00 (force) because Kite
    sometimes finishes the day's candle late — the 18 Dec 2026 BORANA close came in mid-day."""
    r = start("admin", force=force)
    return "started" if r.get("started") else r.get("note", "")
