"""
main.py — Garuda Pro backend (FastAPI)
--------------------------------------
Business logic moves over from the old Garuda Investment app one cycle at a
time (docs/MIGRATION-PLAN.md). Each endpoint keeps the old path and answer.

Deployment is the SAME as the old Garuda Investment app (see ../Dockerfile):
one container, this app serves the built frontend AND /api on $PORT (8000).

Run locally:
    cd backend
    pip install -r requirements.txt
    python -m uvicorn main:app --port 8000 --reload

Endpoints:
    GET  /api/health                    -> {ok, has_key}         (public)
    POST /api/auth/login                -> {access_token, user} + HttpOnly refresh cookie (public)
    POST /api/auth/refresh              -> new access token, rotated cookie (public, cookie)
    POST /api/auth/logout               -> ends this session, clears cookie
    POST /api/auth/logout-all           -> ends every other session
    GET  /api/auth/recovery-available   -> {available}           (public)
    POST /api/auth/admin-recover        -> admin password reset  (public, throttled)
    GET  /api/auth/me                   -> the logged-in user
    POST /api/auth/change-password
    GET  /api/admin/users               (admin only)
    POST /api/admin/reset-password|set-active|create-user|delete-user (admin only)

  Cycle 0 — foundation (copied from the old app):
    GET  /api/kite/status | /api/kite/login-url | /api/kite/settings
    POST /api/kite/settings | /api/kite/connect
    GET  /kite/callback                 -> Kite redirect lands here (public page)
    GET  /api/portfolio/summary|trend   -> My Zerodha: the user's OWN holdings, MF, SIPs (see portfolio.py)
    /api/journal…                       -> Trade Journal (see journal_api.py)
    /api/panchang/…                     -> Panchang (see panchang_api.py)
    /api/calc/…                         -> Calculator: saved plans, lot size, previous day, margin (see calc_api.py)
    GET  /api/option-chain/underlyings  -> indices + every F&O stock
    GET  /api/option-chain?u=&expiry=   -> Option Chain page (A–D)
    GET  /api/dashboard/scans           -> one person's (or ?member=all team) latest scan per tab + month results
    GET  /api/dashboard/intraday-five   -> Intraday 5 checks (Top Movers tab); /api/admin/intraday-five/list|check
    GET  /api/dashboard/indices         -> live index tiles + market phase
    GET  /api/notifications | POST /api/notifications/seen -> the bell (scans, results, reminders, alerts)
    GET  /api/dashboard/session         -> Market Session card: NIFTY day, opening range, expiry, holidays
    GET  /api/dashboard/summary         -> breadth, movers, PCR (cached 60 s)
    GET  /api/markets/sector-rotation   -> Sectors page: ladder, runs, flow, alerts
    GET  /api/markets/heatmap?sector=   -> one sector's stocks by day change
    GET  /api/markets/sector-leaders    -> a sector's strongest stocks + trade size
    GET  /api/markets/fii-dii?date=     -> FII/DII/Pro/Retail views, cash, full split, 20-day trend (any date)
    GET  /api/markets/results           -> upcoming result dates (+ live price when connected)
    GET  /api/markets/results/company   -> past results, quarters, result-day moves
    GET  /api/setup/status              -> is Kite / Claude set up for this user?
    GET  /api/symbols                   -> every NSE equity symbol (needs Kite)
    GET  /api/scanner/last  POST /api/scanner/last/clear  -> today's last scan
    POST /api/scanner/options           -> {side: buying|selling, target: NIFTY|BANKNIFTY|SENSEX|STOCK, symbol}
                                           one intraday option scan (Claude), saved to history
    GET  /api/scanner/options/stocks    -> every F&O stock (for the Stocks tab)
    GET  /api/scanner/options/latest    -> the team's latest report on a tab (until the next scan)
    GET  /api/history/list?month=       -> every team member's saved scans
    GET  /api/history/item?id=          -> one saved report
    POST /api/admin/history/delete      -> Admin removes saved scans
    GET  /api/admin/history/range       -> Admin Scan Analysis: scans in a date range (full)
    GET  /api/admin/history/ledger.xlsx -> the same as an Excel ledger
    POST /api/admin/history/check       -> check results now (real 5-min prices)
    GET  /api/admin/history/check-status-> how far that check has got

  Settings (Garuda Pro):
    GET  /api/kite/login-url            -> link carries a signed state; /kite/callback
                                           connects that user and returns to Settings
    GET  /api/admin/team                -> logins + online + last active (admin)
    GET|POST /api/broker                -> my broker: Zerodha or Dhan (members only; Admin stays Zerodha)
    (pro_api.py) alerts/bells, scorecard, swing scan, Admin backup — see that file
    POST /api/dhan/token | /api/dhan/app | /api/dhan/consume | /api/dhan/disconnect
    GET  /api/dhan/login-url  GET /dhan/callback -> one-click Dhan login (tokenId back to the Garuda tab)
    GET|POST /api/admin/kite-sharing    -> who may use the shared Zerodha key (admin)
    GET|POST /api/ai/settings  POST /api/ai/test-key  GET /api/ai/wallet
    POST /api/admin/ai-wallet/recharge | /api/admin/ai-wallet/low-alert | /api/admin/ai-wallet/allot (admin)
    POST /api/ai/my-wallet/recharge | /api/ai/my-wallet/low-alert  (member's own wallet)
"""

import base64
import hmac
import json
import mimetypes
import re
import os
import time
import urllib.parse
from pathlib import Path

import requests

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import auth
import config
import kite_client as kite
import dhan_client
import portfolio
import dashboard_data
import session_info
import notifications
import sector_leaders
import sector_rotation
import threading
import fii_flows
import results_cal
from sectors import SECTORS
import market_hours
import presence
import scan_cache
import history
import option_scan
import option_data
import scan_ledger
import scan_board
import intraday_five
import scan_results
import option_chain
import journal
import journal_api
import panchang_api
import calc_api
import pro_api
import jobs
import screener_api
import screener_data
import analysis_api
import entry_scan_api  # My Analysis Part 2 — ON TRIAL (delete with entry_scan.py)
import usage

# Windows' registry often lacks .webp, so it would go out as text/plain.
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/avif", ".avif")

