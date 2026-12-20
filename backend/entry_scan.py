"""entry_scan.py — My Analysis, Part 2: the owner's H_M entry scan (ON TRIAL from 13 Dec 2026).

The owner may change, replace or delete Part 2 after the trial (1–3 months). It is kept
self-contained so that is easy. TO REMOVE PART 2 COMPLETELY:
  backend : delete entry_scan.py, entry_scan_api.py, hm_calc.py and the two
            "entry_scan_api" lines in main.py (data: entry_scan*.json, entry_scan_daily/)
  frontend: delete hooks/useEntryScan.js, widgets/entry-scan/, its line in
            widgets/index.js and the <EntryScan /> line in pages/MyAnalysis.jsx
Part 1 (quality_list.py) does not depend on any of it.

THE OWNER'S METHOD (13 Dec 2026). Stocks = the Part 1 "Strong company" list (6/6).
Three pairs: Monthly → Weekly (investing), Weekly → Daily (swing), Daily → 75-minute (short swing).
Only CLOSED candles are used, so a signal never appears and then disappears.

HIGHER timeframe, H_M (Red = RSI 9, Green = EMA 3 of it, Blue = WMA 21 of it):
  Red > Green > Blue, Blue at or below 50 → STARTED    → small quantity (33%), tight stop
  Red > Green > Blue, all three above 50 → CONFIRMED  → full quantity
  anything else                          → no trade (Red < Green < Blue → "exit")
LOWER timeframe entry = H_M turns back to Red > Green > Blue after a dip (Red < Green < Blue),
  the GATE open (close above the KISS line OR HalfTrend green), at most 5 candles after the turn:
  PULLBACK   higher CONFIRMED, the whole dip stayed above 50             → full quantity
  AGGRESSIVE higher CONFIRMED, the turn came below 50                    → full quantity, care
  SMALL      higher STARTED, any such turn                               → 33%
  (higher CONFIRMED + a dip that went below 50 but turned above 50 → no entry: no edge in the test)
Trade plan: stop = 2nd swing low (nearest if the 2nd is more than 35% away), targets 1:3 and 1:5.
Exits tracked from the last entry: stop hit, 1:3 / 1:5 reached, higher H_M fell below 50
(Red AND Green below 50 — owner's HM Fair Note, 16 Dec 2026: a bearish order still above 50 is
a rest, not a sell; tested in backtests/myanalysis_bt/part2_refine_bt.py, Strong list
M→W +0.91R → +1.31R a trade, W→D +0.43R → +0.65R. A trade that started with the higher lines
below 50 keeps the old exit, Red < Green < Blue, until they have been above 50),
KISS weekly verdict BEARISH, and a "slow trade" note (the test showed a forced time exit LOWERS
profit, so it is a note only). Test: backtests/myanalysis_bt/part2_owner_bt.py.
Tag (17 Dec 2026, Weekly → Daily only): "strong weekly" = entry while the last closed week has
RSI > 80 and a rising WMA — about twice the R a trade in the test; information only.
"""
import datetime as dt
import json
import threading
import time
from pathlib import Path

import config
import ctx
import hm_calc as hc
import kite_client as kite
import kite_history
import market_hours as mh
import ipo_list
import quality_list
import reversal_scan  # Part 2 choice "Early Reversal" — ON TRIAL (see reversal_scan.py)
import family_scan  # Part 2 choice "Family Agrees" — ON TRIAL (see family_scan.py)

VERSION = 2
_DIR = Path(config.data_path("entry_scan_daily"))
_FILE = {"daily": Path(config.data_path("entry_scan.json")), "d75": Path(config.data_path("entry_scan_d75.json"))}
FRESH = 5            # an entry may fire up to 5 candles after the H_M turn
MAX_STOP = 35        # % — a 2nd swing low further than this falls back to the nearest one
QTY_SMALL = "33%"
PAIRS = {            # key: (title, lower, higher, candles a trade is tracked, "slow" note after)
    "mw": ("Monthly → Weekly", "W", "M", 156, 52),
    "wd": ("Weekly → Daily", "D", "W", 750, 60),
    "d75": ("Daily → 75 min", "75", "D", 300, 60),
}
_STARS_DIR = Path(config.data_path("entry_scan_stars"))
_lock = threading.Lock()
_state = {}


