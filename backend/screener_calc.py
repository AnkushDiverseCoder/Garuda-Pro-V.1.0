"""screener_calc.py — the maths behind every Stock Screener number.

Pure functions on one stock's daily candles; no Zerodha, no files. Each
standard indicator is written out in full so anyone can check it against a
textbook or TradingView:

  RSI 14, Williams %R 14, ADX 14, ATR 14 ...  Wilder's smoothing
  MACD 12/26/9, EMA ...........................  first value = simple average
  Stochastic %K 14 (slow, 3) ..................  as on TradingView's default
  Bollinger 20 / 2 ............................  population standard deviation
  Supertrend 10 / 3 ...........................  Wilder ATR

When a stock has too little history for a number (a new listing has no
200-day average), that number is None — shown as "–" and left out by a filter
on it. Nothing is ever guessed.
"""
import math

W, M, M3, M6, Y = 5, 21, 63, 126, 250      # trading days in a week / month / 3M / 6M / year


# ---------------------------------------------------------------- building blocks
def ema_series(vals, n):
    if len(vals) < n:
        return []
    k = 2 / (n + 1)
    e = sum(vals[:n]) / n
    out = [None] * (n - 1) + [e]
    for v in vals[n:]:
        e = v * k + e * (1 - k)
        out.append(e)
    return out


def _last(series):
    return series[-1] if series else None


def sma(vals, n):
    return sum(vals[-n:]) / n if len(vals) >= n else None


def wilder(vals, n):
    """Wilder's running average (RSI/ATR/ADX), as a series aligned to vals."""
    if len(vals) < n:
        return []
    a = sum(vals[:n]) / n
    out = [None] * (n - 1) + [a]
    for v in vals[n:]:
        a = (a * (n - 1) + v) / n
        out.append(a)
    return out


def true_ranges(h, l, c):
    tr = [h[0] - l[0]]
    for i in range(1, len(c)):
        tr.append(max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1])))
    return tr


def pct(a, b):
    """% change from b to a."""
    if a is None or b in (None, 0):
        return None
    return (a / b - 1) * 100


def rnd(x, d=2):
    if x is None or (isinstance(x, float) and (math.isnan(x) or math.isinf(x))):
        return None
    return round(x, d)


# ---------------------------------------------------------------- indicators
def rsi(c, n=14):
    if len(c) <= n:
        return None
    ch = [c[i] - c[i - 1] for i in range(1, len(c))]
    g = wilder([max(x, 0) for x in ch], n)
    lo = wilder([max(-x, 0) for x in ch], n)
    ag, al = g[-1], lo[-1]
    if al == 0:
        return 100.0 if ag > 0 else 50.0
    return 100 - 100 / (1 + ag / al)


def macd(c):
    """(line, signal, histogram, state) — state names the last 3 days' cross."""
    if len(c) < 35:
        return None, None, None, None
    e12, e26 = ema_series(c, 12), ema_series(c, 26)
    line = [a - b for a, b in zip(e12[25:], e26[25:])]
    sig = ema_series(line, 9)
    if not sig:
        return None, None, None, None
    diff = [a - b for a, b in zip(line[8:], sig[8:])]
    state = "Above signal" if diff[-1] > 0 else "Below signal"
    for k in range(1, min(4, len(diff))):
        if diff[-k] > 0 >= diff[-k - 1]:
            state = "Bullish cross (last 3 days)"
            break
        if diff[-k] < 0 <= diff[-k - 1]:
            state = "Bearish cross (last 3 days)"
            break
    return line[-1], sig[-1], diff[-1], state


def stochastic(h, l, c, n=14, smooth=3):
    if len(c) < n + smooth - 1:
        return None
    raw = []
    for i in range(len(c) - smooth, len(c)):
        hh, ll = max(h[i - n + 1:i + 1]), min(l[i - n + 1:i + 1])
        raw.append(50.0 if hh == ll else (c[i] - ll) / (hh - ll) * 100)
    return sum(raw) / smooth


def williams_r(h, l, c, n=14):
    if len(c) < n:
        return None
    hh, ll = max(h[-n:]), min(l[-n:])
    return -50.0 if hh == ll else (hh - c[-1]) / (hh - ll) * -100


def adx(h, l, c, n=14):
    """(ADX, +DI, -DI)."""
    if len(c) < 2 * n + 1:
        return None, None, None
    pdm, ndm = [], []
    for i in range(1, len(c)):
        up, dn = h[i] - h[i - 1], l[i - 1] - l[i]
        pdm.append(up if up > dn and up > 0 else 0)
        ndm.append(dn if dn > up and dn > 0 else 0)
    tr = true_ranges(h, l, c)[1:]
    atr_s, p_s, n_s = wilder(tr, n), wilder(pdm, n), wilder(ndm, n)
    dx = []
    pdi = ndi = 0
    for a, p, m in zip(atr_s, p_s, n_s):
        if a is None or not a:
            continue
        pdi, ndi = 100 * p / a, 100 * m / a
        dx.append(0 if pdi + ndi == 0 else 100 * abs(pdi - ndi) / (pdi + ndi))
    ad = wilder(dx, n)
    return (ad[-1] if ad else None), pdi, ndi


