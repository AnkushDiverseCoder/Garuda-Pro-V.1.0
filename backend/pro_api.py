"""
pro_api.py — routes for the 14 Dec 2026 additions:

  Alerts     GET  /api/alerts/settings            phone alerts (devices + kinds) + market bells
             POST /api/push/subscribe | /api/push/unsubscribe | /api/push/kinds | /api/push/test
             POST /api/bells                      my bell times / on-off
  Scorecard  GET  /api/scorecard?period=1m|3m|12m|all&instrument=
  Swing      GET  /api/swing                      latest picks, picks being followed, closed ones
             POST /api/admin/swing/run            run it now (Admin)
  Watchlist  GET  /api/watchlist   POST /api/watchlist | /api/watchlist/remove | /api/watchlist/rearm
  Backup     GET  /api/admin/backup               download a fresh backup (.zip)
             GET  /api/admin/backups              nightly backups kept on the server
             GET  /api/admin/backups/{name}       download one of them
             GET  /api/admin/jobs                 last runs of the automatic checks
"""

from fastapi import APIRouter, Body, Request
from fastapi.responses import FileResponse, Response

import backup
import bells
import jobs
import push
import scorecard
import swing_trades
import watchlist

router = APIRouter()


def _uid(request: Request) -> str:
    return request.state.user["id"]


# ---------------- phone alerts + bells ----------------
@router.get("/api/alerts/settings")
def alerts_settings(request: Request):
    return {**push.settings(_uid(request)), "bells": bells.get(_uid(request))}


@router.post("/api/push/subscribe")
def push_subscribe(request: Request, payload: dict = Body(...)):
    origin = f"{request.url.scheme}://{request.url.netloc}"
    return push.subscribe(_uid(request), payload.get("subscription") or {}, payload.get("name") or "", origin)


@router.post("/api/push/unsubscribe")
def push_unsubscribe(request: Request, payload: dict = Body(...)):
    return push.unsubscribe(_uid(request), payload.get("id") or "", payload.get("endpoint") or "")


@router.post("/api/push/kinds")
def push_kinds(request: Request, payload: dict = Body(...)):
    return push.set_kinds(_uid(request), payload.get("kinds") or {})


@router.post("/api/push/test")
def push_test(request: Request):
    return push.test(_uid(request))


@router.post("/api/bells")
def bells_save(request: Request, payload: dict = Body(...)):
    return {"bells": bells.save(_uid(request), payload.get("bells") or [])}


# ---------------- scan scorecard ----------------
@router.get("/api/scorecard")
def scorecard_get(period: str = "3m", instrument: str = ""):
    return scorecard.build(period if period in ("1m", "3m", "12m", "all") else "3m", instrument)


# ---------------- swing scan ----------------
@router.get("/api/swing")
def swing_get():
    return swing_trades.today_view()


@router.post("/api/admin/swing/run")
def swing_run(request: Request):
    return swing_trades.start(_uid(request))


# ---------------- watchlist ----------------
@router.get("/api/watchlist")
def watchlist_get(request: Request):
    return watchlist.view(_uid(request))


@router.post("/api/watchlist")
def watchlist_save(request: Request, payload: dict = Body(...)):
    return watchlist.save(_uid(request), payload)


@router.post("/api/watchlist/remove")
def watchlist_remove(request: Request, payload: dict = Body(...)):
    return watchlist.remove(_uid(request), str(payload.get("id") or ""))


@router.post("/api/watchlist/rearm")
def watchlist_rearm(request: Request, payload: dict = Body(...)):
    return watchlist.rearm(_uid(request), str(payload.get("id") or ""))


# ---------------- backup (Admin — the /api/admin/ gate) ----------------
@router.get("/api/admin/backup")
def backup_now():
    data, _ = backup.make_bytes()
    return Response(data, media_type="application/zip",
                    headers={"Content-Disposition": f'attachment; filename="{backup.file_name()}"'})


@router.get("/api/admin/backups")
def backup_list():
    return backup.listing()


@router.get("/api/admin/backups/{name}")
def backup_saved(name: str):
    p = backup.saved_path(name)
    if not p:
        return Response('{"error":"Backup not found."}', status_code=404, media_type="application/json")
    return FileResponse(str(p), media_type="application/zip", filename=p.name)


@router.get("/api/admin/jobs")
def jobs_log():
    return {"runs": list(reversed(jobs.log))}
