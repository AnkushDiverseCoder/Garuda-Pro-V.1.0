"""
journal.py — Garuda Pro Trade Journal (owner, 12 Dec 2026: "all 1 to 7, admin
team view, 2% risk, F&O equity and swing trades too", "prepare like pro").

One trade = one position with one or more LEGS (a straddle or iron fly is one
trade). Each leg: symbol, instrument (EQ / FUT / CE / PE), strike, expiry,
side (BUY / SELL), qty, entry, exit. P&L = Σ legs (exit − entry) × qty × (+1
BUY / −1 SELL) − charges. Charges are worked out by charges.py unless typed.

Pro additions over Garuda Investment's journal:
  • scan link    a trade can come from a scan report (scan_id); the list shows
                 the scan's decision and evening result next to ours, and
                 "followed the scan" / "changed it"
  • risk in R    ₹ at risk (from the stop loss, or typed) → result in R; a
                 trade risking more than the member's limit (default 2% of
                 capital) is flagged
  • discipline   emotion + mistake tags → what the mistakes cost
  • stats        hit ratio, profit factor, expectancy, drawdown, streaks,
                 daily calendar, weekday, entry hour, strategy, style, scan
Each member sees only their own trades; the Admin sees everyone (Team view).
Stored in SQLite <data>/journal_pro.db. Garuda Investment's journal.db trades
are copied in once (read only) the first time, so nobody loses their record.
"""

import datetime
import io
import json
import sqlite3
import threading
from pathlib import Path

import charges as chg
import config

_DB = Path(config.data_path("journal_pro.db"))
_OLD_DB = Path(config.data_path("journal.db"))
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
_lock = threading.RLock()

STYLES = ("Intraday", "Swing", "Positional", "Delivery")
SEGMENTS = ("F&O", "Equity")
EMOTIONS = ("Calm", "Confident", "Fear", "Greed", "FOMO", "Revenge", "Bored")
MISTAKES = ("No stop loss", "Moved stop loss", "Exited early", "Held a loser too long", "Oversized",
            "Against the plan", "Late entry", "Chased the price", "Over-trading")
INSTRUMENTS = ("EQ", "FUT", "CE", "PE")
# reasons offered for an OWN trade (free text is allowed too)
SETUPS = ("Breakout", "Breakdown", "Support bounce", "Resistance rejection", "Trend pullback",
          "Gap play", "News / results", "Option writing (theta)", "Hedge", "Other")
DEFAULT_RISK_PCT = 2.0
_WD = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")


def _conn():
    c = sqlite3.connect(_DB)
    c.row_factory = sqlite3.Row
    return c


def _now():
    return datetime.datetime.now(_IST).isoformat(timespec="seconds")


