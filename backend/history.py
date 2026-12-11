"""
history.py — saved "Scan History".
Every completed AI scan (Akhilesh, Bank Nifty, Nifty / Stock option scans) is
appended here so the team can revisit and re-download the report as a PDF later.
Stored as JSON-lines next to the backend so it survives restarts — same simple
pattern as usage.py's api_usage.jsonl.
"""

import json
import threading
import re
import uuid
import datetime
from pathlib import Path

import config
import ctx  # who ran the current scan (per-request contextvar)
_LOG = Path(config.data_path("scan_history.jsonl"))
# Records saved before per-user attribution existed have no "user_id".
LEGACY = "__legacy__"
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))

# Safety cap so the file can never grow without bound (years of scans).
_LOCK = threading.Lock()    # one writer at a time (scan save / result update)
_MAX_RECORDS = 5000      # ~4 years of a desk's daily scans (monthly analysis needs them)


def _now_ist() -> datetime.datetime:
    return datetime.datetime.now(_IST)


def _plain(md: str) -> str:
    """A readable one-line snippet, whether the report is markdown or HTML.

    The calculators file rich HTML reports (they carry charts). Slicing those
    raw showed the reader a wall of <div style="..."> instead of a sentence, so
    tags and style blocks are stripped for the list preview only — the stored
    report itself is never altered.
    """
    txt = re.sub(r"<(script|style|svg)[^>]*>.*?</>", " ", md,
                 flags=re.S | re.I)          # whole chart/style blocks, not just their tags
    txt = re.sub(r"<[^>]+>", " ", txt)       # any remaining tags
    txt = txt.replace("&nbsp;", " ").replace("&amp;", "&")
    txt = txt.replace("&lt;", "<").replace("&gt;", ">")
    txt = re.sub(r"[#*_`|>-]{2,}", " ", txt)  # markdown rules and table pipes
    return " ".join(txt.split())


def save(scan_name: str, title: str, report_md: str,
         subject: str = "", meta: dict | None = None) -> dict:
    """Append one completed scan. Returns light info (id + when saved)."""
    now = _now_ist()
    rec = {
        "id": uuid.uuid4().hex[:12],
        "user_id": ctx.current_user(),                 # who ran this scan
        "scan_name": (scan_name or "Scan").strip(),   # group key (feature name)
        "title": (title or "").strip(),               # specific report label
        "subject": (subject or "").strip(),            # optional symbol
        "report_md": report_md or "",
        "meta": meta or {},
        "created_at": now.isoformat(timespec="seconds"),
        "date": now.strftime("%d %b %Y"),
        "time": now.strftime("%I:%M %p"),
    }
    try:
        with _LOCK:
            with _LOG.open("a", encoding="utf-8") as f:
                f.write(json.dumps(rec, ensure_ascii=False) + "\n")
            _trim()
    except Exception:
        pass
    return {"id": rec["id"], "created_at": rec["created_at"],
            "date": rec["date"], "time": rec["time"]}


def _read() -> list[dict]:
    if not _LOG.exists():
        return []
    out = []
    for line in _LOG.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            out.append(json.loads(line))
        except Exception:
            pass
    return out


def _write_all(rows: list[dict]) -> None:
    with _LOG.open("w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")


def _trim() -> None:
    rows = _read()
    if len(rows) > _MAX_RECORDS:
        rows.sort(key=lambda r: r.get("created_at", ""))
        _write_all(rows[-_MAX_RECORDS:])


def _match(rec: dict, for_user) -> bool:
    """for_user: None = everyone; LEGACY = only un-attributed rows; else = that user id."""
    uid = rec.get("user_id") or ""
    if for_user is None:
        return True
    if for_user == LEGACY:
        return uid == ""
    return uid == for_user


def list_items(for_user=None) -> list[dict]:
    """Light list (newest first) — omits the big report body for speed.

    for_user scopes the result: None returns every scan (admin 'Everyone'),
    a user id returns only that person's scans, LEGACY returns older
    un-attributed scans.
    """
    rows = _read()
    rows.sort(key=lambda r: r.get("created_at", ""), reverse=True)
    out = []
    for r in rows:
        if not _match(r, for_user):
            continue
        preview = _plain(r.get("report_md") or "")
        out.append({
            "id": r.get("id"),
            "user_id": r.get("user_id") or "",
            "scan_name": r.get("scan_name"),
            "title": r.get("title"),
            "subject": r.get("subject"),
            "created_at": r.get("created_at"),
            "date": r.get("date"),
            "time": r.get("time"),
            "meta": r.get("meta", {}),
            "preview": preview[:180],
        })
    return out


def summary_by_user() -> list[dict]:
    """Per-user activity: how many scans each person ran, broken down by scan
    type, with the most recent timestamp. Un-attributed rows bucket under
    user_id "" (LEGACY). Newest / busiest first."""
    agg: dict[str, dict] = {}
    for r in _read():
        uid = r.get("user_id") or ""
        a = agg.setdefault(uid, {"user_id": uid, "total": 0, "by_scan": {}, "last_at": ""})
        a["total"] += 1
        name = r.get("scan_name") or "Scan"
        a["by_scan"][name] = a["by_scan"].get(name, 0) + 1
        ca = r.get("created_at", "")
        if ca > a["last_at"]:
            a["last_at"] = ca
    out = list(agg.values())
    out.sort(key=lambda x: x["total"], reverse=True)
    return out


def get(item_id: str) -> dict | None:
    for r in _read():
        if r.get("id") == item_id:
            return r
    return None


def delete_many(item_ids) -> int:
    """Remove several saved scans in one pass.

    Deleting them one at a time would read and rewrite the whole file for
    every id, which on a long history is both slow and a chance for a partial
    write to leave the list half-deleted. Permission is NOT checked here -
    the caller must have already established which ids this user may remove.
    """
    wanted = {i for i in (item_ids or []) if i}
    if not wanted:
        return 0
    with _LOCK:
        rows = _read()
        kept = [r for r in rows if r.get("id") not in wanted]
        removed = len(rows) - len(kept)
        if not removed:
            return 0
        try:
            _write_all(kept)
        except Exception:
            return 0
        return removed


def delete(item_id: str) -> bool:
    rows = _read()
    kept = [r for r in rows if r.get("id") != item_id]
    if len(kept) == len(rows):
        return False
    try:
        _write_all(kept)
    except Exception:
        return False
    return True


def update_meta(item_id: str, patch: dict) -> bool:
    """Merge `patch` into one saved scan's meta (used by the result checker)."""
    with _LOCK:
        rows = _read()
        hit = False
        for r in rows:
            if r.get("id") == item_id:
                r["meta"] = {**(r.get("meta") or {}), **patch}
                hit = True
        if hit:
            _write_all(rows)
        return hit
