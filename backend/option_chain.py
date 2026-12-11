"""
option_chain.py — the Option Chain page (owner, 11 Dec 2026: sections A–D,
every F&O stock + Nifty50 / BankNifty / Sensex, whole team).

Ported from Garuda Investment's option_chain.py (same maths), plus Sensex:
  A  market picture   spot, change, VIX, PCR, ATM straddle + expected range,
                      max pain, ATM IV
  B  the chain        calls | strike | puts: LTP, change, OI, OI change,
                      volume, IV (Black-Scholes — Kite gives no IV)
  C  OI build-up      premium change × OI change → Long Build-up, Short
                      Build-up, Short Covering, Long Unwinding + plain-English
                      readouts (today's flow, where positions were built)
  D  support / resistance from options: the 3 biggest call walls and put walls,
                      distance from spot and whether each grew or shrank today
Yesterday's OI per contract comes from Kite's daily candles, fetched once a
day and kept on disk (oi_baseline.json). No AI cost.
"""

import datetime
import json
import math
import threading
import time
from pathlib import Path

import config
import kite_client as kc
import market_hours as mh
import option_data

_BASELINE = Path(config.data_path("oi_baseline.json"))
_lock = threading.Lock()
RISK_FREE = 0.065
BAND = {"index": 12, "stock": 10}            # listed strikes each side of ATM


# ---------------------------------------------------------------- lists
def underlyings() -> dict:
    return {"indices": [{"id": k, "label": v["label"]} for k, v in option_data.INDICES.items()],
            "stocks": option_data.fno_stocks()}


def _resolve(u: str) -> dict:
    u = (u or "").strip().upper()
    if u in option_data.INDICES:
        return option_data.resolve(u)
    return option_data.resolve("STOCK", u)


def _opts(t):
    return [r for r in option_data._rows(t["seg"])
            if r.get("name") == t["name"] and r.get("instrument_type") in ("CE", "PE")]


def expiries(u: str) -> list[str]:
    t = _resolve(u)
    today = datetime.date.today()
    return [str(e) for e in sorted({r["expiry"] for r in _opts(t) if r["expiry"] >= today})]


# ---------------------------------------------------------------- IV
def _n_cdf(x):
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))


def _bs_price(S, K, T, sigma, call):
    if T <= 0 or sigma <= 0:
        return max(0.0, (S - K) if call else (K - S))
    d1 = (math.log(S / K) + (RISK_FREE + sigma * sigma / 2) * T) / (sigma * math.sqrt(T))
    d2 = d1 - sigma * math.sqrt(T)
    if call:
        return S * _n_cdf(d1) - K * math.exp(-RISK_FREE * T) * _n_cdf(d2)
    return K * math.exp(-RISK_FREE * T) * _n_cdf(-d2) - S * _n_cdf(-d1)


def implied_vol(price, S, K, T, call):
    """Bisection IV in %; None when the price is at/below intrinsic."""
    if not price or price <= 0 or T <= 0 or not S:
        return None
    if price <= max(0.0, (S - K) if call else (K - S)) + 0.05:
        return None
    lo, hi = 0.01, 4.0
    if _bs_price(S, K, T, hi, call) < price:
        return None
    for _ in range(60):
        mid = (lo + hi) / 2
        if _bs_price(S, K, T, mid, call) > price:
            hi = mid
        else:
            lo = mid
    return round((lo + hi) / 2 * 100, 1)


# ---------------------------------------------------------------- yesterday's OI
def _load_baseline() -> dict:
    today = str(datetime.date.today())
    try:
        d = json.loads(_BASELINE.read_text(encoding="utf-8"))
        if d.get("date") == today:
            return d
    except Exception:
        pass
    return {"date": today, "oi": {}}


def _fill_baseline(sel) -> bool:
    """Yesterday's closing OI for contracts we do not have yet (once a day)."""
    with _lock:
        b = _load_baseline()
        missing = [r for r in sel if r["tradingsymbol"] not in b["oi"]]
        if not missing:
            return False
        k = kc.get_kite()
        today = datetime.date.today()
        for r in missing:
            try:
                candles = k.historical_data(r["instrument_token"], today - datetime.timedelta(days=10), today, "day", oi=True)
                prev = [c for c in candles if (c["date"].date() if hasattr(c["date"], "date") else c["date"]) < today]
                b["oi"][r["tradingsymbol"]] = (prev[-1].get("oi") if prev else None) or 0
            except Exception:
                b["oi"][r["tradingsymbol"]] = None
            time.sleep(0.28)                       # Kite allows ~3 history calls a second
        try:
            _BASELINE.write_text(json.dumps(b), encoding="utf-8")
        except Exception:
            pass
        return True


