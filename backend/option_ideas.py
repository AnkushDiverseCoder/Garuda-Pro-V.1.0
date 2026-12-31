"""
option_ideas.py — My Analysis Part 3B (owner, 18 Dec 2026, "Yes, as suggested").

Optional option tools on a stock you hold — never a signal you must follow:
  * strong trend up (higher momentum CONFIRMED, plain Hold) → no idea: ride the move
  * resting / weekly trend mixed                             → covered call
  * an exit fired, momentum below 50, price below your buy   → collar instead of selling
  * results before the expiry                                → protective put (or the collar)
Only for F&O stocks where the person holds at least 1 lot (all their open rows of the stock
together, the lot size of the chosen expiry — NSE revises lots, e.g. ITC 1,725 → 1,975 from Jan-27).

Strikes (plan, 18 Dec 2026): call at the biggest call OI 5–15 % above the price; put at the stop
(the 2nd swing low) but at most 10 % below; zero-cost collar first and a closer put costing up to
1 % of the price. Expiry 20–45 days out. Thin strikes (no bid / ask, wide spread, no OI) skipped.
Step 1 backtest: covered call −0.4 to −0.5 % a month vs holding; collar about the same average and
the worst 5 % of months −18.7 % → −8 to −12 %.

Legs you record (sell call / buy put) get daily guidance: buy back at 80 % of the premium earned or
when buying momentum is back; roll / let go when the call is in the money in the last week; expiry
reminder 2 days before.
"""

import datetime as dt
import threading
import time

import ctx
import kite_client as kc
import market_hours as mh
import stock_options as so

MIN_DTE, MAX_DTE = 20, 45
MAX_SPREAD = 0.10          # bid / ask gap at most 10 % of the mid price
_memo, _lock = {}, threading.Lock()


def _cached(key, ttl, fn):
    with _lock:
        hit = _memo.get(key)
        if hit and time.time() - hit[0] < ttl:
            return hit[1]
    val = fn()
    with _lock:
        _memo[key] = (time.time(), val)
    return val


def _liquid(leg) -> bool:
    if not leg:
        return False
    b, a = leg.get("bid") or 0, leg.get("ask") or 0
    if b <= 0 or a <= 0 or not leg.get("oi"):
        return False
    return (a - b) / ((a + b) / 2) <= MAX_SPREAD


def _expiry(rows, today):
    exps = sorted({r["expiry"] for r in rows if (r["expiry"] - today).days >= MIN_DTE})
    inside = [e for e in exps if (e - today).days <= MAX_DTE]
    return (inside or exps or [None])[0]


def situation(c: dict, row: dict) -> tuple[str, str]:
    """(kind, plain reason). kind: none / call / collar."""
    step, htf, wk = c.get("step"), c.get("htf"), c.get("weekly")
    if step in ("exit_htf", "exit_trend", "exit_stop"):
        return "collar", "An exit rule has fired. If you want to keep the shares (a long-term holding), a collar protects them instead of selling."
    if step == "book5":
        return "none", "The 1:5 target is reached — book the profit; no option needed."
    if htf == "down" or step == "hold_below":
        return "collar", "Momentum is below 50 or the price is below your buy price — a collar limits the fall while you hold. Never average down."
    if step == "hold_resting" or wk == "MIXED" or htf in ("resting", "mixed"):
        return "call", "Momentum is resting (or the weekly trend is mixed) — a covered call earns income while the stock rests."
    return "none", "Strong trend up — no option idea. Ride the move; a covered call would cap it."


def _quote_chain(sym, spot):
    rows = so._stock_options(sym)
    if not rows:
        return None, None, None
    exp = _expiry(rows, dt.date.today())
    if not exp:
        return None, None, None
    ch, lot = so._build_chain(rows, exp, spot, band=25)
    return ch, lot, exp