app = FastAPI(
    title="Garuda Pro API",
    openapi_url="/openapi.json" if config.DOCS_OPEN else None,
    docs_url="/docs" if config.DOCS_OPEN else None,
    redoc_url="/redoc" if config.DOCS_OPEN else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # frontend is served from the same origin in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Endpoints that do NOT require a login token.
_PUBLIC = {"/api/health", "/api/auth/login", "/api/auth/refresh", "/api/auth/logout",
           "/api/auth/recovery-available", "/api/auth/admin-recover"}

# Admin-only areas — enforced on the SERVER, not just hidden in the menu.
_ADMIN_ONLY = ("/api/admin/",)


@app.middleware("http")
async def auth_gate(request: Request, call_next):
    path = request.url.path
    # Only /api/* is gated (the static frontend stays open).
    if path.startswith("/api/") and path not in _PUBLIC:
        token = request.headers.get("authorization", "").removeprefix("Bearer ").strip()
        payload = auth.verify(token)
        if not payload:
            return JSONResponse({"error": "Please log in again."}, status_code=401)
        if payload.get("role") != "admin" and any(path.startswith(p) for p in _ADMIN_ONLY):
            return JSONResponse({"error": "This section is available to the Admin only."},
                                status_code=403)
        request.state.user = payload  # available to endpoints for per-user data
        kite.set_current_user(payload.get("id"))  # every scanner now uses THEIR connection
        try:
            presence.touch(payload.get("id"), path, request.method)  # live team monitor
        except Exception:
            pass
    return await call_next(request)


def _uid(request: Request) -> str:
    """The logged-in user's id (set by the auth middleware)."""
    u = getattr(request.state, "user", None) or {}
    return u.get("id", "unknown")


# ---------------- auth ----------------
class LoginBody(BaseModel):
    username: str
    password: str


# ---- sign-in: short access token in the body, refresh token in a locked cookie ----
_RT_COOKIE = "garuda_rt"
_login_fails: dict = {}            # "ip" / "user:<id>" -> [timestamps]
_LOGIN_MAX = 8                     # wrong passwords…
_LOGIN_WINDOW = 15 * 60            # …per 15 minutes, per IP and per login ID


def _client_ip(request: Request) -> str:
    fwd = request.headers.get("x-forwarded-for", "")
    # the proxy (Traefik) appends the real address LAST; earlier entries can be faked
    return (fwd.split(",")[-1].strip() if fwd else (request.client.host if request.client else "")) or "?"


def _is_https(request: Request) -> bool:
    proto = request.headers.get("x-forwarded-proto", request.url.scheme)
    host = (request.url.hostname or "").lower()
    return proto == "https" or host not in ("localhost", "127.0.0.1", "::1")


def _same_origin(request: Request) -> bool:
    """Refuse cookie-using calls sent from another website (belt and braces on
    top of SameSite=Strict)."""
    origin = request.headers.get("origin")
    if not origin:
        return True
    host = request.headers.get("x-forwarded-host") or request.headers.get("host", "")
    return urllib.parse.urlparse(origin).netloc.lower() == host.lower()


def _too_many(*keys) -> bool:
    now = time.time()
    for k in keys:
        _login_fails[k] = [t for t in _login_fails.get(k, []) if now - t < _LOGIN_WINDOW]
        if len(_login_fails[k]) >= _LOGIN_MAX:
            return True
    return False


def _with_session(payload: dict, refresh: str | None, request: Request) -> JSONResponse:
    resp = JSONResponse(payload)
    if refresh:
        resp.set_cookie(_RT_COOKIE, refresh, max_age=auth.REFRESH_TTL, httponly=True,
                        secure=_is_https(request), samesite="strict", path="/api/auth")
    return resp


def _drop_cookie(resp: JSONResponse, request: Request) -> JSONResponse:
    resp.delete_cookie(_RT_COOKIE, path="/api/auth", httponly=True,
                       secure=_is_https(request), samesite="strict")
    return resp


@app.post("/api/auth/login")
def login(request: Request, body: LoginBody):
    if not _same_origin(request):
        return JSONResponse({"error": "Sign in from the Garuda page itself."}, status_code=403)
    ip = _client_ip(request)
    uid = (body.username or "").strip().lower()
    if _too_many(f"ip:{ip}", f"user:{uid}"):
        return JSONResponse({"error": "Too many wrong attempts. Please wait 15 minutes and try again."},
                            status_code=429)
    user = auth.check(body.username, body.password, ip)
    if not user:
        for k in (f"ip:{ip}", f"user:{uid}"):
            _login_fails.setdefault(k, []).append(time.time())
        return JSONResponse({"error": "Invalid login id or password."}, status_code=401)
    _login_fails.pop(f"user:{uid}", None)
    access, refresh = auth.start_session(user, ip, request.headers.get("user-agent", ""))
    return _with_session({"access_token": access, "expires_in": auth.ACCESS_TTL, "user": user},
                         refresh, request)


@app.post("/api/auth/refresh")
def refresh_login(request: Request):
    """Uses the HttpOnly cookie to hand out a fresh 15-minute access token
    (and a replacement cookie). 401 = sign in again."""
    if not _same_origin(request):
        return JSONResponse({"error": "Not allowed."}, status_code=403)
    r = auth.refresh_session(request.cookies.get(_RT_COOKIE, ""), _client_ip(request),
                             request.headers.get("user-agent", ""))
    if not r:
        return _drop_cookie(JSONResponse({"error": "Please log in again."}, status_code=401), request)
    user, access, new_refresh = r
    return _with_session({"access_token": access, "expires_in": auth.ACCESS_TTL, "user": user},
                         new_refresh, request)


@app.post("/api/auth/logout")
def logout(request: Request):
    """Ends this browser's session on the server and removes the cookie."""
    if _same_origin(request):
        auth.end_session(request.cookies.get(_RT_COOKIE, ""))
    return _drop_cookie(JSONResponse({"ok": True}), request)


@app.post("/api/auth/logout-all")
def logout_all(request: Request):
    """Sign out on every other device (this one stays signed in)."""
    sid = (getattr(request.state, "user", None) or {}).get("sid", "")
    n = auth.end_all_sessions(_uid(request), keep_sid=sid)
    return {"ok": True, "ended": n}


@app.get("/api/auth/me")
def me(request: Request):
    return {"user": auth.get_profile(_uid(request))}


# ---- Admin password recovery (GARUDA_ADMIN_PW env value is the key) ----
# Public route, so it is hardened: only works when the env var was really set,
# attempts are throttled per IP, and the key is compared in constant time.
_recover_tries: dict = {}          # ip -> [timestamps]
_RECOVER_MAX = 5                   # attempts...
_RECOVER_WINDOW = 15 * 60          # ...per 15 minutes


def _recover_allowed(ip: str) -> bool:
    now = time.time()
    tries = [t for t in _recover_tries.get(ip, []) if now - t < _RECOVER_WINDOW]
    _recover_tries[ip] = tries
    return len(tries) < _RECOVER_MAX


class RecoverBody(BaseModel):
    recovery_key: str
    new_password: str


@app.get("/api/auth/recovery-available")
def recovery_available():
    return {"available": bool(config.ADMIN_PW_FROM_ENV)}


@app.post("/api/auth/admin-recover")
def admin_recover(request: Request, body: RecoverBody):
    ip = _client_ip(request)
    if not config.ADMIN_PW_FROM_ENV:
        return JSONResponse(
            {"error": "Password recovery is not enabled on this server "
                      "(GARUDA_ADMIN_PW is not set in the environment)."}, status_code=400)
    if not _recover_allowed(ip):
        return JSONResponse(
            {"error": "Too many attempts. Please wait 15 minutes and try again."}, status_code=429)
    _recover_tries.setdefault(ip, []).append(time.time())
    if not hmac.compare_digest((body.recovery_key or "").strip(), config.ADMIN_PW):
        return JSONResponse({"error": "Recovery key is incorrect."}, status_code=401)
    ok, msg, login_id = auth.recover_admin(body.new_password)
    if not ok:
        return JSONResponse({"error": msg}, status_code=400)
    _recover_tries.pop(ip, None)
    return {"ok": True, "login_id": login_id,
            "message": f"{msg} Please sign in with it and the new password."}


class PwBody(BaseModel):
    old_password: str = ""
    new_password: str


@app.post("/api/auth/change-password")
def change_password(request: Request, body: PwBody):
    ok, msg = auth.change_password(_uid(request), body.old_password, body.new_password)
    if ok:   # a new password signs out every OTHER device; this one stays in
        sid = (getattr(request.state, "user", None) or {}).get("sid", "")
        auth.end_all_sessions(_uid(request), keep_sid=sid)
    return {"ok": ok, "message": msg}


# ---------------- admin: team logins ----------------
@app.get("/api/admin/users")
def admin_users():
    return {"users": auth.list_users()}


class AdminPwBody(BaseModel):
    user_id: str
    new_password: str


@app.post("/api/admin/reset-password")
def admin_reset_password(body: AdminPwBody):
    ok, msg = auth.admin_set_password(body.user_id, body.new_password)
    return {"ok": ok, "message": msg}


class ActiveBody(BaseModel):
    user_id: str
    active: bool


@app.post("/api/admin/set-active")
def admin_set_active(body: ActiveBody):
    return {"ok": auth.set_active(body.user_id, body.active)}


class NewUserBody(BaseModel):
    user_id: str
    name: str = ""
    password: str
    role: str = "user"


@app.post("/api/admin/create-user")
def admin_create_user(body: NewUserBody):
    ok, msg = auth.create_user(body.user_id, body.name, body.password, body.role)
    return {"ok": ok, "message": msg}


class DelUserBody(BaseModel):
    user_id: str


@app.post("/api/admin/delete-user")
def admin_delete_user(request: Request, body: DelUserBody):
    if body.user_id == _uid(request):
        return {"ok": False, "message": "You cannot delete your own login."}
    ok, msg = auth.delete_user(body.user_id)
    return {"ok": ok, "message": msg}


@app.get("/api/health")
def health():
    return {"ok": True, "has_key": bool(config.KITE_API_KEY), "app": "garuda-pro"}


# ================= Cycle 0 — foundation (same as the old app) =================

# ---------------- Zerodha Kite connection (per user) ----------------
@app.get("/api/kite/status")
def kite_status():
    return kite.is_connected()


# ---- My Zerodha (owner, 12 Dec 2026): the logged-in user's OWN account only ----
@app.get("/api/portfolio/summary")
def portfolio_summary():
    return portfolio.summary()


@app.get("/api/portfolio/trend")
def portfolio_trend():
    return portfolio.trend()


# ---- one-click Zerodha login (Garuda Pro) ----
# Kite sends `redirect_params` back to the redirect URL untouched, so the login
# link carries a short-lived signed note of WHO is logging in. The callback
# checks it, connects that user, and sends the browser straight back to
# Settings — no copying the request_token by hand.
_KITE_STATE_TTL = 15 * 60


def _kite_state(uid: str) -> str:
    raw = base64.urlsafe_b64encode(json.dumps(
        {"u": uid, "p": "kite", "exp": int(time.time()) + _KITE_STATE_TTL}).encode()).decode().rstrip("=")
    return f"{raw}.{auth._sign(raw)}"


def _kite_state_user(state: str):
    try:
        raw, sig = state.rsplit(".", 1)
        if not hmac.compare_digest(sig, auth._sign(raw)):
            return None
        d = json.loads(base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)))
        if d.get("p") != "kite" or d.get("exp", 0) < time.time():
            return None
        return d.get("u")
    except Exception:
        return None


