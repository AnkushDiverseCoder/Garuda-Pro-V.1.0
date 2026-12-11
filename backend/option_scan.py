"""
option_scan.py — the ONE intraday option scan (owner, 11 Dec 2026).

Scanner has two kinds — Options Buying and Options Selling — each on four tabs
(NIFTY 50, BANKNIFTY, SENSEX, one F&O stock). Every tab runs the same logic:

  live Zerodha snapshot (option_data)  →  prompt  →  Claude  →  report

Prompts (backend/prompts/):
  intraday_option_buying.txt   the owner's "Nifty50 Intraday Option Buying"
                               prompt from Garuda Investment, word for word
  intraday_option_selling.txt  its mirror for selling, always hedged
                               (bear call / bull put spread, iron fly)

Only the name changes between tabs: "Fetch NIFTY spot price" becomes the
chosen index or stock, and for a stock "index options trader" becomes
"stock options trader". Nothing else in a prompt is touched. Never places an
order — read-only Kite data in, a written report out.
"""

import json
import re
import threading
from pathlib import Path

import config
import ctx
import usage
import option_data
import option_report
import market_hours as mh

MODEL = "claude-opus-4-8"          # same model as the old app (owner, 11 Dec)
_PROMPTS = Path(__file__).with_name("prompts")
SIDES = {"buying": "intraday_option_buying.txt", "selling": "intraday_option_selling.txt"}
TITLES = {"buying": "Options Buying (Intraday)", "selling": "Options Selling (Intraday)"}

_running: dict = {}                 # (side, instrument) -> who is running it (team-wide)
_run_lock = threading.Lock()
_clients: dict = {}


def prompt_for(side: str, name: str, kind: str) -> str:
    """The side's prompt with only the instrument name swapped in."""
    text = (_PROMPTS / SIDES[side]).read_text(encoding="utf-8")
    if name != "NIFTY":
        text = text.replace("Fetch NIFTY spot price", f"Fetch {name} spot price")
    if kind == "stock":
        text = text.replace("intraday index options trader", "intraday stock options trader")
    return text


def _client():
    import anthropic
    key = usage.api_key_for(ctx.current_user()) or config.ANTHROPIC_API_KEY
    if not key:
        raise RuntimeError("No Claude key is set — add your own in Settings → AI, or ask the Admin.")
    if key not in _clients:
        _clients[key] = anthropic.Anthropic(api_key=key)
    return _clients[key]


def _ask_claude(prompt: str, data: dict) -> dict:
    """Same user message as the old app's ai_scan.run_scan. Returns {text, usage}."""
    user_content = (
        "Below is the LIVE market data fetched from Zerodha (Kite) moments ago. "
        "Treat this as your fetched live data — it fully satisfies the 'live data fetch' "
        "requirement in your instructions, so DO NOT output 'LIVE DATA NOT AVAILABLE'. "
        "Use ONLY the numbers below; do not invent or assume any values. Work through "
        "every step of your instructions and present a clear, well-structured report in "
        "Markdown (use headings, bold, and tables where helpful).\n\n"
        "```json\n" + json.dumps(data, default=str, indent=2) + "\n```"
    )
    with _client().messages.stream(
        model=MODEL, max_tokens=16000, thinking={"type": "adaptive"},
        system=prompt, messages=[{"role": "user", "content": user_content}],
    ) as stream:
        msg = stream.get_final_message()
    text = "\n".join(b.text for b in msg.content if b.type == "text" and b.text).strip()
    u = msg.usage
    return {"text": text or "The AI returned no text. Please try the scan again.",
            "usage": {k: getattr(u, k, 0) or 0 for k in
                      ("input_tokens", "output_tokens", "cache_read_input_tokens",
                       "cache_creation_input_tokens")}}


# ---- reading the decision out of the report (for the card on top) ----
_DECISIONS = {
    "buying": ["CALL BUY", "PUT BUY", "LONG STRADDLE", "NO TRADE"],
    "selling": ["CALL SELL", "PUT SELL", "SHORT STRADDLE", "NO TRADE"],
}
_PROB_KEYS = {
    "buying": [("call", r"call\s+buy"), ("put", r"put\s+buy"), ("straddle", r"long\s+straddle")],
    "selling": [("call", r"call\s+sell"), ("put", r"put\s+sell"), ("straddle", r"short\s+straddle")],
}


