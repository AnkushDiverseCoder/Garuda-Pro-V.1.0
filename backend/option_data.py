"""
option_data.py — ONE live option snapshot for the intraday option scanners
(Options Buying / Options Selling, owner 11 Dec 2026).

Works the same for NIFTY, BANKNIFTY, SENSEX and any single F&O stock: we fetch
everything here (spot, gap data, India VIX + its 52-week range, every expiry,
and the option chain around ATM) and hand it to Claude — the model never
fetches anything itself.

For NIFTY the package has exactly the same fields and note as the old
Garuda Investment `nifty_options.snapshot("intraday")`, so the owner's
50-trade review keeps comparing like with like.
"""

import time
import datetime

import kite_client as kc
import market_hours as mh

# The three indices on the Scanner tabs. `spot` is the Kite quote key,
# `seg` the derivatives exchange its options trade on.
INDICES = {
    "NIFTY": {"name": "NIFTY", "label": "NIFTY 50", "spot": "NSE:NIFTY 50", "seg": "NFO"},
    "BANKNIFTY": {"name": "BANKNIFTY", "label": "NIFTY BANK", "spot": "NSE:NIFTY BANK", "seg": "NFO"},
    "SENSEX": {"name": "SENSEX", "label": "SENSEX", "spot": "BSE:SENSEX", "seg": "BFO"},
}

# Underlyings that are indices, not stocks — kept out of the stock list.
_INDEX_NAMES = {
    "NIFTY", "BANKNIFTY", "FINNIFTY", "MIDCPNIFTY", "NIFTYNXT50",
    "SENSEX", "BANKEX", "SENSEX50", "NIFTYIT", "NIFTYINFRA",
}

_NOTES = {
    "NIFTY": ("This is real live Zerodha data. India VIX is the implied-volatility proxy "
              "for NIFTY (use its value + 52w range for IV rank/percentile, and value vs "
              "prev_close for IV velocity)."),
    "index": ("This is real live Zerodha data. India VIX measures NIFTY's volatility, so "
              "for {name} use it only as the market-volatility backdrop; read {name}'s own "
              "implied volatility from the ATM straddle premium vs spot and DTE."),
    "stock": ("Single-stock data. There is NO per-stock VIX — infer this stock's implied "
              "volatility from the ATM straddle premium vs spot and DTE. India VIX above is "
              "only broad market-volatility backdrop. Check OI/volume/spread for liquidity "
              "and flag any results/dividend/event before expiry."),
}

# Instrument dumps are large: cache each exchange for an hour.
_dump = {}


def _rows(seg: str) -> list[dict]:
    hit = _dump.get(seg)
    if hit and time.time() - hit[0] < 3600:
        return hit[1]
    rows = kc.get_kite().instruments(seg)
    _dump[seg] = (time.time(), rows)
    return rows


def fno_stocks() -> list[str]:
    """Every F&O stock that has options (indices left out), A→Z."""
    return sorted({r["name"] for r in _rows("NFO")
                   if r.get("instrument_type") in ("CE", "PE") and r.get("name")
                   and r["name"] not in _INDEX_NAMES})


def _vix_range():
    """India VIX 52-week high / low (for IV rank / percentile)."""
    tok = kc.get_token("INDIA VIX")
    if not tok:
        return None, None
    try:
        to = datetime.date.today()
        candles = kc.get_kite().historical_data(tok, to - datetime.timedelta(days=365), to, "day")
        highs = [c["high"] for c in candles if c.get("high")]
        lows = [c["low"] for c in candles if c.get("low")]
        return (round(max(highs), 2) if highs else None, round(min(lows), 2) if lows else None)
    except Exception:
        return None, None


