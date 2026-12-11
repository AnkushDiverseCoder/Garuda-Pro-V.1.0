"""
option_report.py — turn one intraday option scan into a Pro report layout
(owner, 11 Dec 2026: "the report must look like what a professional reads").

Claude's analysis (option_scan) is left exactly as written. Afterwards a small,
cheap model copies the report's own numbers into ONE fixed form (`card`), so
every report is laid out the same way: decision, probabilities, trade ticket,
filter scorecard, gap, calculations, risk. Nothing is invented: a field the
report does not state is left empty.

`chart` is built by code from the live Zerodha snapshot (no AI): open interest
by strike around ATM, the straddle price and the range it implies.
"""

import json

import config
import ctx
import usage

MODEL = "claude-haiku-5-5"        # cheap copier (about ₹0.1 a report)

_NUM = {"type": ["number", "null"]}
_STR = {"type": ["string", "null"]}
_PAIRS = {"type": "array", "items": {"type": "object", "properties": {
    "label": {"type": "string"}, "value": {"type": "string"}}, "required": ["label", "value"]}}

SCHEMA = {
    "type": "object",
    "properties": {
        "decision": {"type": "string", "description": "Exactly as decided in the report, upper case, e.g. 'PUT BUY', 'CALL SELL', 'LONG STRADDLE', 'NO TRADE'."},
        "headline": {"type": "string", "description": "One plain sentence: what to do and why, using only the report's words and numbers."},
        "probabilities": {"type": "object", "properties": {"call": _NUM, "put": _NUM, "straddle": _NUM},
                          "description": "The three probabilities in % from the probability model step."},
        "edges": {"type": "object", "properties": {"call": _NUM, "put": _NUM, "straddle": _NUM},
                  "description": "The three edge scores (0-100)."},
        "filters": {"type": "array", "description": "The filter engine checks A-F in order.", "items": {
            "type": "object", "properties": {
                "code": {"type": "string"}, "name": {"type": "string"},
                "value": {"type": "string", "description": "The measured value / reason, short."},
                "passed": {"type": "boolean"}},
            "required": ["code", "name", "value", "passed"]}},
        "filters_needed": _NUM,
        "gap": {"type": "object", "properties": {
            "type": _STR, "direction": _STR, "pct": _NUM,
            "continuation_pct": _NUM, "reversal_pct": _NUM, "note": _STR}},
        "calculations": {**_PAIRS, "description": "Step 3 figures: straddle price, required move, IV velocity, theta, OI change, volume, spread, gamma — label and value as printed."},
        "trade": {"type": "object", "description": "The trade summary. Leave fields null for NO TRADE.", "properties": {
            "instrument": _STR, "expiry": _STR,
            "legs": {"type": "array", "items": {"type": "object", "properties": {
                "action": {"type": "string", "enum": ["BUY", "SELL"]},
                "strike": _NUM, "option_type": {"type": ["string", "null"], "enum": ["CE", "PE", None]},
                "symbol": _STR, "entry": _NUM},
                "required": ["action", "strike", "option_type", "symbol", "entry"]}},
            "lot_size": _NUM, "lots": _NUM, "quantity": _NUM,
            "entry_premium": {"type": ["number", "null"], "description": "Premium (or combined / net premium) the stop loss and target are measured on."},
            "stop_loss": {"type": ["number", "null"], "description": "Stop-loss premium (combined / net for multi-leg)."},
            "target": {"type": ["number", "null"], "description": "Target premium (first target if a range)."},
            "stop_loss_text": _STR, "target_text": _STR, "time_exit": _STR, "invalidation": _STR,
            "net_credit": _NUM, "max_profit": _NUM, "max_loss": _NUM, "breakeven": _STR}},
        "risk": {**_PAIRS, "description": "Risk metrics: theta, IV expansion / crush, gap or event risk, invalidation."},
        "reasons": {"type": "array", "items": {"type": "string"},
                    "description": "Up to 5 short bullet reasons for the decision, from the report."},
    },
    "required": ["decision", "headline", "probabilities", "filters", "trade", "risk", "reasons"],
}

_TOOL = {"name": "record_report",
         "description": "Record the numbers of one option scan report in a fixed form.",
         "input_schema": SCHEMA}

_SYSTEM = ("You copy numbers from an options trading report into a fixed form. Use ONLY what the "
           "report says — never calculate, guess or add a value. If the report does not state "
           "something, use null (or leave the list empty). Keep text short and in plain English. "
           "Call the record_report tool exactly once.")


