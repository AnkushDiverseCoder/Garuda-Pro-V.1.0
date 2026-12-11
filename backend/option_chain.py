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
Added 11 Dec 2026 (owner: "add all six"):
  futures     near-month price, premium/discount to spot, OI change, build-up
  trail       total call/put OI + PCR through the day (oi_trail.py)
  wall shift  today's biggest call/put wall vs yesterday's
  premium     ATM IV vs the underlying's real 20-day movement (+ VIX's place
              in its 1-year range for indices): cheap / fair / costly
  volume      the most-traded strikes today
  scorecard   six direction checks, each bullish / bearish / neutral, and the
              verdict from their count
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
import oi_trail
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


# ---------------------------------------------------------------- futures
def _future(t):
    """Nearest live futures contract of the underlying (or None)."""
    today = datetime.date.today()
    futs = [r for r in option_data._rows(t["seg"]) if r.get("name") == t["name"]
            and r.get("instrument_type") == "FUT" and r["expiry"] >= today]
    return min(futs, key=lambda r: r["expiry"]) if futs else None


def _future_view(t, spot, base):
    f = _future(t)
    if not f:
        return None
    key = f"{t['seg']}:{f['tradingsymbol']}"
    try:
        d = (kc.get_kite().quote([key]) or {}).get(key) or {}
    except Exception:
        return None
    ltp, prev = d.get("last_price"), (d.get("ohlc") or {}).get("close")
    if not ltp:
        return None
    oi = d.get("oi") or 0
    prev_oi = base.get(f["tradingsymbol"])
    chg_pct = round((ltp - prev) / prev * 100, 2) if prev else None
    oi_chg = oi - prev_oi if prev_oi is not None else None
    oi_chg_pct = round(oi_chg / prev_oi * 100, 2) if oi_chg is not None and prev_oi else None
    prem = round(ltp - spot, 2)
    return {"symbol": f["tradingsymbol"], "expiry": str(f["expiry"]), "ltp": ltp, "chg": round(ltp - prev, 2) if prev else None,
            "chg_pct": chg_pct, "oi": oi, "oi_chg": oi_chg, "oi_chg_pct": oi_chg_pct,
            "premium": prem, "premium_pct": round(prem / spot * 100, 3) if spot else None,
            "buildup": _buildup(chg_pct, oi_chg_pct), "_row": f}


# ---------------------------------------------------------------- premium: cheap or costly?
_vol_cache: dict = {}


def _hv20(t) -> dict:
    """The underlying's real 20-day movement (annualised %), now and its
    1-year range; plus India VIX's 1-year range. Cached for the day."""
    key = (t["name"], mh.today_ist().isoformat())
    if key in _vol_cache:
        return _vol_cache[key]
    out = {}
    try:
        tok = kc.get_token(t["spot"].split(":", 1)[1])
        to = datetime.date.today()
        c = kc.get_kite().historical_data(tok, to - datetime.timedelta(days=400), to, "day") if tok else []
        closes = [x["close"] for x in c if x.get("close")]
        rets = [math.log(b / a) for a, b in zip(closes, closes[1:]) if a and b]
        hv = []
        for i in range(20, len(rets) + 1):
            w = rets[i - 20:i]
            m = sum(w) / 20
            hv.append(math.sqrt(sum((x - m) ** 2 for x in w) / 19) * math.sqrt(252) * 100)
        if hv:
            yr = hv[-252:]
            out.update(hv=round(hv[-1], 1), hv_low=round(min(yr), 1), hv_high=round(max(yr), 1))
    except Exception:
        pass
    try:
        out["vix_high"], out["vix_low"] = option_data._vix_range()
    except Exception:
        pass
    _vol_cache.clear()
    _vol_cache[key] = out
    return out


def _premium_view(t, atm_iv, vix):
    v = _hv20(t)
    hv = v.get("hv")
    ratio = round(atm_iv / hv, 2) if atm_iv and hv else None
    vix_rank = None
    if t["kind"] == "index" and vix and v.get("vix_high") and v.get("vix_low") and v["vix_high"] > v["vix_low"]:
        vix_rank = round((vix - v["vix_low"]) / (v["vix_high"] - v["vix_low"]) * 100)
    if ratio is None:
        level, text = None, "Not enough price history to judge the option premium."
    elif ratio >= 1.25:
        level, text = "costly", f"Options price a move {ratio}x bigger than the real recent movement — premium is COSTLY: better for sellers, hard for buyers."
    elif ratio <= 0.9:
        level, text = "cheap", f"Options price a smaller move ({ratio}x) than the real recent movement — premium is CHEAP: better for buyers, thin for sellers."
    else:
        level, text = "fair", f"Options price about the real recent movement ({ratio}x) — premium is FAIR."
    if vix_rank is not None:
        text += f" India VIX is at {vix_rank}% of its 1-year range ({v['vix_low']}–{v['vix_high']})."
    return {"atm_iv": atm_iv, "hv20": hv, "hv_low": v.get("hv_low"), "hv_high": v.get("hv_high"),
            "ratio": ratio, "vix_rank": vix_rank, "vix_low": v.get("vix_low"), "vix_high": v.get("vix_high"),
            "level": level, "text": text}