def _st(key: str) -> dict:
    return _state.setdefault(key, {"building": False, "done": 0, "total": 0, "error": "", "last_try": 0.0})


def _key(group: str, uid: str = "", stars: bool = False) -> str:
    """Shared team scan: 'daily' / 'd75'. A person's own "My stars" scan: 'daily@<uid>' (owner, 19 Dec 2026)."""
    return f"{group}@{uid}" if stars else group


def _path(key: str) -> Path:
    if "@" in key:
        group, uid = key.split("@", 1)
        safe = "".join(c for c in uid if c.isalnum() or c in "-_")[:60] or "user"
        return _STARS_DIR / f"{safe}_{group}.json"
    return _FILE[key]


# ---------------------------------------------------------------- storage
def _read(group: str) -> dict:
    try:
        return json.loads(_path(group).read_text(encoding="utf-8"))
    except Exception:
        return {}


def _write(group: str, data: dict) -> None:
    f = _path(group)
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    tmp.replace(f)


# ---------------------------------------------------------------- candles
def _row(c) -> dict:
    d = c["date"]
    return {"t": d.isoformat() if hasattr(d, "isoformat") else str(d),
            "o": c["open"], "h": c["high"], "l": c["low"], "c": c["close"]}


def _daily(sym: str, token: int) -> list:
    """~10 years of daily candles, kept on disk and topped up (only the new days are fetched)."""
    f = _DIR / f"{sym}.json"
    try:
        rows = json.loads(f.read_text(encoding="utf-8"))
    except Exception:
        rows = []
    today = mh.today_ist()
    if rows:
        frm = dt.date.fromisoformat(rows[-1]["t"][:10]) - dt.timedelta(days=10)
        rows = [r for r in rows if r["t"][:10] < frm.isoformat()]
    else:
        frm = today - dt.timedelta(days=3650)
    new = [_row(c) for c in kite_history.fetch(token, frm, today + dt.timedelta(days=1), "day")]
    for r in new:
        r["t"] = r["t"][:10]
    rows += new
    _DIR.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(rows, separators=(",", ":")), encoding="utf-8")
    return rows


def _closed_daily(rows: list) -> list:
    """Drop today's candle until it is final."""
    if rows and rows[-1]["t"] == mh.today_ist().isoformat() and not mh.daily_candle_final():
        return rows[:-1]
    return rows


def _next_trading_day(d: dt.date) -> dt.date:
    d += dt.timedelta(days=1)
    while d.weekday() >= 5 or mh.nse_holiday(d):
        d += dt.timedelta(days=1)
    return d


def _group(rows: list, kind: str) -> list:
    """Daily → weekly ("W") or monthly ("M") candles; the last one only if its period is over.
    Each candle carries the LAST trading day inside it."""
    key = (lambda d: d - dt.timedelta(days=d.weekday())) if kind == "W" else (lambda d: (d.year, d.month))
    out = []
    for r in rows:
        d = dt.date.fromisoformat(r["t"])
        k = key(d)
        if not out or out[-1]["k"] != k:
            out.append({"k": k, "t": r["t"], "o": r["o"], "h": r["h"], "l": r["l"], "c": r["c"]})
        else:
            x = out[-1]; x.update(t=r["t"], h=max(x["h"], r["h"]), l=min(x["l"], r["l"]), c=r["c"])
    if out:
        last = dt.date.fromisoformat(out[-1]["t"])
        if key(_next_trading_day(last)) == out[-1]["k"]:      # the period still has trading days
            out.pop()
    for x in out:
        x.pop("k")
    return out