def init() -> None:
    with _conn() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS trades (
            id INTEGER PRIMARY KEY AUTOINCREMENT, user TEXT NOT NULL,
            underlying TEXT NOT NULL, segment TEXT, style TEXT, strategy TEXT,
            legs TEXT NOT NULL, entry_at TEXT, exit_at TEXT,
            stop_loss REAL, target REAL, risk_inr REAL,
            charges REAL DEFAULT 0, charges_auto INTEGER DEFAULT 1,
            emotion TEXT, mistakes TEXT, scan_id TEXT, scan_followed TEXT,
            notes TEXT, source TEXT, status TEXT, created_at TEXT, updated_at TEXT)""")
        c.execute("CREATE INDEX IF NOT EXISTS ix_user ON trades(user, entry_at)")
        # 14 Dec 2026: why I took an OWN trade (not from a scan) — breakout, news…
        if "setup" not in [r[1] for r in c.execute("PRAGMA table_info(trades)").fetchall()]:
            c.execute("ALTER TABLE trades ADD COLUMN setup TEXT")
        # 16 Dec 2026: best / worst / if-held result (trade_excursion.py)
        if "excursion" not in [r[1] for r in c.execute("PRAGMA table_info(trades)").fetchall()]:
            c.execute("ALTER TABLE trades ADD COLUMN excursion TEXT")
        # 16 Dec 2026: chart pictures (journal_images.py)
        if "images" not in [r[1] for r in c.execute("PRAGMA table_info(trades)").fetchall()]:
            c.execute("ALTER TABLE trades ADD COLUMN images TEXT")
        c.execute("CREATE TABLE IF NOT EXISTS settings (user TEXT PRIMARY KEY, capital REAL, risk_pct REAL)")
        # 16 Dec 2026: my daily rules (empty = no rule)
        have = [r[1] for r in c.execute("PRAGMA table_info(settings)").fetchall()]
        for col in ("max_trades", "max_losses", "max_day_loss"):
            if col not in have:
                c.execute(f"ALTER TABLE settings ADD COLUMN {col} REAL")
        c.execute("CREATE TABLE IF NOT EXISTS migrated (what TEXT PRIMARY KEY, at TEXT)")
    _copy_old()
    _fix_risk_once()


def _fix_risk_once() -> None:
    """16 Dec 2026, once: trades saved before the rule above may hold a risk
    copied from their scan. Work it out again for one-leg trades with a SL."""
    with _conn() as c:
        if c.execute("SELECT 1 FROM migrated WHERE what='risk_from_sl'").fetchone():
            return
        for r in c.execute("SELECT id, legs, stop_loss, risk_inr FROM trades WHERE stop_loss IS NOT NULL").fetchall():
            try:
                risk = _risk_from_sl(json.loads(r["legs"] or "[]"), r["stop_loss"])
            except Exception:
                risk = None
            if risk is not None and risk != r["risk_inr"]:
                c.execute("UPDATE trades SET risk_inr=? WHERE id=?", (risk, r["id"]))
        c.execute("INSERT INTO migrated VALUES ('risk_from_sl', ?)", (_now(),))


def _copy_old() -> None:
    """Bring Garuda Investment's journal across once (single-leg trades)."""
    if not _OLD_DB.exists():
        return
    with _conn() as c:
        if c.execute("SELECT 1 FROM migrated WHERE what='old_journal'").fetchone():
            return
        try:
            old = sqlite3.connect(f"file:{_OLD_DB.as_posix()}?mode=ro", uri=True)
            old.row_factory = sqlite3.Row
            rows = old.execute("SELECT * FROM trades").fetchall()
            old.close()
        except Exception:
            rows = []
        for r in rows:
            k = r.keys()
            g = lambda n, d=None: r[n] if n in k else d  # noqa: E731
            instr = (g("instrument") or "Equity")
            inst = (g("option_type") or "CE") if instr.lower().startswith("opt") else "FUT" if instr.lower().startswith("fut") else "EQ"
            if inst not in INSTRUMENTS:
                inst = "EQ"
            qty, entry, sl = g("qty") or 0, g("entry_price") or 0, g("stop_loss")
            leg = {"symbol": g("symbol"), "instrument": inst, "strike": None, "expiry": None,
                   "side": "SELL" if g("direction") == "Short" else "BUY", "qty": qty,
                   "entry": entry, "exit": g("exit_price")}
            c.execute("""INSERT INTO trades (user, underlying, segment, style, strategy, legs, entry_at, exit_at,
                         stop_loss, target, risk_inr, charges, charges_auto, emotion, mistakes, notes, source, status,
                         created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                      (g("user"), g("symbol"), "Equity" if inst == "EQ" else "F&O", "Swing", g("strategy") or "",
                       json.dumps([leg]), g("entry_date") or "", g("exit_date"), sl, g("target"),
                       round(abs(entry - sl) * qty, 2) if sl else None, g("charges") or 0, 0, "", "[]",
                       g("notes") or "", "Garuda Investment", "Closed" if g("exit_price") is not None else "Open",
                       g("created_at") or _now(), _now()))
        c.execute("INSERT INTO migrated VALUES ('old_journal', ?)", (_now(),))


# ---------------------------------------------------------------- cleaning
def _num(v):
    if v in (None, "", "null"):
        return None
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


def _clean_leg(l: dict) -> dict | None:
    sym = str(l.get("symbol") or "").strip().upper()
    qty = _num(l.get("qty")) or 0
    entry = _num(l.get("entry"))
    if not sym or qty <= 0 or entry is None:
        return None
    inst = str(l.get("instrument") or "EQ").upper()
    return {"symbol": sym, "instrument": inst if inst in INSTRUMENTS else "EQ",
            "strike": _num(l.get("strike")), "expiry": (str(l.get("expiry") or "").strip() or None),
            "side": "SELL" if str(l.get("side") or "BUY").upper().startswith("S") else "BUY",
            "qty": qty, "entry": entry, "exit": _num(l.get("exit"))}


def _risk_from_sl(legs, sl):
    if sl is None or len(legs) != 1 or not legs[0].get("qty") or legs[0].get("entry") is None:
        return None
    return round(abs(legs[0]["entry"] - sl) * legs[0]["qty"], 2)


def _clean(d: dict) -> dict:
    legs = [x for x in (_clean_leg(l) for l in (d.get("legs") or [])) if x]
    if not legs:
        raise ValueError("Add at least one leg with a symbol, quantity and entry price.")
    under = str(d.get("underlying") or legs[0]["symbol"]).strip().upper()
    style = d.get("style") if d.get("style") in STYLES else "Intraday"
    seg = d.get("segment") if d.get("segment") in SEGMENTS else ("Equity" if all(l["instrument"] == "EQ" for l in legs) else "F&O")
    closed = all(l["exit"] is not None for l in legs)
    auto = d.get("charges_auto", True) not in (False, 0, "0", "false")
    charges = chg.for_trade(legs, style, under)["total"] if auto else (_num(d.get("charges")) or 0)
    sl, tgt = _num(d.get("stop_loss")), _num(d.get("target"))
    # one leg + a stop loss: risk is ALWAYS (entry - SL) x qty, worked out again
    # on every save, so a changed price / qty / SL never keeps an old figure
    # (owner, 16 Dec 2026: three trades from one scan all showed the scan's Rs 5,311).
    # A typed risk is used only for many legs or no stop loss.
    risk = _risk_from_sl(legs, sl)
    if risk is None:
        risk = _num(d.get("risk_inr"))
    mistakes = [m.strip() for m in (d.get("mistakes") or []) if isinstance(m, str) and m.strip()][:12]
    entry_at = str(d.get("entry_at") or "").strip() or _now()[:16]
    exit_at = str(d.get("exit_at") or "").strip() or None
    if closed and not exit_at:
        exit_at = _now()[:16]
    return {"underlying": under, "segment": seg, "style": style, "strategy": str(d.get("strategy") or "").strip(),
            "legs": json.dumps(legs), "entry_at": entry_at, "exit_at": exit_at if closed else None,
            "stop_loss": sl, "target": tgt, "risk_inr": risk, "charges": charges, "charges_auto": 1 if auto else 0,
            "emotion": str(d.get("emotion") or "").strip(), "mistakes": json.dumps(mistakes),
            "scan_id": (str(d.get("scan_id") or "").strip() or None),
            "scan_followed": d.get("scan_followed") if d.get("scan_followed") in ("followed", "changed") else None,
            "notes": str(d.get("notes") or "").strip(), "source": str(d.get("source") or "Manual").strip(),
            "setup": "" if str(d.get("scan_id") or "").strip() else str(d.get("setup") or "").strip()[:60],
            "status": "Closed" if closed else "Open"}


_COLS = ("underlying", "segment", "style", "strategy", "legs", "entry_at", "exit_at", "stop_loss", "target",
         "risk_inr", "charges", "charges_auto", "emotion", "mistakes", "scan_id", "scan_followed", "notes",
         "source", "status", "setup")


# ---------------------------------------------------------------- read
def _pl_gross(legs):
    if any(l.get("exit") is None for l in legs):
        return None
    return sum((l["exit"] - l["entry"]) * l["qty"] * (1 if l["side"] == "BUY" else -1) for l in legs)


def planned_r(legs, sl, tgt):
    """The plan's reward : risk for a one-leg trade with a stop loss and a
    target: (target − entry) ÷ (entry − SL), signed for BUY / SELL (owner,
    16 Dec 2026, "planned vs actual"). None when it cannot be worked out."""
    if sl is None or tgt is None or len(legs) != 1 or legs[0].get("entry") is None:
        return None
    e, sign = legs[0]["entry"], 1 if legs[0].get("side") == "BUY" else -1
    risk, reward = (e - sl) * sign, (tgt - e) * sign
    return round(reward / risk, 2) if risk > 0 and reward > 0 else None


def _ser(r, scan_lookup=None) -> dict:
    legs = json.loads(r["legs"] or "[]")
    gross = _pl_gross(legs)
    net = None if gross is None else round(gross - (r["charges"] or 0), 2)
    risk = r["risk_inr"]
    hold = None
    try:
        if r["exit_at"] and r["entry_at"]:
            a = datetime.datetime.fromisoformat(r["entry_at"][:16])
            b = datetime.datetime.fromisoformat(r["exit_at"][:16])
            hold = int((b - a).total_seconds() // 60)
    except Exception:
        pass
    out = {k: r[k] for k in r.keys()}
    try:
        exc = json.loads(r["excursion"]) if "excursion" in r.keys() and r["excursion"] else None
    except Exception:
        exc = None
    try:
        imgs = json.loads(r["images"]) if "images" in r.keys() and r["images"] else []
    except Exception:
        imgs = []
    out.update(legs=legs, mistakes=json.loads(r["mistakes"] or "[]"), charges_auto=bool(r["charges_auto"]), excursion=exc, images=imgs,
               planned_r=planned_r(legs, r["stop_loss"], r["target"]),
               gross_pl=None if gross is None else round(gross, 2), net_pl=net,
               r_multiple=round(net / risk, 2) if net is not None and risk else None, hold_min=hold,
               result=None if net is None else "win" if net > 0 else "loss" if net < 0 else "flat")
    if r["scan_id"] and scan_lookup:
        out["scan"] = scan_lookup(r["scan_id"])
    return out


def _rows(user, start="", end="", status="", underlying="", strategy="", style="", q="", kind=""):
    sql, args = "SELECT * FROM trades WHERE user=?", [user]
    if start:
        sql += " AND substr(entry_at,1,10)>=?"; args.append(start)
    if end:
        sql += " AND substr(entry_at,1,10)<=?"; args.append(end)
    if status in ("Open", "Closed"):
        sql += " AND status=?"; args.append(status)
    if underlying:
        sql += " AND underlying=?"; args.append(underlying.upper())
    if strategy:
        sql += " AND strategy=?"; args.append(strategy)
    if style:
        sql += " AND style=?"; args.append(style)
    if kind == "scan":          # 14 Dec 2026: scan trades and own trades kept apart
        sql += " AND scan_id IS NOT NULL AND scan_id<>''"
    elif kind == "own":
        sql += " AND (scan_id IS NULL OR scan_id='')"
    if q:
        sql += " AND (underlying LIKE ? OR notes LIKE ? OR legs LIKE ? OR strategy LIKE ?)"; args += [f"%{q}%"] * 4
    sql += " ORDER BY entry_at DESC, id DESC"
    with _conn() as c:
        return c.execute(sql, args).fetchall()


def list_trades(user, scan_lookup=None, **f) -> list[dict]:
    return [_ser(r, scan_lookup) for r in _rows(user, **f)]


def get(user, tid, scan_lookup=None):
    with _conn() as c:
        r = c.execute("SELECT * FROM trades WHERE id=? AND user=?", (tid, user)).fetchone()
    return _ser(r, scan_lookup) if r else None


def meta(user) -> dict:
    with _conn() as c:
        und = [x[0] for x in c.execute("SELECT DISTINCT underlying FROM trades WHERE user=? ORDER BY 1", (user,))]
        strat = [x[0] for x in c.execute("SELECT DISTINCT strategy FROM trades WHERE user=? AND strategy<>'' ORDER BY 1", (user,))]
    return {"underlyings": und, "strategies": strat, "styles": STYLES, "segments": SEGMENTS,
            "emotions": EMOTIONS, "mistakes": MISTAKES, "instruments": INSTRUMENTS, "settings": settings(user), "setups": SETUPS,
            "charges_note": chg.RATES_NOTE}


# ---------------------------------------------------------------- write
def add(user, d) -> dict:
    v = _clean(d)
    with _lock, _conn() as c:
        cur = c.execute(f"INSERT INTO trades (user, {', '.join(_COLS)}, created_at, updated_at) VALUES "
                        f"(?, {', '.join('?' * len(_COLS))}, ?, ?)", [user, *[v[k] for k in _COLS], _now(), _now()])
        tid = cur.lastrowid
    return get(user, tid)


def update(user, tid, d):
    if not get(user, tid):
        return None
    v = _clean(d)
    with _lock, _conn() as c:
        # an edit may change prices or times: the best / worst / if-held result is worked out again
        c.execute(f"UPDATE trades SET {', '.join(k + '=?' for k in _COLS)}, excursion=NULL, updated_at=? WHERE id=? AND user=?",
                  [*[v[k] for k in _COLS], _now(), tid, user])
    return get(user, tid)


def set_images(tid, items) -> None:
    with _lock, _conn() as c:
        c.execute("UPDATE trades SET images=? WHERE id=?", (json.dumps(items), tid))


def set_excursion(tid, res) -> None:
    with _lock, _conn() as c:
        c.execute("UPDATE trades SET excursion=? WHERE id=?", (json.dumps(res), tid))


def excursion_due(days=7) -> list:
    """(user, id) of closed intraday trades from the last `days` days with no
    final best / worst / if-held result yet."""
    since = (datetime.datetime.now(_IST).date() - datetime.timedelta(days=days)).isoformat()
    with _conn() as c:
        rows = c.execute("SELECT user, id, excursion FROM trades WHERE status='Closed' AND style='Intraday' AND entry_at>=?",
                         (since,)).fetchall()
    out = []
    for r in rows:
        try:
            st = (json.loads(r["excursion"]) or {}).get("status") if r["excursion"] else None
        except Exception:
            st = None
        if st not in ("ok", "no-data", "skip"):
            out.append((r["user"], r["id"]))
    return out


def _carry(t) -> dict:
    return {**{k: t[k] for k in ("underlying", "segment", "style", "strategy", "stop_loss", "target", "emotion",
                                 "mistakes", "scan_id", "scan_followed", "notes", "source", "setup")},
            "charges_auto": t["charges_auto"], "charges": t["charges"], "entry_at": t["entry_at"]}


def close(user, tid, exits: list, exit_at: str = "", part: float | None = None):
    """Close a trade: `exits` = exit price per leg (same order). `part` (0–1)
    closes only that share of the quantity: the closed part becomes its own
    trade and the rest stays open."""
    t = get(user, tid)
    if not t or t["status"] != "Open":
        return None
    legs = t["legs"]
    if len(exits) != len(legs) or any(_num(x) is None for x in exits):
        raise ValueError("Give an exit price for every leg.")
    base = {**_carry(t), "charges_auto": True}
    when = exit_at or _now()[:16]
    risk = t["risk_inr"]
    if part and 0 < part < 1:
        done = [{**l, "qty": round(l["qty"] * part, 4), "exit": _num(x)} for l, x in zip(legs, exits)]
        rest = [{**l, "qty": round(l["qty"] - l["qty"] * part, 4)} for l in legs]
        add(user, {**base, "legs": done, "exit_at": when, "risk_inr": round(risk * part, 2) if risk else None})
        return update(user, tid, {**base, "legs": rest, "risk_inr": round(risk * (1 - part), 2) if risk else None})
    return update(user, tid, {**base, "legs": [{**l, "exit": _num(x)} for l, x in zip(legs, exits)],
                              "exit_at": when, "risk_inr": risk})


def delete(user, tid) -> bool:
    t = get(user, tid)
    with _lock, _conn() as c:
        ok = c.execute("DELETE FROM trades WHERE id=? AND user=?", (tid, user)).rowcount > 0
    if ok and t and t.get("images"):
        import journal_images
        journal_images.remove_all(user, tid, t["images"])
    return ok


def open_single_legs(user) -> list[dict]:
    """Open single-leg trades, shaped for broker_import.annotate_against_open."""
    out = []
    for t in list_trades(user, status="Open"):
        if len(t["legs"]) == 1:
            l = t["legs"][0]
            out.append({"id": t["id"], "symbol": l["symbol"], "direction": "Long" if l["side"] == "BUY" else "Short",
                        "qty": l["qty"], "entry_price": l["entry"], "entry_date": (t["entry_at"] or "")[:10],
                        "strategy": t["strategy"]})
    return out


def _inst(r) -> str:
    sym = str(r.get("symbol") or "").upper()
    i = str(r.get("instrument") or "")
    if i.lower().startswith("opt") or sym.endswith(("CE", "PE")) and any(ch.isdigit() for ch in sym):
        return (r.get("option_type") or sym[-2:]).upper() if (r.get("option_type") or sym[-2:]).upper() in ("CE", "PE") else "CE"
    if i.lower().startswith("fut") or sym.endswith("FUT"):
        return "FUT"
    return "EQ"


def apply_import(user, rows: list[dict], style: str = "Intraday") -> dict:
    """Save reviewed import rows: rows that exit an open trade close it (FIFO,
    partly when needed); the rest become new trades."""
    added = closed = 0
    for r in rows or []:
        qty = _num(r.get("qty")) or 0
        if qty <= 0:
            continue
        sym = str(r.get("symbol") or "").upper()
        when = (r.get("entry_date") or "")[:10]
        if r.get("exit_price") is None:
            for m in r.get("matches") or []:
                use = _num(m.get("use_qty")) or 0
                t = get(user, int(m["id"]))
                if not t or t["status"] != "Open" or use <= 0:
                    continue
                part = min(1.0, use / t["legs"][0]["qty"])
                close(user, t["id"], [r.get("entry_price")], when, None if part >= 0.9999 else part)
                closed += 1
            left = _num(r.get("open_qty")) if r.get("matches") else qty
        else:
            left = qty
        if left and left > 0:
            add(user, {"underlying": r.get("underlying") or sym, "style": style, "strategy": r.get("strategy") or "",
                       "legs": [{"symbol": sym, "instrument": _inst(r), "side": "BUY" if r.get("direction") == "Long" else "SELL",
                                 "qty": left, "entry": r.get("entry_price"), "exit": r.get("exit_price")}],
                       "entry_at": when, "exit_at": (r.get("exit_date") or "")[:10] or None,
                       "source": r.get("source") or "Import", "notes": r.get("notes") or "",
                       "scan_id": r.get("scan_id") or None, "scan_followed": "followed" if r.get("scan_id") else None,
                       "setup": r.get("setup") or ""})
            added += 1
    return {"added": added, "closed": closed}


# ---------------------------------------------------------------- settings
RULES = ("max_trades", "max_losses", "max_day_loss")


def settings(user) -> dict:
    with _conn() as c:
        r = c.execute("SELECT * FROM settings WHERE user=?", (user,)).fetchone()
    out = {"capital": r["capital"] if r else None, "risk_pct": (r["risk_pct"] if r and r["risk_pct"] else DEFAULT_RISK_PCT)}
    for k in RULES:
        v = r[k] if r and k in r.keys() else None
        out[k] = (int(v) if k != "max_day_loss" else v) if v else None
    return out


def set_settings(user, capital, risk_pct, rules=None) -> dict:
    """capital + risk % per trade; `rules` = {max_trades, max_losses,
    max_day_loss} (a key left out keeps its old value; empty = no rule)."""
    cap = _num(capital)
    rp = _num(risk_pct) or DEFAULT_RISK_PCT
    old = settings(user)
    rules = rules or {}
    vals = []
    for k in RULES:
        v = _num(rules[k]) if k in rules else old.get(k)
        vals.append(v if v and v > 0 else None)
    with _lock, _conn() as c:
        c.execute("INSERT INTO settings (user, capital, risk_pct, max_trades, max_losses, max_day_loss) VALUES (?,?,?,?,?,?) "
                  "ON CONFLICT(user) DO UPDATE SET capital=excluded.capital, risk_pct=excluded.risk_pct, "
                  "max_trades=excluded.max_trades, max_losses=excluded.max_losses, max_day_loss=excluded.max_day_loss",
                  (user, cap if cap and cap > 0 else None, max(0.1, min(rp, 20)), *vals))
    return settings(user)


# ---------------------------------------------------------------- daily rules
def _reached(before, n, setts) -> list[str]:
    """The daily rules already reached when trade number n+1 of a day is
    entered. `before` = that day's trades CLOSED before this entry."""
    out = []
    if setts.get("max_trades") and n >= setts["max_trades"]:
        out.append(f"{setts['max_trades']} trades a day")
    lost = sum(1 for t in before if t["net_pl"] < 0)
    if setts.get("max_losses") and lost >= setts["max_losses"]:
        out.append(f"stop after {setts['max_losses']} losing trade{'s' if setts['max_losses'] > 1 else ''}")
    pl = sum(t["net_pl"] for t in before)
    if setts.get("max_day_loss") and pl <= -setts["max_day_loss"]:
        out.append(f"max loss ₹{setts['max_day_loss']:,.0f} a day")
    return out


def _by_day(trades) -> dict:
    days = {}
    for t in sorted(trades, key=lambda t: (t["entry_at"] or "", t["id"])):
        d = (t["entry_at"] or "")[:10]
        if d:
            days.setdefault(d, []).append(t)
    return days


def guard_day(user, day=None, trades=None) -> dict:
    """Today's position against my daily rules (or any day): trades taken,
    losing trades, P&L booked, and the rules already reached — so the next
    trade would break them."""
    setts = settings(user)
    day = day or datetime.datetime.now(_IST).date().isoformat()
    if trades is None:
        trades = list_trades(user, start=day, end=day)
    ts = _by_day(trades).get(day, [])
    closed = [t for t in ts if t["net_pl"] is not None]
    on = any(setts.get(k) for k in RULES)
    reached = _reached(closed, len(ts), setts) if on else []
    return {"day": day, "on": on, "trades": len(ts), "open": sum(1 for t in ts if t["net_pl"] is None),
            "losses": sum(1 for t in closed if t["net_pl"] < 0), "pl": round(sum(t["net_pl"] for t in closed), 2),
            "rules": {k: setts.get(k) for k in RULES}, "reached": reached, "stop": bool(reached)}


def _guard_stats(trades, setts) -> dict:
    """Days in the period where a trade was taken after a daily rule was
    already reached, and what those trades made."""
    if not any(setts.get(k) for k in RULES):
        return {"on": False}
    days, after_n, after_pl = [], 0, 0.0
    for d, ts in _by_day(trades).items():
        broke, rules, pl, n = False, [], 0.0, 0
        for i, t in enumerate(ts):
            before = [x for x in ts[:i] if x["net_pl"] is not None and (x["exit_at"] or "") <= (t["entry_at"] or "")]
            r = _reached(before, i, setts)
            if r:
                broke = True
                rules += [x for x in r if x not in rules]
                n += 1
                pl += t["net_pl"] or 0
        if broke:
            days.append({"date": d, "rules": rules, "after": n, "after_pl": round(pl, 2), "trades": len(ts)})
            after_n += n
            after_pl += pl
    return {"on": True, "rules": {k: setts.get(k) for k in RULES}, "days_traded": len(_by_day(trades)),
            "days_broken": len(days), "after_trades": after_n, "after_pl": round(after_pl, 2), "days": days[-10:][::-1]}


# ---------------------------------------------------------------- stats
def _group(trades, key):
    g = {}
    for t in trades:
        k = key(t)
        if not k:
            continue
        # "Short straddle" and "SHORT STRADDLE" are one group (first spelling shown)
        x = g.setdefault(" ".join(str(k).split()).casefold(), {"name": k, "trades": 0, "wins": 0, "net_pl": 0.0})
        x["trades"] += 1
        x["wins"] += t["net_pl"] > 0
        x["net_pl"] += t["net_pl"]
    for x in g.values():
        x["net_pl"] = round(x["net_pl"], 2)
        x["win_rate"] = round(x["wins"] / x["trades"] * 100, 1) if x["trades"] else 0
    return list(g.values())


def _entry_dt(t):
    try:
        return datetime.datetime.fromisoformat((t["entry_at"] or "")[:16])
    except Exception:
        return None


def _hour(t):
    s = (t["entry_at"] or "")[11:16]
    return f"{s[:2]}:00" if len(s) == 5 and s != "00:00" else None


def stats(user, trades=None, **f) -> dict:
    trades = trades if trades is not None else list_trades(user, **f)
    closed = sorted([t for t in trades if t["net_pl"] is not None], key=lambda t: (t["exit_at"] or t["entry_at"] or "", t["id"]))
    open_ = [t for t in trades if t["status"] == "Open"]
    wins = [t for t in closed if t["net_pl"] > 0]
    losses = [t for t in closed if t["net_pl"] < 0]
    gp = sum(t["net_pl"] for t in wins)
    gl = -sum(t["net_pl"] for t in losses)
    net = sum(t["net_pl"] for t in closed)
    n = len(closed)
    avg_w = gp / len(wins) if wins else 0
    avg_l = gl / len(losses) if losses else 0
    cum = peak = dd = 0.0
    curve = []
    best_streak = worst_streak = cur = 0
    for t in closed:
        cum += t["net_pl"]
        peak = max(peak, cum)
        dd = max(dd, peak - cum)
        curve.append({"date": (t["exit_at"] or t["entry_at"] or "")[:10], "pl": t["net_pl"], "cum": round(cum, 2), "id": t["id"]})
        if t["net_pl"] > 0:
            cur = cur + 1 if cur > 0 else 1
        elif t["net_pl"] < 0:
            cur = cur - 1 if cur < 0 else -1
        else:
            cur = 0
        best_streak, worst_streak = max(best_streak, cur), min(worst_streak, cur)
    days = {}
    for t in closed:
        d = (t["exit_at"] or t["entry_at"] or "")[:10]
        x = days.setdefault(d, {"date": d, "pl": 0.0, "trades": 0})
        x["pl"] = round(x["pl"] + t["net_pl"], 2)
        x["trades"] += 1
    rs = [t["r_multiple"] for t in closed if t["r_multiple"] is not None]
    setts = settings(user)
    limit = setts["capital"] * setts["risk_pct"] / 100 if setts["capital"] else None
    breaches = [{"id": t["id"], "underlying": t["underlying"], "date": (t["entry_at"] or "")[:10], "risk_inr": t["risk_inr"],
                 "pct": round(t["risk_inr"] / setts["capital"] * 100, 2)} for t in trades
                if limit and t["risk_inr"] and t["risk_inr"] > limit]
    mis = {}
    for t in closed:
        for m in t["mistakes"]:
            x = mis.setdefault(m, {"name": m, "trades": 0, "net_pl": 0.0, "lost": 0.0})
            x["trades"] += 1
            x["net_pl"] += t["net_pl"]
            x["lost"] += -t["net_pl"] if t["net_pl"] < 0 else 0
    mis = sorted(({**x, "net_pl": round(x["net_pl"], 2), "lost": round(x["lost"], 2)} for x in mis.values()), key=lambda x: (-x["lost"], -x["trades"]))
    clean = [t for t in closed if not t["mistakes"]]
    tagged = [t for t in closed if t["mistakes"]]
    holds = [t["hold_min"] for t in closed if t["hold_min"] is not None]

    def side(ts):
        return {"trades": len(ts), "net_pl": round(sum(t["net_pl"] for t in ts), 2),
                "win_rate": round(sum(t["net_pl"] > 0 for t in ts) / len(ts) * 100, 1) if ts else None}
    return {
        "total_trades": len(trades), "closed": n, "open": len(open_),
        "wins": len(wins), "losses": len(losses), "flat": n - len(wins) - len(losses),
        "win_rate": round(len(wins) / n * 100, 1) if n else 0, "net_pl": round(net, 2),
        "gross_profit": round(gp, 2), "gross_loss": round(gl, 2),
        "profit_factor": round(gp / gl, 2) if gl else None, "avg_win": round(avg_w, 2), "avg_loss": round(avg_l, 2),
        "win_loss_ratio": round(avg_w / avg_l, 2) if avg_l else None,
        "expectancy": round(net / n, 2) if n else 0,
        "charges": round(sum(t["charges"] or 0 for t in closed), 2),
        "best": max((t["net_pl"] for t in closed), default=None), "worst": min((t["net_pl"] for t in closed), default=None),
        "max_drawdown": round(dd, 2), "best_streak": best_streak, "worst_streak": -worst_streak, "current_streak": cur,
        "avg_r": round(sum(rs) / len(rs), 2) if rs else None, "total_r": round(sum(rs), 2) if rs else None, "r_trades": len(rs),
        "avg_hold_min": round(sum(holds) / len(holds)) if holds else None,
        "curve": curve, "days": sorted(days.values(), key=lambda x: x["date"]),
        "by_month": sorted(_group(closed, lambda t: (t["exit_at"] or t["entry_at"] or "")[:7]), key=lambda x: x["name"]),
        "by_weekday": sorted(_group(closed, lambda t: _entry_dt(t) and _WD[_entry_dt(t).weekday()]), key=lambda x: _WD.index(x["name"])),
        "by_hour": sorted(_group(closed, _hour), key=lambda x: x["name"]),
        "by_strategy": sorted(_group(closed, lambda t: t["strategy"] or "No strategy"), key=lambda x: -x["net_pl"]),
        "by_underlying": sorted(_group(closed, lambda t: t["underlying"]), key=lambda x: -x["net_pl"]),
        "by_style": _group(closed, lambda t: t["style"]),
        "by_scan": _group(closed, lambda t: "Followed the scan" if t["scan_followed"] == "followed" else "Changed the scan"
                          if t["scan_followed"] == "changed" else "From a scan" if t["scan_id"] else "Own trade"),
        "emotions": sorted(_group(closed, lambda t: t["emotion"]), key=lambda x: -x["trades"]), "mistakes": mis,
        "mistakes_cost": round(sum(-t["net_pl"] for t in tagged if t["net_pl"] < 0), 2),
        "clean": side(clean), "tagged": side(tagged),
        "scan_vs_own": {"scan": side([t for t in closed if t["scan_id"]]), "own": side([t for t in closed if not t["scan_id"]])},
        "by_setup": sorted(_group([t for t in closed if not t["scan_id"]], lambda t: t.get("setup") or "No reason given"),
                           key=lambda x: -x["net_pl"]),
        "settings": setts, "risk_limit": round(limit, 2) if limit else None, "risk_breaches": breaches,
        "no_stop": sum(1 for t in trades if not t["risk_inr"] and t["stop_loss"] is None),
        "table": _table(closed),
        "guard": _guard_stats(trades, setts),
        "plan": _plan_stats(closed),
    }


def _plan_stats(closed) -> dict:
    """Planned R (target ÷ stop) against the R each trade really made."""
    m = [t for t in closed if t.get("planned_r") and t.get("r_multiple") is not None]
    if not m:
        return {"trades": 0}
    def bucket(t):
        r, p = t["r_multiple"], t["planned_r"]
        if r >= 0.95 * p:
            return "Reached the target"
        if r > 0:
            return "Profit, out before the target"
        if r > -0.9:
            return "Small loss, out before the stop"
        if r >= -1.1:
            return "Stopped out at the plan"
        return "Lost more than the stop"
    order = ["Reached the target", "Profit, out before the target", "Small loss, out before the stop",
             "Stopped out at the plan", "Lost more than the stop"]
    groups = {k: [t for t in m if bucket(t) == k] for k in order}
    wins = [t for t in m if t["r_multiple"] > 0]
    avg = lambda xs: round(sum(xs) / len(xs), 2) if xs else None  # noqa: E731
    return {"trades": len(m), "avg_planned": avg([t["planned_r"] for t in m]), "avg_actual": avg([t["r_multiple"] for t in m]),
            "avg_win_planned": avg([t["planned_r"] for t in wins]), "avg_win_actual": avg([t["r_multiple"] for t in wins]),
            "captured_pct": round(sum(t["r_multiple"] for t in wins) / sum(t["planned_r"] for t in wins) * 100) if wins else None,
            "no_plan": sum(1 for t in closed if not t.get("planned_r")),
            "buckets": [{"name": k, "trades": len(v), "net_pl": round(sum(t["net_pl"] for t in v), 2)} for k, v in groups.items()]}


def _table(closed) -> dict:
    """Money left on the table (trade_excursion.py): closed trades measured."""
    m = [t for t in closed if (t.get("excursion") or {}).get("status") == "ok"]
    left = [t["excursion"]["left"] for t in m]
    early = [t for t in m if "Exited early" in (t.get("mistakes") or [])]
    return {"measured": len(m), "left": round(sum(x for x in left if x > 0)), "left_trades": sum(1 for x in left if x > 0),
            "saved": round(-sum(x for x in left if x < 0)), "saved_trades": sum(1 for x in left if x < 0),
            "net": round(sum(left)), "best_total": round(sum(t["excursion"]["best"] for t in m)),
            "made_total": round(sum(t["excursion"]["gross"] for t in m)),
            "early_trades": len(early), "early_left": round(sum(t["excursion"]["left"] for t in early)),
            "waiting": sum(1 for t in closed if t.get("style") == "Intraday" and (t.get("excursion") or {}).get("status") in (None, "pending"))}


# ---------------------------------------------------------------- Excel
def workbook(trades: list[dict], st: dict, title: str) -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter
    ink = PatternFill("solid", fgColor="1F1F1F")
    thin = Border(bottom=Side(style="thin", color="DDDDDD"))
    wb = Workbook()
    ws = wb.active
    ws.title = "Trades"
    cols = ["#", "Entry", "Exit", "Underlying", "Segment", "Style", "Strategy", "Legs", "Status", "Risk ₹", "Charges ₹",
            "Net P&L ₹", "R", "Result", "Emotion", "Mistakes", "Scan", "Notes"]
    ws.append([title]); ws["A1"].font = Font(bold=True, size=14)
    ws.append([f"{len(trades)} trades · P&L after charges"]); ws["A2"].font = Font(italic=True, color="777777")
    ws.append(cols)
    for c in range(1, len(cols) + 1):
        cell = ws.cell(row=3, column=c)
        cell.font, cell.fill, cell.alignment = Font(bold=True, color="FFFFFF"), ink, Alignment(vertical="center")
    for t in trades:
        legs = "; ".join(f"{l['side']} {l['qty']:g} {l['symbol']} @ {l['entry']:g}"
                         + (f" → {l['exit']:g}" if l.get("exit") is not None else "") for l in t["legs"])
        scan = ""
        if t.get("scan_id"):
            scan = {"followed": "Followed", "changed": "Changed"}.get(t["scan_followed"], "From scan")
        ws.append([t["id"], t["entry_at"], t["exit_at"], t["underlying"], t["segment"], t["style"], t["strategy"], legs,
                   t["status"], t["risk_inr"], t["charges"], t["net_pl"], t["r_multiple"],
                   {"win": "Won", "loss": "Lost", "flat": "Flat"}.get(t["result"], "Open"), t["emotion"],
                   ", ".join(t["mistakes"]), scan, t["notes"]])
        i = ws.max_row
        for c in range(1, len(cols) + 1):
            ws.cell(row=i, column=c).border = thin
        for c in (10, 11, 12):
            ws.cell(row=i, column=c).number_format = "₹#,##0.00"
        res = ws.cell(row=i, column=14)
        if res.value in ("Won", "Lost"):
            res.font = Font(bold=True, color="1A7F37" if res.value == "Won" else "C62828")
    widths = {"Legs": 54, "Notes": 40, "Mistakes": 28, "Entry": 17, "Exit": 17, "Strategy": 18, "Underlying": 13}
    for c, k in enumerate(cols, 1):
        ws.column_dimensions[get_column_letter(c)].width = widths.get(k, max(9, len(k) + 3))
    ws.freeze_panes = "E4"
    if trades:
        ws.auto_filter.ref = f"A3:{get_column_letter(len(cols))}{ws.max_row}"
    sm = wb.create_sheet("Summary")
    sm.append([title]); sm["A1"].font = Font(bold=True, size=14); sm.append([])
    for k, v in (("Closed trades", st["closed"]), ("Open trades", st["open"]), ("Won", st["wins"]), ("Lost", st["losses"]),
                 ("Win rate %", st["win_rate"]), ("Net P&L ₹", st["net_pl"]), ("Profit factor", st["profit_factor"]),
                 ("Average win ₹", st["avg_win"]), ("Average loss ₹", st["avg_loss"]), ("Expectancy ₹ / trade", st["expectancy"]),
                 ("Max drawdown ₹", st["max_drawdown"]), ("Charges ₹", st["charges"]), ("Average R", st["avg_r"]),
                 ("Mistakes cost ₹", st["mistakes_cost"]), ("Trades over risk limit", len(st["risk_breaches"]))):
        sm.append([k, v])
    sm.column_dimensions["A"].width, sm.column_dimensions["B"].width = 26, 14
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