def atr(h, l, c, n=14):
    s = wilder(true_ranges(h, l, c), n)
    return s[-1] if s else None


def bollinger(c, n=20, k=2):
    """(upper, middle, lower)."""
    if len(c) < n:
        return None, None, None
    win = c[-n:]
    mid = sum(win) / n
    sd = math.sqrt(sum((x - mid) ** 2 for x in win) / n)
    return mid + k * sd, mid, mid - k * sd


def cci(h, l, c, n=20):
    if len(c) < n:
        return None
    tp = [(a + b + d) / 3 for a, b, d in zip(h[-n:], l[-n:], c[-n:])]
    m = sum(tp) / n
    md = sum(abs(x - m) for x in tp) / n
    return 0.0 if md == 0 else (tp[-1] - m) / (0.015 * md)


def mfi(h, l, c, v, n=14):
    if len(c) <= n:
        return None
    tp = [(a + b + d) / 3 for a, b, d in zip(h, l, c)]
    pos = neg = 0.0
    for i in range(len(c) - n, len(c)):
        flow = tp[i] * v[i]
        if tp[i] > tp[i - 1]:
            pos += flow
        elif tp[i] < tp[i - 1]:
            neg += flow
    if neg == 0:
        return 100.0 if pos > 0 else 50.0
    return 100 - 100 / (1 + pos / neg)


def supertrend(h, l, c, n=10, mult=3):
    """'Up' or 'Down' — the standard flip rule on final bands."""
    if len(c) < n + 2:
        return None
    a = wilder(true_ranges(h, l, c), n)
    trend, fu, fl = 1, None, None
    for i in range(n - 1, len(c)):
        mid = (h[i] + l[i]) / 2
        bu, bl = mid + mult * a[i], mid - mult * a[i]
        if fu is None:
            fu, fl = bu, bl
            continue
        pu, pl = fu, fl                    # yesterday's bands decide a flip (TradingView rule)
        fu = bu if (bu < pu or c[i - 1] > pu) else pu
        fl = bl if (bl > pl or c[i - 1] < pl) else pl
        if trend == 1 and c[i] < pl:
            trend = -1
        elif trend == -1 and c[i] > pu:
            trend = 1
    return "Up" if trend == 1 else "Down"


def obv_change(c, v, days=W):
    """Change in On-Balance Volume over `days`, as a multiple of the 20-day
    average volume (so a small and a large company compare fairly)."""
    if len(c) < 21:
        return None
    flow = 0.0
    for i in range(len(c) - days, len(c)):
        flow += v[i] if c[i] > c[i - 1] else -v[i] if c[i] < c[i - 1] else 0
    av = sum(v[-21:-1]) / 20
    return flow / av if av else None


def cross_state(c):
    """Golden / death cross of the 50 and 200 EMA in the last 20 days."""
    e50, e200 = ema_series(c, 50), ema_series(c, 200)
    if len(c) < 221 or not e200:
        return None
    diff = [a - b for a, b in zip(e50[-21:], e200[-21:])]
    for k in range(1, 21):
        if diff[-k] > 0 >= diff[-k - 1]:
            return "Golden cross (last 20 days)"
        if diff[-k] < 0 <= diff[-k - 1]:
            return "Death cross (last 20 days)"
    return "50 EMA above 200 EMA" if diff[-1] > 0 else "50 EMA below 200 EMA"


def returns_by_date(dates, c):
    return {d: (c[i] / c[i - 1] - 1) for i, d in enumerate(dates) if i and c[i - 1]}


