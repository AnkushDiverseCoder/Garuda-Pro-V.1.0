"""
auth.py — real server-side login for Garuda Pro (ported unchanged from Garuda Investment).

users.json keeps the SAME format as the old app, so pointing the new container
at the old /data volume keeps every existing login working.

Each user now has their OWN password, stored as a salted PBKDF2 hash in
users.json (never in plain text). On first run the file is seeded from the
env passwords so nothing breaks, after which everyone can change their own
password from Settings, and the Admin can reset anyone's.

On success we issue an HMAC-signed token; the middleware in main.py verifies it
on every /api call, so the money-spending endpoints can't be used by anyone who
isn't logged in.
"""

import hmac
import json
import time
import base64
import hashlib
import secrets
import datetime
from pathlib import Path

import config
import secure_store
import market_hours as mh

_FILE = Path(config.data_path("users.json"))
TOKEN_TTL = 30 * 24 * 3600  # 30 days — stay logged in for ~a month
_ITERATIONS = 120_000
MIN_PW_LEN = 6

# who exists out of the box (seeded with the env passwords on first run)
_DEFAULTS = [
    ("admin", "admin", "Administrator"),
    ("user1", "user", "Trader One"),
    ("user2", "user", "Trader Two"),
    ("user3", "user", "Trader Three"),
    ("user4", "user", "Trader Four"),
    ("user5", "user", "Trader Five"),
]


# ---------- password hashing ----------
def _hash(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", (password or "").encode(),
                               bytes.fromhex(salt), _ITERATIONS).hex()


def _make_secret(password: str) -> dict:
    salt = secrets.token_hex(16)
    return {"salt": salt, "hash": _hash(password, salt)}


# ---------- storage ----------
def _seed() -> list[dict]:
    rows = []
    for uid, role, name in _DEFAULTS:
        pw = config.ADMIN_PW if role == "admin" else config.USER_PW
        rows.append({"id": uid, "role": role, "name": name, "active": True,
                     "must_change": False, **_make_secret(pw)})
    _write(rows)
    return rows


def _read() -> list[dict]:
    if _FILE.exists():
        try:
            rows = json.loads(_FILE.read_text(encoding="utf-8"))
            if isinstance(rows, list) and rows:
                return rows
        except Exception:
            pass
    return _seed()


def _write(rows: list[dict]) -> None:
    try:
        secure_store.write_text_atomic(_FILE, json.dumps(rows, indent=1))
    except Exception:
        pass


def _find(rows: list[dict], uid: str):
    return next((r for r in rows if r.get("id") == uid), None)


# ---------- public API ----------
def check(username: str, password: str, ip: str = ""):
    """Verify a login. Returns the public user dict, or None.
    On success the sign-in is recorded (last 10 kept) for the security panel."""
    uid = (username or "").strip().lower()
    rows = _read()
    u = _find(rows, uid)
    if not u or not u.get("active", True):
        return None
    if not hmac.compare_digest(_hash(password, u["salt"]), u["hash"]):
        return None
    hist = [h for h in (u.get("logins") or []) if isinstance(h, dict)]
    hist.insert(0, {"at": mh.now_ist().isoformat(timespec="seconds"), "ip": ip or "?"})
    u["logins"] = hist[:10]
    _write(rows)
    # sv = session version; bumping it (sign out everywhere) invalidates old tokens
    return {"id": u["id"], "role": u["role"], "name": u["name"], "sv": u.get("sv", 0)}


# ---------- admin: create / delete users ----------
_ID_OK = "abcdefghijklmnopqrstuvwxyz0123456789._-"


def create_user(uid: str, name: str, password: str, role: str = "user"):
    """Admin creating a new login. Returns (ok, message)."""
    uid = (uid or "").strip().lower()
    if not uid or any(c not in _ID_OK for c in uid):
        return False, "Login ID may only use lowercase letters, numbers, dot, dash or underscore."
    if len(uid) < 3:
        return False, "Login ID must be at least 3 characters."
    if not password or len(password) < MIN_PW_LEN:
        return False, f"Password must be at least {MIN_PW_LEN} characters."
    rows = _read()
    if _find(rows, uid):
        return False, f"'{uid}' already exists — pick another login ID."
    rows.append({"id": uid, "role": "admin" if role == "admin" else "user",
                 "name": (name or uid).strip(), "active": True, "must_change": False,
                 "created_at": mh.now_ist().isoformat(timespec="seconds"),
                 **_make_secret(password)})
    _write(rows)
    return True, f"Login '{uid}' created."


def delete_user(uid: str):
    """Admin removing a login. The last admin can never be deleted."""
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False, "User not found."
    if u.get("role") == "admin":
        return False, "The Admin login cannot be deleted."
    _write([r for r in rows if r.get("id") != uid])
    return True, f"Login '{uid}' deleted."


