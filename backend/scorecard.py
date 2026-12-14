"""
scorecard.py — Scan Scorecard (owner, 14 Dec 2026): which scan can the team
trust more? Built only from results the evening checker already saved on real
prices (meta.result of each option scan) and from the swing scan's own
follow-up (swing_trades.py). Nothing new is guessed.

  totals     scans, trades, won, lost, hit rate, net ₹, average win / loss,
             best, worst, current streak
  by_scan    Nifty50 Buying, Nifty50 Selling, Sensex Buying… and Swing (stocks)
  by_window  time of the scan: before 9:45, first window 9:45–10:00, 10:00–12:15,
             second window 12:15–12:45, after 12:45
  by_call    CALL BUY, PUT BUY, CALL SELL…
  by_month   month by month
"""

import datetime

import history
import market_hours as mh

_NAME = {"NIFTY": "Nifty50", "BANKNIFTY": "BankNifty", "SENSEX": "Sensex", "STOCK": "F&O stock"}
_WINDOWS = [((0, 0), (9, 45), "Before 9:45"), ((9, 45), (10, 0), "First window 9:45–10:00"),
            ((10, 0), (12, 15), "10:00–12:15"), ((12, 15), (12, 45), "Second window 12:15–12:45"),
            ((12, 45), (23, 59), "After 12:45")]


def _window(iso: str) -> str:
    try:
        t = datetime.datetime.fromisoformat(iso[:19])
    except ValueError:
        return "Unknown time"
    hm = (t.hour, t.minute)
    for a, b, name in _WINDOWS:
        if a <= hm < b:
            return name
    return "After 12:45"


def _side(rows: list) -> dict:
    """rows = [(status, pnl)]"""
    won = [p for s, p in rows if s == "win"]
    lost = [p for s, p in rows if s == "loss"]
    flat = [p for s, p in rows if s == "flat"]
    trades = len(won) + len(lost) + len(flat)
    pnls = [p or 0 for s, p in rows if s in ("win", "loss", "flat")]
    return {"scans": len(rows), "trades": trades, "won": len(won), "lost": len(lost),
            "hit": round(len(won) / trades * 100, 1) if trades else None,
            "net": round(sum(pnls), 2),
            "avg_win": round(sum(w or 0 for w in won) / len(won), 2) if won else None,
            "avg_loss": round(sum(x or 0 for x in lost) / len(lost), 2) if lost else None,
            "best": round(max(pnls), 2) if pnls else None, "worst": round(min(pnls), 2) if pnls else None}


def _group(rows: list, key) -> list:
    g = {}
    for r in rows:
        g.setdefault(key(r), []).append((r["status"], r["pnl"]))
    out = [{"name": k, **_side(v)} for k, v in g.items()]
    return sorted(out, key=lambda x: (-(x["trades"] or 0), x["name"]))


def _streak(rows: list) -> dict:
    seq = [r["status"] for r in sorted(rows, key=lambda r: r["ts"]) if r["status"] in ("win", "loss")]
    if not seq:
        return {"kind": "", "count": 0}
    last, n = seq[-1], 0
    for s in reversed(seq):
        if s != last:
            break
        n += 1
    return {"kind": last, "count": n}


def build(period: str = "3m", instrument: str = "") -> dict:
    today = mh.today_ist()
    start = {"1m": today.replace(day=1), "3m": (today.replace(day=1) - datetime.timedelta(days=62)).replace(day=1),
             "12m": today - datetime.timedelta(days=365)}.get(period)
    rows = []
    for r in history._read():
        m = r.get("meta") or {}
        if not m.get("side"):
            continue
        ts = str(r.get("created_at") or "")
        if start and ts[:10] < start.isoformat():
            continue
        target = (m.get("target") or r.get("subject") or "").upper()
        tkey = target if target in _NAME else "STOCK"
        if instrument and instrument.upper() != tkey:
            continue
        res = m.get("result") or {}
        rows.append({"ts": ts, "status": res.get("status") or "pending", "pnl": res.get("pnl_inr"),
                     "scan": f"{_NAME[tkey]} · {m['side'].title()}", "window": _window(ts),
                     "call": str((m.get("card") or {}).get("decision") or m.get("decision") or "—").upper()[:30],
                     "month": ts[:7]})
    try:
        import swing_trades as swing_scan
        if not instrument or instrument.upper() == "SWING":
            for p in swing_scan.results(start.isoformat() if start else ""):
                rows.append({"ts": p["date"] + "T15:30:00", "status": p["status"], "pnl": p.get("pnl_pct"),
                             "scan": "Swing (stocks) — % per trade", "window": "After close (swing)",
                             "call": p.get("setup", "Swing").upper(), "month": p["date"][:7], "swing": True})
    except Exception:
        pass

    opt = [r for r in rows if not r.get("swing")]
    sw = [r for r in rows if r.get("swing")]
    by_month = _group(opt, lambda r: r["month"])
    by_month.sort(key=lambda x: x["name"], reverse=True)
    for m in by_month:                                  # "2026-12" → "Dec 2026"
        try:
            m["name"] = datetime.date.fromisoformat(m["name"] + "-01").strftime("%b %Y")
        except ValueError:
            pass
    return {
        "period": period, "from": start.isoformat() if start else "",
        "totals": {**_side([(r["status"], r["pnl"]) for r in opt]), "streak": _streak(opt)},
        "swing": _side([(r["status"], r["pnl"]) for r in sw]) if sw else None,
        "by_scan": _group(opt, lambda r: r["scan"]),
        "by_window": sorted(_group(opt, lambda r: r["window"]),
                            key=lambda x: [w[2] for w in _WINDOWS].index(x["name"]) if x["name"] in [w[2] for w in _WINDOWS] else 9),
        "by_call": _group(opt, lambda r: r["call"]),
        "by_month": by_month,
        "waiting": sum(1 for r in rows if r["status"] == "pending"),
    }
