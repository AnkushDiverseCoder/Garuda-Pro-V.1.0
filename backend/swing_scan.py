"""
swing_scan.py — live Swing / Pullback stock scanner (Garuda Investment).

Implements the trend-pullback logic from swing_pullback_signal.pine, enhanced:
  • reuses Garuda's fast instrument-token map (kite_client.get_token) instead of
    re-downloading the NSE list per stock,
  • LONG and SHORT (mirror) setups,
  • swing-low / swing-high stop-loss + a risk:reward target,
  • optional relative-strength filter vs NIFTY 50,
  • a 0-100 setup score for ranking,
  • two buckets: "triggered" today vs "forming" (in the zone, awaiting the trigger).

Pure technical scan on live Kite daily candles — no AI, so it's FREE to run.
Best run at or after market close (the last candle must be complete).
"""

import time
import datetime

import kite_client as kite
import stock_options
from sectors import SECTORS

# ── parameters (match the Pine defaults) ───────────────────────────
TREND_FAST, TREND_SLOW = 50, 200
PULLBACK_EMA = 20
RSI_LEN, RSI_LOW, RSI_HIGH = 14, 40, 50
VOL_AVG_LEN = 20
PIVOT = 5                 # swing pivot lookback (both sides)
RISK_REWARD = 2.0         # target = entry ± RR × risk
LOOKBACK_DAYS = 500       # ~345 trading days, so EMA200 is stable
THROTTLE = 0.3            # seconds between Kite history calls (rate limit)


def universes() -> list[str]:
    return list(SECTORS.keys()) + ["F&O Stocks"]


def universe_symbols(name: str) -> list[str]:
    if name == "F&O Stocks":
        try:
            return stock_options.fno_stocks()
        except Exception:
            return SECTORS["Nifty 50"]
    return SECTORS.get(name, SECTORS["Nifty 50"])


# ── indicators ─────────────────────────────────────────────────────
def _ema_last(vals: list[float], period: int):
    if len(vals) < period:
        return None
    k = 2 / (period + 1)
    e = sum(vals[:period]) / period          # SMA seed for accuracy
    for v in vals[period:]:
        e = v * k + e * (1 - k)
    return e


def _rsi_last(closes: list[float], period: int = 14) -> float:
    if len(closes) <= period:
        return 50.0
    gains, losses = [], []
    for i in range(1, len(closes)):
        ch = closes[i] - closes[i - 1]
        gains.append(max(ch, 0.0)); losses.append(max(-ch, 0.0))
    ag = sum(gains[:period]) / period
    al = sum(losses[:period]) / period
    for i in range(period, len(gains)):       # Wilder smoothing (= TradingView RSI)
        ag = (ag * (period - 1) + gains[i]) / period
        al = (al * (period - 1) + losses[i]) / period
    if al == 0:
        return 100.0
    return round(100 - 100 / (1 + ag / al), 2)


def _recent_pivot(vals: list[float], left: int, right: int, low: bool):
    n = len(vals)
    for i in range(n - 1 - right, left - 1, -1):
        window = vals[i - left:i + right + 1]
        if (vals[i] == min(window)) if low else (vals[i] == max(window)):
            return vals[i]
    return None


def _score(vol_ratio: float, depth: float, rel_ok: bool) -> int:
    s = 50 + (vol_ratio - 1) * 20 + max(0.0, min(10.0, depth)) + (10 if rel_ok else 0)
    return int(max(0, min(100, round(s))))


