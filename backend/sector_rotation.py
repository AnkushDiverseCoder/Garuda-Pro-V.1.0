"""
sector_rotation.py — Garuda Sector Rotation monitor (rule-based, zero AI cost).

Answers "where is the money flowing?" exactly the way the concept works:
  • Performance ladder — every Nifty sector index ranked by 1D / 1W / 1M return
  • Relative Strength vs NIFTY 50 — a ratio sparkline per sector (rising = money in)
  • Breadth — how many of the sector's constituent stocks are green today
  • Rotation alerts — a sector weak on 1M that suddenly enters the weekly top 3
    (fresh rotation starting), and leaders whose ratio is flattening (money leaving).

All live Zerodha data. Daily candles are cached for a few minutes so refreshing
the page doesn't hammer the historical API.
"""

import time
import datetime

import kite_client as kc
import roc_context
import market_hours
from sectors import SECTORS

# display name -> (NSE index symbol for quotes/candles, SECTORS key for breadth)
INDICES = [
    ("Bank",          "NIFTY BANK",          "Nifty Bank"),
    ("IT",            "NIFTY IT",            "Nifty IT"),
    ("Auto",          "NIFTY AUTO",          "Nifty Auto"),
    ("Pharma",        "NIFTY PHARMA",        "Nifty Pharma"),
    ("FMCG",          "NIFTY FMCG",          "Nifty FMCG"),
    ("Metal",         "NIFTY METAL",         "Nifty Metal"),
    ("Energy",        "NIFTY ENERGY",        "Nifty Energy"),
    ("Fin Services",  "NIFTY FIN SERVICE",   "Nifty Financial Services"),
    ("PSU Bank",      "NIFTY PSU BANK",      "Nifty PSU Bank"),
    ("Realty",        "NIFTY REALTY",        "Nifty Realty"),
]

_DAYS = 650          # calendar days of history (~430 sessions — enough to study past runs)
                     # Also comfortably covers the 18-month cycle read: 650 days
                     # yields 22 monthly closes against the 19 that ROC(18) needs,
                     # checked rather than assumed. Leave it alone — widening it
                     # would quietly change every leadership-run median as well.
_SPARK = 30          # sessions in the RS sparkline
_SMA = 20            # RS moving-average window that defines "in leadership"
_MIN_RUN = 5         # a past leadership streak must last >= this many sessions to count

_cache: dict = {"ts": 0.0, "data": None}
_CACHE_SECS = 240    # 4 minutes


def _series(symbol: str, as_of: datetime.date | None = None):
    """(dates, closes) daily history for an index symbol.

    `as_of` moves the END of the window back in time; the same _DAYS of history
    is still pulled before it, so a past date gets exactly as much context as
    today does. With as_of=None this is byte-for-byte the original behaviour.
    """
    tok = kc.get_token(symbol)
    if not tok:
        return [], []
    to = as_of or datetime.date.today()
    frm = to - datetime.timedelta(days=_DAYS)
    candles = kc.get_kite().historical_data(tok, frm, to, "day")
    dates = [str(c["date"])[:10] for c in candles if c.get("close")]
    closes = [c["close"] for c in candles if c.get("close")]
    return dates, closes


