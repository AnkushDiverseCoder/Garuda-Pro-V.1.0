"""
stock_options.py — live single-stock option snapshot from Zerodha Kite for the
AI stock-option scanners. Same idea as nifty_options.py but for any F&O stock,
with stock-specific handling (variable strike spacing, per-stock lot size, no
single-stock VIX — India VIX is passed only as market backdrop).
"""

import time
import datetime

import kite_client as kc
import market_hours as mh

# These are indices, not stocks — exclude from the F&O stock picker.
_INDEX_NAMES = {
    "NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTYNXT50",
    "SENSEX", "BANKEX", "SENSEX50", "NIFTYIT", "NIFTYINFRA",
}

_nfo_cache = {"ts": 0.0, "rows": []}
_stocks_cache = {"ts": 0.0, "list": []}


def _nfo_rows():
    now = time.time()
    if _nfo_cache["rows"] and now - _nfo_cache["ts"] < 3600:
        return _nfo_cache["rows"]
    rows = kc.get_kite().instruments("NFO")
    _nfo_cache.update(ts=now, rows=rows)
    return rows


def fno_stocks() -> list[str]:
    """Sorted list of F&O stock underlyings that have options (indices excluded)."""
    now = time.time()
    if _stocks_cache["list"] and now - _stocks_cache["ts"] < 3600:
        return _stocks_cache["list"]
    names = {
        r["name"] for r in _nfo_rows()
        if r.get("instrument_type") in ("CE", "PE") and r.get("name")
        and r["name"] not in _INDEX_NAMES
    }
    lst = sorted(names)
    _stocks_cache.update(ts=now, list=lst)
    return lst


def _stock_options(symbol):
    return [r for r in _nfo_rows()
            if r.get("name") == symbol and r.get("instrument_type") in ("CE", "PE")]


def _build_chain(rows, expiry, spot, band=8):
    """Chain for one expiry: ATM ± band strikes (by index, since spacing varies)."""
    sel_exp = [r for r in rows if r["expiry"] == expiry]
    strikes = sorted({r["strike"] for r in sel_exp})
    if not strikes:
        return None, 1
    atm = min(strikes, key=lambda s: abs(s - spot))
    i = strikes.index(atm)
    keep = set(strikes[max(0, i - band): i + band + 1])
    rows_sel = [r for r in sel_exp if r["strike"] in keep]

    lot = 1
    syms = [f"NFO:{r['tradingsymbol']}" for r in rows_sel]
    q = {}
    for j in range(0, len(syms), 200):
        try:
            q.update(kc.get_kite().quote(syms[j:j + 200]))
        except Exception:
            pass
    by_strike = {}
    for r in rows_sel:
        lot = r.get("lot_size", lot)
        d = q.get(f"NFO:{r['tradingsymbol']}") or {}
        depth = d.get("depth") or {}
        buy = depth.get("buy") or [{}]
        sell = depth.get("sell") or [{}]
        leg = {
            "ltp": d.get("last_price"), "oi": d.get("oi"), "vol": d.get("volume"),
            "bid": buy[0].get("price") if buy else None,
            "ask": sell[0].get("price") if sell else None,
        }
        s = by_strike.setdefault(r["strike"], {"strike": r["strike"]})
        s[r["instrument_type"]] = leg
    out = [by_strike[k] for k in sorted(by_strike)]
    return {"expiry": str(expiry), "dte": (expiry - datetime.date.today()).days,
            "atm_strike": atm, "strikes": out}, lot


def snapshot(symbol: str, mode: str) -> dict:
    symbol = symbol.strip().upper()
    rows = _stock_options(symbol)
    if not rows:
        raise RuntimeError(f"{symbol} has no listed options (not an F&O stock?).")

    k = kc.get_kite()
    q = k.quote([f"NSE:{symbol}", "NSE:INDIA VIX"])
    n = q.get(f"NSE:{symbol}") or {}
    spot = n.get("last_price")
    if not spot:
        raise RuntimeError(f"Could not read {symbol} spot from Kite.")
    ohlc = n.get("ohlc") or {}
    prev_close, today_open = ohlc.get("close"), ohlc.get("open")
    gap_pct = round((today_open - prev_close) / prev_close * 100, 3) if (prev_close and today_open) else None
    vix = (q.get("NSE:INDIA VIX") or {}).get("last_price")

    today = datetime.date.today()
    exps = sorted({r["expiry"] for r in rows if (r["expiry"] - today).days >= 0})
    if not exps:
        raise RuntimeError(f"No live option expiries for {symbol}.")
    chosen = exps[:2] if mode == "monthly" else exps[:1]

    chains, lot = {}, 1
    for e in chosen:
        ch, lot = _build_chain(rows, e, spot)
        if ch:
            chains[str(e)] = ch

    return {
        "as_of_ist": mh.stamp(),
        "mode": mode,
        "symbol": symbol,
        "underlying": symbol,
        "spot": round(spot, 2),
        "prev_close": round(prev_close, 2) if prev_close else None,
        "today_open": round(today_open, 2) if today_open else None,
        "gap_pct": gap_pct,
        "india_vix_market_backdrop": vix,
        "lot_size": lot,
        "all_expiries": [{"date": str(e), "dte": (e - today).days} for e in exps],
        "chains": chains,
        "note": "Single-stock data. There is NO per-stock VIX — infer this stock's implied volatility from the ATM straddle premium vs spot and DTE. India VIX above is only broad market-volatility backdrop. Check OI/volume/spread for liquidity and flag any results/dividend/event before expiry.",
    }