@app.get("/api/kite/login-url")
def kite_login_url(request: Request):
    params = urllib.parse.urlencode({"state": _kite_state(_uid(request))})
    return {"url": kite.login_url() + "&redirect_params=" + urllib.parse.quote(params)}


@app.get("/api/kite/settings")
def kite_settings(request: Request):
    s = kite.get_settings(_uid(request))
    s["shared_available"] = bool(config.KITE_API_KEY and config.KITE_API_SECRET)
    return s


class KiteSettingsBody(BaseModel):
    mode: str = "shared"          # shared = Garuda's app | own = user's own API key
    api_key: str = ""
    api_secret: str = ""


@app.post("/api/kite/settings")
def kite_set_settings(request: Request, body: KiteSettingsBody):
    if body.mode == "own" and not (body.api_key or kite.get_settings(_uid(request)).get("api_key")):
        return {"error": "Enter your API key and secret to use your own app."}
    return kite.set_settings(_uid(request), body.mode, body.api_key, body.api_secret)


class ConnectBody(BaseModel):
    request_token: str


@app.post("/api/kite/connect")
def kite_connect(body: ConnectBody):
    try:
        return kite.connect_with_request_token(body.request_token.strip())
    except Exception as e:
        return {"connected": False, "user": None, "error": str(e)}


