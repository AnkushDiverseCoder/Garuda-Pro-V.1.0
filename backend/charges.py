"""
charges.py — Zerodha trading charges for one journal trade (owner, 12 Dec 2026:
"charges worked out automatically"). Approximate, from Zerodha's published
rates; the journal lets the user overwrite the figure.

Per leg, on BUY value and SELL value (premium value for options):
  brokerage  equity delivery 0 · equity intraday & futures 0.03% or ₹20 per
             order, whichever is lower · options flat ₹20 per order
  STT        delivery 0.1% buy+sell · intraday 0.025% sell · futures 0.02% sell
             · options 0.1% of sell premium
  exchange   NSE: equity 0.00297% · futures 0.00173% · options 0.03503% of
             premium; BSE (Sensex / Bankex): equity 0.00375% · options 0.0325%
  SEBI       ₹10 per crore
  GST        18% on brokerage + exchange + SEBI
  stamp      buy side: delivery 0.015% · intraday 0.003% · futures 0.002% ·
             options 0.003%
"""

RATES_NOTE = "Zerodha's published rates (2025); approximate — edit if your contract note differs."


def _leg(inst: str, style: str, buy: float, sell: float, bse: bool) -> dict:
    inst = (inst or "EQ").upper()
    opt = inst in ("CE", "PE")
    fut = inst == "FUT"
    delivery = not (opt or fut) and style != "Intraday"
    orders = (1 if buy else 0) + (1 if sell else 0)
    if opt:
        brok = 20.0 * orders
        stt = sell * 0.001
        exch = (buy + sell) * (0.000325 if bse else 0.0003503)
        stamp = buy * 0.00003
    elif fut:
        brok = sum(min(20.0, v * 0.0003) for v in (buy, sell) if v)
        stt = sell * 0.0002
        exch = (buy + sell) * 0.0000173
        stamp = buy * 0.00002
    elif delivery:
        brok = 0.0
        stt = (buy + sell) * 0.001
        exch = (buy + sell) * (0.0000375 if bse else 0.0000297)
        stamp = buy * 0.00015
    else:
        brok = sum(min(20.0, v * 0.0003) for v in (buy, sell) if v)
        stt = sell * 0.00025
        exch = (buy + sell) * (0.0000375 if bse else 0.0000297)
        stamp = buy * 0.00003
    sebi = (buy + sell) * 10 / 1e7
    gst = (brok + exch + sebi) * 0.18
    return {"brokerage": brok, "stt": stt, "exchange": exch, "sebi": sebi, "gst": gst, "stamp": stamp}


def for_trade(legs: list[dict], style: str = "Intraday", underlying: str = "") -> dict:
    """Charges for the legs (only the sides that have a price are counted:
    an open leg pays its entry side now and the exit side later)."""
    bse = (underlying or "").upper() in ("SENSEX", "BANKEX")
    tot = {"brokerage": 0.0, "stt": 0.0, "exchange": 0.0, "sebi": 0.0, "gst": 0.0, "stamp": 0.0}
    for l in legs or []:
        try:
            qty = float(l.get("qty") or 0)
            entry, exit_ = l.get("entry"), l.get("exit")
            e_val = qty * float(entry) if entry not in (None, "") else 0.0
            x_val = qty * float(exit_) if exit_ not in (None, "") else 0.0
        except (TypeError, ValueError):
            continue
        side = (l.get("side") or "BUY").upper()
        buy, sell = (e_val, x_val) if side == "BUY" else (x_val, e_val)
        sym = (l.get("symbol") or "").upper()
        one = _leg(l.get("instrument"), style, buy, sell, bse or sym.startswith(("SENSEX", "BANKEX")))
        for k in tot:
            tot[k] += one[k]
    tot = {k: round(v, 2) for k, v in tot.items()}
    tot["total"] = round(sum(tot.values()), 2)
    tot["note"] = RATES_NOTE
    return tot
