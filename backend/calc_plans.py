"""calc_plans.py — named, reloadable Smart Invest plans, per user.

Why this exists. A family builds "Retirement 2045" carefully — thirty-odd
boxes: the lumpsum, the SIP and its step-up, when each stream starts and
stops, the two withdrawals, the split across two instruments, inflation, tax.
Then the page reloads and every one of them is gone. "Save to History" kept
the REPORT, which is a photograph; it could never be re-opened and edited.

So a plan here is the INPUTS, not the answer. Reloading one puts the user back
exactly where they were, free to change one number and look again. The answer
is always recomputed by the same engine, which means a plan saved today cannot
disagree with the calculator tomorrow.

Storage matches the ETF desk: one JSON file, keyed by user, gitignored as user
data. No market data, no money movements — just what somebody typed.
"""
import datetime as dt
import json
import threading
from pathlib import Path

import config
import market_hours as mh

_FILE = Path(config.data_path("calc_plans.json"))
_lock = threading.Lock()

MAX_PLANS = 40          # per user; a gentle ceiling, not a real constraint
MAX_NAME = 60


def _load() -> dict:
    try:
        return json.loads(_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _write(allp: dict) -> None:
    _FILE.write_text(json.dumps(allp, indent=1), encoding="utf-8")


def list_plans(uid: str) -> list:
    """Newest first — the one you were working on is the one you want back."""
    with _lock:
        rows = (_load().get(uid) or {}).get("plans") or []
    return sorted(rows, key=lambda r: r.get("saved_at", ""), reverse=True)


def save_plan(uid: str, name: str, kind: str, inputs: dict,
              summary: dict | None = None, plan_id: str | None = None) -> dict:
    """Create, or overwrite when `plan_id` names an existing plan.

    `summary` is a handful of headline figures kept only so the list can show
    "ends at Rs 1.2 crore" without re-running ten simulations. It is never read
    back INTO the calculator - the inputs are the truth."""
    name = (name or "").strip()[:MAX_NAME]
    if not name:
        return {"error": "Give the plan a name first."}
    if not isinstance(inputs, dict) or not inputs:
        return {"error": "Nothing to save."}

    with _lock:
        allp = _load()
        rec = allp.get(uid) or {}
        plans = rec.get("plans") or []

        now = mh.stamp("%d %b %Y %H:%M")
        row = None
        if plan_id:
            row = next((r for r in plans if r.get("id") == plan_id), None)
        if row is None:
            # a repeated name overwrites rather than making twins
            row = next((r for r in plans
                        if r.get("name", "").lower() == name.lower()
                        and r.get("kind") == kind), None)
        if row is None:
            if len(plans) >= MAX_PLANS:
                return {"error": f"You already have {MAX_PLANS} saved plans — "
                                 "delete one first."}
            row = {"id": f"{int(dt.datetime.now().timestamp() * 1000)}",
                   "created_at": now}
            plans.append(row)

        row.update(name=name, kind=kind or "smart", inputs=inputs,
                   summary=summary or {}, saved_at=now)
        rec["plans"] = plans
        allp[uid] = rec
        _write(allp)
    return {"plan": row}


def delete_plan(uid: str, plan_id: str) -> dict:
    with _lock:
        allp = _load()
        rec = allp.get(uid) or {}
        plans = rec.get("plans") or []
        keep = [r for r in plans if r.get("id") != plan_id]
        if len(keep) == len(plans):
            return {"error": "That plan is already gone."}
        rec["plans"] = keep
        allp[uid] = rec
        _write(allp)
    return {"deleted": plan_id}