def _median(vals):
    if not vals:
        return None
    s = sorted(vals)
    n = len(s)
    return s[n // 2] if n % 2 else round((s[n // 2 - 1] + s[n // 2]) / 2, 1)


def _leadership_run(dates, sec, nif):
    """When did the CURRENT leadership run start, and how long did PAST runs last?

    'In leadership' = the RS ratio (sector/NIFTY) is above its own 20-session
    average. We scan the whole history for streaks >= _MIN_RUN sessions, then
    report: the current streak (if any) with its start date and sector gain so
    far, plus the median duration/gain of completed past runs and a stage label.
    """
    n = len(sec)
    if n < _SMA + 10:
        return None
    rs = [sec[i] / nif[i] for i in range(n)]
    lead = []                       # aligned to index _SMA-1..n-1
    for i in range(_SMA - 1, n):
        sma = sum(rs[i - _SMA + 1:i + 1]) / _SMA
        lead.append(rs[i] > sma)
    off = _SMA - 1                  # lead[j] corresponds to session index j+off

    # collect all streaks of consecutive True
    streaks = []                    # (start_idx, end_idx) in session-index terms
    s = None
    for j, on in enumerate(lead):
        if on and s is None:
            s = j
        elif not on and s is not None:
            streaks.append((s + off, j - 1 + off))
            s = None
    active = s is not None
    if active:
        streaks.append((s + off, n - 1))

    past = streaks[:-1] if active else streaks
    past = [(a, b) for a, b in past if (b - a + 1) >= _MIN_RUN]
    durations = [b - a + 1 for a, b in past]
    gains = [round((sec[b] - sec[a]) / sec[a] * 100, 2) for a, b in past if sec[a]]

    med_dur = _median(durations)
    out = {
        "active": active,
        "runs_analyzed": len(past),
        "median_sessions": med_dur,
        "median_gain_pct": _median(gains),
        "history_sessions": n,
    }
    if active:
        a, b = streaks[-1]
        cur = b - a + 1
        out.update({
            "started": dates[a],
            "sessions": cur,
            "gain_pct": round((sec[b] - sec[a]) / sec[a] * 100, 2) if sec[a] else None,
        })
        if med_dur:
            r = cur / med_dur
            out["stage"] = ("Early" if r < 0.4 else "Mid" if r < 0.75
                            else "Mature" if r <= 1.1 else "Extended")
        else:
            out["stage"] = None
    return out


def _ret(closes: list[float], sessions: int):
    """% return over the last `sessions` trading sessions."""
    if len(closes) <= sessions or not closes[-1 - sessions]:
        return None
    return round((closes[-1] - closes[-1 - sessions]) / closes[-1 - sessions] * 100, 2)


def _breadth(sector_key: str) -> dict:
    rows = kc.sector_heatmap(SECTORS.get(sector_key, []))
    if not rows:
        return {"up": 0, "total": 0, "pct": None, "top": None}
    up = sum(1 for r in rows if r["pct"] > 0)
    return {"up": up, "total": len(rows),
            "pct": round(up / len(rows) * 100),
            "top": rows[0]}          # best mover of the sector today


# ══════════════════════════════════════════════════════════════════
#  breadth on a PAST date
#
#  Today's breadth comes from live quotes, which by definition cannot be
#  rewound. For a past date each constituent's move has to be read from its
#  own candles — roughly 11 extra Kite calls per sector. That is slow enough
#  to be worth asking for rather than doing by default, so the back-date view
#  leaves breadth out unless it is requested.
# ══════════════════════════════════════════════════════════════════

_bcache: dict = {}          # (symbol, as_of) -> pct change that day


def _breadth_on(sector_key: str, as_of: datetime.date) -> dict:
    syms = SECTORS.get(sector_key, [])
    rows = []
    for sym in syms:
        key = (sym, as_of.isoformat())
        if key in _bcache:
            pct = _bcache[key]
        else:
            pct = None
            tok = kc.get_token(sym)
            if tok:
                try:
                    c = kc.get_kite().historical_data(
                        tok, as_of - datetime.timedelta(days=12), as_of, "day") or []
                except Exception:
                    c = []
                closes = [x["close"] for x in c if x.get("close")]
                if len(closes) >= 2 and closes[-2]:
                    pct = round((closes[-1] - closes[-2]) / closes[-2] * 100, 2)
            _bcache[key] = pct
        if pct is not None:
            rows.append({"sym": sym, "pct": pct, "ltp": None})
    if not rows:
        return {"up": 0, "total": 0, "pct": None, "top": None}
    rows.sort(key=lambda r: r["pct"], reverse=True)
    up = sum(1 for r in rows if r["pct"] > 0)
    return {"up": up, "total": len(rows),
            "pct": round(up / len(rows) * 100), "top": rows[0]}


def snapshot(as_of: datetime.date | None = None, breadth: bool = True) -> dict:
    """The rotation picture, live by default.

    Pass `as_of` to see exactly what this page would have shown on that day.
    The live path (as_of=None) is untouched, including its 4-minute cache —
    a back-date never writes to it.
    """
    now = time.time()
    if as_of is None and _cache["data"] and now - _cache["ts"] < _CACHE_SECS:
        return _cache["data"]

    n_dates, n_closes = _series("NIFTY 50", as_of)
    if len(n_closes) < 30:
        raise RuntimeError("Could not load NIFTY 50 history from Kite.")
    nifty_map = dict(zip(n_dates, n_closes))

    sectors = []
    for name, idx_sym, sec_key in INDICES:
        s_dates, s_closes = _series(idx_sym, as_of)
        # align sector and NIFTY on common trading dates (robust to gaps)
        dates, closes, nif = [], [], []
        for d, c in zip(s_dates, s_closes):
            nv = nifty_map.get(d)
            if nv:
                dates.append(d); closes.append(c); nif.append(nv)
        if len(closes) < 30:
            continue

        # relative-strength ratio, normalised to 100 at the sparkline start
        n = min(_SPARK, len(closes))
        ratio = [closes[-n + i] / nif[-n + i] for i in range(n)]
        base = ratio[0] or 1
        spark = [round(r / base * 100, 2) for r in ratio]
        # ratio slope over the last 5 sessions = the "money direction"
        rs_5d = round(spark[-1] - spark[-6], 2) if len(spark) >= 6 else 0.0

        sectors.append({
            "name": name,
            "sector_key": sec_key,      # the constituent list to scan for leaders
            "index": idx_sym,
            "last": round(closes[-1], 1),
            "d1": _ret(closes, 1),
            "w1": _ret(closes, 5),
            "m1": _ret(closes, 21),
            "m3": _ret(closes, 63),
            "rs_spark": spark,          # ~30 points, 100 = start
            "rs_5d": rs_5d,             # + = beating Nifty this week
            "breadth": (_breadth(sec_key) if as_of is None
                        else (_breadth_on(sec_key, as_of) if breadth
                              else {"up": 0, "total": 0, "pct": None, "top": None,
                                    "skipped": True})),
            "run": _leadership_run(dates, closes, nif),
            # A plain-words fact about the 18-month cycle. Context only - it
            # does not enter the ranking, the flow read or the advice, because
            # tested as a timing rule it beat buy-and-hold on just 2 of 10
            # sectors, and as a gate it was destructive.
            "cycle": roc_context.describe(
                idx_sym, [{"date": d, "close": c} for d, c in zip(dates, closes)]),
        })

    if not sectors:
        raise RuntimeError("No sector index data could be loaded.")

    # ranks (1 = best) on each horizon
    def _rank(key):
        order = sorted([s for s in sectors if s[key] is not None],
                       key=lambda s: s[key], reverse=True)
        for i, s in enumerate(order):
            s[f"rank_{key}"] = i + 1

    for k in ("d1", "w1", "m1"):
        _rank(k)

    # composite = average of 1W and 1M ranks → "active now"
    for s in sectors:
        rw, rm = s.get("rank_w1"), s.get("rank_m1")
        s["composite"] = round(((rw or 99) + (rm or 99)) / 2, 1)
        # money-flow chip
        if s["rs_5d"] > 0.15 and (s["w1"] or 0) > 0:
            s["flow"] = "in"
        elif s["rs_5d"] < -0.15 and (s["w1"] or 0) < 0:
            s["flow"] = "out"
        else:
            s["flow"] = "flat"

    sectors.sort(key=lambda s: s["composite"])

    half = len(sectors) / 2
    alerts = []
    for s in sectors:
        rw, rm = s.get("rank_w1"), s.get("rank_m1")
        if rw and rm and rw <= 3 and rm > half:
            alerts.append({
                "type": "fresh_rotation", "sector": s["name"],
                "text": (f"{s['name']} was #{rm} on the month but has jumped to #{rw} "
                         f"this week — possible fresh rotation IN. Watch its leaders."),
            })
        if rw and rm and rm <= 3 and rw > half:
            alerts.append({
                "type": "losing_leadership", "sector": s["name"],
                "text": (f"{s['name']} led the month (#{rm}) but slipped to #{rw} this "
                         f"week — leadership fading, money may be rotating OUT."),
            })
        if rm and rm <= 3 and abs(s["rs_5d"]) < 0.1:
            alerts.append({
                "type": "flattening", "sector": s["name"],
                "text": (f"{s['name']} is a monthly leader but its strength line vs NIFTY "
                         f"has gone flat this week — early sign of distribution."),
            })

    nifty_row = {
        "d1": _ret(n_closes, 1), "w1": _ret(n_closes, 5),
        "m1": _ret(n_closes, 21), "last": round(n_closes[-1], 1),
    }

    data = {
        "as_of_ist": market_hours.now_ist().strftime("%Y-%m-%d %H:%M:%S"),
        "nifty": nifty_row,
        "sectors": sectors,
        "active": [s["name"] for s in sectors[:3]],
        "alerts": alerts,
    }
    if as_of is not None:
        data["back_date"] = as_of.isoformat()
        data["last_session"] = n_dates[-1] if n_dates else None
        data["breadth_included"] = bool(breadth)
        # the page prints as_of_ist in its header; on a back-date "now" would be
        # a lie, so it carries the session the numbers actually come from
        data["as_of_ist"] = f"{data['last_session']} close"
    else:
        _cache.update(ts=now, data=data)
    return data
