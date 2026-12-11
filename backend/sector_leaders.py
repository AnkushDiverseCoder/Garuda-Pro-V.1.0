"""
sector_leaders.py — "which stock, inside the sector that money is entering?"

Sector Rotation answers WHERE the money is going. This answers WHICH stock and
WHAT to do about it, so the user is not sent away to eyeball a heat map.

Everything is rule-based on live Zerodha candles: no AI, no cost. Each stock is
scored 0-100 on six things a person cannot realistically track daily, then the
setup is classified (breakout / pullback / extended / forming) and entry, stop,
target and quantity are worked out from ATR.

Honesty rules kept throughout: a stock with too little history is skipped, not
guessed at, and every score carries the reasons that produced it.
"""

import datetime
import time

import kite_client as kite
import sectors as sector_map
from swing_scan import _ema_last, _rsi_last, _fetch
import market_hours as mh

_LOOKBACK = 400          # calendar days (~270 sessions) — enough for 52w high
_MIN_CANDLES = 120
_cache: dict = {}        # sector -> (ts, payload)
_CACHE_SECS = 300


# ---------------- small indicator helpers ----------------
def _atr(candles, period=14):
    trs = []
    for i in range(1, len(candles)):
        h, l, pc = candles[i]["high"], candles[i]["low"], candles[i - 1]["close"]
        trs.append(max(h - l, abs(h - pc), abs(l - pc)))
    if len(trs) < period:
        return None
    return sum(trs[-period:]) / period


def _ret(closes, n):
    if len(closes) <= n or not closes[-1 - n]:
        return None
    return (closes[-1] - closes[-1 - n]) / closes[-1 - n] * 100


def _slope_up(vals, n=5):
    """Is the series rising over the last n points?"""
    if len(vals) < n + 1:
        return False
    return vals[-1] > vals[-1 - n]


# ---------------- the emotion / conviction read ----------------
def _emotion(candles):
    """Measured behaviour, not mind-reading: where volume goes, and what the
    candles' wicks say about who won the day."""
    last20 = candles[-20:]
    up_vol = sum(c["volume"] for c in last20 if c["close"] >= c["open"])
    dn_vol = sum(c["volume"] for c in last20 if c["close"] < c["open"])
    total = up_vol + dn_vol
    up_share = round(up_vol / total * 100) if total else 50

    # wick character of the last 5 sessions
    upper = lower = 0.0
    for c in candles[-5:]:
        rng = (c["high"] - c["low"]) or 1
        body_hi = max(c["open"], c["close"])
        body_lo = min(c["open"], c["close"])
        upper += (c["high"] - body_hi) / rng
        lower += (body_lo - c["low"]) / rng
    upper, lower = upper / 5, lower / 5

    if up_share >= 60 and lower >= upper:
        mood, why = "Accumulation", f"{up_share}% of recent volume came on up-days, with buyers defending dips"
    elif up_share <= 40 and upper > lower:
        mood, why = "Distribution", f"only {up_share}% of volume on up-days, and sellers keep pressing rallies"
    else:
        mood, why = "Neutral", f"{up_share}% of volume on up-days — no clear side in control"
    return {"mood": mood, "up_volume_share": up_share, "why": why}


