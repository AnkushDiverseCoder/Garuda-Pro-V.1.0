"""
usage.py — API cost meter for the Claude (Anthropic) key.
Logs every AI scan's token usage + cost, and reports Today / This Month / Balance
in rupees (like the Vega Terminal meter). Balance = recharge you set − total spend.
Stored in plain files next to the backend so it survives restarts.
"""

import json
import datetime
from pathlib import Path

import config
import secure_store as ss
import ctx
import market_hours as mh

_LOG = Path(config.data_path("api_usage.jsonl"))
_WALLET = Path(config.data_path("api_wallet.json"))
_AI = Path(config.data_path("ai_users.json"))

USD_INR = 88.0  # approximate FX for the ₹ display (Anthropic bills in USD)

# Anthropic per-1M-token pricing (USD).
PRICING = {
    "claude-opus-4-8": {"in": 5.0, "out": 25.0, "cache_read": 0.5, "cache_write": 6.25},
    "claude-sonnet-5": {"in": 3.0, "out": 15.0, "cache_read": 0.3, "cache_write": 3.75},
    "claude-haiku-4-5": {"in": 1.0, "out": 5.0, "cache_read": 0.1, "cache_write": 1.25},
    "claude-haiku-5-5": {"in": 0.10, "out": 0.50, "cache_read": 0.01, "cache_write": 0.125},
}


def _cost_usd(model: str, u: dict) -> float:
    p = PRICING.get(model, PRICING["claude-opus-4-8"])
    c = (
        u.get("input_tokens", 0) * p["in"]
        + u.get("output_tokens", 0) * p["out"]
        + u.get("cache_read_input_tokens", 0) * p["cache_read"]
        + u.get("cache_creation_input_tokens", 0) * p["cache_write"]
    ) / 1_000_000.0
    return round(c, 6)


# ---------- per-user AI settings + prepaid wallet ----------
# Garuda Pro: the Claude key is encrypted on disk (same as the Zerodha secret),
# kept in the /data volume, written all-or-nothing, and protected so a file that
# can't be read at some moment is never mistaken for "no keys" and overwritten.
_AI_STORE = ss.SecureRows(_AI, ("api_key",))


def _ai_all() -> dict:
    return _AI_STORE.read()


def _ai_save(d: dict) -> None:
    _AI_STORE.write(d)


def _locked(fn):
    """Run a whole read-change-save under the store's lock (no lost updates)."""
    def wrap(*a, **k):
        with _AI_STORE.lock:
            return fn(*a, **k)
    wrap.__name__, wrap.__doc__ = fn.__name__, fn.__doc__
    return wrap


@_locked
def _ai_row(uid: str) -> dict:
    """This user's AI record, seeding the admin from the old single wallet once."""
    d = _ai_all()
    row = d.get(uid)
    if row is None:
        row = {"mode": "prepaid", "api_key": "", "balance_inr": 0.0,
               "spent_inr": 0.0, "credits": []}
        if uid == "admin":   # migrate the original wallet so nothing is lost
            try:
                old_credit = float(_wallet().get("credit_inr", 0.0))
                old_spent = sum(r.get("cost_usd", 0.0) for r in _read_log()) * USD_INR
                row["balance_inr"] = round(old_credit - old_spent, 2)
                row["spent_inr"] = round(old_spent, 2)
            except Exception:
                pass
        d[uid] = row
        _ai_save(d)
    return row


def get_ai_settings(uid: str) -> dict:
    r = _ai_row(uid)
    return {"mode": r.get("mode", "prepaid"), "has_key": bool(r.get("api_key")),
            "key_hint": r.get("key_hint", "") if r.get("api_key") else "",
            "key_saved_at": r.get("key_saved_at", "") if r.get("api_key") else "",
            "key_locked": bool(r.get("_locked_api_key")),
            "balance_inr": round(float(r.get("balance_inr", 0.0)), 2),
            "spent_inr": round(float(r.get("spent_inr", 0.0)), 2)}


@_locked
def set_ai_settings(uid: str, mode: str, api_key: str = "") -> dict:
    d = _ai_all()
    r = d.get(uid) or _ai_row(uid)
    d = _ai_all()
    r = d.get(uid, r)
    r["mode"] = "own" if mode == "own" else "prepaid"
    if r["mode"] == "own" and api_key:
        k = api_key.strip()
        r["api_key"] = k
        r.pop("_locked_api_key", None)
        r["key_hint"] = "…" + k[-4:]          # last 4 only, to recognise it
        r["key_saved_at"] = mh.now_ist().isoformat(timespec="minutes")
    d[uid] = r
    _ai_save(d)
    return get_ai_settings(uid)