@app.get("/kite/callback")
def kite_callback(request: Request):
    """The Kite app's redirect URL points here: save the token, go back to Settings."""
    request_token = request.query_params.get("request_token", "")
    state = request.query_params.get("state", "")
    uid = _kite_state_user(state) if state else None
    ok = False
    # a state that fails its signature or has expired connects nobody
    if state and not uid:
        request_token = ""
    if request_token:
        try:
            # a signed state names the user; without one (old-style link) it is
            # the admin's login, exactly as in the old app
            kite.set_current_user(uid or "admin")
            ok = kite.connect_with_request_token(request_token, uid=uid or "admin").get("connected", False)
        except Exception:
            ok = False
    if state:
        # Zerodha was opened in a NEW tab: tell the Garuda tab (same site), then
        # close this one. If the browser will not close it, go to Settings.
        back = f"/app/settings?tab=zerodha&kite={'connected' if ok else 'failed'}"
        text = "Zerodha is connected — taking you back to Garuda…" if ok else "Zerodha did not connect — please try again."
        return HTMLResponse(f"""<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Garuda Pro · Zerodha</title></head>
    <body style="background:#E3DFD8;color:#212121;font-family:Manrope,Arial,sans-serif;display:grid;place-items:center;height:100vh;text-align:center;margin:0">
      <div style="background:#212121;color:#fff;border-radius:36px;padding:40px 56px;max-width:80vw">
      <h2 style="margin:0 0 8px">Garuda<span style="color:#FF6B5B">.pro</span></h2>
      <p style="color:#FFD43B;font-weight:600">{text}</p></div>
    <script>
      try {{ new BroadcastChannel('garuda-kite').postMessage({{ ok: {'true' if ok else 'false'} }}) }} catch (e) {{}}
      setTimeout(function () {{ window.close(); setTimeout(function () {{ location.replace({json.dumps(back)}) }}, 400) }}, 900)
    </script></body></html>""")
    msg = "Connected to Zerodha Kite." if ok else "Could not connect. Please try again."
    return HTMLResponse(f"""
    <html><body style="background:#E3DFD8;color:#212121;font-family:Manrope,Arial,sans-serif;
      display:grid;place-items:center;height:100vh;text-align:center;margin:0">
      <div style="background:#212121;color:#fff;border-radius:36px;padding:40px 56px">
      <h2 style="margin:0 0 8px">Garuda<span style="color:#FF6B5B">.pro</span></h2>
      <p style="color:#FFD43B;font-weight:600">{msg}</p>
      <p style="color:#ffffff99">You can close this tab and return to the app.</p>
      </div></body></html>
    """)


# ---- Dhan as a member's own broker (owner, 14 Dec 2026) ----
# Live prices still come from the Admin's Zerodha; the member's own account
# (holdings, funds, trades) comes from their own Dhan login.
class BrokerBody(BaseModel):
    broker: str = "zerodha"


@app.get("/api/broker")
def broker_get(request: Request):
    return dhan_client.settings(_uid(request))


@app.post("/api/broker")
def broker_set(request: Request, body: BrokerBody):
    r = dhan_client.set_broker(_uid(request), body.broker)
    kite._sessions.pop(_uid(request), None)
    return r


class DhanTokenBody(BaseModel):
    client_id: str = ""
    access_token: str = ""


@app.post("/api/dhan/token")
def dhan_token(request: Request, body: DhanTokenBody):
    return dhan_client.connect_with_token(_uid(request), body.client_id, body.access_token)


class DhanAppBody(BaseModel):
    client_id: str = ""
    app_id: str = ""
    app_secret: str = ""


@app.post("/api/dhan/app")
def dhan_app(request: Request, body: DhanAppBody):
    return dhan_client.save_app(_uid(request), body.client_id, body.app_id, body.app_secret)


@app.get("/api/dhan/login-url")
def dhan_login_url(request: Request):
    return dhan_client.login_url(_uid(request))


class DhanConsumeBody(BaseModel):
    token_id: str = ""


@app.post("/api/dhan/consume")
def dhan_consume(request: Request, body: DhanConsumeBody):
    return dhan_client.consume(_uid(request), body.token_id.strip())


@app.post("/api/dhan/disconnect")
def dhan_disconnect(request: Request):
    return dhan_client.disconnect(_uid(request))


@app.get("/dhan/callback")
def dhan_callback(request: Request):
    """Dhan's redirect URL points here with ?tokenId=. This public page hands
    the code to the member's open Garuda tab (same site), which finishes the
    login with its own sign-in — so the code is only ever used by its owner."""
    token_id = re.sub(r"[^A-Za-z0-9_\-.]", "", request.query_params.get("tokenId", "") or request.query_params.get("token_id", ""))[:400]
    back = "/app/settings?tab=zerodha" + (f"&dhan_token={urllib.parse.quote(token_id)}" if token_id else "&dhan=failed")
    text = "Dhan login received — taking you back to Garuda…" if token_id else "Dhan did not send a login back — please try again."
    return HTMLResponse(f"""<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Garuda Pro · Dhan</title></head>
    <body style="background:#E3DFD8;color:#212121;font-family:Manrope,Arial,sans-serif;display:grid;place-items:center;height:100vh;text-align:center;margin:0">
      <div style="background:#212121;color:#fff;border-radius:36px;padding:40px 56px;max-width:80vw">
      <h2 style="margin:0 0 8px">Garuda<span style="color:#FF6B5B">.pro</span></h2>
      <p style="color:#FFD43B;font-weight:600">{text}</p></div>
    <script>
      var sent = false;
      try {{ var bc = new BroadcastChannel('garuda-dhan'); bc.postMessage({{ tokenId: {json.dumps(token_id)} }}); sent = true }} catch (e) {{}}
      setTimeout(function () {{ if (sent && {json.dumps(bool(token_id))}) window.close(); setTimeout(function () {{ location.replace({json.dumps(back)}) }}, 600) }}, 900)
    </script></body></html>""")


# ---------------- Dashboard: live numbers (old Garuda logic, unchanged) ----------------
@app.get("/api/option-chain/underlyings")
def oc_underlyings():
    """Nifty50 / BankNifty / Sensex + every F&O stock (needs Zerodha)."""
    try:
        return option_chain.underlyings()
    except Exception as e:
        return {"error": f"Could not read the F&O list from Zerodha: {e}"}


@app.get("/api/option-chain")
def oc_chain(u: str = "NIFTY", expiry: str = ""):
    """The Option Chain page: market picture, chain, OI build-up, walls."""
    try:
        return option_chain.chain(u, expiry)
    except Exception as e:
        return {"error": f"Could not build the option chain: {e}"}