def _client():
    import anthropic
    key = usage.api_key_for(ctx.current_user()) or config.ANTHROPIC_API_KEY
    return anthropic.Anthropic(api_key=key)


def extract(report_md: str) -> dict | None:
    """The report's numbers in the fixed form, or None if that step fails
    (the page then shows the report as written — never blocks a scan)."""
    try:
        msg = _client().messages.create(
            model=MODEL, max_tokens=4000, system=_SYSTEM, tools=[_TOOL],
            tool_choice={"type": "auto"},
            messages=[{"role": "user", "content": "REPORT:\n\n" + report_md}],
        )
    except Exception:
        return None
    try:
        u = msg.usage
        usage.log_scan(MODEL, {k: getattr(u, k, 0) or 0 for k in
                               ("input_tokens", "output_tokens", "cache_read_input_tokens",
                                "cache_creation_input_tokens")}, label="options-report-layout")
    except Exception:
        pass
    for b in msg.content:
        if getattr(b, "type", "") == "tool_use" and b.name == "record_report" and isinstance(b.input, dict):
            return tidy(b.input)
    return None


def _n(v):
    try:
        return float(v) if v is not None and v != "" else None
    except (TypeError, ValueError):
        return None


def tidy(card: dict) -> dict:
    """Make the card safe to show and add the money figures worked out from
    the report's own entry / stop loss / target and quantity."""
    card = json.loads(json.dumps(card, default=str))       # plain data only
    card["decision"] = str(card.get("decision") or "").strip().upper()
    t = card.get("trade") or {}
    card["trade"] = t
    q, e, sl, tg = _n(t.get("quantity")), _n(t.get("entry_premium")), _n(t.get("stop_loss")), _n(t.get("target"))
    if q and e is not None and sl is not None and tg is not None and "NO TRADE" not in card["decision"]:
        selling = "SELL" in card["decision"] or "SHORT" in card["decision"]
        risk = (sl - e) * q if selling else (e - sl) * q
        reward = (e - tg) * q if selling else (tg - e) * q
        if risk > 0 and reward > 0:
            t["risk_inr"] = round(risk)
            t["reward_inr"] = round(reward)
            t["reward_risk"] = round(reward / risk, 2)
    passed = [f for f in card.get("filters") or [] if f.get("passed")]
    card["filters_passed"] = len(passed)
    card["filters_total"] = len(card.get("filters") or [])
    return card


def chart(data: dict) -> dict:
    """Open interest by strike around ATM + the straddle's implied range,
    straight from the Zerodha snapshot."""
    chain = next(iter((data.get("chains") or {}).values()), {}) or {}
    rows = chain.get("strikes") or []
    atm = chain.get("atm_strike")
    strikes = [{"strike": r.get("strike"),
                "ce_oi": (r.get("CE") or {}).get("oi"), "pe_oi": (r.get("PE") or {}).get("oi"),
                "ce_ltp": (r.get("CE") or {}).get("ltp"), "pe_ltp": (r.get("PE") or {}).get("ltp")}
               for r in rows]
    a = next((s for s in strikes if s["strike"] == atm), None)
    straddle = (a["ce_ltp"] or 0) + (a["pe_ltp"] or 0) if a and a["ce_ltp"] and a["pe_ltp"] else None
    spot = data.get("spot")
    ce_tot = sum(s["ce_oi"] or 0 for s in strikes)
    pe_tot = sum(s["pe_oi"] or 0 for s in strikes)
    vix = data.get("india_vix") or {}
    return {
        "spot": spot, "prev_close": data.get("prev_close"), "open": data.get("today_open"),
        "gap_pct": data.get("gap_pct"),
        "change_pct": round((spot - data["prev_close"]) / data["prev_close"] * 100, 2)
        if spot and data.get("prev_close") else None,
        "vix": vix.get("value") if vix else data.get("india_vix_market_backdrop"),
        "vix_prev": vix.get("prev_close") if vix else None,
        "expiry": chain.get("expiry"), "dte": chain.get("dte"), "atm": atm,
        "lot_size": data.get("lot_size"),
        "straddle": round(straddle, 2) if straddle else None,
        "range_low": round(atm - straddle, 2) if straddle and atm else None,
        "range_high": round(atm + straddle, 2) if straddle and atm else None,
        "pcr": round(pe_tot / ce_tot, 2) if ce_tot else None,
        "max_ce_oi": max(strikes, key=lambda s: s["ce_oi"] or 0)["strike"] if strikes else None,
        "max_pe_oi": max(strikes, key=lambda s: s["pe_oi"] or 0)["strike"] if strikes else None,
        "strikes": strikes,
    }
