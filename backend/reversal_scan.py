"""reversal_scan.py — My Analysis Part 2 choice ② "Early Reversal" (owner, 20 Dec 2026; ON TRIAL).

The owner's reversal setup — "start of a new impulse wave" while the price is still falling —
checked on the DAILY chart of every stock the Part 2 scan reads (same candles, no extra download).
H_M lines: Red = RSI 9, Green = EMA 3 of Red, Blue = WMA 21 of Red.
  1. Red touches the oversold zone (25 or below)          -> first low A
  2. bullish divergence: a later Red low B, 5-40 candles after A, with a LOWER price low
     and a HIGHER Red low (at least 2 points), Red B below 50
  3. Red comes out of the zone and Red > Green > Blue, within 10 candles after B -> signal candle
  4. the price is still falling: the close is below the KISS line (200 EMA of hl2)
Plan: buy ≈ the signal close, stop = the panic low (lowest low from A to the signal),
targets 1:3 and 1:5, small quantity (33%). Signals with a stop more than 35% away are skipped.
Test: backtests/myanalysis_bt/reversal_bt.py -> reversal_result.txt (Strong list, daily, 2012-2026):
3,146 trades, +0.41R a trade at 1:3 (38% won, typical hold 15 days), +0.52R at 1:5; both halves alike.
Weekly chart tested weak, so it is not used.

Shown as Part 2 choice ② "Early Reversal" (owner, 20 Dec 2026), with its own live score (below) and
Part 3 tracking (my_stocks.py pair "rev").
TO REMOVE: delete this file, the "reversal_scan" lines in entry_scan.py, entry_scan_api.py and
my_stocks.py, and in the frontend hooks/useEarlyReversal.js, widgets/early-reversal/ (+ its line in
widgets/index.js), the "rev" row in hooks/useEntryScan.js and its choice card in widgets/part2-choice/.
"""
import hm_calc as hc

MIN_CANDLES = 260  # about a year of daily candles (the KISS line is a 200-day average)
SHOW = 20          # a signal stays on the list for 20 trading days (to show stop / target)
FRESH = 5          # "New" = signal in the last 5 trading days
WIN = (5, 40)      # candles between the two Red lows
MAX_STOP = 35      # %


def _troughs(R: list) -> list:
    out = []
    for k in range(2, len(R) - 2):
        w = R[k - 2:k + 3]
        if None in w:
            continue
        if R[k] == min(w) and R[k] < R[k - 1]:
            out.append(k)
    return out


def _plow(l: list, k: int) -> float:
    return min(l[max(0, k - 2):k + 3])


def _up(R, G, B, i) -> bool:
    return None not in (R[i], G[i], B[i]) and R[i] > G[i] > B[i]


def _track(h, l, i, stop, t3, t5) -> dict:
    hit3 = None
    for j in range(i + 1, len(l)):
        if l[j] <= stop:
            return {"status": "stop_hit", "on": j, "hit3": hit3}
        if hit3 is None and h[j] >= t3:
            hit3 = j
        if h[j] >= t5:
            return {"status": "target5", "on": j, "hit3": hit3}
    return {"status": "target3" if hit3 is not None else "open", "on": hit3, "hit3": hit3}


def check(rows: list) -> dict | None:
    """rows = closed daily candles {t,o,h,l,c}. The latest signal of the last SHOW candles, or None."""
    if len(rows) < MIN_CANDLES:
        return None
    t = [r["t"] for r in rows]; h = [r["h"] for r in rows]; l = [r["l"] for r in rows]; c = [r["c"] for r in rows]
    E, _, _ = hc.f_trend(h, l, c)
    R, G, B = hc.hm(c)
    n = len(c)
    T = _troughs(R)
    best = None
    for bi, b in enumerate(T):
        if b < n - SHOW - 12 or R[b] >= 50:
            continue
        A = [a for a in T[:bi] if WIN[0] <= b - a <= WIN[1] and R[a] <= 25
             and _plow(l, b) < _plow(l, a) and R[b] >= R[a] + 2]
        if not A:
            continue
        a = A[-1]
        i = next((k for k in range(b + 2, min(n, b + 11)) if _up(R, G, B, k) and R[k] > 25), None)
        if i is None or i < n - SHOW or E[i] is None or c[i] >= E[i]:
            continue
        if best is None or i > best[0]:
            best = (i, a, b)
    if not best:
        return None
    i, a, b = best
    e = c[i]; stop = min(l[max(0, a - 2):i + 1]); risk = e - stop
    if risk <= 0 or risk / e * 100 > MAX_STOP:
        return None
    t3, t5 = e + 3 * risk, e + 5 * risk
    tr = _track(h, l, i, stop, t3, t5)
    ago = n - 1 - i
    return {"date": t[i], "ago": ago, "fresh": ago < FRESH, "price": round(e, 2), "stop": round(stop, 2),
            "risk_pct": round(risk / e * 100, 2), "t3": round(t3, 2), "t5": round(t5, 2), "qty": "33%",
            "low1_date": t[a], "low1_red": round(R[a], 1), "low2_date": t[b], "low2_red": round(R[b], 1),
            "kiss_line": round(E[i], 2), "status": tr["status"], "closed_on": t[tr["on"]] if tr["on"] is not None else None,
            "last": round(c[-1], 2), "move_pct": round((c[-1] / e - 1) * 100, 2), "as_of": t[-1]}


