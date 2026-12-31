"""
stock_facts.py — chart facts that explain the "What to do now" table of a bought stock
(owner, 31 Dec 2026): EMAs, RSI on three timeframes, support / resistance, Fibonacci and a wave guide.

Information only. The next step always comes from the tested rules in my_stocks.check_row; nothing here
changes it. All numbers use closed candles. Pure functions, no network.
"""
import entry_scan as es
import hm_calc as hc

r2 = lambda v: None if v is None else round(v, 2)


def _levels(D: list, close: float, gap: float = 0, k: int = 3, look: int = 250) -> dict:
    """Nearest swing low below and swing high above the close, plus the 52-week high and low."""
    x = D[-look:]
    n = len(x)
    lows, highs = [], []
    for j in range(k, n - k):
        if all(x[j]["l"] <= x[j + a]["l"] and x[j]["l"] <= x[j - a]["l"] for a in range(1, k + 1)):
            lows.append(x[j]["l"])
        if all(x[j]["h"] >= x[j + a]["h"] and x[j]["h"] >= x[j - a]["h"] for a in range(1, k + 1)):
            highs.append(x[j]["h"])
    below, above = [v for v in lows if v < close - gap], [v for v in highs if v > close + gap]
    return {"support": r2(max(below)) if below else None, "resistance": r2(min(above)) if above else None,
            "high52": r2(max(r["h"] for r in x)), "low52": r2(min(r["l"] for r in x))}


def _atr_pct(rows: list, n: int = 14) -> float:
    h, l, c = ([r[k] for r in rows] for k in "hlc")
    a = hc.rma(hc.true_range(h, l, c), n)
    v = sorted(x / y for x, y in zip(a, c) if x is not None and y)
    return v[len(v) // 2] if v else 0.02


def _zigzag(rows: list, i0: int, pct: float) -> list:
    """Turning points [(index, price)] from the low at i0; a turn needs a move of `pct` the other way.
    The last point is the running extreme of the leg that is still open."""
    pts, up, ext, at = [(i0, rows[i0]["l"])], True, rows[i0]["h"], i0
    for j in range(i0 + 1, len(rows)):
        h, l = rows[j]["h"], rows[j]["l"]
        if up:
            if h >= ext:
                ext, at = h, j
            elif l <= ext * (1 - pct):
                pts.append((at, ext)); up, ext, at = False, l, j
        else:
            if l <= ext:
                ext, at = l, j
            elif h >= ext * (1 + pct):
                pts.append((at, ext)); up, ext, at = True, h, j
    return pts + [(at, ext)]


def _count(p: list) -> dict | None:
    """The three fixed wave rules on the turning points of a rise: wave 2 never goes below the start,
    wave 4 never enters the wave 1 area, wave 3 is never the shortest. None = the rules are broken."""
    v = [x[1] for x in p]
    n = len(v) - 1                       # the leg that is running now
    if n < 1 or n > 8:
        return None
    if n >= 2 and v[2] <= v[0]:
        return None
    if n >= 4 and (v[3] <= v[1] or v[4] <= v[1]):
        return None
    if n >= 5:
        w1, w3, w5 = v[1] - v[0], v[3] - v[2], v[5] - v[4]
        if w3 < w1 and w3 < w5:
            return None
        if n > 5 and v[5] <= v[3]:
            return None
    if n > 5 and min(v[6:]) <= v[0]:
        return None
    out = {"n": min(n, 6), "invalid": None, "target": None}
    if n == 1:
        out["invalid"] = v[0]
    elif n == 2:
        out["invalid"] = v[0]
    elif n == 3:
        out.update(invalid=v[2], target=v[2] + 1.618 * (v[1] - v[0]), passed=v[3] > v[1])
    elif n == 4:
        out["invalid"] = v[1]
    elif n == 5:
        out.update(invalid=v[4], target=v[4] + (v[1] - v[0]))
    else:
        rise = v[5] - v[0]
        out.update(zone=[r2(v[5] - 0.618 * rise), r2(v[5] - 0.382 * rise)], invalid=v[0])
    return out


def wave(rows: list, look: int = 250) -> dict:
    """A cautious wave guide for the rise since the lowest low of the last `look` candles. The same count
    must appear at more than one zigzag size to be called "fair"; it is never called certain.
    Tested on 40 stocks (backtests/myanalysis_bt/wave_guide_bt.py): the wave number gave no steady edge
    for the next 20 days, so the screen shows it as neutral information, never as a reason to act."""
    x = rows[-look:]
    if len(x) < 60:
        return {"n": None, "why": "short"}
    i0 = min(range(len(x)), key=lambda j: x[j]["l"])
    if i0 >= len(x) - 5:
        return {"n": None, "why": "falling"}
    atr = _atr_pct(x)
    got = []
    for m in (3, 4, 5, 6, 8):
        p = _zigzag(x, i0, m * atr)
        c = _count(p)
        if c:
            got.append((m, c, p))
    if not got:
        return {"n": None, "why": "unclear"}
    votes = {}
    for g in got:
        votes.setdefault(g[1]["n"], []).append(g)
    best = max(votes.values(), key=lambda v: (len(v), -v[0][0]))
    _, c, p = best[0]
    return {**{k: (r2(v) if isinstance(v, float) else v) for k, v in c.items()},
            "sure": "fair" if len(best) >= 3 else "low", "start": x[i0]["t"][:10], "start_price": r2(x[i0]["l"]),
            "points": [{"t": x[j]["t"][:10], "p": r2(v)} for j, v in p][:7]}


def facts(D: list, W: list, M: list, pair: str, rsi_n: int = 14) -> dict | None:
    if len(D) < 60:
        return None
    c = [r["c"] for r in D]
    last = lambda xs: xs[-1] if xs else None
    ema = lambda rows, n: r2(last(hc.ema([r["c"] for r in rows], n))) if len(rows) >= n else None
    rsi = lambda rows: r2(last(hc.rsi([r["c"] for r in rows], rsi_n))) if len(rows) > rsi_n + 1 else None
    guide = W if pair == "mw" else D
    atr = last(hc.rma(hc.true_range([r["h"] for r in D], [r["l"] for r in D], c), 14))
    ago = lambda n: round((c[-1] / c[-1 - n] - 1) * 100, 1) if len(c) > n else None
    return {"as_of": D[-1]["t"][:10], "close": r2(c[-1]), "atr": r2(atr), "tf": "weekly" if pair == "mw" else "daily",
            "ema": {"d20": ema(D, 20), "d50": ema(D, 50), "d200": ema(D, 200), "w200": ema(W, 200)},
            "rsi": {"n": rsi_n, "d": rsi(D), "w": rsi(W), "m": rsi(M)},
            "ret": {"m1": ago(21), "m3": ago(63), "y1": ago(250)},
            "levels": _levels(D, c[-1], 0.5 * (atr or 0)),
            "fib": es._fib(es._prep(guide), len(guide) - 1) if len(guide) >= 30 else None,
            "wave": wave(guide)}