@app.get("/api/dashboard/scans")
def dashboard_scans(request: Request, member: str = ""):
    """Dashboard (owner 17 Dec 2026): Today's scans + this month's scan results
    for ONE person — the one looking by default; ?member=<id> for a teammate,
    ?member=all for the whole team. Each tab also lists who else scanned it today."""
    try:
        people = auth.list_users()
    except Exception:
        people = []
    names = {u["id"]: u.get("name") or u["id"] for u in people}
    return scan_board.board(member, _uid(request), names, people)


@app.get("/api/dashboard/intraday-five")
def dashboard_intraday_five(request: Request, spares: int = 0):
    """Top Movers → Intraday 5: today's checks of the five intraday stocks
    (and the spares with ?spares=1) — information only, never an order."""
    return intraday_five.status(_uid(request), bool(spares))


@app.get("/api/intraday-five/list")
def intraday_five_list():
    return intraday_five.get_list()


class IntradayFiveBody(BaseModel):
    main: list[str] = []
    spares: list[str] = []


@app.post("/api/admin/intraday-five/list")
def admin_intraday_five_list(body: IntradayFiveBody):
    """Admin changes the five stocks and the spares."""
    return intraday_five.set_list(body.main, body.spares)


class SymbolsBody(BaseModel):
    symbols: list[str] = []


@app.post("/api/admin/intraday-five/check")
def admin_intraday_five_check(request: Request, body: SymbolsBody):
    """The 5-year check: beta, daily move % and turnover per year."""
    return intraday_five.check(_uid(request), body.symbols)


@app.get("/api/dashboard/indices")
def dashboard_indices():
    """Live index quotes + the market phase (so old prices never look live)."""
    return {"indices": kite.index_quotes(),
            "phase": market_hours.phase(),
            "connected": bool(kite.is_connected().get("connected"))}


@app.get("/api/notifications")
def notifications_feed(request: Request):
    """The bell: new scans, evening results, scan reminders and alerts (last 3 days)."""
    u = getattr(request.state, "user", None) or {}
    return notifications.feed(_uid(request), u.get("role", ""), _user_names())


@app.post("/api/notifications/seen")
def notifications_seen(request: Request):
    return notifications.mark_seen(_uid(request))


@app.get("/api/dashboard/session")
def dashboard_session():
    """Market Session card: NIFTY day figures, opening range, expiry, next trading day / holiday."""
    return session_info.info()


@app.get("/api/dashboard/summary")
def dashboard_summary():
    """Breadth (Nifty 500), top gainers/losers (Nifty 100) and NIFTY PCR — cached a minute."""
    if not kite.is_connected().get("connected"):
        return {"connected": False, "market": None}
    try:
        return {"connected": True, "market": dashboard_data.market()}
    except Exception as e:
        return {"connected": True, "market": None, "error": f"Could not read the market: {e}"}


# ---------------- Markets → Sectors (old Garuda logic, unchanged) ----------------
_NOT_CONNECTED = "Not connected to Zerodha Kite — open Settings and connect first."


_sector_lock = threading.Lock()


@app.get("/api/markets/sector-rotation")
def markets_sector_rotation():
    """Every Nifty sector ranked vs NIFTY 50: returns, strength line, run age,
    breadth, money flow and rotation alerts (server-cached 4 minutes)."""
    if not kite.is_connected().get("connected"):
        return {"error": _NOT_CONNECTED}
    try:
        with _sector_lock:   # shown on every dashboard: many people at once = one Zerodha fetch
            return sector_rotation.snapshot()
    except Exception as e:
        return {"error": f"Could not build the sector rotation view: {e}"}


@app.get("/api/markets/heatmap")
def markets_heatmap(sector: str):
    """Today's % change of every stock in one sector."""
    symbols = SECTORS.get(sector)
    if not symbols:
        return {"sector": sector, "stocks": [], "error": "Unknown sector"}
    if not kite.is_connected().get("connected"):
        return {"sector": sector, "stocks": [], "error": _NOT_CONNECTED}
    return {"sector": sector, "stocks": kite.sector_heatmap(symbols)}


@app.get("/api/markets/fii-dii")
def markets_fii_dii(date: str = ""):
    """FII / DII / Pro / Retail & HNI: today's cash figures, the full derivatives
    split, each group's market view, and the last 20 days (NSE public files —
    works without Zerodha)."""
    try:
        return fii_flows.overview(date.strip())
    except Exception as e:
        return {"error": f"Could not read NSE's FII/DII files: {e}"}


@app.get("/api/markets/results")
def markets_results():
    """Upcoming result dates (and other board meetings), with F&O flag, industry
    and — when Zerodha is connected — live price."""
    try:
        return results_cal.calendar()
    except Exception as e:
        return {"error": f"Could not read NSE's result calendar: {e}"}


@app.get("/api/markets/results/company")
def markets_results_company(symbol: str):
    """One company: past result dates, last quarters, and its moves on result days."""
    try:
        return results_cal.company(symbol)
    except Exception as e:
        return {"error": f"Could not read {symbol}: {e}"}


@app.get("/api/markets/sector-leaders")
def markets_sector_leaders(sector: str, capital: float = 0, risk_pct: float = 1.0):
    """Which stocks to look at inside a sector, and what to do — rule-based, no AI cost."""
    if not kite.is_connected().get("connected"):
        return {"error": _NOT_CONNECTED}
    try:
        return sector_leaders.leaders(sector, capital, risk_pct)
    except Exception as e:
        return {"error": f"Could not scan {sector}: {e}"}


