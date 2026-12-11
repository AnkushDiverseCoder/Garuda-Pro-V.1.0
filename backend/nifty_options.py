"""
nifty_options.py — gather a LIVE NIFTY index option snapshot from Zerodha Kite
for the AI option-selling scanners. We fetch everything here (spot, gap data,
India VIX + its range, all expiries, and the option chain around ATM) and hand
it to Claude — the model never fetches anything itself.
"""

import time
import datetime

import kite_client as kc
import market_hours as mh

_STEP = 50  # NIFTY strikes are 50 points apart

# NFO instrument dump is large; cache it for the day.
_nfo_cache = {"ts": 0.0, "rows": []}


def _nfo_rows():
    now = time.time()
    if _nfo_cache["rows"] and now - _nfo_cache["ts"] < 3600:
        return _nfo_cache["rows"]
    rows = kc.get_kite().instruments("NFO")
    _nfo_cache.update(ts=now, rows=rows)
    return rows


def _nifty_options():
    return [r for r in _nfo_rows()
            if r.get("name") == "NIFTY" and r.get("instrument_type") in ("CE", "PE")]


def _expiries():
    today = datetime.date.today()
    opts = _nifty_options()
    exps = sorted({r["expiry"] for r in opts})
    return [(e, (e - today).days) for e in exps if (e - today).days >= 0]


def _vix_range():
    """India VIX 52-week high/low (for IV rank/percentile), via historical data."""
    tok = kc.get_token("INDIA VIX")
    if not tok:
        return None, None
    try:
        to = datetime.date.today()
        frm = to - datetime.timedelta(days=365)
        candles = kc.get_kite().historical_data(tok, frm, to, "day")
        highs = [c["high"] for c in candles if c.get("high")]
        lows = [c["low"] for c in candles if c.get("low")]
        return (round(max(highs), 2) if highs else None,
                round(min(lows), 2) if lows else None)
    except Exception:
        return None, None


def _build_chain(expiry, spot, band=10):
    """Option chain for one expiry: ATM ± `band` strikes, with LTP/OI/vol/bid/ask."""
    rows = [r for r in _nifty_options() if r["expiry"] == expiry]
    atm = round(spot / _STEP) * _STEP
    lo, hi = atm - band * _STEP, atm + band * _STEP
    sel = [r for r in rows if lo <= r["strike"] <= hi]
    lot = 75
    syms = [f"NFO:{r['tradingsymbol']}" for r in sel]
    q = {}
    # quote in chunks to stay well under Kite limits
    for i in range(0, len(syms), 200):
        try:
            q.update(kc.get_kite().quote(syms[i:i + 200]))
        except Exception:
            pass
    by_strike = {}
    for r in sel:
        lot = r.get("lot_size", lot)
        d = q.get(f"NFO:{r['tradingsymbol']}") or {}
        depth = d.get("depth") or {}
        buy = (depth.get("buy") or [{}])
        sell = (depth.get("sell") or [{}])
        leg = {
            "ltp": d.get("last_price"),
            "oi": d.get("oi"),
            "vol": d.get("volume"),
            "bid": buy[0].get("price") if buy else None,
            "ask": sell[0].get("price") if sell else None,
        }
        s = by_strike.setdefault(r["strike"], {"strike": r["strike"]})
        s[r["instrument_type"]] = leg
    strikes = [by_strike[k] for k in sorted(by_strike)]
    return {
        "expiry": str(expiry),
        "dte": (expiry - datetime.date.today()).days,
        "atm_strike": atm,
        "strikes": strikes,
    }, lot


def snapshot(mode: str) -> dict:
    """Full live data package for the AI. mode = 'intraday' | 'weekly'.
    Raises on failure (caller turns that into a friendly error)."""
    k = kc.get_kite()
    q = k.quote(["NSE:NIFTY 50", "NSE:INDIA VIX"])
    n = q.get("NSE:NIFTY 50") or {}
    v = q.get("NSE:INDIA VIX") or {}
    spot = n.get("last_price")
    if not spot:
        raise RuntimeError("Could not read NIFTY spot from Kite.")
    ohlc = n.get("ohlc") or {}
    prev_close = ohlc.get("close")
    today_open = ohlc.get("open")
    gap_pct = round((today_open - prev_close) / prev_close * 100, 3) if (prev_close and today_open) else None

    vix_hi, vix_lo = _vix_range()
    exps = _expiries()
    if not exps:
        raise RuntimeError("No NIFTY option expiries found.")

    chosen = [e for e, _ in exps[:2]] if mode == "weekly" else [exps[0][0]]
    chains, lot = {}, 75
    for e in chosen:
        ch, lot = _build_chain(e, spot)
        chains[str(e)] = ch

    return {
        "as_of_ist": mh.stamp(),
        "mode": mode,
        "underlying": "NIFTY 50",
        "spot": round(spot, 2),
        "prev_close": round(prev_close, 2) if prev_close else None,
        "today_open": round(today_open, 2) if today_open else None,
        "gap_pct": gap_pct,
        "india_vix": {
            "value": v.get("last_price"),
            "prev_close": (v.get("ohlc") or {}).get("close"),
            "week52_high": vix_hi,
            "week52_low": vix_lo,
        },
        "lot_size": lot,
        "all_expiries": [{"date": str(e), "dte": d} for e, d in exps],
        "chains": chains,
        "note": "This is real live Zerodha data. India VIX is the implied-volatility proxy for NIFTY (use its value + 52w range for IV rank/percentile, and value vs prev_close for IV velocity).",
    }