# ---------------------------------------------------------------- trail point (poller)
def trail_point(u: str, expiry: str = ""):
    """Cheap snapshot for the intraday trail: totals only, no history calls."""
    t = _resolve(u)
    opts = _opts(t)
    today = datetime.date.today()
    exps = sorted({r["expiry"] for r in opts if r["expiry"] >= today})
    if not exps:
        return None
    exp = exps[0]
    if expiry:
        try:
            e = datetime.date.fromisoformat(expiry)
            exp = e if e in exps else exp
        except ValueError:
            pass
    k = kc.get_kite()
    f = _future(t)
    fkey = f"{t['seg']}:{f['tradingsymbol']}" if f else None
    q0 = k.quote([t["spot"]] + ([fkey] if fkey else []))
    spot = (q0.get(t["spot"]) or {}).get("last_price")
    if not spot:
        return None
    rows = [r for r in opts if r["expiry"] == exp]
    strikes = sorted({r["strike"] for r in rows})
    i = strikes.index(min(strikes, key=lambda s: abs(s - spot)))
    keep = set(strikes[max(0, i - BAND[t["kind"]]): i + BAND[t["kind"]] + 1])
    syms = [f"{t['seg']}:{r['tradingsymbol']}" for r in rows if r["strike"] in keep]
    q = {}
    for j in range(0, len(syms), 200):
        q.update(k.quote(syms[j:j + 200]))
    ce = sum((q.get(s) or {}).get("oi") or 0 for s in syms if s.endswith("CE"))
    pe = sum((q.get(s) or {}).get("oi") or 0 for s in syms if s.endswith("PE"))
    oi_trail.record(t["name"], str(exp), {"spot": round(spot, 2), "ce": ce, "pe": pe,
                                          "pcr": round(pe / ce, 2) if ce else None,
                                          "fut": (q0.get(fkey) or {}).get("last_price") if fkey else None})
    return (t["name"], str(exp))


def start_trail():
    oi_trail.start(trail_point)