# ---------------- "Is my access set up?" — drives the setup banner ----------------
@app.get("/api/setup/status")
def setup_status(request: Request):
    uid = _uid(request)
    if dhan_client.broker_of(uid) == "dhan":
        # live data comes from the Admin's Zerodha — nothing for the member to set up here
        ks = kite.get_settings("admin")
        ks["shared_allowed"] = True
    else:
        ks = kite.get_settings(uid)
    kite_shared_av = bool(config.KITE_API_KEY and config.KITE_API_SECRET)
    kite_own_ready = ks["mode"] == "own" and ks["api_key"] and ks["has_secret"]
    kite_shared_ready = ks["shared_allowed"] and kite_shared_av
    kite_ok = bool(kite_own_ready or kite_shared_ready)
    if kite_ok:
        kite_reason = ""
    elif not ks["shared_allowed"]:
        kite_reason = "Shared Kite access is off for you — add your own Kite API key in Settings → Zerodha."
    elif not kite_shared_av:
        kite_reason = "Kite shared key isn't configured on the server — ask the Admin, or add your own key in Settings."
    else:
        kite_reason = "Add your own Kite API key and secret in Settings → Zerodha."

    ai = usage.get_ai_settings(uid)
    ai_shared_av = bool(config.ANTHROPIC_API_KEY)
    ai_own_ready = ai["mode"] == "own" and ai["has_key"]
    ai_prepaid_ready = ai["mode"] != "own" and ai_shared_av
    claude_ok = bool(ai_own_ready or ai_prepaid_ready)
    if claude_ok:
        claude_reason = ""
    elif ai["mode"] == "own":
        claude_reason = "Add your own Claude (Anthropic) API key in Settings → AI."
    else:
        claude_reason = "Claude shared key isn't configured — ask the Admin, or add your own key in Settings → AI."

    return {
        "kite": {"ok": kite_ok, "reason": kite_reason, "team": dhan_client.broker_of(uid) == "dhan"},
        "claude": {"ok": claude_ok, "reason": claude_reason},
    }


# ---------------- Admin: team list with online status ----------------
@app.get("/api/admin/team")
def admin_team():
    """Every login + whether they are online and when they were last active.
    (The old app also showed journal P&L; that returns when the Journal moves.)"""
    out = []
    for u in auth.list_users():
        uid = u["id"]
        pr = presence.get(uid)
        out.append({**u, "online": presence.is_online(uid), "last": pr.get("action") or "",
                    "seen": pr.get("seen") or "", "shared_allowed": kite.shared_allowed(uid)})
    return {"users": out}


@app.get("/api/admin/kite-sharing")
def admin_kite_sharing():
    out = [{"id": u["id"], "name": u.get("name", ""), "role": u.get("role", "user"),
            "shared_allowed": kite.shared_allowed(u["id"])} for u in auth.list_users()]
    return {"users": out, "shared_available": bool(config.KITE_API_KEY and config.KITE_API_SECRET)}


class KiteSharingBody(BaseModel):
    user_id: str
    allowed: bool


@app.post("/api/admin/kite-sharing")
def admin_set_kite_sharing(body: KiteSharingBody):
    return kite.set_shared_allowed(body.user_id, body.allowed)


# ---------------- Claude AI: key mode, key test, shared team balance ----------------
@app.get("/api/ai/settings")
def ai_settings(request: Request):
    s = usage.get_ai_settings(_uid(request))
    s["shared_available"] = bool(config.ANTHROPIC_API_KEY)
    return s


class AiSettingsBody(BaseModel):
    mode: str = "prepaid"          # prepaid = company key + team balance | own = user's key
    api_key: str = ""


@app.post("/api/ai/settings")
def ai_set_settings(request: Request, body: AiSettingsBody):
    uid = _uid(request)
    if body.mode == "own" and not (body.api_key or usage.get_ai_settings(uid).get("has_key")):
        return {"error": "Enter your Anthropic API key to use your own key."}
    return usage.set_ai_settings(uid, body.mode, body.api_key)


class AiTestBody(BaseModel):
    api_key: str = ""              # empty = test the key this user's scans would use


@app.post("/api/ai/test-key")
def ai_test_key(request: Request, body: AiTestBody):
    """Checks a Claude key with Anthropic's free model-list call (costs nothing)."""
    key = body.api_key.strip() or usage.api_key_for(_uid(request))
    if not key:
        return {"ok": False, "message": "No key to test yet."}
    try:
        r = requests.get("https://api.anthropic.com/v1/models", timeout=12,
                         headers={"x-api-key": key, "anthropic-version": "2023-06-01"})
    except Exception:
        return {"ok": False, "message": "Could not reach Anthropic — check the internet connection."}
    if r.status_code == 200:
        return {"ok": True, "message": "The key works."}
    if r.status_code in (401, 403):
        return {"ok": False, "message": "Anthropic did not accept this key — please check it."}
    return {"ok": False, "message": f"Anthropic answered {r.status_code} — please try again in a minute."}


@app.get("/api/ai/wallet")
def ai_wallet(request: Request):
    """Admin: the company balance + every member's own wallet.
    Member: ONLY their own wallet (owner, 14 Dec 2026) — never the company's."""
    if (getattr(request.state, "user", None) or {}).get("role") != "admin":
        return usage.my_wallet(_uid(request))
    w = usage.team_wallet()
    names = _user_names()
    w["members"] = [{"id": u["id"], "name": names.get(u["id"], u["id"]), **usage.my_wallet(u["id"])}
                    for u in auth.list_users() if u.get("role") != "admin" and u.get("active", True)]
    return w


class MyRechargeBody(BaseModel):
    amount_inr: float
    note: str = ""


@app.post("/api/ai/my-wallet/recharge")
def ai_my_recharge(request: Request, body: MyRechargeBody):
    """A member on their OWN Claude key records a recharge they did on Anthropic."""
    uid = _uid(request)
    if usage.get_ai_settings(uid).get("mode") != "own":
        return {"error": "You use the company key — the Admin gives your AI limit."}
    if body.amount_inr <= 0 or body.amount_inr > 1_000_000:
        return {"error": "Enter the amount you recharged, in rupees."}
    return usage.add_to_wallet(uid, body.amount_inr, body.note, uid)


class MyLowBody(BaseModel):
    amount_inr: float


@app.post("/api/ai/my-wallet/low-alert")
def ai_my_low(request: Request, body: MyLowBody):
    return usage.set_my_low_alert(_uid(request), body.amount_inr)


class AllotBody(BaseModel):
    uid: str
    amount_inr: float
    note: str = ""


@app.post("/api/admin/ai-wallet/allot")
def admin_ai_allot(request: Request, body: AllotBody):
    """Admin gives a company-key member an AI limit (or adds to it)."""
    if body.amount_inr <= 0 or body.amount_inr > 1_000_000:
        return {"error": "Enter the limit in rupees."}
    if not any(u["id"] == body.uid for u in auth.list_users()):
        return {"error": "No such member."}
    return usage.add_to_wallet(body.uid, body.amount_inr, body.note or "limit from Admin", _uid(request))


class RechargeBody(BaseModel):
    amount_inr: float
    note: str = ""


