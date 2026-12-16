"""
trade_excursion.py — "money left on the table" for each journal trade
(owner, 16 Dec 2026: "Start with No. 1").

For a CLOSED INTRADAY trade, read the real 5-minute Zerodha candles of every
leg for the trade's day and work out:

  best    the best P&L the position reached while it was held
          (one leg: the candle highs / lows; many legs: the whole
          position's value at each 5-minute close)
  worst   the worst P&L while it was held (how deep it went against you)
  held    what the trade would have made if it had NOT been closed early:
          from the exit onward, the trade's own stop loss and target are
          watched (one leg; a SL and a target inside the same candle count
          as the SL — the careful answer), else it closes at 3:15 pm
          (the close of the 15:10 candle). Many legs: the 3:15 pm close.
  left    held − what you actually made (gross, before charges).
          Positive = money left on the table; negative = the early exit
          saved money.

Before charges. The Zerodha of the trade's owner is used first, then the
Admin's. Zerodha keeps option prices only while the contract is live, so an
expired contract gives "no-data". Swing / positional / delivery trades are not
measured yet ("skip"). Results are stored on the trade (journal.excursion)
and cleared whenever the trade is edited.
"""

import datetime
import re
import time

import journal
import kite_client as kc
import option_data
from ctx import set_current_user

_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
TIME_EXIT = (15, 15)
_PAUSE = 0.35                     # Kite allows ~3 history calls a second
FINAL = {"ok", "no-data", "skip"}
_BFO = {"SENSEX", "BANKEX", "SENSEX50"}
_MON = {m: i for i, m in enumerate(("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"), 1)}


# ---------------------------------------------------------------- helpers
def _dt(text):
    try:
        d = datetime.datetime.fromisoformat(str(text)[:16])
    except Exception:
        return None
    return d.replace(tzinfo=_IST) if d.tzinfo is None else d.astimezone(_IST)


def _expiry(*texts):
    """A date from '2026-12-22', '15-DEC-2026', '15-DEC-26' or '15 Dec 2026'."""
    for t in texts:
        s = str(t or "").upper()
        m = re.search(r"(20\d\d)-(\d\d)-(\d\d)", s)
        if m:
            return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
        m = re.search(r"(\d{1,2})[-\s]([A-Z]{3})[-\s](\d{2,4})", s)
        if m and m.group(2) in _MON:
            y = int(m.group(3))
            return datetime.date(y + 2000 if y < 100 else y, _MON[m.group(2)], int(m.group(1)))
    return None


def _row(rows, leg, under, day):
    """The Zerodha instrument row for one journal leg, or None."""
    sym = str(leg.get("symbol") or "").strip().upper()
    for r in rows:
        if r.get("tradingsymbol") == sym:
            return r
    inst = str(leg.get("instrument") or "").upper()
    strike = leg.get("strike")
    if strike is None:
        m = re.search(r"(\d{3,6}(?:\.\d+)?)\s*(CE|PE)\b", sym)
        strike = float(m.group(1)) if m else None
    exp = _expiry(leg.get("expiry"), sym)
    cands = [r for r in rows if r.get("name") == under and r.get("instrument_type") == inst
             and (inst == "FUT" or (strike is not None and abs(float(r.get("strike") or 0) - float(strike)) < 0.01))]
    if exp:
        cands = [r for r in cands if str(r.get("expiry"))[:10] == exp.isoformat()]
    else:                                  # no expiry written: the nearest one still live that day
        cands = sorted((r for r in cands if str(r.get("expiry"))[:10] >= day.isoformat()), key=lambda r: str(r.get("expiry")))
    return cands[0] if cands else None


def _candles(k, token, day):
    rows = k.historical_data(token, datetime.datetime.combine(day, datetime.time(9, 15)),
                             datetime.datetime.combine(day, datetime.time(15, 30)), "5minute")
    time.sleep(_PAUSE)
    out = {}
    for c in rows or []:
        d = c["date"]
        d = d.replace(tzinfo=_IST) if d.tzinfo is None else d.astimezone(_IST)
        out[d] = c
    return out


def _floor5(d):
    return d.replace(minute=d.minute - d.minute % 5, second=0, microsecond=0)


def _hm(d):
    return d.astimezone(_IST).strftime("%H:%M")


