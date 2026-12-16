"""
journal_images.py — chart pictures on a Trade Journal trade (owner, 16 Dec
2026: "Start with No. 3").

A member pastes or picks a chart screenshot on one of their trades, marked
"At entry", "At exit" or "Other". The browser shrinks it first (longest side
1600 px), so the server needs no image library.

  stored   <data>/journal_images/<user>/<trade id>-<random>.<png|jpg|webp>
  listed   on the trade (journal.trades.images: [{file, kind, at}])
  limits   6 pictures a trade, 4 MB each, PNG / JPEG / WebP only (checked by
           the file's first bytes, not its name)
Only the owner adds or removes; the Admin may view a member's pictures.
Deleting the trade deletes its pictures. The nightly backup includes them.
"""

import base64
import datetime
import re
import secrets
from pathlib import Path

import config
import journal

DIR = Path(config.data_path("journal_images"))
MAX_BYTES = 4 * 1024 * 1024
MAX_PER_TRADE = 6
KINDS = ("entry", "exit", "other")
_IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))
_SAFE = re.compile(r"^\d+-[0-9a-f]{12}\.(png|jpg|webp)$")
_MIME = {"png": "image/png", "jpg": "image/jpeg", "webp": "image/webp"}


def _kind_of(data: bytes) -> str | None:
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def _user_dir(user: str) -> Path:
    safe = re.sub(r"[^A-Za-z0-9_.-]", "_", str(user))[:64] or "unknown"
    return DIR / safe


def add(user: str, tid: int, content_b64: str, kind: str = "other") -> dict:
    t = journal.get(user, tid)
    if not t:
        raise ValueError("Trade not found.")
    have = t.get("images") or []
    if len(have) >= MAX_PER_TRADE:
        raise ValueError(f"A trade can have at most {MAX_PER_TRADE} pictures — remove one first.")
    b64 = str(content_b64 or "")
    if "," in b64[:80]:
        b64 = b64.split(",", 1)[1]           # a data URL
    try:
        data = base64.b64decode(b64, validate=True)
    except Exception:
        raise ValueError("That picture could not be read.")
    if len(data) > MAX_BYTES:
        raise ValueError("That picture is larger than 4 MB.")
    ext = _kind_of(data)
    if not ext:
        raise ValueError("Only PNG, JPEG or WebP pictures can be added.")
    folder = _user_dir(user)
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{int(tid)}-{secrets.token_hex(6)}.{ext}"
    (folder / name).write_bytes(data)
    item = {"file": name, "kind": kind if kind in KINDS else "other",
            "at": datetime.datetime.now(_IST).isoformat(timespec="minutes")}
    journal.set_images(tid, have + [item])
    return journal.get(user, tid)


def listing(owner: str, tid: int) -> list[dict] | None:
    """The trade's pictures as data URLs (the browser holds no file links)."""
    t = journal.get(owner, tid)
    if not t:
        return None
    out = []
    for it in t.get("images") or []:
        f = it.get("file", "")
        p = _user_dir(owner) / f
        if not _SAFE.match(f) or not p.is_file():
            continue
        ext = f.rsplit(".", 1)[1]
        out.append({**it, "data": f"data:{_MIME[ext]};base64,{base64.b64encode(p.read_bytes()).decode()}"})
    return out


def remove(user: str, tid: int, file: str) -> dict | None:
    t = journal.get(user, tid)
    if not t:
        return None
    have = t.get("images") or []
    keep = [x for x in have if x.get("file") != file]
    if _SAFE.match(file or "") and len(keep) != len(have):
        try:
            (_user_dir(user) / file).unlink()
        except OSError:
            pass
        journal.set_images(tid, keep)
    return journal.get(user, tid)


def remove_all(user: str, tid: int, images: list) -> None:
    """After the trade itself is deleted."""
    for it in images or []:
        f = it.get("file", "")
        if _SAFE.match(f):
            try:
                (_user_dir(user) / f).unlink()
            except OSError:
                pass


def backup_files() -> list[tuple[Path, str]]:
    """(path, name inside the zip) of every stored picture."""
    if not DIR.is_dir():
        return []
    return [(p, "journal_images/" + p.relative_to(DIR).as_posix()) for p in sorted(DIR.rglob("*")) if p.is_file()]