def read_decision(side: str, text: str) -> dict:
    """Best effort: the three probabilities and the chosen trade. Anything not
    found is left out — the full report is always shown below the card."""
    out = {"probs": {}, "decision": None, "best": None}
    for key, pat in _PROB_KEYS[side]:
        m = re.search(pat + r"[^:\n|%]{0,40}[:|]\s*\**\s*(\d{1,3}(?:\.\d+)?)\s*%", text, re.I)
        if m:
            out["probs"][key] = float(m.group(1))
            line_end = text.find("\n", m.end())
            if "✅" in text[m.start(): line_end if line_end > 0 else None]:
                out["best"] = key
    sec = re.search(r"trade\s+decision", text, re.I)
    tail = text[sec.end():] if sec else text
    found = [(tail.upper().find(d), d) for d in _DECISIONS[side] if d in tail.upper()]
    if found:
        out["decision"] = min(found)[1]
    if out["best"] is None and out["probs"]:
        out["best"] = max(out["probs"], key=out["probs"].get)
    return out


def run(side: str, target: str, symbol: str = "") -> dict:
    """One scan for the current user. Returns the payload or {"error": …}."""
    side = (side or "").lower()
    if side not in SIDES:
        return {"error": "Unknown scan."}
    try:
        t = option_data.resolve(target, symbol)
    except ValueError as e:
        return {"error": str(e)}
    import kite_client as kite
    if not kite.is_connected().get("connected"):
        return {"error": "Not connected to Zerodha Kite — open Settings and connect first."}
    uid = ctx.current_user()
    ok, why = usage.can_spend(uid)
    if not ok:
        return {"error": why}

    job = (side, t["name"])
    with _run_lock:
        if job in _running:
            who = _running[job]
            try:
                import auth
                nm = next((u.get("name") or u["id"] for u in auth.list_users() if u["id"] == who), who)
            except Exception:
                nm = who
            return {"error": f"{'You are' if who == uid else nm + ' is'} already running this scan — "
                             "the report will appear here for everyone when it is ready."}
        _running[job] = uid
    try:
        try:
            data = option_data.snapshot(target, symbol)
        except Exception as e:
            return {"error": f"Could not fetch live {t['label']} option data: {e}"}
        try:
            res = _ask_claude(prompt_for(side, t["name"], t["kind"]), data)
        except Exception as e:
            return {"error": f"AI scan failed: {e}"}
        try:
            cost = usage.log_scan(MODEL, res["usage"], label=f"options-{side}-{t['name'].lower()}")
        except Exception:
            cost = None
        card = option_report.extract(res["text"])
        dec = read_decision(side, res["text"])
        if card:      # the regex read-out wins only where the copier left a gap
            card.setdefault("probabilities", {})
            for k, v in dec["probs"].items():
                if card["probabilities"].get(k) is None:
                    card["probabilities"][k] = v
            if not card.get("decision") and dec["decision"]:
                card["decision"] = dec["decision"]
        return {
            "side": side, "target": (target or "").upper(), "name": t["name"], "label": t["label"],
            "kind": t["kind"], "run_by": uid, "run_at": mh.stamp(),
            "card": card, "chart": option_report.chart(data),
            "title": f"{TITLES[side]} — {t['label']}",
            "report": res["text"], **dec,
            "as_of": data.get("as_of_ist"), "spot": data.get("spot"),
            "lot_size": data.get("lot_size"), "expiry": next(iter(data.get("chains") or {}), None),
            "cost_usd": cost, "model": MODEL,
        }
    finally:
        with _run_lock:
            _running.pop(job, None)


# ---- the team's latest report per tab (owner, 11 Dec 2026) ----
# A report stays on its tab for EVERYONE until the next scan of that tab —
# across days too. One file, replaced tab by tab.
_LATEST = Path(config.data_path("option_latest.json"))
_latest_lock = threading.Lock()


def tab_key(side: str, target: str) -> str:
    return f"{(side or '').lower()}:{(target or '').upper()}"


def save_latest(payload: dict) -> None:
    with _latest_lock:
        try:
            d = json.loads(_LATEST.read_text(encoding="utf-8")) if _LATEST.exists() else {}
        except Exception:
            d = {}
        d[tab_key(payload.get("side"), payload.get("target"))] = payload
        tmp = _LATEST.with_suffix(".tmp")
        tmp.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
        tmp.replace(_LATEST)


def latest(side: str, target: str) -> dict | None:
    try:
        return json.loads(_LATEST.read_text(encoding="utf-8")).get(tab_key(side, target))
    except Exception:
        return None


def running(side: str, name: str) -> str:
    """Who is running this tab's scan right now ('' = nobody)."""
    return _running.get(((side or "").lower(), (name or "").upper()), "")