# ---------------------------------------------------------------- one trade
def measure(t: dict) -> dict:
    """The excursion result for one serialised journal trade."""
    now = datetime.datetime.now(_IST).isoformat(timespec="seconds")
    base = {"checked_at": now}
    if t.get("status") != "Closed":
        return {**base, "status": "skip", "how": "The trade is still open."}
    if t.get("style") != "Intraday":
        return {**base, "status": "skip", "how": "Only intraday trades are measured for now."}
    ein, eout = _dt(t.get("entry_at")), _dt(t.get("exit_at"))
    if not ein or not eout or eout.date() != ein.date() or eout < ein:
        return {**base, "status": "skip", "how": "Entry and exit must be on the same day, with times."}
    day = ein.date()
    end = datetime.datetime.combine(day, datetime.time(*TIME_EXIT), tzinfo=_IST)
    if ein >= end:
        return {**base, "status": "skip", "how": "Entered after 3:15 pm."}
    legs = t.get("legs") or []
    under = str(t.get("underlying") or "").upper()

    k, who = None, None
    for w in dict.fromkeys((t.get("user") or "admin", "admin")):
        set_current_user(w)
        if kc.is_connected(uid=w).get("connected"):
            k, who = kc.get_kite(w), w
            break
    if k is None:
        return {**base, "status": "pending", "how": "Zerodha is not connected — will try again."}
    set_current_user(who)

    series = []
    for l in legs:
        inst = str(l.get("instrument") or "EQ").upper()
        try:
            if inst == "EQ":
                sym = str(l.get("symbol") or under).strip().upper()
                tok = (k.ltp([f"NSE:{sym}"]).get(f"NSE:{sym}") or {}).get("instrument_token")
                name = sym
            else:
                r = _row(option_data._rows("BFO" if under in _BFO else "NFO"), l, under, day)
                if not r:
                    return {**base, "status": "no-data",
                            "how": f"{l.get('symbol') or inst} is not listed any more — the contract has expired, so Zerodha has no prices for it."}
                tok, name = r["instrument_token"], r["tradingsymbol"]
            if not tok:
                return {**base, "status": "no-data", "how": f"Zerodha does not know {l.get('symbol')}."}
            c = _candles(k, tok, day)
        except Exception as e:
            return {**base, "status": "pending", "how": f"Zerodha price history not available ({str(e)[:80]})."}
        if not c:
            return {**base, "status": "no-data", "how": f"Zerodha returned no prices for {name}."}
        series.append({"sign": 1 if l.get("side") == "BUY" else -1, "qty": float(l["qty"]), "entry": float(l["entry"]),
                       "exit": float(l["exit"]), "by": c, "sym": name})

    times = sorted(set.intersection(*[set(s["by"]) for s in series]))
    hold = [ts for ts in times if _floor5(ein) <= ts < max(eout, _floor5(ein) + datetime.timedelta(minutes=5))]
    after = [ts for ts in times if ts >= eout and ts < end]
    if not hold:
        return {**base, "status": "no-data", "how": "No candles inside the trade's time."}
    gross = sum((s["exit"] - s["entry"]) * s["qty"] * s["sign"] for s in series)
    pl = lambda s, px: (px - s["entry"]) * s["qty"] * s["sign"]  # noqa: E731

    if len(series) == 1:
        s = series[0]
        good = (lambda c: c["high"]) if s["sign"] > 0 else (lambda c: c["low"])
        bad = (lambda c: c["low"]) if s["sign"] > 0 else (lambda c: c["high"])
        pick = max if s["sign"] > 0 else min
        bt = pick(hold, key=lambda ts: good(s["by"][ts]))
        wt = (min if s["sign"] > 0 else max)(hold, key=lambda ts: bad(s["by"][ts]))
        best_px, worst_px = good(s["by"][bt]), bad(s["by"][wt])
        best, worst = pl(s, best_px), pl(s, worst_px)
        # if held: watch the trade's own SL / target from the exit onward
        sl, tg = t.get("stop_loss"), t.get("target")
        buy = s["sign"] > 0
        sl_ok = sl is not None and ((sl < s["entry"]) if buy else (sl > s["entry"]))
        tg_ok = tg is not None and ((tg > s["entry"]) if buy else (tg < s["entry"]))
        how, held_px, held_t = "Closed at 3:15 pm", None, None
        for ts in after:
            c = s["by"][ts]
            if sl_ok and ((c["low"] <= sl) if buy else (c["high"] >= sl)):
                how, held_px, held_t = "Stop loss would have hit", sl, ts
                break
            if tg_ok and ((c["high"] >= tg) if buy else (c["low"] <= tg)):
                how, held_px, held_t = "Target would have hit", tg, ts
                break
        if held_px is None:
            if after:
                held_t = after[-1]
                held_px = s["by"][held_t]["close"]
                held_t = held_t + datetime.timedelta(minutes=5)
            else:
                how, held_px, held_t = "Exited at 3:15 pm or later", s["exit"], eout
        held = pl(s, held_px)
        extra = {"best_price": round(best_px, 2), "worst_price": round(worst_px, 2), "held_price": round(held_px, 2),
                 "basis": "5-minute candle highs and lows"}
    else:
        val = lambda ts: sum(pl(s, s["by"][ts]["close"]) for s in series)  # noqa: E731
        bt, wt = max(hold, key=val), min(hold, key=val)
        best, worst = val(bt), val(wt)
        if after:
            held_t = after[-1]
            held, how = val(held_t), "Closed at 3:15 pm"
            held_t = held_t + datetime.timedelta(minutes=5)
        else:
            held_t, held, how = eout, gross, "Exited at 3:15 pm or later"
        extra = {"basis": "whole position at each 5-minute close"}
    best, worst = max(best, gross), min(worst, gross)   # your own fills count too
    return {**base, "status": "ok", "gross": round(gross), "best": round(best), "best_at": _hm(bt),
            "worst": round(min(worst, 0)), "worst_at": _hm(wt), "held": round(held), "held_how": how,
            "held_at": _hm(held_t), "left": round(held - gross), "symbols": [s["sym"] for s in series], **extra}


# ---------------------------------------------------------------- many trades
def run_due(days: int = 7) -> dict:
    """Measure every closed intraday trade from the last `days` days that has
    no final result yet (the evening job and its retries)."""
    done = 0
    try:
        for user, tid in journal.excursion_due(days):
            t = journal.get(user, tid)
            if not t:
                continue
            try:
                res = measure(t)
            except Exception as e:
                res = {"status": "pending", "how": f"Check failed: {str(e)[:120]}"}
            journal.set_excursion(tid, res)
            done += 1
    finally:
        set_current_user(None)
    return {"measured": done}


def measure_one(user: str, tid: int) -> dict | None:
    t = journal.get(user, tid)
    if not t:
        return None
    try:
        res = measure(t)
    except Exception as e:
        res = {"status": "pending", "how": f"Check failed: {str(e)[:120]}"}
    finally:
        set_current_user(None)
    journal.set_excursion(tid, res)
    return journal.get(user, tid)