def _buildup(px_chg_pct, oi_chg_pct):
    if px_chg_pct is None or oi_chg_pct is None:
        return None
    if abs(oi_chg_pct) < 0.5 or abs(px_chg_pct) < 0.25:
        return None
    if oi_chg_pct > 0:
        return "LB" if px_chg_pct > 0 else "SB"
    return "SC" if px_chg_pct > 0 else "LU"


def _fmt_oi(n):
    if n is None:
        return "—"
    a = abs(n)
    return f"{n / 1e7:.2f} Cr" if a >= 1e7 else f"{n / 1e5:.1f} L" if a >= 1e5 else f"{n:,}"


# ---------------------------------------------------------------- the page
def chain(u: str, expiry: str = "") -> dict:
    t = _resolve(u)
    opts = _opts(t)
    if not opts:
        raise RuntimeError(f"{t['label']} has no options.")
    today = datetime.date.today()
    exps = sorted({r["expiry"] for r in opts if r["expiry"] >= today})
    if not exps:
        raise RuntimeError(f"No live expiries for {t['label']}.")
    exp = exps[0]
    if expiry:
        try:
            e = datetime.date.fromisoformat(expiry)
            exp = e if e in exps else exp
        except ValueError:
            pass
    k = kc.get_kite()
    spot_q = (k.quote([t["spot"], "NSE:INDIA VIX"]) or {})
    uq = spot_q.get(t["spot"]) or {}
    spot = uq.get("last_price")
    if not spot:
        raise RuntimeError(f"Could not read the {t['label']} price from Zerodha.")
    prev_spot = (uq.get("ohlc") or {}).get("close") or spot
    vq = spot_q.get("NSE:INDIA VIX") or {}

    rows = [r for r in opts if r["expiry"] == exp]
    strikes = sorted({r["strike"] for r in rows})
    atm = min(strikes, key=lambda s: abs(s - spot))
    i = strikes.index(atm)
    band = BAND[t["kind"]]
    keep = strikes[max(0, i - band): i + band + 1]
    sel = [r for r in rows if r["strike"] in set(keep)]
    q = {}
    syms = [f"{t['seg']}:{r['tradingsymbol']}" for r in sel]
    for j in range(0, len(syms), 200):
        try:
            q.update(k.quote(syms[j:j + 200]))
        except Exception:
            pass
    fetched = _fill_baseline(sel)
    base = _load_baseline()["oi"]

    dte = (exp - today).days
    T_now, T_prev = max(dte, 0.5) / 365.0, (dte + 1) / 365.0
    lot, by = 1, {}
    for r in sel:
        lot = r.get("lot_size") or lot
        d = q.get(f"{t['seg']}:{r['tradingsymbol']}") or {}
        ltp = d.get("last_price") or 0
        prev_close = (d.get("ohlc") or {}).get("close") or 0
        oi = d.get("oi") or 0
        prev_oi = base.get(r["tradingsymbol"])
        px_chg = round((ltp - prev_close) / prev_close * 100, 2) if ltp and prev_close else None
        oi_chg = oi - prev_oi if prev_oi is not None else None
        oi_chg_pct = round(oi_chg / prev_oi * 100, 2) if oi_chg is not None and prev_oi else None
        call = r["instrument_type"] == "CE"
        iv = implied_vol(ltp, spot, r["strike"], T_now, call)
        iv_prev = implied_vol(prev_close, prev_spot, r["strike"], T_prev, call)
        by.setdefault(r["strike"], {"strike": r["strike"]})["CE" if call else "PE"] = {
            "ltp": ltp, "chg": round(ltp - prev_close, 2) if ltp and prev_close else None, "chg_pct": px_chg,
            "oi": oi, "oi_chg": oi_chg, "oi_chg_pct": oi_chg_pct, "vol": d.get("volume") or 0,
            "iv": iv, "iv_up": iv is not None and iv_prev is not None and iv > iv_prev + 0.5,
            "buildup": _buildup(px_chg, oi_chg_pct), "symbol": r["tradingsymbol"],
        }
    out = [by[s] for s in keep if s in by]
    leg = lambda s, side, f: (s.get(side) or {}).get(f)        # noqa: E731

    # ---- A: market picture
    ce_oi = sum(leg(s, "CE", "oi") or 0 for s in out)
    pe_oi = sum(leg(s, "PE", "oi") or 0 for s in out)
    pcr = round(pe_oi / ce_oi, 2) if ce_oi else None

    def pain(K):
        return sum((leg(s, "CE", "oi") or 0) * max(0, K - s["strike"]) + (leg(s, "PE", "oi") or 0) * max(0, s["strike"] - K) for s in out)
    max_pain = min((s["strike"] for s in out), key=pain, default=None)
    atm_row = by.get(atm, {})
    straddle = (leg(atm_row, "CE", "ltp") or 0) + (leg(atm_row, "PE", "ltp") or 0)
    ivs = [x for x in (leg(atm_row, "CE", "iv"), leg(atm_row, "PE", "iv")) if x]
    picture = {
        "spot": round(spot, 2), "prev_close": round(prev_spot, 2),
        "change": round(spot - prev_spot, 2), "change_pct": round((spot - prev_spot) / prev_spot * 100, 2) if prev_spot else None,
        "vix": vq.get("last_price"), "vix_prev": (vq.get("ohlc") or {}).get("close"),
        "pcr": pcr, "total_ce_oi": ce_oi, "total_pe_oi": pe_oi, "max_pain": max_pain,
        "straddle": round(straddle, 2) if straddle else None,
        "range_low": round(atm - straddle, 2) if straddle else None, "range_high": round(atm + straddle, 2) if straddle else None,
        "atm_iv": round(sum(ivs) / len(ivs), 1) if ivs else None,
    }

    # ---- D: walls (top 3 each side) with today's change
    def walls(side):
        # resistance = call walls AT or ABOVE the price, support = put walls
        # AT or BELOW it (a call wall already under the price is not a ceiling)
        near = [s for s in out if leg(s, side, "oi") and (s["strike"] >= atm if side == "CE" else s["strike"] <= atm)]
        w = sorted(near or [s for s in out if leg(s, side, "oi")], key=lambda s: -(leg(s, side, "oi") or 0))[:3]
        res = []
        for s in w:
            ch = leg(s, side, "oi_chg")
            res.append({"strike": s["strike"], "oi": leg(s, side, "oi"), "oi_chg": ch, "oi_chg_pct": leg(s, side, "oi_chg_pct"),
                        "distance": round(s["strike"] - spot, 2), "distance_pct": round((s["strike"] - spot) / spot * 100, 2),
                        "trend": None if ch is None else "stronger" if ch > 0 else "weaker" if ch < 0 else "unchanged"})
        return res
    resistance, support = walls("CE"), walls("PE")

    # ---- C: build-up + plain-English readouts (old OI Analysis)
    count = {"LB": 0, "SB": 0, "SC": 0, "LU": 0}
    for s in out:
        for side in ("CE", "PE"):
            b = leg(s, side, "buildup")
            if b:
                count[b] += 1
    read = []
    if resistance:
        r0 = resistance[0]
        read.append({"tone": "down", "title": f"Resistance wall at {r0['strike']:g}",
                     "text": f"The biggest CALL OI ({_fmt_oi(r0['oi'])}) sits at {r0['strike']:g}. Call writers are betting price stays BELOW it — a ceiling."})
    if support:
        s0 = support[0]
        read.append({"tone": "up", "title": f"Support wall at {s0['strike']:g}",
                     "text": f"The biggest PUT OI ({_fmt_oi(s0['oi'])}) sits at {s0['strike']:g}. Put writers are betting price stays ABOVE it — a floor."})
    if pcr is not None:
        word = "bullish (more puts written = confidence in support)" if pcr > 1.1 else \
               "bearish (more calls written = confidence in resistance)" if pcr < 0.9 else "balanced"
        read.append({"tone": "up" if pcr > 1.1 else "down" if pcr < 0.9 else "neutral", "title": f"PCR {pcr}",
                     "text": f"Put/Call OI ratio is {pcr} — positioning looks {word}."})
    if max_pain:
        read.append({"tone": "neutral", "title": f"Max pain {max_pain:g}",
                     "text": f"Option writers lose least if expiry settles near {max_pain:g}; price often drifts toward it in the last sessions (spot now {spot:g})."})
    adds = lambda side, pos: sum(v for s in out for v in [leg(s, side, "oi_chg") or 0] if (v > 0) == pos and v)  # noqa: E731
    ce_add, ce_shed, pe_add, pe_shed = adds("CE", True), adds("CE", False), adds("PE", True), adds("PE", False)
    ce_net, pe_net = ce_add + ce_shed, pe_add + pe_shed
    if ce_add or pe_add or ce_shed or pe_shed:
        if pe_net > 0 and pe_net > ce_net:
            tone, v = "up", "More PUTS were written than calls today — writers are defending the downside. Leans bullish."
        elif ce_net > 0 and ce_net > pe_net:
            tone, v = "down", "More CALLS were written than puts today — writers are capping the upside. Leans bearish."
        elif ce_net < 0 and ce_net < pe_net:
            tone, v = "up", "Calls were unwound more than puts — the ceiling is being removed. Leans bullish."
        elif pe_net < 0 and pe_net < ce_net:
            tone, v = "down", "Puts were unwound more than calls — the floor is being removed. Leans bearish."
        else:
            tone, v = "neutral", "Both sides moved about equally — no clear pressure."
        read.append({"tone": tone, "title": "Today's OI flow — calls vs puts",
                     "text": f"Calls: {_fmt_oi(ce_add)} added, {_fmt_oi(abs(ce_shed))} shed (net {'+' if ce_net >= 0 else '−'}{_fmt_oi(abs(ce_net))}). "
                             f"Puts: {_fmt_oi(pe_add)} added, {_fmt_oi(abs(pe_shed))} shed (net {'+' if pe_net >= 0 else '−'}{_fmt_oi(abs(pe_net))}). {v}"})
    above = sum((leg(s, "CE", "oi_chg") or 0) + (leg(s, "PE", "oi_chg") or 0) for s in out if s["strike"] > spot)
    below = sum((leg(s, "CE", "oi_chg") or 0) + (leg(s, "PE", "oi_chg") or 0) for s in out if s["strike"] < spot)
    if above or below:
        if above > 0 and above > abs(below):
            tone, w = "down", "Most fresh positions were built ABOVE the price — resistance is getting heavier."
        elif below > 0 and below > abs(above):
            tone, w = "up", "Most fresh positions were built BELOW the price — support is getting stronger."
        else:
            tone, w = "neutral", "Fresh positions were spread on both sides of the price."
        read.append({"tone": tone, "title": "Where today's positions were built",
                     "text": f"Above {spot:g}: {'+' if above >= 0 else '−'}{_fmt_oi(abs(above))} OI. Below {spot:g}: {'+' if below >= 0 else '−'}{_fmt_oi(abs(below))} OI. {w}"})
    score = 0.0
    if pcr is not None:
        score += 1 if pcr > 1.1 else -1 if pcr < 0.9 else 0
    if max_pain:
        score += 0.5 if spot < max_pain else -0.5 if spot > max_pain else 0
    score += 0.5 if pe_net > ce_net else -0.5 if ce_net > pe_net else 0
    verdict = "Bullish lean" if score >= 1 else "Bearish lean" if score <= -1 else "Neutral / range"

    MEAN = {"LB": "Long build-up", "SB": "Short build-up", "SC": "Short covering", "LU": "Long unwinding"}
    movers = []
    for side in ("CE", "PE"):
        legs = sorted(((abs(leg(s, side, "oi_chg")), s["strike"], s[side]) for s in out
                       if s.get(side) and leg(s, side, "oi_chg")), key=lambda x: -x[0])[:3]
        for _, strike, l in legs:
            movers.append({"side": side, "strike": strike, "oi_chg": l["oi_chg"], "oi_chg_pct": l["oi_chg_pct"],
                           "chg_pct": l["chg_pct"], "buildup": l["buildup"], "meaning": MEAN.get(l["buildup"], "OI shifting")})

    return {
        "as_of": mh.stamp(), "underlying": t["name"], "label": t["label"], "kind": t["kind"],
        "expiry": str(exp), "dte": dte, "expiries": [str(e) for e in exps], "atm": atm, "lot_size": lot,
        "picture": picture, "rows": out, "resistance": resistance, "support": support,
        "buildup_count": count, "readouts": read, "verdict": verdict, "movers": movers,
        "oi_change_ready": any(leg(s, side, "oi_chg") is not None for s in out for side in ("CE", "PE")),
        "baseline_fetched_now": fetched,
    }