def _chain(seg, rows, expiry, spot, band):
    """One expiry: ATM ± `band` listed strikes (by position, so any strike gap
    works), each with CE / PE LTP, OI, volume, best bid and ask."""
    exp_rows = [r for r in rows if r["expiry"] == expiry]
    strikes = sorted({r["strike"] for r in exp_rows})
    if not strikes:
        return None, None
    atm = min(strikes, key=lambda s: abs(s - spot))
    i = strikes.index(atm)
    keep = set(strikes[max(0, i - band): i + band + 1])
    sel = [r for r in exp_rows if r["strike"] in keep]
    syms = [f"{seg}:{r['tradingsymbol']}" for r in sel]
    q = {}
    for j in range(0, len(syms), 200):          # stay well under Kite's limit
        try:
            q.update(kc.get_kite().quote(syms[j:j + 200]))
        except Exception:
            pass
    lot, by = None, {}
    for r in sel:
        lot = r.get("lot_size") or lot
        d = q.get(f"{seg}:{r['tradingsymbol']}") or {}
        depth = d.get("depth") or {}
        buy = depth.get("buy") or [{}]
        sell = depth.get("sell") or [{}]
        by.setdefault(r["strike"], {"strike": r["strike"]})[r["instrument_type"]] = {
            "ltp": d.get("last_price"), "oi": d.get("oi"), "vol": d.get("volume"),
            "bid": buy[0].get("price") if buy else None,
            "ask": sell[0].get("price") if sell else None,
        }
    return {"expiry": str(expiry), "dte": (expiry - datetime.date.today()).days,
            "atm_strike": atm, "strikes": [by[k] for k in sorted(by)]}, lot


def resolve(target: str, symbol: str = "") -> dict:
    """What a tab means: {kind, name, label, spot, seg}. Raises ValueError."""
    target = (target or "").strip().upper()
    if target in INDICES:
        return {"kind": "index", **INDICES[target]}
    if target == "STOCK":
        sym = (symbol or "").strip().upper()
        if not sym:
            raise ValueError("Pick an F&O stock first.")
        if sym in _INDEX_NAMES:
            raise ValueError(f"{sym} is an index — use its own tab.")
        return {"kind": "stock", "name": sym, "label": sym, "spot": f"NSE:{sym}", "seg": "NFO"}
    raise ValueError("Unknown scan.")


def snapshot(target: str, symbol: str = "") -> dict:
    """The full live data package for one intraday scan. Raises on failure
    (the caller turns that into a friendly message)."""
    t = resolve(target, symbol)
    name, seg = t["name"], t["seg"]
    rows = [r for r in _rows(seg)
            if r.get("name") == name and r.get("instrument_type") in ("CE", "PE")]
    if not rows:
        raise RuntimeError(f"{name} has no listed options on {seg}"
                           + (" (not an F&O stock?)." if t["kind"] == "stock" else "."))

    q = kc.get_kite().quote([t["spot"], "NSE:INDIA VIX"])
    n = q.get(t["spot"]) or {}
    v = q.get("NSE:INDIA VIX") or {}
    spot = n.get("last_price")
    if not spot:
        raise RuntimeError(f"Could not read {t['label']} spot from Kite.")
    ohlc = n.get("ohlc") or {}
    prev_close, today_open = ohlc.get("close"), ohlc.get("open")
    gap_pct = round((today_open - prev_close) / prev_close * 100, 3) if (prev_close and today_open) else None

    today = datetime.date.today()
    exps = sorted({r["expiry"] for r in rows if (r["expiry"] - today).days >= 0})
    if not exps:
        raise RuntimeError(f"No live option expiries for {name}.")
    chain, lot = _chain(seg, rows, exps[0], spot, 10 if t["kind"] == "index" else 8)
    if not chain:
        raise RuntimeError(f"Could not build the {name} option chain.")

    out = {
        "as_of_ist": mh.stamp(),
        "mode": "intraday",
        "underlying": t["label"],
        "spot": round(spot, 2),
        "prev_close": round(prev_close, 2) if prev_close else None,
        "today_open": round(today_open, 2) if today_open else None,
        "gap_pct": gap_pct,
    }
    if t["kind"] == "stock":
        out["symbol"] = name
        out["india_vix_market_backdrop"] = v.get("last_price")
    else:
        hi, lo = _vix_range()
        out["india_vix"] = {"value": v.get("last_price"),
                            "prev_close": (v.get("ohlc") or {}).get("close"),
                            "week52_high": hi, "week52_low": lo}
    out.update({
        "lot_size": lot,
        "all_expiries": [{"date": str(e), "dte": (e - today).days} for e in exps],
        "chains": {str(exps[0]): chain},
        "note": (_NOTES["NIFTY"] if name == "NIFTY" else
                 _NOTES["stock"] if t["kind"] == "stock" else _NOTES["index"].format(name=name)),
    })
    return out