def api_key_for(uid: str) -> str:
    """The Anthropic key this user's scans should bill to."""
    r = _ai_row(uid)
    if r.get("mode") == "own" and r.get("api_key"):
        return r["api_key"]
    return config.ANTHROPIC_API_KEY


def can_spend(uid: str):
    """(ok, message) — checked before every AI call."""
    r = _ai_row(uid)
    if r.get("mode") == "own":
        # own-key users bill Anthropic directly — never blocked by the in-app estimate
        if not r.get("api_key"):
            return False, "Add your own Anthropic API key in Settings → AI."
        return True, ""
    if not config.ANTHROPIC_API_KEY:
        return False, "The company Claude key is not set on the server — ask the Admin."
    # Garuda Pro: the whole team shares ONE prepaid balance (owner, 11 Dec 2026)
    if team_wallet()["balance_inr"] <= 0:
        return False, "AI balance finished — please ask the Admin to recharge."
    why = limit_block(uid)
    if why:
        return False, why
    return True, ""


@_locked
def credit(uid: str, amount_inr: float, mode: str = "add", note: str = "") -> dict:
    """Admin adds (or sets) a user's prepaid balance."""
    d = _ai_all()
    r = d.get(uid) or _ai_row(uid)
    d = _ai_all()
    r = d.get(uid, r)
    cur = float(r.get("balance_inr", 0.0))
    r["balance_inr"] = round(float(amount_inr) if mode == "set" else cur + float(amount_inr), 2)
    r.setdefault("credits", []).append({
        "ts": mh.now_ist().isoformat(timespec="seconds"),
        "amount_inr": round(float(amount_inr), 2), "mode": mode, "note": note})
    d[uid] = r
    _ai_save(d)
    return get_ai_settings(uid)


def admin_overview(user_ids: list[str]) -> list[dict]:
    out = []
    for uid in user_ids:
        s = get_ai_settings(uid)
        rows = [r for r in _read_log() if (r.get("user") or "admin") == uid]
        today = mh.today_ist()
        spent_today = sum(r.get("cost_usd", 0.0) for r in rows
                          if str(r.get("ts", ""))[:10] == today.isoformat()) * USD_INR
        out.append({"id": uid, **s, "scans": len(rows),
                    "spent_today_inr": round(spent_today, 2)})
    return out


def log_scan(model: str, usage: dict, label: str = "", user: str | None = None) -> float:
    """Record one scan (attributed to the user) and bill it. Returns USD cost."""
    uid = user or ctx.current_user()
    cost = _cost_usd(model, usage)
    row = {
        "ts": mh.now_ist().isoformat(timespec="seconds"),
        "user": uid, "model": model, "label": label, "usage": usage, "cost_usd": cost,
        # who pays: the team's shared prepaid balance, or the user's own key
        "billed": "own" if _ai_row(uid).get("mode") == "own" else "team",
    }
    with _LOG.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row) + "\n")
    # Deduct from the tracked balance in EVERY mode so the ₹ figure counts down
    # as a real running estimate. (own-key never BLOCKS — that's handled in can_spend.)
    try:
        with _AI_STORE.lock:
            _ai_row(uid)                      # ensure the row exists
            d = _ai_all()
            r = d.get(uid, {"mode": "prepaid", "balance_inr": 0.0, "spent_inr": 0.0})
            inr = cost * USD_INR
            r["balance_inr"] = round(float(r.get("balance_inr", 0.0)) - inr, 2)
            r["spent_inr"] = round(float(r.get("spent_inr", 0.0)) + inr, 2)
            d[uid] = r
            _ai_save(d)
    except Exception:
        pass
    return cost


def _read_log() -> list[dict]:
    if not _LOG.exists():
        return []
    out = []
    for line in _LOG.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                out.append(json.loads(line))
            except Exception:
                pass
    return out


def _wallet() -> dict:
    if _WALLET.exists():
        try:
            return json.loads(_WALLET.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"credit_inr": 0.0, "history": []}


