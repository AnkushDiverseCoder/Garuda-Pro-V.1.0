"""
auth.py — real server-side login for Garuda Pro (ported unchanged from Garuda Investment).

users.json keeps the SAME format as the old app, so pointing the new container
at the old /data volume keeps every existing login working.

Each user now has their OWN password, stored as a salted PBKDF2 hash in
users.json (never in plain text). On first run the file is seeded from the
env passwords so nothing breaks, after which everyone can change their own
password from Settings, and the Admin can reset anyone's.

On success we issue a short ACCESS token + a rotating REFRESH cookie (see
"tokens" below); the middleware in main.py verifies the access token on every
/api call, so nothing can be used by anyone who isn't logged in.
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
# Garuda Pro fix (11 Dec 2026): users.json is read on EVERY API call and written
# on every sign-in. The old code treated a file it could not parse (for example
# one being written at that very moment) as "no users yet" and RE-SEEDED it with
# the default passwords — silently replacing everyone's own password. Now:
#   * one lock serialises every read-modify-write (no lost updates),
#   * reads are served from memory and only re-read when the file changes,
#   * a file that exists but cannot be read is NEVER replaced: we keep the last
#     good copy (or the users.json.bak written before each save),
#   * the defaults are written only when there is truly no users file at all.
import threading

_LOCK = threading.RLock()
_BAK = Path(str(_FILE) + ".bak")
_cache = {"mtime": None, "rows": None}


def _seed() -> list[dict]:
    rows = []
    for uid, role, name in _DEFAULTS:
        pw = config.ADMIN_PW if role == "admin" else config.USER_PW
        rows.append({"id": uid, "role": role, "name": name, "active": True,
                     "must_change": False, **_make_secret(pw)})
    _write(rows)
    return rows


def _parse(path: Path):
    rows = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(rows, list) and rows:
        return rows
    raise ValueError("empty users file")


def _read() -> list[dict]:
    with _LOCK:
        if not _FILE.exists() and not _BAK.exists():
            if _cache["rows"]:
                return json.loads(json.dumps(_cache["rows"]))
            return _seed()
        try:
            mtime = _FILE.stat().st_mtime_ns
        except OSError:
            mtime = None
        if _cache["rows"] is not None and mtime is not None and mtime == _cache["mtime"]:
            return json.loads(json.dumps(_cache["rows"]))       # private copy
        for attempt in range(3):
            try:
                rows = _parse(_FILE)
                _cache.update(mtime=mtime, rows=rows)
                return json.loads(json.dumps(rows))
            except Exception:
                time.sleep(0.05)
        # unreadable: keep what we had, never invent new passwords
        if _cache["rows"] is not None:
            return json.loads(json.dumps(_cache["rows"]))
        try:
            rows = _parse(_BAK)
            _cache.update(mtime=None, rows=rows)
            return json.loads(json.dumps(rows))
        except Exception:
            raise RuntimeError("users.json cannot be read — refusing to reset passwords")


def _write(rows: list[dict]) -> None:
    with _LOCK:
        try:
            if _FILE.exists():
                try:
                    _parse(_FILE)                                   # only back up a good file
                    secure_store.write_text_atomic(_BAK, _FILE.read_text(encoding="utf-8"))
                except Exception:
                    pass
            secure_store.write_text_atomic(_FILE, json.dumps(rows, indent=1))
            _cache.update(mtime=_FILE.stat().st_mtime_ns, rows=json.loads(json.dumps(rows)))
        except Exception:
            pass


def _find(rows: list[dict], uid: str):
    return next((r for r in rows if r.get("id") == uid), None)


def _locked(fn):
    """Run a whole read-change-save under the lock, so two saves never undo each other."""
    def wrap(*a, **k):
        with _LOCK:
            return fn(*a, **k)
    wrap.__name__ = fn.__name__
    wrap.__doc__ = fn.__doc__
    return wrap


# ---------- public API ----------
@_locked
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


@_locked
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


@_locked
def delete_user(uid: str):
    """Admin removing a login. The last admin can never be deleted."""
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False, "User not found."
    if u.get("role") == "admin":
        return False, "The Admin login cannot be deleted."
    _write([r for r in rows if r.get("id") != uid])
    end_all_sessions(uid)
    return True, f"Login '{uid}' deleted."


@_locked
def bump_session(uid: str):
    """'Sign out everywhere' — invalidates every token issued so far."""
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False
    u["sv"] = int(u.get("sv", 0)) + 1
    _write(rows)
    end_all_sessions(uid)
    return True


def session_version(uid: str) -> int:
    u = _find(_read(), uid)
    return int((u or {}).get("sv", 0))


def login_history(uid: str) -> list[dict]:
    u = _find(_read(), uid)
    return list((u or {}).get("logins") or [])


@_locked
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


@_locked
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
    end_all_sessions(uid)
    return True, f"Password reset for {uid}."


@_locked
def recover_admin(new: str):
    """'Forgot admin password' (the GARUDA_ADMIN_PW value is the key).
    Finds the Admin by ROLE, not by the name "admin" — the old Garuda
    Investment app let the Admin rename their login, and a users.json brought
    over from it may have no "admin" row. If there is no Admin at all, one is
    created as "admin". Returns (ok, message, login_id)."""
    if not new or len(new) < MIN_PW_LEN:
        return False, f"Password must be at least {MIN_PW_LEN} characters.", ""
    rows = _read()
    u = _find(rows, "admin")
    if not u or u.get("role") != "admin":
        u = next((r for r in rows if r.get("role") == "admin"), None)
    if not u:
        u = {"id": "admin", "role": "admin", "name": "Administrator",
             "created_at": mh.now_ist().isoformat(timespec="seconds")}
        rows.append(u)
    u.update(_make_secret(new), active=True, must_change=False, sv=int(u.get("sv", 0)) + 1,
             changed_at=mh.now_ist().isoformat(timespec="seconds"))
    _write(rows)
    end_all_sessions(u["id"])
    return True, f"Admin password reset. Your Admin login ID is '{u['id']}'.", u["id"]


@_locked
def set_active(uid: str, active: bool):
    rows = _read()
    u = _find(rows, uid)
    if not u:
        return False
    if u["role"] == "admin" and not active:
        return False          # never lock out the admin
    u["active"] = bool(active)
    _write(rows)
    if not active:
        end_all_sessions(uid)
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


@_locked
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


# ---------- tokens (Garuda Pro, 11 Dec 2026) ----------
# Two tokens, each with one job:
#  * ACCESS token  — short (15 min), signed, kept only in the page's memory
#    (never in localStorage), sent as "Authorization: Bearer …".
#  * REFRESH token — long-lived, random, kept ONLY in an HttpOnly + Secure +
#    SameSite=Strict cookie that page scripts cannot read. The server stores
#    just its SHA-256 hash. Every use REPLACES it (rotation); presenting an
#    already-replaced one after the 60-second multi-tab grace means it was
#    copied, so that whole session is ended.
# Sign-out, password change/reset, switching a login off or deleting it end the
# sessions on the server at once — a stolen access token dies within 15 minutes
# at most, usually immediately (its session id is checked on every call).
ACCESS_TTL = 15 * 60
REFRESH_TTL = 30 * 24 * 3600          # stays signed in while used at least monthly
REFRESH_ABS = 90 * 24 * 3600          # …but signs in again at least every 90 days
_GRACE = 60                           # two tabs refreshing at the same moment
_SFILE = Path(config.data_path("sessions.json"))
_sessions = {"rows": None}


def _sign(raw: str) -> str:
    return hmac.new(config.AUTH_SECRET.encode(), raw.encode(), hashlib.sha256).hexdigest()[:40]


def _sha(v: str) -> str:
    return hashlib.sha256(v.encode()).hexdigest()


def _s_load() -> dict:
    if _sessions["rows"] is None:
        try:
            _sessions["rows"] = json.loads(_SFILE.read_text(encoding="utf-8")) if _SFILE.exists() else {}
        except Exception:
            _sessions["rows"] = {}
    return _sessions["rows"]


def _s_save() -> None:
    now = time.time()
    rows = {k: v for k, v in _s_load().items() if v.get("exp", 0) > now}
    _sessions["rows"] = rows
    try:
        secure_store.write_text_atomic(_SFILE, json.dumps(rows))
    except Exception:
        pass


def make_access(user: dict, sid: str) -> str:
    payload = {"id": user["id"], "role": user["role"], "name": user.get("name", ""),
               "sv": int(user.get("sv", 0)), "sid": sid, "typ": "access",
               "exp": int(time.time()) + ACCESS_TTL}
    raw = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip("=")
    return f"{raw}.{_sign(raw)}"


def _public(u: dict) -> dict:
    return {"id": u["id"], "role": u["role"], "name": u["name"], "sv": int(u.get("sv", 0))}


def start_session(user: dict, ip: str = "", ua: str = ""):
    """After a correct password: a new session. Returns (access, refresh)."""
    sid, secret = secrets.token_urlsafe(12), secrets.token_urlsafe(32)
    now = int(time.time())
    with _LOCK:
        _s_load()[sid] = {"uid": user["id"], "h": _sha(secret), "ph": "", "rot": now,
                          "created": now, "last": now, "exp": now + REFRESH_TTL,
                          "abs": now + REFRESH_ABS, "ip": ip[:64], "ua": ua[:160]}
        _s_save()
    return make_access(user, sid), f"{sid}.{secret}"


def refresh_session(token: str, ip: str = "", ua: str = ""):
    """Swap a refresh token for a new access token (and a new refresh token).
    Returns (user, access, new_refresh_or_None) — None refresh means "keep the
    cookie you have" (another tab already rotated it). None overall = sign in again."""
    try:
        sid, secret = (token or "").split(".", 1)
    except ValueError:
        return None
    now = int(time.time())
    with _LOCK:
        rows = _s_load()
        sess = rows.get(sid)
        if not sess or sess["exp"] < now or sess["abs"] < now:
            if sess:
                rows.pop(sid, None); _s_save()
            return None
        u = _find(_read(), sess["uid"])
        if not u or not u.get("active", True):
            rows.pop(sid, None); _s_save()
            return None
        h = _sha(secret)
        if hmac.compare_digest(h, sess["h"]):
            new_secret = secrets.token_urlsafe(32)
            sess.update(ph=sess["h"], h=_sha(new_secret), rot=now, last=now,
                        exp=min(now + REFRESH_TTL, sess["abs"]), ip=ip[:64], ua=ua[:160])
            _s_save()
            return _public(u), make_access(u, sid), f"{sid}.{new_secret}"
        if sess.get("ph") and hmac.compare_digest(h, sess["ph"]) and now - sess.get("rot", 0) <= _GRACE:
            return _public(u), make_access(u, sid), None
        # an old, already-replaced token used again: treat as stolen
        rows.pop(sid, None); _s_save()
        return None