# ---------------------------------------------------------------- the page
MEAN_FULL = {"LB": "Long build-up", "SB": "Short build-up", "SC": "Short covering", "LU": "Long unwinding"}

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
    fut_row = _future(t)
    fetched = _fill_baseline(sel + ([fut_row] if fut_row else []))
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
    # ---- wall shift: today's biggest walls vs yesterday's (from yesterday's OI)
    def prev_oi(s_, side):
        l = s_.get(side) or {}
        return (l.get("oi") - l["oi_chg"]) if l.get("oi_chg") is not None and l.get("oi") is not None else None
    prev_atm = min((s_["strike"] for s_ in out), key=lambda k: abs(k - prev_spot), default=atm)

    def prev_wall(side):
        c = [(prev_oi(s_, side), s_["strike"]) for s_ in out
             if prev_oi(s_, side) and (s_["strike"] >= prev_atm if side == "CE" else s_["strike"] <= prev_atm)]
        return max(c)[1] if c else None
    shift = {"resistance_now": resistance[0]["strike"] if resistance else None, "resistance_prev": prev_wall("CE"),
             "support_now": support[0]["strike"] if support else None, "support_prev": prev_wall("PE")}
    moves = []
    for side, word in (("resistance", "Resistance"), ("support", "Support")):
        n, p_ = shift[f"{side}_now"], shift[f"{side}_prev"]
        shift[f"{side}_move"] = None if n is None or p_ is None else "up" if n > p_ else "down" if n < p_ else "same"
        if shift[f"{side}_move"] in ("up", "down"):
            moves.append(f"{word} moved {shift[side + '_move']} from {p_:g} to {n:g}")
        elif shift[f"{side}_move"] == "same":
            moves.append(f"{word} unchanged at {n:g}")
    shift["text"] = "; ".join(moves) + "." if moves else "Yesterday's walls are not known yet."

    # ---- most-traded strikes today
    def top_vol(side):
        return [{"strike": s_["strike"], "vol": leg(s_, side, "vol"), "oi_chg": leg(s_, side, "oi_chg"), "buildup": leg(s_, side, "buildup")}
                for s_ in sorted(out, key=lambda s_: -(leg(s_, side, "vol") or 0))[:3] if leg(s_, side, "vol")]
    volume = {"CE": top_vol("CE"), "PE": top_vol("PE")}

    # ---- futures, premium, intraday trail
    fut = _future_view(t, spot, base)
    if fut:
        fut.pop("_row", None)
    premium = _premium_view(t, picture["atm_iv"], vq.get("last_price"))
    trail_pt = {"spot": round(spot, 2), "ce": ce_oi, "pe": pe_oi, "pcr": pcr, "fut": fut and fut["ltp"]}
    oi_trail.record(t["name"], str(exp), trail_pt)
    oi_trail.follow(t["name"], str(exp))
    trail = oi_trail.series(t["name"], str(exp))

    # ---- scorecard: six direction checks
    def row(name, lean, why):
        return {"name": name, "lean": lean, "why": why}
    card = []
    card.append(row("PCR level", None if pcr is None else "bull" if pcr > 1.1 else "bear" if pcr < 0.9 else "neutral",
                    "—" if pcr is None else f"PCR {pcr}: " + ("more puts written (support trusted)" if pcr > 1.1 else "more calls written (resistance trusted)" if pcr < 0.9 else "balanced")))
    if len(trail) >= 2 and trail[0].get("pcr") is not None and trail[-1].get("pcr") is not None:
        d0, d1 = trail[0]["pcr"], trail[-1]["pcr"]
        card.append(row("PCR since morning", "bull" if d1 - d0 >= 0.1 else "bear" if d1 - d0 <= -0.1 else "neutral",
                        f"PCR {d0} at {trail[0]['t']} → {d1} now"))
    else:
        card.append(row("PCR since morning", None, "The day's trail builds from 9:15 — not enough points yet."))
    if ce_add or pe_add or ce_shed or pe_shed:
        clear = abs(pe_net - ce_net) > 0.1 * max(abs(pe_net), abs(ce_net), 1)   # need a clear 10% gap
        card.append(row("Today's OI flow", "neutral" if not clear else "bull" if pe_net > ce_net else "bear",
                        f"Puts net {'+' if pe_net >= 0 else '−'}{_fmt_oi(abs(pe_net))}, calls net {'+' if ce_net >= 0 else '−'}{_fmt_oi(abs(ce_net))}"))
    else:
        card.append(row("Today's OI flow", None, "Yesterday's OI not known yet."))
    if fut and fut.get("buildup"):
        b = fut["buildup"]
        card.append(row("Futures", "bull" if b in ("LB", "SC") else "bear",
                        f"{MEAN_FULL[b]} in futures (price {fut['chg_pct']:+}%, OI {fut['oi_chg_pct']:+}%)"))
    else:
        card.append(row("Futures", "neutral" if fut else None, "No clear futures build-up today." if fut else "Futures not available."))
    sm, rm = shift.get("support_move"), shift.get("resistance_move")
    if sm is None and rm is None:
        card.append(row("Wall shift", None, shift["text"]))
    else:
        ups = (sm == "up") + (rm == "up")
        downs = (sm == "down") + (rm == "down")
        card.append(row("Wall shift", "bull" if ups > downs else "bear" if downs > ups else "neutral", shift["text"]))
    if max_pain:
        gap = (max_pain - spot) / spot * 100
        card.append(row("Price vs max pain", "bull" if gap > 0.3 else "bear" if gap < -0.3 else "neutral",
                        f"Max pain {max_pain:g} is {abs(max_pain - spot):g} pts {'above' if max_pain > spot else 'below'} spot — expiry tends to drift toward it"))
    bulls = sum(r_["lean"] == "bull" for r_ in card)
    bears = sum(r_["lean"] == "bear" for r_ in card)
    counted = sum(r_["lean"] is not None for r_ in card)
    verdict = "Bullish lean" if bulls - bears >= 2 else "Bearish lean" if bears - bulls >= 2 else "Neutral / range"
    scorecard = {"rows": card, "bull": bulls, "bear": bears, "counted": counted,
                 "summary": f"{bulls} bullish · {bears} bearish of {counted} checks"}

    MEAN = MEAN_FULL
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
        "scorecard": scorecard, "futures": fut, "wall_shift": shift, "volume": volume,
        "premium": premium, "trail": trail,
        "oi_change_ready": any(leg(s, side, "oi_chg") is not None for s in out for side in ("CE", "PE")),
        "baseline_fetched_now": fetched,
    }