def idea(login: str, row: dict, held: int, results: str | None) -> dict:
    """The option idea for one stock (live prices from Kite, kept 5 minutes)."""
    sym, c = row["symbol"], row.get("check") or {}
    kind, why = situation(c, row)
    out = {"kind": kind, "why": why, "symbol": sym, "held": held}
    ctx.set_current_user(login)
    try:
        q = kc.get_kite().quote([f"NSE:{sym}"]).get(f"NSE:{sym}") or {}
        spot = q.get("last_price")
    except Exception:
        spot = None
    if not spot:
        return {**out, "error": "Live option prices need a connected Zerodha login."}
    try:
        ch, lot, exp = _cached(f"chain:{sym}", 300, lambda: _quote_chain(sym, spot))
    except Exception:
        return {**out, "error": "Could not read the option chain from Kite just now."}
    if not ch:
        return {**out, "kind": "none", "fno": False, "why": "Not an F&O stock — no options."}
    dte = (exp - dt.date.today()).days
    lots = held // lot if lot else 0
    out.update(fno=True, spot=round(spot, 2), expiry=str(exp), dte=dte, lot=lot, lots=lots, qty=lots * lot)
    res_before = bool(results and dt.date.today().isoformat() <= results <= str(exp))
    out["results"] = results if res_before else None
    if res_before and kind != "collar":
        out["put_for_results"] = True
    if lots < 1:
        out.update(kind="none", why=f"You hold {held:,} shares; 1 lot for {exp:%b} expiry = {lot:,}. "
                                     f"Options need {lot - held % lot:,} more shares.")
        return out
    strikes = ch["strikes"]
    calls = [s for s in strikes if spot * 1.05 <= s["strike"] <= spot * 1.15 and _liquid(s.get("CE"))]
    floor = max(row["stop"], spot * 0.90) if row.get("stop") else spot * 0.90
    puts = [s for s in strikes if spot * 0.90 <= s["strike"] < spot and _liquid(s.get("PE"))]
    call = max(calls, key=lambda s: (s["CE"]["oi"], -s["strike"]), default=None)
    put_at_stop = max((s for s in puts if s["strike"] <= floor), key=lambda s: s["strike"], default=None) or \
        min(puts, key=lambda s: s["strike"], default=None)
    leg = lambda s, t, side: {"type": t, "side": side, "strike": s["strike"],
                              "price": s[t]["bid"] if side == "sell" else s[t]["ask"], "oi": s[t]["oi"]}
    qty = out["qty"]
    # always priced for the "What to do now" table, even when no idea is suggested today
    out["protect"] = leg(put_at_stop, "PE", "buy") if put_at_stop else None
    out["income"] = leg(call, "CE", "sell") if call else None
    ideas = []
    if kind == "call" and call:
        L = leg(call, "CE", "sell")
        ideas.append({"name": "Covered call", "legs": [L], "net": L["price"],
                      "lines": [f"Income ₹{L['price'] * qty:,.0f} now ({L['price'] / spot * 100:.1f}% of the price).",
                                f"If the price ends above {L['strike']:g}, the shares go at {L['strike']:g} "
                                f"(+₹{(L['strike'] - spot) * qty:,.0f} from today plus the income).",
                                "The fall is not protected — your stop still applies."]})
    if kind == "collar" and call and puts:
        C = leg(call, "CE", "sell")
        zero = max((s for s in puts if s["PE"]["ask"] <= C["price"]), key=lambda s: s["strike"], default=None)
        close_ = max((s for s in puts if s["PE"]["ask"] - C["price"] <= spot * 0.01), key=lambda s: s["strike"], default=None)
        for nm, p in (("Zero-cost collar", zero), ("Collar with a closer put (costs up to 1%)", close_)):
            if not p or any(i["legs"][1]["strike"] == p["strike"] for i in ideas):
                continue
            P = leg(p, "PE", "buy")
            net = C["price"] - P["price"]
            ideas.append({"name": nm, "legs": [C, P], "net": round(net, 2),
                          "lines": [f"{'Income' if net >= 0 else 'Cost'} ₹{abs(net) * qty:,.0f} now.",
                                    f"Worst case at expiry: −₹{max(0.0, (spot - P['strike']) * qty - net * qty):,.0f} "
                                    f"(the price below {P['strike']:g} is protected).",
                                    f"Best case: +₹{((C['strike'] - spot) + net) * qty:,.0f} (shares go at {C['strike']:g})."]})
    if (out.get("put_for_results") or kind == "collar") and put_at_stop:
        P = leg(put_at_stop, "PE", "buy")
        ideas.append({"name": "Protective put" + (" for the results" if out.get("put_for_results") else ""), "legs": [P], "net": -P["price"],
                      "lines": [f"Cost ₹{P['price'] * qty:,.0f} ({P['price'] / spot * 100:.1f}% of the price).",
                                f"Below {P['strike']:g} the fall is covered till {exp:%d %b}; the upside stays open."]})
    if kind != "none" and not ideas:
        out["note"] = "No strike passed the checks (5–15% above for the call, up to 10% below for the put, enough open interest, a tight bid / ask)."
    out["ideas"] = ideas
    out["as_of"] = mh.stamp("%d %b %H:%M")
    return out


