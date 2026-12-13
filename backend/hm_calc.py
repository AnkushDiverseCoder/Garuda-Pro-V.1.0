"""hm_calc.py — the owner's chart tools as plain Python, line for line from their Pine code
(same code as backtests/checklist_bt/indicators.py, checked against his TradingView chart).

  hm()        H_M: Red = RSI(9), Green = EMA(3) of Red, Blue = WMA(21) of Red
  f_trend()   Garuda KISS trend: 200 EMA of hl2 ("KISS line") + regime 1 = aqua / -1 = pink
  halftrend() everget HalfTrend (amplitude 2): line + trend 0 = green / 1 = pink

`None` plays the part of Pine's na. Used by entry_scan.py (My Analysis Part 2, on trial).
"""


def sma(xs, n):
    out, s, q = [None] * len(xs), 0.0, []
    for i, x in enumerate(xs):
        if x is None:
            q, s = [], 0.0
            continue
        q.append(x); s += x
        if len(q) > n:
            s -= q.pop(0)
        if len(q) == n:
            out[i] = s / n
    return out


def _seeded(xs, n, alpha):
    out, seed, prev = [None] * len(xs), [], None
    for i, x in enumerate(xs):
        if x is None:
            continue
        if prev is None:
            seed.append(x)
            if len(seed) == n:
                prev = sum(seed) / n
                out[i] = prev
            continue
        prev = alpha * x + (1 - alpha) * prev
        out[i] = prev
    return out


def ema(xs, n):
    return _seeded(xs, n, 2.0 / (n + 1))


def rma(xs, n):
    return _seeded(xs, n, 1.0 / n)


def wma(xs, n):
    out = [None] * len(xs)
    den = n * (n + 1) / 2
    for i in range(n - 1, len(xs)):
        w = xs[i - n + 1:i + 1]
        if any(v is None for v in w):
            continue
        out[i] = sum(v * (k + 1) for k, v in enumerate(w)) / den
    return out


def rsi(close, n):
    up = [None] + [max(close[i] - close[i - 1], 0.0) for i in range(1, len(close))]
    dn = [None] + [max(close[i - 1] - close[i], 0.0) for i in range(1, len(close))]
    ru, rd = rma(up, n), rma(dn, n)
    out = [None] * len(close)
    for i in range(len(close)):
        if ru[i] is None or rd[i] is None:
            continue
        out[i] = 100.0 if rd[i] == 0 else (0.0 if ru[i] == 0 else 100 - 100 / (1 + ru[i] / rd[i]))
    return out


def true_range(h, l, c):
    return [h[0] - l[0]] + [max(h[i] - l[i], abs(h[i] - c[i - 1]), abs(l[i] - c[i - 1]))
                            for i in range(1, len(c))]


def f_trend(h, l, c, ema_len=200, atr_len=1, mult=3.0):
    """200 EMA of hl2 and the two-line trend line; regime 1 = aqua, -1 = pink."""
    hl2 = [(a + b) / 2 for a, b in zip(h, l)]
    e = ema(hl2, ema_len)
    rng = rma(true_range(h, l, c), atr_len)
    lowerL = upperL = tLine = None
    regime = 1
    E, LINE, REG = [], [], []
    for i in range(len(c)):
        lo = None if e[i] is None or rng[i] is None else e[i] - mult * rng[i]
        hi = None if lo is None else e[i] + mult * rng[i]
        if lo is not None:
            if lowerL is None:
                lowerL, upperL = lo, hi
            else:
                ep = e[i - 1]
                lowerL = max(lo, lowerL) if (ep is not None and ep > lowerL) else lo
                upperL = min(hi, upperL) if (ep is not None and ep < upperL) else hi
            prevL = lowerL if tLine is None else tLine
            if regime == 1 and e[i] < prevL:
                regime = -1
            elif regime == -1 and e[i] > prevL:
                regime = 1
            tLine = lowerL if regime == 1 else upperL
        E.append(e[i]); LINE.append(tLine); REG.append(regime)
    return E, LINE, REG


def halftrend(h, l, c, amp=2):
    """everget HalfTrend (GPL-3.0). Returns the line and trend (0 = up/green, 1 = down/pink)."""
    n = len(c)
    hma, lma = sma(h, amp), sma(l, amp)
    trend = next_trend = 0
    max_low = l[0]
    min_high = h[0]
    up = down = 0.0
    prev_up = prev_down = None
    prev_trend = None
    LINE, TR = [], []
    for i in range(n):
        lo_i = max(0, i - amp + 1)
        high_p = max(h[lo_i:i + 1])
        low_p = min(l[lo_i:i + 1])
        low1 = l[i - 1] if i > 0 else l[i]
        high1 = h[i - 1] if i > 0 else h[i]
        if next_trend == 1:
            max_low = max(low_p, max_low)
            if hma[i] is not None and hma[i] < max_low and c[i] < low1:
                trend, next_trend, min_high = 1, 0, high_p
        else:
            min_high = min(high_p, min_high)
            if lma[i] is not None and lma[i] > min_high and c[i] > high1:
                trend, next_trend, max_low = 0, 1, low_p
        if trend == 0:
            if prev_trend is not None and prev_trend != 0:
                up = down if prev_down is None else prev_down
            else:
                up = max_low if prev_up is None else max(max_low, prev_up)
        else:
            if prev_trend is not None and prev_trend != 1:
                down = up if prev_up is None else prev_up
            else:
                down = min_high if prev_down is None else min(min_high, prev_down)
        LINE.append(up if trend == 0 else down)
        TR.append(trend)
        prev_up, prev_down, prev_trend = up, down, trend
    return LINE, TR


def hm(c, rsi_len=9, ema_len=3, wma_len=21):
    r = rsi(c, rsi_len)
    return r, ema(r, ema_len), wma(r, wma_len)