# ── per-stock analysis ─────────────────────────────────────────────
def _analyze(symbol: str, candles: list[dict], bench_ratio, opts: dict):
    closes = [c["close"] for c in candles]
    highs = [c["high"] for c in candles]
    lows = [c["low"] for c in candles]
    opens = [c["open"] for c in candles]
    vols = [c.get("volume", 0) or 0 for c in candles]

    ema20 = _ema_last(closes, PULLBACK_EMA)
    ema50 = _ema_last(closes, TREND_FAST)
    ema200 = _ema_last(closes, TREND_SLOW)
    if None in (ema20, ema50, ema200):
        return []
    rsi = _rsi_last(closes, RSI_LEN)
    vol_avg = sum(vols[-VOL_AVG_LEN:]) / min(VOL_AVG_LEN, len(vols)) if vols else 0

    last_c, last_o, last_l, last_h, last_v = closes[-1], opens[-1], lows[-1], highs[-1], vols[-1]
    prev_c, prev_l, prev_h = closes[-2], lows[-2], highs[-2]

    vol_ratio = round(last_v / vol_avg, 2) if vol_avg else 0.0
    vol_ok = (not opts["vol"]) or (last_v > vol_avg)
    ratio = last_c / ema50 if ema50 else 0
    dist_ema20 = round((last_c - ema20) / ema20 * 100, 2) if ema20 else 0

    base = dict(symbol=symbol, close=round(last_c, 2), rsi=rsi,
                ema20=round(ema20, 2), ema50=round(ema50, 2), ema200=round(ema200, 2),
                vol_ratio=vol_ratio, dist_ema20_pct=dist_ema20)
    out = []

    # ---- LONG (buy the dip in an uptrend) ----
    if opts["long"]:
        uptrend = last_c > ema50 > ema200
        in_zone = uptrend and last_l <= ema20 and RSI_LOW <= rsi <= RSI_HIGH
        reversal = last_c > last_o and last_c > prev_c and last_l <= prev_l
        rel_ok = (not opts["rel"]) or (bench_ratio is not None and ratio > bench_ratio)
        if in_zone:
            swing = _recent_pivot(lows, PIVOT, PIVOT, low=True) or min(lows[-10:])
            stop = round(swing, 2)
            risk = last_c - stop
            if risk <= 0:
                stop = round(min(last_l, ema20) * 0.995, 2); risk = last_c - stop
            out.append(dict(base, direction="Long", trend="Uptrend",
                            stop=stop, target=round(last_c + RISK_REWARD * risk, 2),
                            risk_pct=round(risk / last_c * 100, 2) if last_c else 0, rr=RISK_REWARD,
                            score=_score(vol_ratio, RSI_HIGH - rsi, opts["rel"] and rel_ok),
                            checks=dict(trend=uptrend, pullback=in_zone, reversal=reversal, volume=vol_ok, rel=rel_ok),
                            bucket="triggered" if (in_zone and reversal and vol_ok and rel_ok) else "forming"))

    # ---- SHORT (sell the bounce in a downtrend) ----
    if opts["short"]:
        downtrend = last_c < ema50 < ema200
        in_zone = downtrend and last_h >= ema20 and (100 - RSI_HIGH) <= rsi <= (100 - RSI_LOW)
        reversal = last_c < last_o and last_c < prev_c and last_h >= prev_h
        rel_ok = (not opts["rel"]) or (bench_ratio is not None and ratio < bench_ratio)
        if in_zone:
            swing = _recent_pivot(highs, PIVOT, PIVOT, low=False) or max(highs[-10:])
            stop = round(swing, 2)
            risk = stop - last_c
            if risk <= 0:
                stop = round(max(last_h, ema20) * 1.005, 2); risk = stop - last_c
            out.append(dict(base, direction="Short", trend="Downtrend",
                            stop=stop, target=round(last_c - RISK_REWARD * risk, 2),
                            risk_pct=round(risk / last_c * 100, 2) if last_c else 0, rr=RISK_REWARD,
                            score=_score(vol_ratio, rsi - (100 - RSI_HIGH), opts["rel"] and rel_ok),
                            checks=dict(trend=downtrend, pullback=in_zone, reversal=reversal, volume=vol_ok, rel=rel_ok),
                            bucket="triggered" if (in_zone and reversal and vol_ok and rel_ok) else "forming"))
    return out