# ---------------------------------------------------------------- recorded legs
def leg_marks(login: str, legs: list) -> dict:
    """{leg id: live option price} for open legs."""
    open_ = [l for l in legs if not l.get("closed")]
    if not open_:
        return {}
    ctx.set_current_user(login)
    try:
        rows = {(r["name"], r["expiry"], float(r["strike"]), r["instrument_type"]): r["tradingsymbol"]
                for r in so._nfo_rows() if r.get("instrument_type") in ("CE", "PE")}
        syms = {}
        for l in open_:
            ts = rows.get((l["symbol"], dt.date.fromisoformat(l["expiry"]), float(l["strike"]), l["type"]))
            if ts:
                syms[l["id"]] = f"NFO:{ts}"
        q = kc.get_kite().quote(list(syms.values())) if syms else {}
        return {lid: (q.get(s) or {}).get("last_price") for lid, s in syms.items()}
    except Exception:
        return {}


def guidance(leg: dict, mark, c: dict, spot) -> list:
    """Plain next steps for one open leg."""
    out = []
    dte = (dt.date.fromisoformat(leg["expiry"]) - mh.today_ist()).days
    if leg["side"] == "sell" and leg["type"] == "CE":
        if mark is not None and mark <= leg["price"] * 0.2:
            out.append(("buy_back", f"Buy back the call: {100 - mark / leg['price'] * 100:.0f}% of the premium is earned."))
        if c.get("htf") == "confirmed" and (c.get("step") == "hold" or c.get("fresh_entry")):
            out.append(("buy_back", "Buying momentum is back — buy back the call so the stock can run."))
        if spot and spot > leg["strike"] and dte <= 7:
            out.append(("roll", f"The call is in the money in the last week: roll up and out to a later month, or let the shares go at {leg['strike']:g}."))
    if leg["side"] == "buy" and leg["type"] == "PE" and spot and spot < leg["strike"]:
        out.append(("info", f"The put is protecting you: the price is below {leg['strike']:g}."))
    if 0 <= dte <= 2:
        out.append(("expiry", f"Expires on {leg['expiry']} ({'today' if dte == 0 else f'in {dte} day' + ('s' if dte > 1 else '')})."))
    if dte < 0:
        out.append(("expiry", "Expired — mark it closed (price 0 if it expired worthless)."))
    return [{"kind": k, "text": t} for k, t in out]


def leg_pnl(leg: dict, mark=None):
    """₹ result of a leg: closed = booked, open = at the live price (None if unknown)."""
    qty = leg["lots"] * leg["lot"]
    px = (leg.get("closed") or {}).get("price", mark)
    if px is None:
        return None
    return round(((leg["price"] - px) if leg["side"] == "sell" else (px - leg["price"])) * qty, 2)