# ---------------------------------------------------------------- one stock
def metrics(candles, bench=None):
    """Every screener number for one stock. candles: [{date, open, high, low,
    close, volume}] oldest first (completed days). bench: {date: daily return}
    of Nifty 50 for beta / alpha, plus bench['_ret'] = {'3m':..., '1y':...}."""
    if not candles or len(candles) < 2:
        return None
    o = [float(x["open"]) for x in candles]
    h = [float(x["high"]) for x in candles]
    l = [float(x["low"]) for x in candles]
    c = [float(x["close"]) for x in candles]
    v = [float(x.get("volume") or 0) for x in candles]
    dates = [str(x["date"])[:10] for x in candles]
    n, px = len(c), c[-1]
    ago = lambda k: c[-1 - k] if n > k else None

    hi52, lo52 = max(h[-Y:]), min(l[-Y:])
    since_hi = n - 1 - max(range(max(0, n - Y), n), key=lambda i: h[i])
    avgv = sum(v[-21:-1]) / 20 if n >= 21 else None
    avg_to = sum(a * b for a, b in zip(c[-21:-1], v[-21:-1])) / 20 / 1e7 if n >= 21 else None
    e20, e50, e200 = (_last(ema_series(c, k)) for k in (20, 50, 200))
    s50, s200 = sma(c, 50), sma(c, 200)
    up, mid, lo = bollinger(c)
    line, sig, hist, mstate = macd(c)
    ad, pdi, ndi = adx(h, l, c)
    a14 = atr(h, l, c)

    # 20-day VWAP from daily candles (typical price × volume)
    vw = None
    if n >= 20 and sum(v[-20:]):
        vw = sum((a + b + d) / 3 * e for a, b, d, e in zip(h[-20:], l[-20:], c[-20:], v[-20:])) / sum(v[-20:])

    stack = None
    if None not in (e20, e50, e200):
        stack = ("Bullish (price > 20 > 50 > 200 EMA)" if px > e20 > e50 > e200 else
                 "Bearish (price < 20 < 50 < 200 EMA)" if px < e20 < e50 < e200 else "Mixed")

    # volatility, beta, alpha over the last year vs Nifty 50
    rets = [(c[i] / c[i - 1] - 1) for i in range(max(1, n - Y), n) if c[i - 1]]
    vol = None
    if len(rets) >= 60:
        mu = sum(rets) / len(rets)
        vol = math.sqrt(sum((r - mu) ** 2 for r in rets) / (len(rets) - 1)) * math.sqrt(252) * 100
    beta = alpha = None
    if bench:
        pairs = [(r, bench[d]) for d, r in list(returns_by_date(dates, c).items())[-Y:] if d in bench]
        if len(pairs) >= 60:
            ms = sum(p[0] for p in pairs) / len(pairs)
            mm = sum(p[1] for p in pairs) / len(pairs)
            var = sum((p[1] - mm) ** 2 for p in pairs)
            if var:
                beta = sum((p[0] - ms) * (p[1] - mm) for p in pairs) / var
                alpha = (ms - beta * mm) * 252 * 100
    bret = (bench or {}).get("_ret") or {}
    r3m, r1y = pct(px, ago(M3)), pct(px, ago(Y))

    out = {
        "close": px, "prev_close": ago(1),
        "r1d": pct(px, ago(1)), "r1w": pct(px, ago(W)), "r1m": pct(px, ago(M)),
        "r3m": r3m, "r6m": pct(px, ago(M6)), "r1y": r1y,
        "gap": pct(o[-1], ago(1)),
        "hi52": hi52, "lo52": lo52, "from_hi52": pct(px, hi52), "from_lo52": pct(px, lo52),
        "days_hi52": since_hi,
        "volume": v[-1], "avg_vol20": avgv, "rel_vol": (v[-1] / avgv) if avgv else None,
        "turnover": px * v[-1] / 1e7, "avg_turnover20": avg_to,
        "rsi": rsi(c), "macd": line, "macd_signal": sig, "macd_hist": hist, "macd_state": mstate,
        "stoch_k": stochastic(h, l, c), "will_r": williams_r(h, l, c),
        "adx": ad, "plus_di": pdi, "minus_di": ndi,
        "atr": a14, "atr_pct": (a14 / px * 100) if a14 and px else None,
        "bb_pctb": ((px - lo) / (up - lo) * 100) if up is not None and up != lo else None,
        "bb_from_upper": pct(px, up), "bb_width": ((up - lo) / mid * 100) if mid else None,
        "cci": cci(h, l, c), "mfi": mfi(h, l, c, v),
        "vs_ema20": pct(px, e20), "vs_ema50": pct(px, e50), "vs_ema200": pct(px, e200),
        "vs_sma50": pct(px, s50), "vs_sma200": pct(px, s200), "vs_vwap20": pct(px, vw),
        "ema_stack": stack, "cross": cross_state(c), "supertrend": supertrend(h, l, c),
        "obv_1w": obv_change(c, v),
        "volatility": vol, "beta": beta, "alpha": alpha,
        "rs_3m": (r3m - bret["3m"]) if r3m is not None and bret.get("3m") is not None else None,
        "rs_1y": (r1y - bret["1y"]) if r1y is not None and bret.get("1y") is not None else None,
        "history_days": n, "as_of": dates[-1],
    }
    return {k: (rnd(x, 4 if k in ("beta",) else 2) if isinstance(x, float) else x) for k, x in out.items()}


def bench_from(candles):
    """Nifty 50 daily returns by date + its own 3M / 1Y return."""
    if not candles:
        return None
    c = [float(x["close"]) for x in candles]
    dates = [str(x["date"])[:10] for x in candles]
    b = returns_by_date(dates, c)
    b["_ret"] = {"3m": pct(c[-1], c[-1 - M3]) if len(c) > M3 else None,
                 "1y": pct(c[-1], c[-1 - Y]) if len(c) > Y else None}
    return b
