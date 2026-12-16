"""
journal_notes.py — daily notes and the weekly review of the Trade Journal
(owner, 16 Dec 2026: "Start with No. 5 & 6").

  daily note     one per member per day: the market that day (trend up /
                 trend down / sideways / volatile / event day), how I felt,
                 a short note and the lesson I learnt
  weekly review  one per member per week (Monday's date): what went well,
                 what went wrong, my one rule for next week — next to the
                 week's own numbers (P&L, trades, win rate, R, best / worst
                 trade, costliest mistake, daily rules broken, money left on
                 the table, plan kept)
Stored in the journal's SQLite (journal_pro.db). A member writes only their
own; the Admin may read a member's.
"""

import datetime

import journal

MARKET = ("Trend up", "Trend down", "Sideways", "Volatile", "Event day")
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))


def init() -> None:
    with journal._conn() as c:
        c.execute("""CREATE TABLE IF NOT EXISTS day_notes (
            user TEXT NOT NULL, day TEXT NOT NULL, market TEXT, feeling TEXT,
            note TEXT, lesson TEXT, updated_at TEXT, PRIMARY KEY (user, day))""")
        c.execute("""CREATE TABLE IF NOT EXISTS week_reviews (
            user TEXT NOT NULL, week TEXT NOT NULL, went_well TEXT, went_wrong TEXT,
            next_rule TEXT, updated_at TEXT, PRIMARY KEY (user, week))""")


def _now() -> str:
    return datetime.datetime.now(_IST).isoformat(timespec="seconds")


def _day(s: str) -> datetime.date:
    try:
        return datetime.date.fromisoformat(str(s)[:10])
    except ValueError:
        raise ValueError("Give a date like 2026-12-16.")


def monday(d: datetime.date) -> datetime.date:
    return d - datetime.timedelta(days=d.weekday())


def _txt(v, n=2000) -> str:
    return str(v or "").strip()[:n]


# ---------------------------------------------------------------- daily notes
def notes(user, start, end) -> list[dict]:
    init()
    with journal._conn() as c:
        rows = c.execute("SELECT * FROM day_notes WHERE user=? AND day>=? AND day<=? ORDER BY day", (user, start, end)).fetchall()
    return [{k: r[k] for k in r.keys() if k != "user"} for r in rows]


def save_note(user, day, d) -> dict:
    init()
    day = _day(day).isoformat()
    market = d.get("market") if d.get("market") in MARKET else ""
    feeling = _txt(d.get("feeling"), 40)
    vals = (market, feeling, _txt(d.get("note")), _txt(d.get("lesson"), 500))
    with journal._lock, journal._conn() as c:
        if not any(vals):
            c.execute("DELETE FROM day_notes WHERE user=? AND day=?", (user, day))
            return {"day": day, "deleted": True}
        c.execute("INSERT INTO day_notes VALUES (?,?,?,?,?,?,?) ON CONFLICT(user, day) DO UPDATE SET "
                  "market=excluded.market, feeling=excluded.feeling, note=excluded.note, lesson=excluded.lesson, "
                  "updated_at=excluded.updated_at", (user, day, *vals, _now()))
    return {"day": day, "market": market, "feeling": feeling, "note": vals[2], "lesson": vals[3]}


# ---------------------------------------------------------------- weekly review
def save_review(user, week, d) -> dict:
    init()
    wk = monday(_day(week)).isoformat()
    vals = (_txt(d.get("went_well")), _txt(d.get("went_wrong")), _txt(d.get("next_rule"), 300))
    with journal._lock, journal._conn() as c:
        c.execute("INSERT INTO week_reviews VALUES (?,?,?,?,?,?) ON CONFLICT(user, week) DO UPDATE SET "
                  "went_well=excluded.went_well, went_wrong=excluded.went_wrong, next_rule=excluded.next_rule, "
                  "updated_at=excluded.updated_at", (user, wk, *vals, _now()))
    return review(user, wk)


def review(user, week) -> dict:
    """One week: its numbers, its trades by day, the daily notes and the review."""
    init()
    wk = monday(_day(week))
    end = wk + datetime.timedelta(days=6)
    a, b = wk.isoformat(), end.isoformat()
    trades = journal.list_trades(user, start=a, end=b)
    st = journal.stats(user, trades)
    closed = [t for t in trades if t["net_pl"] is not None]
    pick = lambda f: (lambda t: {"id": t["id"], "underlying": t["underlying"], "strategy": t["strategy"],  # noqa: E731
                                 "entry_at": t["entry_at"], "net_pl": t["net_pl"], "r_multiple": t["r_multiple"]} if t else None)(
        f(closed, key=lambda t: t["net_pl"]) if closed else None)
    with journal._conn() as c:
        r = c.execute("SELECT * FROM week_reviews WHERE user=? AND week=?", (user, a)).fetchone()
        prev = c.execute("SELECT next_rule FROM week_reviews WHERE user=? AND week=?",
                         (user, (wk - datetime.timedelta(days=7)).isoformat())).fetchone()
    by_day = {}
    for t in trades:
        d = (t["entry_at"] or "")[:10]
        x = by_day.setdefault(d, {"trades": 0, "net_pl": 0.0, "open": 0})
        x["trades"] += 1
        if t["net_pl"] is None:
            x["open"] += 1
        else:
            x["net_pl"] = round(x["net_pl"] + t["net_pl"], 2)
    days = []
    for i in range(7):
        d = (wk + datetime.timedelta(days=i)).isoformat()
        if i < 5 or d in by_day:
            days.append({"date": d, **by_day.get(d, {"trades": 0, "net_pl": 0.0, "open": 0})})
    return {
        "week": a, "end": b, "days": days, "notes": notes(user, a, b),
        "numbers": {k: st.get(k) for k in ("total_trades", "closed", "wins", "losses", "win_rate", "net_pl", "charges",
                                            "avg_r", "total_r", "profit_factor", "mistakes_cost")},
        "best": pick(max), "worst": pick(min),
        "mistake": (st.get("mistakes") or [None])[0],
        "guard": st.get("guard"), "table": st.get("table"), "plan": st.get("plan"),
        "review": {k: r[k] for k in ("went_well", "went_wrong", "next_rule", "updated_at")} if r else None,
        "last_rule": prev["next_rule"] if prev and prev["next_rule"] else "",
        "market_choices": MARKET,
    }


def month_lessons(user, start, end) -> list[dict]:
    """The lessons written in a period (for the monthly report)."""
    return [{"day": n["day"], "lesson": n["lesson"]} for n in notes(user, start, end) if n.get("lesson")]