def recharge(amount_inr: float, mode: str = "add") -> dict:
    """Top up MY own prepaid balance (₹). Returns the summary."""
    uid = ctx.current_user()
    credit(uid, amount_inr, mode, note="self recharge")
    return summary(uid)


def summary(uid: str | None = None) -> dict:
    """This user's own spend + prepaid balance (drives the sidebar meter)."""
    uid = uid or ctx.current_user()
    ai = _ai_row(uid)
    rows = [r for r in _read_log() if (r.get("user") or "admin") == uid]
    today = mh.today_ist()
    ym = (today.year, today.month)

    today_usd = month_usd = all_usd = 0.0
    today_n = month_n = 0
    for r in rows:
        c = r.get("cost_usd", 0.0)
        all_usd += c
        try:
            d = datetime.datetime.fromisoformat(r["ts"]).date()
        except Exception:
            continue
        if (d.year, d.month) == ym:
            month_usd += c
            month_n += 1
        if d == today:
            today_usd += c
            today_n += 1

    def money(usd):
        return {"usd": round(usd, 4), "inr": round(usd * USD_INR, 2)}

    own_key = ai.get("mode") == "own"
    balance_inr = round(float(ai.get("balance_inr", 0.0)), 2)
    spent_inr = round(float(ai.get("spent_inr", 0.0)), 2)
    credit_inr = round(balance_inr + spent_inr, 2)   # total ever credited
    # fraction of credit remaining (0..1) — drives the gauge needle
    frac = max(0.0, min(1.0, (balance_inr / credit_inr))) if credit_inr > 0 else 0.0

    return {
        "today": money(today_usd),
        "month": money(month_usd),
        "all_time": money(all_usd),
        "recharge": {"inr": credit_inr, "usd": round(credit_inr / USD_INR, 4)},
        "balance": {"inr": balance_inr, "usd": round(balance_inr / USD_INR, 4)},
        "balance_frac": round(frac, 4),
        "scans_today": today_n,
        "scans_month": month_n,
        "usd_inr": USD_INR,
        "month_label": today.strftime("%B %Y"),
        "user": uid,
        "ai_mode": "own" if own_key else "prepaid",
    }


# ======================================================================
#  Garuda Pro — ONE shared team balance (owner's decision, 11 Dec 2026)
# ----------------------------------------------------------------------
#  Anthropic does not let other websites read the account balance, so the
#  team keeps a prepaid wallet like the old app's single wallet: the Admin
#  types each recharge once, every AI scan's cost is counted from the log,
#  and a warning shows when the balance falls below `low_alert_inr`.
#  Stored in api_wallet.json (the old single-wallet file, same keys kept).
# ======================================================================
LOW_ALERT_DEFAULT = 300.0


def _wallet_save(w: dict) -> None:
    try:
        ss.write_text_atomic(_WALLET, json.dumps(w, indent=1))
    except Exception:
        pass


def _team_spent_usd() -> float:
    """Every scan billed to the team balance (old rows have no 'billed' → team)."""
    return sum(r.get("cost_usd", 0.0) for r in _read_log() if r.get("billed", "team") == "team")


def team_wallet() -> dict:
    w = _wallet()
    credit_inr = round(float(w.get("credit_inr", 0.0)), 2)
    spent_inr = round(_team_spent_usd() * USD_INR, 2)
    balance = round(credit_inr - spent_inr, 2)
    low = round(float(w.get("low_alert_inr", LOW_ALERT_DEFAULT)), 2)
    today = mh.today_ist()
    rows = [r for r in _read_log() if r.get("billed", "team") == "team"]
    month = [r for r in rows if str(r.get("ts", ""))[:7] == today.isoformat()[:7]]
    return {
        "credit_inr": credit_inr, "spent_inr": spent_inr, "balance_inr": balance,
        "low_alert_inr": low, "is_low": balance < low,
        "month_spent_inr": round(sum(r.get("cost_usd", 0.0) for r in month) * USD_INR, 2),
        "month_scans": len(month), "month_label": today.strftime("%B %Y"),
        "history": list(w.get("history", []))[-10:][::-1],
        "has_company_key": bool(config.ANTHROPIC_API_KEY),
    }


