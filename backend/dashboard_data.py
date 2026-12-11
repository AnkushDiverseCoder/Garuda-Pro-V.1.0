"""
dashboard_data.py — real numbers for the dashboard cards.

Everything here is computed from LIVE Zerodha data or from the user's own
journal / scan history. Nothing is sampled or invented: if a figure cannot be
fetched, the field comes back as None and the UI says "unavailable" rather
than showing a made-up number.

Market breadth honesty note: Kite has no NSE-wide advance/decline feed, so
breadth is counted across a NAMED universe and the response says which one it
used, so the screen can label it truthfully.

That universe is the NIFTY 500 (owner's call, 3 Sept 2026). Breadth over the
Nifty 100 answers "how are the giants doing", which the index level already
tells you; the question breadth is actually FOR is whether the move is broad or
narrow, and that only shows up once the mid and small caps are in the count. A
day where the Nifty rises while 300 of 500 stocks fall is a different day from
one where 400 of 500 rise, and the Nifty 100 cannot tell those apart.

The 500 list is the real one, pulled from NSE's own published constituent file
by stock_universe.py and refreshed weekly - not a hand-typed copy that quietly
goes stale as the index is rebalanced.

TOP GAINERS / LOSERS deliberately stay on the Nifty 100. They are read as
"what could I trade today", and the biggest percentage movers in a 500-stock
list are routinely thin small caps that are hard to get in and out of. Both are
computed from the SAME single scan - the Nifty 100 is a subset of the 500 - so
the broader breadth costs no extra call.
"""

import datetime
import time

import kite_client as kc
import nifty_options as no
import sectors
import stock_universe

_BREADTH_UNIVERSE = "Nifty 500"     # how WIDE is today's move
_MOVERS_UNIVERSE = "Nifty 100"      # what is liquid enough to act on
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))

_cache = {"ts": 0.0, "data": None}
_CACHE_SECS = 60          # one live scan a minute is plenty for a dashboard


def _pcr():
    """Put/Call ratio from the live NIFTY chain (total PE OI / total CE OI)."""
    try:
        q = kc.get_kite().quote(["NSE:NIFTY 50"])
        spot = (q.get("NSE:NIFTY 50") or {}).get("last_price")
        if not spot:
            return None
        exps = no._expiries()
        if not exps:
            return None
        chain, _lot = no._build_chain(exps[0][0], spot)
        ce = sum((s.get("CE") or {}).get("oi") or 0 for s in chain["strikes"])
        pe = sum((s.get("PE") or {}).get("oi") or 0 for s in chain["strikes"])
        if not ce:
            return None
        val = round(pe / ce, 2)
        label = ("Bullish bias" if val >= 1.2 else
                 "Bearish bias" if val < 0.9 else "Neutral")
        return {"value": val, "label": label, "expiry": chain["expiry"],
                "ce_oi": ce, "pe_oi": pe, "strikes": len(chain["strikes"])}
    except Exception:
        return None


def market() -> dict:
    """Live breadth + top gainers/losers + PCR. Cached for a minute."""
    now = time.time()
    if _cache["data"] and now - _cache["ts"] < _CACHE_SECS:
        return _cache["data"]

    # The Nifty 500 from NSE's own file. If that fetch has never succeeded the
    # bundled Nifty 100 stands in, and the label says Nifty 100 - the screen
    # must never claim a breadth it did not actually measure.
    five_hundred = [r["symbol"] for r in stock_universe.nifty500() if r.get("symbol")]
    universe_name = _BREADTH_UNIVERSE if len(five_hundred) >= 200 else _MOVERS_UNIVERSE
    symbols = five_hundred if len(five_hundred) >= 200 else sectors.SECTORS.get(
        _MOVERS_UNIVERSE, sectors.NIFTY50)

    rows = kc.sector_heatmap(symbols)
    out = {
        "as_of_ist": datetime.datetime.now(_IST).strftime("%Y-%m-%d %H:%M:%S"),
        "universe": universe_name,
        "movers_universe": _MOVERS_UNIVERSE,
        "breadth": None, "gainers": [], "losers": [], "pcr": _pcr(),
    }
    if rows:
        adv = sum(1 for r in rows if r["pct"] > 0)
        dec = sum(1 for r in rows if r["pct"] < 0)
        out["breadth"] = {"advances": adv, "declines": dec,
                          "unchanged": len(rows) - adv - dec, "total": len(rows)}

        # movers from the liquid subset of the very same scan
        liquid = set(sectors.SECTORS.get(_MOVERS_UNIVERSE, []))
        pool = [r for r in rows if r["sym"] in liquid] or rows
        if not liquid or not any(r["sym"] in liquid for r in rows):
            out["movers_universe"] = universe_name      # say what we really used
        out["gainers"] = pool[:5]                       # sector_heatmap sorts desc
        out["losers"] = list(reversed(pool[-5:]))
    _cache.update(ts=now, data=out)
    return out


def mine(uid: str, journal, history) -> dict:
    """The user's own activity — from their journal and scan history."""
    today = datetime.datetime.now(_IST).date()
    month_start = today.replace(day=1).isoformat()

    trades_month = open_trades = strategies = None
    try:
        rows = journal.list_trades(uid, date_from=month_start)
        trades_month = len(rows)
        allrows = journal.list_trades(uid)
        open_trades = sum(1 for r in allrows if r["status"] == "Open")
        strategies = len({(r["strategy"] or "").strip() for r in allrows if (r["strategy"] or "").strip()})
    except Exception:
        pass

    scans_today = None
    try:
        iso = today.isoformat()
        scans_today = sum(1 for it in history.list_items(for_user=uid)
                          if str(it.get("created_at", ""))[:10] == iso)
    except Exception:
        pass

    return {"trades_month": trades_month, "scans_today": scans_today,
            "open_trades": open_trades, "strategies": strategies,
            "month_label": today.strftime("%B")}