def end_session(token_or_sid: str) -> None:
    sid = (token_or_sid or "").split(".", 1)[0]
    with _LOCK:
        if _s_load().pop(sid, None) is not None:
            _s_save()


def end_all_sessions(uid: str, keep_sid: str = "") -> int:
    with _LOCK:
        rows = _s_load()
        gone = [k for k, v in rows.items() if v.get("uid") == uid and k != keep_sid]
        for k in gone:
            rows.pop(k, None)
        if gone:
            _s_save()
        return len(gone)


def list_sessions(uid: str) -> list[dict]:
    return [{"sid": k, "created": v["created"], "last": v["last"], "ip": v.get("ip", ""), "ua": v.get("ua", "")}
            for k, v in _s_load().items() if v.get("uid") == uid]


def verify(token: str):
    """Check an ACCESS token: signature, type, expiry, session still open,
    and the account's session version (bumped on an Admin reset)."""
    try:
        raw, sig = token.rsplit(".", 1)
        if not hmac.compare_digest(sig, _sign(raw)):
            return None
        pad = "=" * (-len(raw) % 4)
        payload = json.loads(base64.urlsafe_b64decode(raw + pad))
        if payload.get("typ") != "access" or payload.get("exp", 0) < time.time():
            return None
        if payload.get("sid") not in _s_load():
            return None
        if int(payload.get("sv", 0)) != session_version(payload.get("id", "")):
            return None
        return payload
    except Exception:
        return None