@app.post("/api/admin/ai-wallet/recharge")
def admin_ai_recharge(body: RechargeBody):
    if body.amount_inr <= 0 or body.amount_inr > 1_000_000:
        return {"error": "Enter the amount you recharged, in rupees."}
    return usage.team_recharge(body.amount_inr, body.note)


class LowAlertBody(BaseModel):
    amount_inr: float


@app.post("/api/admin/ai-wallet/low-alert")
def admin_ai_low_alert(body: LowAlertBody):
    return usage.set_low_alert(body.amount_inr)


# ---------------- is the saved-data folder kept between deploys? ----------------
_STORE_MARK = Path(config.data_path(".garuda-store"))
try:
    if not _STORE_MARK.exists():
        _STORE_MARK.write_text(time.strftime("%Y-%m-%dT%H:%M:%S"), encoding="utf-8")
except Exception:
    pass


def _data_mount() -> dict:
    """How /data is attached to this container (Linux/Docker only).
      named     — a Dokploy/Docker named volume: KEPT across redeploys ✔
      bind      — a folder on the server: KEPT ✔
      anonymous — Docker made a throw-away volume from the Dockerfile's VOLUME
                  line: a NEW EMPTY one on every redeploy ✘ (passwords go back
                  to GARUDA_ADMIN_PW, saved keys vanish)
      none      — not a separate mount at all: lost with the container ✘
      unknown   — not Linux / can't tell"""
    target = str(config.DATA_DIR)
    try:
        with open("/proc/self/mountinfo", encoding="utf-8") as f:
            rows = [ln.split() for ln in f]
    except OSError:
        return {"kind": "unknown", "detail": ""}
    hit = next((r for r in rows if len(r) > 4 and r[4] == target), None)
    if not hit:
        return {"kind": "none", "detail": ""}
    root = hit[3]
    m = re.search(r"/volumes/([^/]+)/_data", root)
    if m:
        name = m.group(1)
        kind = "anonymous" if re.fullmatch(r"[0-9a-f]{64}", name) else "named"
        return {"kind": kind, "detail": name if kind == "named" else name[:12]}
    return {"kind": "bind", "detail": root}


_MOUNT = _data_mount()
if _MOUNT["kind"] in ("anonymous", "none"):
    print(f"[garuda] WARNING: {config.DATA_DIR} is a {_MOUNT['kind']} mount — saved data "
          "(passwords, keys) will be LOST on the next redeploy. Add a named volume "
          "for /data in Dokploy (Advanced → Volumes).", flush=True)


@app.get("/api/admin/storage")
def admin_storage():
    """Where saved data lives and since when. If 'since' resets after every
    redeploy, the server's data folder is NOT kept — fix the Dokploy volume."""
    try:
        since = _STORE_MARK.read_text(encoding="utf-8").strip()
    except Exception:
        since = ""
    return {"data_dir": str(config.DATA_DIR), "since": since,
            "volume": bool(os.getenv("GARUDA_DATA_DIR")),
            "encrypted": True,
            "strong_secret": config.AUTH_SECRET != "garuda-dev-secret-change-in-production" and len(config.AUTH_SECRET) >= 24,
            "secret_from_env": config.AUTH_SECRET_FROM_ENV,
            "mount": _MOUNT["kind"], "mount_detail": _MOUNT["detail"],
            "kept": _MOUNT["kind"] in ("named", "bind", "unknown")}


# ---------------- symbols + today's last scan ----------------
@app.get("/api/symbols")
def symbols():
    return {"symbols": kite.equity_symbols()}


@app.get("/api/scanner/last")
def scanner_last(request: Request, key: str):
    """The user's most recent `key` scan, if it was run today."""
    row = scan_cache.get(_uid(request), key)
    return {"found": bool(row), **(row or {})}


@app.post("/api/scanner/last/clear")
def scanner_last_clear(request: Request, key: str):
    return {"ok": scan_cache.clear(_uid(request), key)}


# ---------------- Scanner: Options Buying / Selling (intraday) ----------------
class OptionScanBody(BaseModel):
    side: str                 # buying | selling
    target: str               # NIFTY | BANKNIFTY | SENSEX | STOCK
    symbol: str = ""          # the F&O stock, for target STOCK


def option_scan_key(side: str, target: str) -> str:
    """The 'last scan' slot: one per side and tab (the Stocks tab keeps the last stock)."""
    return f"options:{(side or '').lower()}:{(target or '').upper()}"


@app.post("/api/scanner/options")
def scanner_options(request: Request, body: OptionScanBody):
    res = option_scan.run(body.side, body.target, body.symbol)
    if not res.get("error"):
        res["run_by_name"] = _user_names().get(res.get("run_by"), res.get("run_by"))
        try:
            saved = history.save(
                option_scan.TITLES[res["side"]], res["label"], res["report"],
                subject=res["name"],
                meta={**{k: res.get(k) for k in ("side", "target", "kind", "spot", "as_of", "cost_usd",
                                                    "decision", "probs", "best", "expiry", "lot_size",
                                                    "card", "chart", "model")}})
            res["history_id"] = saved["id"]
            res["saved_at"] = f'{saved["date"]} · {saved["time"]}'
        except Exception:
            pass
        scan_cache.save(_uid(request), option_scan_key(body.side, body.target), res)
        try:
            option_scan.save_latest(res)
        except Exception:
            pass
    return res


@app.get("/api/scanner/options/latest")
def scanner_options_latest(side: str, target: str):
    """The team's latest report on this tab (stays until the next scan)."""
    row = option_scan.latest(side, target)
    name = (row or {}).get("name") or ("" if (target or "").upper() == "STOCK" else (target or "").upper())
    who = option_scan.running(side, name) if name else ""
    return {"found": bool(row), "payload": row,
            "running_by": _user_names().get(who, who) if who else ""}


# ---------------- Scan History (team-wide, owner 11 Dec 2026) ----------------
def _user_names() -> dict:
    try:
        return {u["id"]: u.get("name") or u["id"] for u in auth.list_users()}
    except Exception:
        return {}


