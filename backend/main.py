"""
main.py — Garuda Pro backend (FastAPI)
--------------------------------------
Phase 1 = the login / request skeleton only. No business logic yet: market data,
scanners, journal etc. move over later, one at a time, as the owner says.

Deployment is the SAME as the old Garuda Investment app (see ../Dockerfile):
one container, this app serves the built frontend AND /api on $PORT (8000).

Run locally:
    cd backend
    pip install -r requirements.txt
    python -m uvicorn main:app --port 8000 --reload

Endpoints:
    GET  /api/health                    -> {ok: true}            (public)
    POST /api/auth/login                -> {token, user}         (public)
    GET  /api/auth/recovery-available   -> {available}           (public)
    POST /api/auth/admin-recover        -> admin password reset  (public, throttled)
    GET  /api/auth/me                   -> the logged-in user
    POST /api/auth/change-password
    GET  /api/admin/users               (admin only)
    POST /api/admin/reset-password|set-active|create-user|delete-user (admin only)
"""

import hmac
import mimetypes
import time
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

import auth
import config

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
_PUBLIC = {"/api/health", "/api/auth/login",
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
    return await call_next(request)


def _uid(request: Request) -> str:
    """The logged-in user's id (set by the auth middleware)."""
    u = getattr(request.state, "user", None) or {}
    return u.get("id", "unknown")


# ---------------- auth ----------------
class LoginBody(BaseModel):
    username: str
    password: str


@app.post("/api/auth/login")
def login(request: Request, body: LoginBody):
    ip = (request.client.host if request.client else "") or ""
    user = auth.check(body.username, body.password, ip)
    if not user:
        return JSONResponse({"error": "Invalid login id or password."}, status_code=401)
    return {"token": auth.make_token(user), "user": user}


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
    ip = (request.client.host if request.client else "?") or "?"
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
    ok, msg = auth.admin_set_password("admin", body.new_password)
    if not ok:
        return JSONResponse({"error": msg}, status_code=400)
    _recover_tries.pop(ip, None)
    return {"ok": True, "message": "Admin password reset. Please sign in with the new password."}


class PwBody(BaseModel):
    old_password: str = ""
    new_password: str


@app.post("/api/auth/change-password")
def change_password(request: Request, body: PwBody):
    ok, msg = auth.change_password(_uid(request), body.old_password, body.new_password)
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
    return {"ok": True, "app": "garuda-pro", "phase": "ui-foundation"}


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
