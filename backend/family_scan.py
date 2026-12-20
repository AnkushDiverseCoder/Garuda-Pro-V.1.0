"""family_scan.py — My Analysis Part 2 choice ③ "Family Agrees" (owner, 20 Dec 2026; ON TRIAL).

Grandfather = Monthly RSI, Father = Weekly RSI, Son = Daily RSI (closed month / closed week only).
Worked out for RSI 9 (default) and RSI 14 (a setting on the screen), inside the daily Part 2 scan
(same candles, no extra download).
  Family agrees : Grandfather >= 60 and Father >= 60
  Dip buy       : the Son fell to 45 or below in the last 10 days and closes back above 45
  Momentum buy  : the Son crosses above 60
  Stop          : the lowest low of the last 10 days (signal skipped if more than 35% away)
  Exit          : the stop, or the Father (closed week) RSI below 60. 1:3 / 1:5 are information only.
  Quantity      : full.
Test: backtests/myanalysis_bt/family_bt.py -> family_result.txt (Strong list, entries 2017 - Oct 2026):
  RSI 9 : dip +1.05R a trade (1,278 trades, 30% won), momentum +0.89R (2,662, 35%)
  RSI 14: dip +0.96R (618, 29%), momentum +1.06R (2,158, 34%). Both halves positive in every case.
States on the screen: dip / mom (fresh signal, last 5 trading days, trade open), ready (family agrees,
Son at 60 or below), running (family agrees, Son above 60, no fresh signal), wait (family does not
agree), avoid (all three below 40).
TO REMOVE: delete this file, the "family_scan" lines in entry_scan.py, entry_scan_api.py and my_stocks.py,
and in the frontend hooks/useFamily.js, widgets/family-agrees/, the "gfs" row in hooks/useEntryScan.js
and the family card in widgets/part2-choice/.
"""
import json
from pathlib import Path

import config
import hm_calc as hc
import market_hours as mh

RSIS = (9, 14)
FRESH = 5
LOOK = 130          # signals searched back over ~6 months of trading days
MAX_STOP = 35
DIP, MOM, BULL, BEAR = 45, 60, 60, 40


def closed_map(t: list, hi_t: list) -> list:
    """For each day: index of the last weekly/monthly candle closed by that day's close (-1 = none).
    hi candles carry their LAST trading day and include only finished periods."""
    out, j = [], -1
    for d in t:
        while j + 1 < len(hi_t) and hi_t[j + 1][:10] <= d[:10]:
            j += 1
        out.append(j)
    return out


def _kind(sR, i):
    if sR[i] is None or sR[i - 1] is None:
        return None
    if sR[i - 1] < DIP <= sR[i] and min((v for v in sR[i - 10:i] if v is not None), default=99) <= DIP:
        return "dip"
    if sR[i - 1] < MOM <= sR[i]:
        return "mom"
    return None


def follow(D: list, i: int, stop: float, wR: list, wmap: list) -> dict:
    """From the entry day i: stop hit, or the Father below 60 (exit at that day's close), or still open."""
    e = D[i]["c"]; risk = e - stop; hit3 = None
    for j in range(i + 1, len(D)):
        if D[j]["l"] <= stop:
            return {"status": "stop_hit", "on": j, "price": stop, "r": -1.0, "hit3": hit3}
        if hit3 is None and D[j]["h"] >= e + 3 * risk:
            hit3 = D[j]["t"]
        k = wmap[j]
        if k >= 0 and wR[k] is not None and wR[k] < BULL and wmap[j] != wmap[i]:
            return {"status": "exit_father", "on": j, "price": D[j]["c"], "r": round((D[j]["c"] - e) / risk, 2), "hit3": hit3}
    return {"status": "open", "on": None, "price": None, "r": round((D[-1]["c"] - e) / risk, 2), "hit3": hit3}