def team_recharge(amount_inr: float, note: str = "") -> dict:
    """Admin records a recharge done on Anthropic (adds to the team balance)."""
    w = _wallet()
    amt = round(float(amount_inr), 2)
    w["credit_inr"] = round(float(w.get("credit_inr", 0.0)) + amt, 2)
    w.setdefault("history", []).append({
        "ts": mh.now_ist().isoformat(timespec="seconds"), "amount_inr": amt,
        "by": ctx.current_user(), "note": (note or "").strip()[:120]})
    _wallet_save(w)
    return team_wallet()


def set_low_alert(amount_inr: float) -> dict:
    w = _wallet()
    w["low_alert_inr"] = max(0.0, round(float(amount_inr), 2))
    _wallet_save(w)
    return team_wallet()


# ======================================================================
#  Personal AI wallets (owner, 14 Dec 2026): each member sees ONLY their own
#  balance, never the company's.
#    own key      → the member records their own recharges on Anthropic;
#                   their scans count down from it (never blocked — they pay
#                   Anthropic directly).
#    company key  → the Admin may give the member a limit (₹). Once given,
#                   their scans stop when it is used up. No limit given = they
#                   use the company balance as before, without seeing it.
#  Spend counts only from the first recharge/limit ("since"), so older scans
#  don't make a new wallet negative. Stored in ai_wallets.json.
# ======================================================================
_PW = Path(config.data_path("ai_wallets.json"))
PERSONAL_LOW_DEFAULT = 100.0


def _pw_all() -> dict:
    if _PW.exists():
        try:
            return json.loads(_PW.read_text(encoding="utf-8")) or {}
        except Exception:
            pass
    return {}


def _pw_save(d: dict) -> None:
    ss.write_text_atomic(_PW, json.dumps(d, indent=1))


def my_wallet(uid: str) -> dict:
    """This member's own wallet, in the same shape as team_wallet()."""
    row = _pw_all().get(uid) or {}
    mode = _ai_row(uid).get("mode", "prepaid")
    billed = "own" if mode == "own" else "team"
    credits = row.get("credits", [])
    since = row.get("since", "")
    mine = [r for r in _read_log() if (r.get("user") or "admin") == uid and r.get("billed", "team") == billed]
    spent = sum(r.get("cost_usd", 0.0) for r in mine if since and str(r.get("ts", "")) >= since) * USD_INR
    credit_inr = round(sum(float(c.get("amount_inr", 0)) for c in credits), 2)
    balance = round(credit_inr - spent, 2)
    low = round(float(row.get("low_alert_inr", PERSONAL_LOW_DEFAULT)), 2)
    today = mh.today_ist()
    month = [r for r in mine if str(r.get("ts", ""))[:7] == today.isoformat()[:7]]
    return {
        "personal": True, "mode": mode, "has_wallet": bool(credits),
        "credit_inr": credit_inr, "spent_inr": round(spent, 2), "balance_inr": balance,
        "low_alert_inr": low, "is_low": bool(credits) and balance < low,
        "month_spent_inr": round(sum(r.get("cost_usd", 0.0) for r in month) * USD_INR, 2),
        "month_scans": len(month), "month_label": today.strftime("%B %Y"),
        "history": list(credits)[-10:][::-1],
        "has_company_key": bool(config.ANTHROPIC_API_KEY),
    }


def add_to_wallet(uid: str, amount_inr: float, note: str = "", by: str = "") -> dict:
    """A recharge (own key) or a limit from the Admin (company key)."""
    d = _pw_all()
    row = d.get(uid) or {}
    now = mh.now_ist().isoformat(timespec="seconds")
    row.setdefault("since", now)
    row.setdefault("credits", []).append({"ts": now, "amount_inr": round(float(amount_inr), 2),
                                          "by": by or uid, "note": (note or "").strip()[:120]})
    d[uid] = row
    _pw_save(d)
    return my_wallet(uid)


def set_my_low_alert(uid: str, amount_inr: float) -> dict:
    d = _pw_all()
    row = d.get(uid) or {}
    row["low_alert_inr"] = max(0.0, round(float(amount_inr), 2))
    d[uid] = row
    _pw_save(d)
    return my_wallet(uid)


def limit_block(uid: str):
    """Company-key member whose Admin-given limit is used up → message, else None."""
    if _ai_row(uid).get("mode") == "own":
        return None
    w = my_wallet(uid)
    if w["has_wallet"] and w["balance_inr"] <= 0:
        return "Your AI limit is used up — please ask the Admin to add more."
    return None


ss.migrate_json(_AI, ("api_key",))