def _m75(token: int) -> list:
    """75-minute candles (09:15, 10:30, 11:45, 13:00, 14:15) built from 15-minute ones; closed only."""
    raw = kite_history.fetch_days(token, 120, "15minute")
    now = mh.now_ist().replace(tzinfo=None)
    out = []
    for c in raw:
        t = mh.to_ist(c["date"]).replace(tzinfo=None)
        slot = max(0, (t.hour * 60 + t.minute - (9 * 60 + 15)) // 75)
        start = t.replace(hour=9, minute=15, second=0, microsecond=0) + dt.timedelta(minutes=75 * slot)
        k = start.isoformat(timespec="minutes")
        if not out or out[-1]["t"] != k:
            out.append({"t": k, "o": c["open"], "h": c["high"], "l": c["low"], "c": c["close"],
                        "end": start + dt.timedelta(minutes=min(75, 15 * 60 + 30 - (start.hour * 60 + start.minute)))})
        else:
            x = out[-1]; x.update(h=max(x["h"], c["high"]), l=min(x["l"], c["low"]), c=c["close"])
    if out and out[-1]["end"] > now:
        out.pop()
    for x in out:
        x.pop("end")
    return out


# ---------------------------------------------------------------- the rules
def _prep(rows: list) -> dict:
    h = [r["h"] for r in rows]; l = [r["l"] for r in rows]; c = [r["c"] for r in rows]
    E, _, REG = hc.f_trend(h, l, c)
    HT, TR = hc.halftrend(h, l, c, 2)
    R, G, B = hc.hm(c)
    return dict(t=[r["t"] for r in rows], h=h, l=l, c=c, E=E, REG=REG, HT=HT, TR=TR, R=R, G=G, B=B, n=len(c))


def _up(x, i): return i >= 0 and None not in (x["R"][i], x["G"][i], x["B"][i]) and x["R"][i] > x["G"][i] > x["B"][i]
def _dn(x, i): return i >= 0 and None not in (x["R"][i], x["G"][i], x["B"][i]) and x["R"][i] < x["G"][i] < x["B"][i]
def _gate(x, i): return (x["E"][i] is not None and x["c"][i] > x["E"][i]) or x["TR"][i] == 0


def _closed_map(lo, hi) -> list:
    """For each lower candle: the last higher candle already closed by then (-1 = none)."""
    out, j = [], -1
    for t in lo["t"]:
        d = t[:10]
        while j + 1 < hi["n"] and hi["t"][j + 1][:10] <= d:
            j += 1
        # same-day higher candle (e.g. Friday's week) closes with the day: not usable intraday
        if j >= 0 and len(t) > 10 and hi["t"][j][:10] == d:
            out.append(j - 1)
        else:
            out.append(j)
    return out


def _weekly_verdict(lo, W) -> list:
    m = _closed_map(lo, W)
    out = []
    for k in m:
        if k < 0 or W["E"][k] is None:
            out.append(0); continue
        bull = W["REG"][k] == 1 and W["c"][k] > W["E"][k]
        bear = W["REG"][k] == -1 and W["c"][k] < W["E"][k]
        out.append(1 if bull else -1 if bear else 0)
    return out


def _leg(lo, i, fresh=True):
    """(turn index, dip candles) if candle i is in an up-leg that began with a turn after a real dip."""
    if not _up(lo, i):
        return None
    t = i
    while t - 1 > 0 and _up(lo, t - 1):
        t -= 1
    if fresh and i - t > FRESH:
        return None
    j, dip = t - 1, []
    while j > 0 and not _up(lo, j):
        dip.append(j); j -= 1
    if not any(_dn(lo, d) for d in dip) or len(dip) > 40:
        return None
    return t, dip


def _below50(x, i): return i >= 0 and None not in (x["R"][i], x["G"][i]) and x["R"][i] < 50 and x["G"][i] < 50
def _land(x, i): return i >= 0 and None not in (x["R"][i], x["G"][i]) and x["R"][i] > 50 and x["G"][i] > 50


def _htf(hi, k) -> str:
    """confirmed / started (bullish order) · down (Red and Green below 50) · resting (bearish
    order still above 50: hold, no new entry) · mixed."""
    if k < 0:
        return "none"
    if _up(hi, k):
        return "confirmed" if hi["B"][k] > 50 else "started"
    if _below50(hi, k):
        return "down"
    return "resting" if _dn(hi, k) else "mixed"


def _kind(lo, hi, hmap, i):
    ls = _leg(lo, i)
    if not ls:
        return None
    t, dip = ls
    st = _htf(hi, hmap[i])
    if st not in ("started", "confirmed") or not _gate(lo, i):
        return None
    if st == "started":
        return "small"
    if lo["B"][t] > 50:
        return "pullback" if all(min(lo["R"][d], lo["G"][d], lo["B"][d]) > 50 for d in dip) else None
    return "aggressive"


def _pivots(lo, i, k=2) -> list:
    """Swing lows confirmed by candle i, newest first."""
    l = lo["l"]
    return [l[j] for j in range(i - k, max(k, i - 80), -1)
            if all(l[j] < l[j - a] and l[j] <= l[j + a] for a in range(1, k + 1))]


def _plan(lo, i, kind) -> dict | None:
    e = lo["c"][i]
    p = [v for v in _pivots(lo, i) if v < e]
    if not p:
        return None
    s1 = p[0]; s2 = p[1] if len(p) > 1 else None
    stop = s2 if s2 and (e - s2) / e * 100 <= MAX_STOP else s1
    risk = e - stop
    return {"kind": kind, "date": lo["t"][i], "price": e, "stop": stop, "stop_nearest": s1, "stop_second": s2,
            "risk_pct": risk / e * 100, "t3": e + 3 * risk, "t5": e + 5 * risk,
            "qty": QTY_SMALL if kind == "small" else "Full"}


def _track(lo, hi, hmap, wv, i, plan, maxhold, slow) -> dict:
    """What happened since the last entry, on closed candles."""
    stop, t3, t5 = plan["stop"], plan["t3"], plan["t5"]
    hit3 = None; trail = stop
    armed = wv[i] != -1          # a weekly verdict already BEARISH at entry exits only after it recovers and turns again
    landed = False               # higher Red & Green have been above 50 since the entry
    for j in range(i + 1, lo["n"]):
        if j - i > maxhold:
            return {"status": "old", "date": lo["t"][j - 1], "hit3": hit3}
        if lo["l"][j] <= stop:
            return {"status": "stop_hit", "date": lo["t"][j], "hit3": hit3}
        if lo["h"][j] >= t5:
            return {"status": "target5", "date": lo["t"][j], "hit3": hit3 or lo["t"][j]}
        if not hit3 and lo["h"][j] >= t3:
            hit3 = lo["t"][j]
        k = hmap[j]
        landed = landed or _land(hi, k)
        if k >= 0 and (_below50(hi, k) if landed else _dn(hi, k)):
            return {"status": "exit_htf", "date": lo["t"][j], "hit3": hit3, "price": lo["c"][j]}
        if wv[j] != -1:
            armed = True
        elif armed:
            return {"status": "exit_trend", "date": lo["t"][j], "hit3": hit3, "price": lo["c"][j]}
    piv = [v for v in _pivots(lo, lo["n"] - 1) if v > stop]
    if piv:
        trail = piv[0]
    held = lo["n"] - 1 - i
    return {"status": "open", "hit3": hit3, "held": held, "slow": held >= slow,
            "trail": trail if trail > stop else None, "last": lo["c"][-1]}


def _lower_status(lo, hi, hmap, i) -> str:
    st = _htf(hi, hmap[i])
    if st not in ("started", "confirmed"):
        return "exit" if st == "down" else "no_trade"
    if _up(lo, i):
        ls = _leg(lo, i)
        if ls and not _gate(lo, i):
            return "gate_closed"
        return "running"
    j, stretch = i, []
    while j > 0 and not _up(lo, j):
        stretch.append(j); j -= 1
    if any(min(lo["R"][d], lo["G"][d], lo["B"][d]) <= 50 for d in stretch):
        return "deep_dip"
    return "pullback"


def _strong_weekly(W, k) -> bool:
    """Tag for Weekly → Daily entries (17 Dec 2026): last closed week's RSI above 80 and its
    WMA rising. Tested in backtests/myanalysis_bt/part2_mtf_bt.py: Strong list +1.14R a trade,
    win 50% vs +0.59R, 36% without (both 2014-19 and 2020-26); a tag only, rules unchanged."""
    return k >= 1 and None not in (W["R"][k], W["B"][k], W["B"][k - 1]) and W["R"][k] > 80 and W["B"][k] > W["B"][k - 1]


def _lines(x, i) -> dict | None:
    if i < 0 or None in (x["R"][i], x["G"][i], x["B"][i]):
        return None
    return {"date": x["t"][i], "R": round(x["R"][i], 1), "G": round(x["G"][i], 1), "B": round(x["B"][i], 1)}


def _fib(lo, i, look=60) -> dict | None:
    """Fibonacci information (owner, 18 Dec 2026 — information only, never a rule; the step 1
    test found no steady edge in dip depth). Objective swing = the latest rise: A = lowest low
    of the last `look` closed candles, B = highest high after A, D = lowest low after B.
    Retracements 38.2 / 50 / 61.8 % of A→B (support zones), extensions 127.2 / 161.8 % above A."""
    a0 = max(0, i - look + 1)
    ia = min(range(a0, i + 1), key=lambda j: lo["l"][j])
    if ia >= i - 1:
        return None                                   # the low is the last candle or two: no rise yet
    ib = max(range(ia, i + 1), key=lambda j: lo["h"][j])
    A, B = lo["l"][ia], lo["h"][ib]
    if not A or B <= A:
        return None
    rng = B - A
    D = min(lo["l"][ib + 1:i + 1]) if ib < i else None
    return {"low": A, "low_date": lo["t"][ia], "high": B, "high_date": lo["t"][ib],
            "r382": B - 0.382 * rng, "r50": B - 0.5 * rng, "r618": B - 0.618 * rng,
            "e1272": A + 1.272 * rng, "e1618": A + 1.618 * rng,
            "dip": D, "dip_pct": (B - D) / rng * 100 if D is not None else None, "at_high": ib == i}


def analyse(pair: str, lo_rows: list, hi_rows: list, w_rows: list) -> dict | None:
    _, _, _, maxhold, slow = PAIRS[pair]
    if len(lo_rows) < 60 or len(hi_rows) < 30:
        return None
    lo, hi, W = _prep(lo_rows), _prep(hi_rows), _prep(w_rows)
    hmap = _closed_map(lo, hi); wv = _weekly_verdict(lo, W)
    i = lo["n"] - 1
    # the latest entry (one per up-leg), searched back over the tracking window
    last = None
    for j in range(max(30, i - maxhold), i + 1):
        k = _kind(lo, hi, hmap, j)
        if k and (not last or _leg(lo, j)[0] != _leg(lo, last[0])[0]):
            last = (j, k)
    entry = track = None
    if last:
        entry = _plan(lo, *last)
        if entry:
            entry["ago"] = i - last[0]
            if pair == "wd":
                entry["strong_weekly"] = _strong_weekly(hi, hmap[last[0]])
            track = _track(lo, hi, hmap, wv, last[0], entry, maxhold, slow)
    status = _lower_status(lo, hi, hmap, i)
    if entry and track and track["status"] == "open" and entry["ago"] <= FRESH and _leg(lo, i):
        status = "entry"
    k = hmap[i]
    return {"htf": _htf(hi, k), "htf_lines": _lines(hi, k), "ltf_lines": _lines(lo, i),
            "gate": _gate(lo, i), "kiss_line": lo["E"][i], "halftrend": "green" if lo["TR"][i] == 0 else "pink",
            "weekly": {1: "BULLISH", -1: "BEARISH", 0: "MIXED"}[wv[i]],
            "status": status, "entry": entry, "track": track, "as_of": lo["t"][i], "close": lo["c"][i],
            "fib": _fib(lo, i)}


def _market() -> dict | None:
    """NIFTY 50 monthly momentum lines (closed month) — the market quantity rule (owner, 19 Dec 2026).
    Tested in backtests/myanalysis_bt/part2_market_bt.py: skipping entries always lost profit, but
    HALF quantity while the NIFTY monthly lines are bearish (fast < signal < slow) cut the worst
    losing stretch 14-24 % for about 5-6 % less profit (Swing +0.34R vs +0.76R a trade)."""
    try:
        tok = kite.get_token("NIFTY 50") or 256265
        M = _prep(_group(_closed_daily(_daily("_NIFTY50", tok)), "M"))
        k = M["n"] - 1
        if k < 25:
            return None
        trend = "up" if _up(M, k) else "down" if _dn(M, k) else "mixed"
        return {"monthly": trend, "lines": _lines(M, k), "half": trend == "down"}
    except Exception:
        return None


# ---------------------------------------------------------------- live score
# Live score (owner, 19 Dec 2026): from SCORE_SINCE on, every entry the SHARED scan finds is written
# down once (its entry candle on or after that day) and followed on every later scan until it closes,
# with the same exit rules as the test. R = the money at risk (buy − stop): stop −1R, 1:5 target +5R,
# an exit at its closing price. Stars scans are personal and not counted.
SCORE_SINCE = "2026-12-19"
_SCORE = Path(config.data_path("entry_scan_score.json"))


def _score_read() -> dict:
    try:
        d = json.loads(_SCORE.read_text(encoding="utf-8"))
        if d.get("since"):
            return d
    except Exception:
        pass
    return {"since": SCORE_SINCE, "signals": {}}


def _score_r(sig: dict, tr: dict, lo: dict) -> float:
    e, risk = sig["price"], sig["price"] - sig["stop"]
    st = tr["status"]
    if st == "stop_hit":
        return -1.0
    if st == "target5":
        return 5.0
    if st in ("exit_htf", "exit_trend"):
        return (tr["price"] - e) / risk
    if st == "old":
        return (lo["c"][lo["t"].index(tr["date"])] - e) / risk
    return (tr["last"] - e) / risk                        # still open: where it stands today


def _score_update(score: dict, r: dict, data: dict, res: dict, market: dict | None) -> None:
    sym, sigs = r["symbol"], score.setdefault("signals", {})
    for pair, (lo_rows, hi_rows, w_rows) in data.items():
        e = (res.get(pair) or {}).get("entry")
        if e and e["date"] >= score["since"]:
            k = f"{pair}|{sym}|{e['date']}"
            if k not in sigs:
                sigs[k] = {"pair": pair, "symbol": sym, "company": r.get("company"), "date": e["date"], "kind": e["kind"],
                           "price": e["price"], "stop": e["stop"], "t3": e["t3"], "t5": e["t5"], "qty": e["qty"],
                           "half": bool(market and market.get("half")), "seen": mh.today_ist().isoformat(), "status": "open"}
        mine = [x for x in sigs.values() if x["pair"] == pair and x["symbol"] == sym and x["status"] == "open"]
        if not mine:
            continue
        _, _, _, maxhold, slow = PAIRS[pair]
        lo, hi, W = _prep(lo_rows), _prep(hi_rows), _prep(w_rows)
        hmap, wv = _closed_map(lo, hi), _weekly_verdict(lo, W)
        for x in mine:
            if x["date"] not in lo["t"]:
                continue
            tr = _track(lo, hi, hmap, wv, lo["t"].index(x["date"]), x, maxhold, slow)
            x.update(status=tr["status"], r=round(_score_r(x, tr, lo), 2), hit3=tr.get("hit3"), last=lo["c"][-1],
                     closed=None if tr["status"] == "open" else tr.get("date"))


def score() -> dict:
    d = _score_read()
    rows = sorted(d["signals"].values(), key=lambda x: (x["date"], x["symbol"]), reverse=True)
    return {"since": d["since"], "updated": d.get("updated", ""), "signals": rows}


# ---------------------------------------------------------------- the build
def _part1() -> list:
    """Every Part 1 row: the NIFTY 500 list first, then the IPO list (an IPO already in the 500 is not repeated)."""
    ipos = {r["symbol"]: r for r in (ipo_list._read() or {}).get("rows") or []}
    # each list keeps its own grade, so Part 2 shows exactly Part 1's Strong lists (an IPO in the 500 can differ)
    rows = [dict(r, n500=True, in_ipo=r["symbol"] in ipos, listed=(ipos.get(r["symbol"]) or {}).get("listed"),
                 n500_strong=r.get("grade") == "investable",
                 ipo_strong=(ipos.get(r["symbol"]) or {}).get("grade") == "investable")
            for r in (quality_list._read() or {}).get("rows") or []]
    have = {r["symbol"] for r in rows}
    rows += [dict(r, from_ipo=True, in_ipo=True, ipo_strong=r.get("grade") == "investable") for s, r in ipos.items() if s not in have]
    return rows


def _stocks(stars: list | None = None) -> list:
    """The shared scan: Strong companies of both Part 1 lists. A stars scan: exactly my starred stocks,
    whatever their grade (a star on a symbol no list knows is still scanned)."""
    rows = _part1()
    if stars is None:
        return [r for r in rows if r.get("n500_strong") or r.get("ipo_strong")]
    by = {r["symbol"]: r for r in rows}
    return [by.get(s) or {"symbol": s, "company": s} for s in dict.fromkeys(stars)]


def _build(group: str, uid: str, key: str = "", stars: list | None = None):
    ctx.set_current_user(uid)
    key = key or group
    s = _st(key)
    try:
        stocks = _stocks(stars)
        if not stocks:
            raise RuntimeError("Star stocks in Part 1 first — then scan them here." if stars is not None
                               else "Part 1 has no Strong companies yet — open Part 1 first and let it finish.")
        s.update(total=len(stocks), done=0)
        market = _market()
        live = _score_read() if key == "daily" else None   # the live score follows the shared scan only
        rlive = reversal_scan.score_read() if key == "daily" else None   # Early Reversal live score
        flive = family_scan.score_read() if key == "daily" else None     # Family Agrees live score
        out, failed = [], []
        for r in stocks:
            sym = r["symbol"]
            try:
                tok = kite.get_token(sym)
                if not tok:
                    raise RuntimeError("no Kite token")
                D = _closed_daily(_daily(sym, tok))
                W, M = _group(D, "W"), _group(D, "M")
                res = {}
                if group == "daily":
                    res["mw"] = analyse("mw", W, M, W)
                    res["wd"] = analyse("wd", D, W, W)
                    res["rev_short"] = len(D) < reversal_scan.MIN_CANDLES   # too new for Early Reversal
                    try:
                        res["rev"] = reversal_scan.check(D)   # Early Reversal (reversal_scan.py)
                    except Exception:
                        res["rev"] = None
                    if res["rev"]:
                        try:   # the Grandfather (closed monthly RSI 9) on the signal day — information badge
                            res["rev"]["gf_rsi"] = family_scan.gf_at(D, M, res["rev"]["date"])
                        except Exception:
                            pass
                    try:
                        res["gfs"] = family_scan.check(D, W, M)   # Family Agrees, RSI 9 and 14 (family_scan.py)
                    except Exception:
                        res["gfs"] = None
                    if flive is not None:
                        try:
                            family_scan.score_update(flive, sym, r.get("company"), D, W, res["gfs"])
                        except Exception:
                            pass
                    if rlive is not None:
                        try:
                            reversal_scan.score_update(rlive, sym, r.get("company"), D, res["rev"])
                        except Exception:
                            pass
                    if live is not None:
                        try:
                            _score_update(live, r, {"mw": (W, M, W), "wd": (D, W, W)}, res, market)
                        except Exception:
                            pass                          # the score never stops the scan
                else:
                    res["d75"] = analyse("d75", _m75(tok), D, W)
                out.append({"symbol": sym, "company": r.get("company"), "industry": r.get("industry"),
                            "price_tag": r.get("price_tag"),
                            "grade": "investable" if r.get("n500_strong") or r.get("ipo_strong") else r.get("grade"),
                            "ipo": bool(r.get("in_ipo") or r.get("from_ipo") or r.get("ipo")), "n500": bool(r.get("n500")),
                            "n500_strong": bool(r.get("n500_strong")), "ipo_strong": bool(r.get("ipo_strong")),
                            "listed": r.get("listed"), **res})
            except Exception as e:
                failed.append(f"{sym}: {e}")
            s["done"] += 1
        old = _read(key)
        if live is not None and out:
            # a stock that left the Strong list keeps being followed until its open signal closes
            gone = {x["symbol"] for x in live["signals"].values() if x["status"] == "open"} - {o["symbol"] for o in out}
            for sym in sorted(gone):
                try:
                    D = _closed_daily(_daily(sym, kite.get_token(sym)))
                    W, M = _group(D, "W"), _group(D, "M")
                    _score_update(live, {"symbol": sym}, {"mw": (W, M, W), "wd": (D, W, W)}, {}, market)
                except Exception:
                    pass
            for sym in sorted(reversal_scan.open_symbols(rlive) - {o["symbol"] for o in out}):
                try:
                    reversal_scan.score_update(rlive, sym, None, _closed_daily(_daily(sym, kite.get_token(sym))), None)
                except Exception:
                    pass
            reversal_scan.score_write(rlive)
            for sym in sorted(family_scan.open_symbols(flive) - {o["symbol"] for o in out}):
                try:
                    D = _closed_daily(_daily(sym, kite.get_token(sym)))
                    family_scan.score_update(flive, sym, None, D, _group(D, "W"), None)
                except Exception:
                    pass
            family_scan.score_write(flive)
            live["updated"] = mh.stamp("%d %b %Y %H:%M")
            _SCORE.parent.mkdir(parents=True, exist_ok=True)
            tmp = _SCORE.with_suffix(".tmp")
            tmp.write_text(json.dumps(live, separators=(",", ":")), encoding="utf-8")
            tmp.replace(_SCORE)
        _write(key, {"market": market, "stars": stars is not None, "symbols": stars or [], "version": VERSION, "built_at": mh.stamp("%d %b %Y %H:%M"), "built_ts": time.time(),
                       "built_day": mh.today_ist().isoformat(), "rows": out, "failed": failed[:30],
                       "pairs": {k: v[0] for k, v in PAIRS.items()}} if out else old)
        s["error"] = "" if out else ("Kite gave no candles. " + "; ".join(failed[:3]))
    except Exception as e:
        s["error"] = str(e) or "The scan could not run."
    finally:
        s["building"] = False


def start(group: str, uid: str, force: bool = False, stars: bool = False) -> dict:
    """Start a scan in the background if needed (needs this user's Kite connection).
    stars=True scans only this person's starred Part 1 stocks, saved for them alone."""
    key = _key(group, uid, stars)
    mine = quality_list.stars(uid) if stars else None
    if stars and not mine:
        return {"started": False, "note": "Star stocks in Part 1 first (tap ☆ beside a stock) — then scan them here."}
    s = _st(key)
    with _lock:
        if s["building"]:
            return {"started": False, "note": "Already scanning."}
        d = _read(key)
        if stars and sorted(d.get("symbols") or []) != sorted(mine):
            force = True                                  # my stars changed since the last scan
        if not force and d.get("version") == VERSION:
            fresh = d.get("built_day") == mh.today_ist().isoformat() and (group == "daily" or time.time() - d.get("built_ts", 0) < 75 * 60)
            if fresh:
                return {"started": False, "note": "Already scanned today."}
        if time.time() - s["last_try"] < 60:
            return {"started": False, "note": "Please wait a minute before scanning again."}
        if not kite.is_connected(uid=uid).get("connected"):
            return {"started": False, "note": "Connect Zerodha (Kite) first — the scan reads candles from Kite."}
        s.update(building=True, last_try=time.time(), error="", done=0, total=0)
    threading.Thread(target=_build, args=(group, uid, key, mine), daemon=True, name=f"entry-scan-{key}").start()
    return {"started": True}


def get(group: str, uid: str = "", stars: bool = False) -> dict:
    key = _key(group, uid, stars)
    d = _read(key)
    s = _st(key)
    meta = {"building": s["building"], "done": s["done"], "total": s["total"], "error": s["error"]}
    return {**d, **meta} if d.get("version") == VERSION else {"rows": [], **meta}