# ── data fetch ─────────────────────────────────────────────────────
def _fetch(token: int):
    to = datetime.date.today()
    frm = to - datetime.timedelta(days=LOOKBACK_DAYS)
    try:
        c = kite.get_kite().historical_data(token, frm, to, "day")
    except Exception:
        c = None
    time.sleep(THROTTLE)
    return c


def _benchmark_ratio():
    tok = kite.get_token("NIFTY 50")
    if not tok:
        return None
    c = _fetch(tok)
    if not c or len(c) < 60:
        return None
    closes = [x["close"] for x in c]
    e50 = _ema_last(closes, TREND_FAST)
    return closes[-1] / e50 if e50 else None


# ── public scan ────────────────────────────────────────────────────
def scan(universe: str = "Nifty 50", direction: str = "long",
         rel_strength: bool = False, vol_filter: bool = True) -> dict:
    if not kite.is_connected().get("connected"):
        return {"error": "Not connected to Zerodha Kite — open Settings and connect first."}

    symbols = universe_symbols(universe)
    opts = {"long": direction in ("long", "both"), "short": direction in ("short", "both"),
            "rel": bool(rel_strength), "vol": bool(vol_filter)}
    bench_ratio = _benchmark_ratio() if rel_strength else None

    triggered, forming, scanned = [], [], 0
    for sym in symbols:
        tok = kite.get_token(sym)
        if not tok:
            continue
        candles = _fetch(tok)
        if not candles or len(candles) < 210:
            continue
        scanned += 1
        for r in _analyze(sym, candles, bench_ratio, opts):
            (triggered if r["bucket"] == "triggered" else forming).append(r)

    triggered.sort(key=lambda r: r["score"], reverse=True)
    forming.sort(key=lambda r: r["score"], reverse=True)
    return {
        "universe": universe, "direction": direction,
        "scanned": scanned, "total": len(symbols),
        "triggered": triggered, "forming": forming,
        "timeframe": "Daily (EOD)",
        "as_of": datetime.date.today().isoformat(),
        "params": {"rel_strength": rel_strength, "vol_filter": vol_filter},
    }


def report_markdown(res: dict) -> str:
    """A markdown summary of a scan — saved to History and used for the PDF."""
    p = res.get("params", {})
    out = [
        f"# Pullback Scan — {res['universe']}",
        "",
        f"**Direction:** {res['direction'].title()}  |  **Timeframe:** Daily (EOD)  |  "
        f"**As of:** {res['as_of']}  |  **Scanned:** {res['scanned']}/{res['total']}",
        f"**Filters:** volume confirmation {'ON' if p.get('vol_filter') else 'OFF'}, "
        f"relative strength {'ON' if p.get('rel_strength') else 'OFF'}",
        "",
        f"## Triggered Today ({len(res['triggered'])})",
    ]
    if res["triggered"]:
        out += ["| Symbol | Dir | Price | RSI | Vol× | Stop | Target | Risk% | Score |",
                "|---|---|---|---|---|---|---|---|---|"]
        for r in res["triggered"]:
            out.append(f"| {r['symbol']} | {r['direction']} | {r['close']} | {r['rsi']} | "
                       f"{r['vol_ratio']}× | {r['stop']} | {r['target']} | {r['risk_pct']}% | {r['score']} |")
    else:
        out.append("_None fully triggered today._")
    out += ["", f"## Setups Forming ({len(res['forming'])})"]
    if res["forming"]:
        out += ["| Symbol | Dir | Price | RSI | Vol× | vs EMA20 | Still needs |",
                "|---|---|---|---|---|---|---|"]
        for r in res["forming"]:
            needs = [k for k in ("reversal", "volume", "rel") if not r["checks"][k]]
            out.append(f"| {r['symbol']} | {r['direction']} | {r['close']} | {r['rsi']} | "
                       f"{r['vol_ratio']}× | {r['dist_ema20_pct']}% | {', '.join(needs) or '—'} |")
    else:
        out.append("_None forming._")
    out += ["", "_Research / education only — not investment advice._"]
    return "\n".join(out)