# ---------------------------------------------------------------- live score (owner, 20 Dec 2026)
# From SCORE_SINCE on, every Early Reversal signal of the SHARED scan is written down once and followed
# on every later scan until it closes: stop −1R, 1:5 +5R, or after HOLD_MAX trading days at that close
# (the test's time exit). 1:3 reached is noted on the way. Stars scans are personal and not counted.
import json as _json
from pathlib import Path as _Path

import config as _config
import market_hours as _mh

SCORE_SINCE = "2026-12-21"
HOLD_MAX = 120
_SCORE = _Path(_config.data_path("reversal_score.json"))


def score_read() -> dict:
    try:
        d = _json.loads(_SCORE.read_text(encoding="utf-8"))
        if d.get("since"):
            return d
    except Exception:
        pass
    return {"since": SCORE_SINCE, "signals": {}}


def score_write(d: dict) -> None:
    d["updated"] = _mh.stamp("%d %b %Y %H:%M")
    _SCORE.parent.mkdir(parents=True, exist_ok=True)
    tmp = _SCORE.with_suffix(".tmp")
    tmp.write_text(_json.dumps(d, separators=(",", ":")), encoding="utf-8")
    tmp.replace(_SCORE)


def follow(rows: list, date: str, price: float, stop: float) -> dict:
    """Where a trade bought on `date` stands now: status open / target5 / stop_hit / time, R, hit3."""
    t = [r["t"] for r in rows]
    if date not in t:
        return {"status": "open", "r": None, "hit3": None, "closed": None, "held": 0}
    i = t.index(date); risk = price - stop
    t3, t5, hit3 = price + 3 * risk, price + 5 * risk, None
    last = min(len(rows) - 1, i + HOLD_MAX)
    for j in range(i + 1, last + 1):
        if rows[j]["l"] <= stop:
            return {"status": "stop_hit", "r": -1.0, "hit3": hit3, "closed": t[j], "held": j - i}
        if hit3 is None and rows[j]["h"] >= t3:
            hit3 = t[j]
        if rows[j]["h"] >= t5:
            return {"status": "target5", "r": 5.0, "hit3": hit3, "closed": t[j], "held": j - i}
    r = round((rows[last]["c"] - price) / risk, 2) if risk > 0 else None
    if last == i + HOLD_MAX:
        return {"status": "time", "r": r, "hit3": hit3, "closed": t[last], "held": HOLD_MAX}
    return {"status": "open", "r": r, "hit3": hit3, "closed": None, "held": last - i}


def score_update(score: dict, sym: str, company, rows: list, rev: dict | None) -> None:
    sigs = score.setdefault("signals", {})
    if rev and rev["date"] >= score["since"]:
        k = f"{sym}|{rev['date']}"
        if k not in sigs:
            sigs[k] = {"symbol": sym, "company": company, "date": rev["date"], "price": rev["price"], "stop": rev["stop"],
                       "t3": rev["t3"], "t5": rev["t5"], "seen": _mh.today_ist().isoformat(), "status": "open"}
    for x in sigs.values():
        if x["symbol"] == sym and x["status"] == "open":
            f = follow(rows, x["date"], x["price"], x["stop"])
            x.update(status=f["status"], r=f["r"], hit3=f["hit3"], closed=f["closed"], held=f["held"], last=rows[-1]["c"])


def open_symbols(score: dict) -> set:
    return {x["symbol"] for x in score.get("signals", {}).values() if x["status"] == "open"}


def score() -> dict:
    d = score_read()
    rows = sorted(d["signals"].values(), key=lambda x: (x["date"], x["symbol"]), reverse=True)
    return {"since": d["since"], "updated": d.get("updated", ""), "signals": rows}
