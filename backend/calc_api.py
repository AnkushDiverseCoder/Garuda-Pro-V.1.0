"""calc_api.py — Calculator (owner approved 12 Dec 2026).

    GET    /api/calc/plans               -> my saved Smart Invest / Smart Trading plans
    POST   /api/calc/plans               -> save (or update) one, by name
    DELETE /api/calc/plans/{id}          -> delete one
    GET    /api/calc/lot?symbol=         -> F&O lot size of a stock or index
    GET    /api/calc/prev-day?symbol=    -> the last completed day's open/high/low/close (pivots)
    POST   /api/calc/margin              -> Zerodha's margin for a basket of legs

The maths of every calculator lives in the browser (lib/calc/*.js); the server
only keeps named plans and fetches the few real numbers that need Zerodha.
Plans store what the person TYPED, never the answer (see calc_plans.py).
"""

import datetime

from fastapi import APIRouter, Body, Request

import calc_plans
import kite_client as kite
import option_data

router = APIRouter()

_INDEX = {"NIFTY": "NIFTY 50", "BANKNIFTY": "NIFTY BANK", "FINNIFTY": "NIFTY FIN SERVICE",
          "MIDCPNIFTY": "NIFTY MID SELECT", "SENSEX": "SENSEX"}


def _uid(request: Request) -> str:
    return (getattr(request.state, "user", None) or {}).get("id", "unknown")


def _need_kite():
    if not kite.is_connected().get("connected"):
        return {"error": "Connect Zerodha Kite in Settings to fill this in automatically."}
    return None


# ---------------------------------------------------------------- plans
@router.get("/api/calc/plans")
def plans_list(request: Request):
    return {"plans": calc_plans.list_plans(_uid(request))}


@router.post("/api/calc/plans")
def plans_save(request: Request, payload: dict = Body(...)):
    return calc_plans.save_plan(_uid(request), payload.get("name"), payload.get("kind") or "smart",
                                payload.get("inputs") or {}, payload.get("summary"), payload.get("plan_id"))


@router.delete("/api/calc/plans/{plan_id}")
def plans_delete(request: Request, plan_id: str):
    return calc_plans.delete_plan(_uid(request), plan_id)


# ---------------------------------------------------------------- Zerodha numbers
@router.get("/api/calc/lot")
def lot_size(symbol: str):
    """The lot of the nearest-expiry future (same lot as its options)."""
    err = _need_kite()
    if err:
        return err
    name = (symbol or "").upper().strip()
    seg = "BFO" if name in ("SENSEX", "BANKEX") else "NFO"
    try:
        rows = [r for r in option_data._rows(seg) if r.get("name") == name and r.get("lot_size")]
    except Exception as e:
        return {"error": f"Could not read the instrument list: {e}"}
    if not rows:
        return {"error": f"{name} is not traded in F&O."}
    rows.sort(key=lambda r: (r.get("expiry") or datetime.date.max))
    return {"symbol": name, "lot_size": int(rows[0]["lot_size"])}


@router.get("/api/calc/prev-day")
def prev_day(symbol: str):
    """Last COMPLETED trading day's candle — today's half-made candle is skipped."""
    err = _need_kite()
    if err:
        return err
    name = (symbol or "").upper().strip()
    tok = kite.get_token(_INDEX.get(name, name))
    if not tok:
        return {"error": f"Unknown symbol: {name}"}
    to = datetime.date.today()
    try:
        candles = kite.get_kite().historical_data(tok, to - datetime.timedelta(days=12), to, "day")
    except Exception as e:
        return {"error": f"Daily data unavailable: {e}"}
    done = [c for c in candles or [] if c["date"].date() < to] if candles else []
    if not done:
        return {"error": "No completed day found."}
    c = done[-1]
    return {"symbol": name, "date": c["date"].date().isoformat(),
            "open": c["open"], "high": c["high"], "low": c["low"], "close": c["close"],
            "ltp": candles[-1]["close"] if candles[-1]["date"].date() == to else None}


@router.post("/api/calc/margin")
def margin(payload: dict = Body(...)):
    """legs: [{symbol (trading symbol), exchange, side BUY/SELL, qty, product, price?}].
    Returns Zerodha's own basket margin (it gives the hedge benefit)."""
    err = _need_kite()
    if err:
        return err
    orders = []
    for l in payload.get("legs") or []:
        try:
            qty = int(float(l.get("qty") or 0))
        except (TypeError, ValueError):
            qty = 0
        if not l.get("symbol") or qty <= 0:
            continue
        orders.append({"exchange": l.get("exchange") or "NFO", "tradingsymbol": l["symbol"],
                       "transaction_type": "SELL" if str(l.get("side")).upper() == "SELL" else "BUY",
                       "variety": "regular", "product": l.get("product") or "NRML",
                       "order_type": "MARKET", "quantity": qty, "price": 0, "trigger_price": 0})
    if not orders:
        return {"error": "Add at least one leg with a contract and quantity."}
    try:
        m = kite.get_kite().basket_order_margins(orders, consider_positions=False, mode="compact")
    except Exception as e:
        return {"error": f"Zerodha could not work out the margin: {e}"}
    init = (m or {}).get("initial") or {}
    final = (m or {}).get("final") or {}
    return {"legs": len(orders), "total": round(final.get("total") or 0, 2),
            "without_hedge": round(init.get("total") or 0, 2),
            "hedge_benefit": round((init.get("total") or 0) - (final.get("total") or 0), 2)}