# ---------------- one stock ----------------
def _analyze(sym: str, candles: list[dict], bench_1m):
    closes = [c["close"] for c in candles]
    vols = [c["volume"] for c in candles]
    ltp = closes[-1]
    ema20 = _ema_last(closes, 20)
    ema50 = _ema_last(closes, 50)
    rsi = _rsi_last(closes)
    atr = _atr(candles)
    if not (ema20 and ema50 and atr):
        return None

    hi52 = max(c["high"] for c in candles[-250:])
    lo52 = min(c["low"] for c in candles[-250:])
    from_high = (ltp - hi52) / hi52 * 100          # 0 = at the high, negative = below
    r1m = _ret(closes, 21) or 0.0
    r3m = _ret(closes, 63) or 0.0
    vol20 = sum(vols[-20:]) / 20 if len(vols) >= 20 else (sum(vols) / len(vols))
    vol_ratio = (vols[-1] / vol20) if vol20 else 1.0

    # ---- score 0-100, with the reason for every part ----
    parts, score = [], 0

    rs = r1m - (bench_1m or 0)                       # beating the index?
    p = max(0, min(25, 12.5 + rs * 1.6))
    score += p; parts.append((f"Beating NIFTY by {rs:+.1f}% over a month", round(p)))

    p = 20 if (ltp > ema20 > ema50) else 12 if ltp > ema50 else 4 if ltp > ema20 else 0
    score += p; parts.append(("Trend: " + ("above both 20 & 50 EMA" if ltp > ema20 > ema50
                              else "above 50 EMA" if ltp > ema50
                              else "above 20 EMA only" if ltp > ema20 else "below both EMAs"), p))

    p = max(0, min(15, (r3m + 10) * 0.6))
    score += p; parts.append((f"3-month move {r3m:+.1f}%", round(p)))

    p = 15 if vol_ratio >= 1.5 else 11 if vol_ratio >= 1.2 else 7 if vol_ratio >= 0.9 else 3
    score += p; parts.append((f"Today's volume {vol_ratio:.1f}x its 20-day average", p))

    p = 15 if from_high >= -3 else 11 if from_high >= -8 else 6 if from_high >= -15 else 2
    score += p; parts.append((f"{abs(from_high):.1f}% below its 52-week high", p))

    p = 10 if 55 <= rsi <= 70 else 7 if 45 <= rsi < 55 else 4 if 70 < rsi <= 78 else 1
    score += p; parts.append((f"RSI {rsi:.0f} " + ("(healthy strength)" if 55 <= rsi <= 70
                              else "(overbought — chasing risk)" if rsi > 70
                              else "(cooling off)" if rsi < 45 else "(neutral)"), p))

    score = round(min(100, score))

    # ---- what setup is it in, right now? ----
    base_hi = max(c["high"] for c in candles[-21:-1])
    pull_ok = ltp > ema50 and abs(ltp - ema20) / ema20 <= 0.03 and _slope_up(closes[-60:], 40)
    stretch = (ltp - ema20) / ema20 * 100

    if ltp > base_hi and vol_ratio >= 1.2:
        setup, note = "Breakout triggered", f"Closed above its 20-day high ({base_hi:.1f}) on {vol_ratio:.1f}x volume."
    elif stretch > 9:
        setup, note = "Extended", f"Trading {stretch:.1f}% above its 20-EMA — too far to chase; wait for a pullback."
    elif pull_ok and rsi < 62:
        setup, note = "Pullback ready", "Back near its 20-EMA inside an uptrend — the lower-risk entry."
    elif ltp > ema20 > ema50:
        setup, note = "Forming", f"In an uptrend but not at a trigger yet; watch {base_hi:.1f} for the breakout."
    else:
        setup, note = "Not ready", "Trend is not aligned yet — leave it for now."

    # ---- the actual trade, from ATR ----
    if setup == "Breakout triggered":
        entry_lo, entry_hi = ltp, ltp + 0.4 * atr
        stop = min(base_hi - 0.25 * atr, ltp - 1.5 * atr)
    elif setup == "Pullback ready":
        entry_lo, entry_hi = ema20 - 0.25 * atr, ltp + 0.25 * atr
        stop = ema20 - 1.6 * atr
    else:
        entry_lo = entry_hi = stop = None

    trade = None
    if entry_lo and stop and stop < entry_lo:
        risk = entry_hi - stop
        trade = {
            "entry_from": round(entry_lo, 1), "entry_to": round(entry_hi, 1),
            "stop": round(stop, 1),
            "target1": round(entry_hi + 2 * risk, 1),
            "target2": round(entry_hi + 3 * risk, 1),
            "risk_per_share": round(risk, 2),
        }

    return {
        "symbol": sym, "ltp": round(ltp, 2), "score": score,
        "setup": setup, "setup_note": note,
        "reasons": [{"text": t, "points": pt} for t, pt in parts],
        "rs_1m": round(rs, 2), "ret_1m": round(r1m, 2), "ret_3m": round(r3m, 2),
        "rsi": round(rsi), "vol_ratio": round(vol_ratio, 2),
        "from_52w_high": round(from_high, 1), "atr": round(atr, 2),
        "ema20": round(ema20, 1), "ema50": round(ema50, 1),
        "emotion": _emotion(candles), "trade": trade,
    }


# ---------------- the sector ----------------
def leaders(sector: str, capital: float = 0, risk_pct: float = 1.0) -> dict:
    """Rank every stock of a sector. `capital`/`risk_pct` size the position."""
    now = time.time()
    hit = _cache.get(sector)
    if hit and now - hit[0] < _CACHE_SECS:
        data = dict(hit[1])
    else:
        syms = sector_map.SECTORS.get(sector) or []
        if not syms:
            return {"error": f"'{sector}' is not a known sector."}

        bench_1m = None
        btok = kite.get_token("NIFTY 50")
        if btok:
            bc = _fetch(btok)
            if bc and len(bc) > 22:
                bench_1m = _ret([c["close"] for c in bc], 21)

        rows, skipped = [], []
        for sym in syms:
            tok = kite.get_token(sym)
            if not tok:
                skipped.append(sym)
                continue
            c = _fetch(tok)
            if not c or len(c) < _MIN_CANDLES:
                skipped.append(sym)
                continue
            try:
                r = _analyze(sym, c, bench_1m)
            except Exception:
                r = None
            if r:
                rows.append(r)
            else:
                skipped.append(sym)

        rows.sort(key=lambda r: r["score"], reverse=True)
        data = {
            "sector": sector, "benchmark_1m": round(bench_1m, 2) if bench_1m else None,
            "as_of_ist": mh.stamp(),
            "counted": len(rows), "skipped": skipped, "stocks": rows,
        }
        _cache[sector] = (now, data)

    # position sizing is per-request (depends on the user's capital)
    if capital and capital > 0:
        budget = capital * (risk_pct or 1.0) / 100
        out = []
        for r in data["stocks"]:
            r = dict(r)
            t = r.get("trade")
            if t and t["risk_per_share"] > 0:
                qty = int(budget // t["risk_per_share"])
                r["trade"] = {**t, "qty": qty,
                              "position_value": round(qty * t["entry_to"]),
                              "risk_amount": round(qty * t["risk_per_share"])}
            out.append(r)
        data = {**data, "stocks": out, "capital": capital, "risk_pct": risk_pct}
    return data