@app.get("/api/history/list")
def history_list(month: str = ""):
    """Every team member's saved scans (newest first), optionally one month (YYYY-MM)."""
    names = _user_names()
    out = []
    for r in history.list_items(None):
        if month and not (r.get("created_at") or "").startswith(month):
            continue
        m = r.get("meta") or {}
        card = m.get("card") or {}
        r["user_name"] = names.get(r.get("user_id"), r.get("user_id") or "—")
        r["meta"] = {k: m.get(k) for k in ("side", "target", "kind", "spot", "decision", "probs", "best", "expiry")}
        r["meta"]["headline"] = card.get("headline") or ""
        res = m.get("result")      # the evening check (was dropped here, so the list never showed it)
        if isinstance(res, dict):
            r["meta"]["result"] = {k: res.get(k) for k in ("status", "pnl_inr", "how")}
            if isinstance(res.get("plain"), dict):      # the result without the safety exit
                r["meta"]["result"]["plain"] = {k: res["plain"].get(k) for k in ("status", "pnl_inr", "how")}
        out.append(r)
    months = sorted({(r.get("created_at") or "")[:7] for r in history.list_items(None) if r.get("created_at")}, reverse=True)
    return {"items": out, "months": months, "members": sorted(set(names.values())),
            "people": sorted(({"id": k, "name": v} for k, v in names.items()), key=lambda x: x["name"])}


@app.get("/api/history/item")
def history_item(id: str):
    r = history.get(id)
    if not r:
        return JSONResponse({"error": "That report is no longer saved."}, status_code=404)
    return {**r, "user_name": _user_names().get(r.get("user_id"), r.get("user_id") or "—")}


class IdsBody(BaseModel):
    ids: list[str]


def _range_args(start: str, end: str):
    import datetime as _dt
    try:
        a, b = _dt.date.fromisoformat(start), _dt.date.fromisoformat(end)
    except ValueError:
        return None
    return (a.isoformat(), b.isoformat()) if a <= b else (b.isoformat(), a.isoformat())


@app.get("/api/admin/history/range")
def admin_history_range(start: str, end: str, side: str = "", target: str = "", member: str = ""):
    """Admin Scan Analysis: every saved option scan in a date range (full reports)."""
    rng = _range_args(start, end)
    if not rng:
        return JSONResponse({"error": "Please pick a valid From and To date."}, status_code=400)
    names = _user_names()
    items = [{**r, "user_name": names.get(r.get("user_id"), r.get("user_id") or "—")}
             for r in scan_ledger.select(*rng, side, target, member)]
    return {"items": items, "summary": scan_ledger.summary([scan_ledger.row(r, names) for r in items]),
            "start": rng[0], "end": rng[1]}


@app.get("/api/admin/history/ledger.xlsx")
def admin_history_ledger(start: str, end: str, side: str = "", target: str = "", member: str = ""):
    """The same selection as an Excel ledger (one row per scan + a summary sheet)."""
    rng = _range_args(start, end)
    if not rng:
        return JSONResponse({"error": "Please pick a valid From and To date."}, status_code=400)
    names = _user_names()
    rows = [scan_ledger.row(r, names) for r in scan_ledger.select(*rng, side, target, member)]
    title = f"Garuda Pro — Option scans {rng[0]} to {rng[1]}"
    data = scan_ledger.workbook(rows, title)
    from fastapi.responses import Response
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="Garuda_Scan_Ledger_{rng[0]}_to_{rng[1]}.xlsx"'})


app.include_router(journal_api.router)   # Trade Journal (journal_api.py)
app.include_router(panchang_api.router)  # Panchang (panchang_api.py)
app.include_router(calc_api.router)  # Calculator (calc_api.py)
app.include_router(pro_api.router)  # phone alerts, bells, scorecard, swing scan, backup (pro_api.py)
app.include_router(screener_api.router)  # Stock Screener (screener_api.py)
app.include_router(analysis_api.router)  # My Analysis (analysis_api.py)
app.include_router(entry_scan_api.router)  # My Analysis Part 2 — ON TRIAL (entry_scan.py)


@app.on_event("startup")
def _start_result_checker():
    """The evening result checker runs by itself (15:45 IST, weekdays)."""
    scan_results.start_auto()
    journal.init()                  # Trade Journal tables (+ one-time copy of the old journal)
    option_chain.start_trail()      # Option Chain intraday OI trail (market hours only)
    jobs.start()                    # bells, phone alerts, trade watch, holdings news, swing scan, nightly backup (jobs.py)
    # screener_data.start_auto()    # Stock Screener nightly build — PAUSED: screener on hold (owner, 12 Dec 2026)


@app.post("/api/admin/history/check")
async def admin_history_check(request: Request):
    """Check results now for a date range (real 5-minute prices from Zerodha)."""
    body = await request.json()
    rng = _range_args(body.get("start", ""), body.get("end", ""))
    if not rng:
        return JSONResponse({"error": "Please pick a valid From and To date."}, status_code=400)
    return scan_results.start_background(*rng, force=bool(body.get("force")), by=request.state.user["id"])


@app.get("/api/admin/history/check-status")
def admin_history_check_status():
    return scan_results.status()


@app.post("/api/admin/history/delete")
def admin_history_delete(body: IdsBody):
    """Admin only (the /api/admin/ gate): remove saved scans."""
    return {"ok": True, "removed": history.delete_many(body.ids)}


@app.get("/api/scanner/options/stocks")
def scanner_options_stocks():
    if not kite.is_connected().get("connected"):
        return {"stocks": [], "error": "Connect Zerodha Kite to load the F&O stock list."}
    try:
        return {"stocks": option_data.fno_stocks()}
    except Exception as e:
        return {"stocks": [], "error": f"Could not load the F&O stock list: {e}"}


# ---------------- serve the built frontend (production) ----------------
# index.html = no-cache (it names every hashed bundle, so deploys land on next
# load); /assets/* = immutable (filenames carry a content hash).
_HTML_CACHE = "no-cache"
_ASSET_CACHE = "public, max-age=31536000, immutable"

_DIST = Path(config.FRONTEND_DIST)
if _DIST.is_dir():
    _assets = _DIST / "assets"
    if _assets.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets)), name="assets")

    @app.middleware("http")
    async def _cache_headers(request: Request, call_next):
        resp = await call_next(request)
        path = request.url.path
        if path.startswith("/assets/"):
            resp.headers["Cache-Control"] = _ASSET_CACHE
        elif not path.startswith("/api/"):
            resp.headers["Cache-Control"] = _HTML_CACHE
        return resp

    @app.get("/{full_path:path}")
    def spa(full_path: str):
        # serve a real file if it exists, else the SPA index (client-side routing)
        f = (_DIST / full_path).resolve()
        # never serve anything outside the dist folder (e.g. encoded ../ tricks)
        if full_path and f.is_file() and f.is_relative_to(_DIST.resolve()):
            return FileResponse(str(f))
        return FileResponse(str(_DIST / "index.html"))