def bump_session(uid: str):
    """'Sign out everywhere' — invalidates every token issued so far."""
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False
    u["sv"] = int(u.get("sv", 0)) + 1
    _write(rows)
    return True


def session_version(uid: str) -> int:
    u = _find(_read(), uid)
    return int((u or {}).get("sv", 0))


def login_history(uid: str) -> list[dict]:
    u = _find(_read(), uid)
    return list((u or {}).get("logins") or [])


def change_password(uid: str, old: str, new: str):
    """A user changing their own password. Returns (ok, message)."""
    if not new or len(new) < MIN_PW_LEN:
        return False, f"New password must be at least {MIN_PW_LEN} characters."
    if old == new:
        return False, "New password must be different from the old one."
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False, "User not found."
    if not hmac.compare_digest(_hash(old, u["salt"]), u["hash"]):
        return False, "Your current password is incorrect."
    u.update(_make_secret(new), must_change=False,
             changed_at=mh.now_ist().isoformat(timespec="seconds"))
    _write(rows)
    return True, "Password changed."


def admin_set_password(uid: str, new: str):
    """Admin resetting someone's password. Returns (ok, message)."""
    if not new or len(new) < MIN_PW_LEN:
        return False, f"Password must be at least {MIN_PW_LEN} characters."
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False, "User not found."
    # a reset also signs that user out everywhere — if the Admin had to reset it,
    # any session still open under the old password must not survive.
    u.update(_make_secret(new), must_change=True, sv=int(u.get("sv", 0)) + 1,
             changed_at=mh.now_ist().isoformat(timespec="seconds"))
    _write(rows)
    return True, f"Password reset for {uid}."


def set_active(uid: str, active: bool):
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False
    if u["role"] == "admin" and not active:
        return False          # never lock out the admin
    u["active"] = bool(active)
    _write(rows)
    return True


def list_users() -> list[dict]:
    return [{"id": u["id"], "role": u["role"], "name": u["name"],
             "active": u.get("active", True), "changed_at": u.get("changed_at")}
            for u in _read()]


# ---------- profile (name, email, mobile, avatar) ----------
_ACCENTS = ("cyan", "violet", "gold", "green", "rose", "blue")
_GOAL_KINDS = ("pnl", "trades")

def get_profile(uid: str):
    u = _find(_read(), uid)
    if not u:
        return None
    return {"id": u["id"], "role": u["role"], "name": u.get("name", ""),
            "email": u.get("email", ""), "mobile": u.get("mobile", ""),
            "avatar": u.get("avatar", ""), "banner": u.get("banner", ""),
            "nickname": u.get("nickname", ""), "tagline": u.get("tagline", ""),
            "accent": u.get("accent", ""),
            "goal_kind": u.get("goal_kind", ""), "goal_value": u.get("goal_value", 0),
            "created_at": u.get("created_at", ""),
            "changed_at": u.get("changed_at", "")}


def update_profile(uid: str, data: dict):
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return None
    if data.get("name") and str(data["name"]).strip():
        u["name"] = str(data["name"]).strip()
    # plain text fields
    for f in ("email", "mobile", "nickname", "tagline"):
        if f in data and data[f] is not None:
            u[f] = str(data[f]).strip()[:120]
    # images (data-URLs, already resized in the browser)
    for f in ("avatar", "banner"):
        if f in data and data[f] is not None:
            u[f] = str(data[f])
    if data.get("accent") in _ACCENTS or data.get("accent") == "":
        u["accent"] = data.get("accent", "")
    if "goal_kind" in data:
        u["goal_kind"] = data["goal_kind"] if data["goal_kind"] in _GOAL_KINDS else ""
    if "goal_value" in data:
        try:
            u["goal_value"] = max(0, float(data["goal_value"] or 0))
        except (TypeError, ValueError):
            u["goal_value"] = 0
    _write(rows)
    return get_profile(uid)


# ---------- tokens ----------
def _sign(raw: str) -> str:
    return hmac.new(config.AUTH_SECRET.encode(), raw.encode(), hashlib.sha256).hexdigest()[:40]


def make_token(user: dict) -> str:
    payload = {**user, "exp": int(time.time()) + TOKEN_TTL}
    raw = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    return f"{raw}.{_sign(raw)}"


def verify(token: str):
    try:
        raw, sig = token.rsplit(".", 1)
        if not hmac.compare_digest(sig, _sign(raw)):
            return None
        pad = "=" * (-len(raw) % 4)
        payload = json.loads(base64.urlsafe_b64decode(raw + pad))
        if payload.get("exp", 0) < time.time():
            return None
        # "sign out everywhere" bumps the stored session version, so any token
        # minted before that no longer matches and is rejected here.
        if int(payload.get("sv", 0)) != session_version(payload.get("id", "")):
            return None
        return payload
    except Exception:
        return None