def check_one(D: list, W: list, M: list, n: int) -> dict | None:
    if len(D) < 60 or len(W) < n + 2 or len(M) < n + 2:
        return None
    t = [r["t"] for r in D]
    sR = hc.rsi([r["c"] for r in D], n); wR = hc.rsi([r["c"] for r in W], n); mR = hc.rsi([r["c"] for r in M], n)
    wmap, mmap = closed_map(t, [r["t"] for r in W]), closed_map(t, [r["t"] for r in M])
    L = len(D) - 1

    def fam(i):
        k, m = wmap[i], mmap[i]
        if k < 0 or m < 0 or wR[k] is None or mR[m] is None:
            return None
        return mR[m], wR[k]

    last = None
    for i in range(max(11, L - LOOK), L + 1):
        g = fam(i)
        if not g or g[0] < BULL or g[1] < BULL:
            continue
        k = _kind(sR, i)
        if k:
            last = (i, k)
    entry = None
    if last:
        i, k = last
        stop = min(r["l"] for r in D[i - 9:i + 1]); e = D[i]["c"]; risk = e - stop
        if 0 < risk <= e * MAX_STOP / 100:
            tr = follow(D, i, stop, wR, wmap)
            entry = {"date": t[i], "ago": L - i, "kind": k, "price": round(e, 2), "stop": round(stop, 2),
                     "risk_pct": round(risk / e * 100, 2), "t3": round(e + 3 * risk, 2), "t5": round(e + 5 * risk, 2),
                     "qty": "Full", "status": tr["status"], "closed_on": t[tr["on"]] if tr["on"] is not None else None,
                     "exit_price": tr["price"], "r": tr["r"], "hit3": tr["hit3"]}
    g = fam(L)
    gf, fa, son = (g[0] if g else None), (g[1] if g else None), sR[L]
    agree = bool(g) and gf >= BULL and fa >= BULL
    if entry and entry["status"] == "open" and entry["ago"] < FRESH:
        state = entry["kind"]
    elif g and son is not None and gf < BEAR and fa < BEAR and son < BEAR:
        state = "avoid"
    elif not agree:
        state = "wait"
    elif son is not None and son > MOM:
        state = "running"
    else:
        state = "ready"
    r1 = lambda v: None if v is None else round(v, 1)
    return {"state": state, "gf": r1(gf), "f": r1(fa), "son": r1(son), "son_prev": r1(sR[L - 1]),
            "gf_date": M[mmap[L]]["t"] if mmap[L] >= 0 else None, "f_date": W[wmap[L]]["t"] if wmap[L] >= 0 else None,
            "entry": entry, "last": round(D[-1]["c"], 2), "as_of": t[L]}


def check(D: list, W: list, M: list) -> dict:
    """{"9": {...}, "14": {...}} — None for a setting with too little history."""
    return {str(n): check_one(D, W, M, n) for n in RSIS}


def gf_at(D: list, M: list, date: str, n: int = 9):
    """Closed monthly RSI on a given day (used by the Early Reversal 'Grandfather weak' badge)."""
    t = [r["t"] for r in D]
    if date not in t:
        return None
    m = closed_map(t, [r["t"] for r in M])[t.index(date)]
    mR = hc.rsi([r["c"] for r in M], n)
    return None if m < 0 or mR[m] is None else round(mR[m], 1)


# ---------------------------------------------------------------- live score (from SCORE_SINCE)
SCORE_SINCE = "2026-12-21"
_SCORE = Path(config.data_path("family_score.json"))


def score_read() -> dict:
    try:
        d = json.loads(_SCORE.read_text(encoding="utf-8"))
        if d.get("since"):
            return d
    except Exception:
        pass
    return {"since": SCORE_SINCE, "signals": {}}


def score_write(d: dict) -> None:
    d["updated"] = mh.stamp("%d %b %Y %H:%M")
    _SCORE.parent.mkdir(parents=True, exist_ok=True)
    tmp = _SCORE.with_suffix(".tmp")
    tmp.write_text(json.dumps(d, separators=(",", ":")), encoding="utf-8")
    tmp.replace(_SCORE)


def score_update(score: dict, sym: str, company, D: list, W: list, res: dict | None) -> None:
    sigs = score.setdefault("signals", {})
    for n, x in (res or {}).items():
        e = (x or {}).get("entry")
        if e and e["date"] >= score["since"]:
            k = f"{n}|{sym}|{e['date']}"
            if k not in sigs:
                sigs[k] = {"rsi": int(n), "symbol": sym, "company": company, "date": e["date"], "kind": e["kind"],
                           "price": e["price"], "stop": e["stop"], "seen": mh.today_ist().isoformat(), "status": "open"}
    t = [r["t"] for r in D]
    for x in sigs.values():
        if x["symbol"] != sym or x["status"] != "open" or x["date"] not in t:
            continue
        wR = hc.rsi([r["c"] for r in W], x["rsi"]); wmap = closed_map(t, [r["t"] for r in W])
        f = follow(D, t.index(x["date"]), x["stop"], wR, wmap)
        x.update(status=f["status"], r=f["r"], hit3=f["hit3"], closed=t[f["on"]] if f["on"] is not None else None, last=D[-1]["c"])


def open_symbols(score: dict) -> set:
    return {x["symbol"] for x in score.get("signals", {}).values() if x["status"] == "open"}


def score() -> dict:
    d = score_read()
    rows = sorted(d["signals"].values(), key=lambda x: (x["date"], x["symbol"]), reverse=True)
    return {"since": d["since"], "updated": d.get("updated", ""), "signals": rows}
