"""
backup.py — Admin backup (owner, 14 Dec 2026).

One .zip with everything the team has entered: logins, Trade Journal, scan
history and results, AI wallets, broker settings (keys stay encrypted),
calculator plans, alerts, Trade Journal chart pictures… Market-data caches are left out (they
rebuild by themselves).

  * Download now: Settings → Backup → "Download backup".
  * Automatic: one backup every night (about 2:30 am) kept in the data
    folder's `backups/`; the newest 14 are kept, older ones removed.

The server's secret key file is never put in a backup, so a backup on its own
cannot unlock the saved keys or forge a login.
"""

import datetime
import io
import json
import os
import sqlite3
import tempfile
import zipfile
from pathlib import Path

import config
import market_hours as mh

DATA = Path(config.DATA_DIR)
DIR = DATA / "backups"
KEEP = 14

# data the team made — everything else at the top of the data folder is a cache
_KEEP_EXT = (".json", ".jsonl", ".db")
_SKIP = {
    "vapid.json",                                       # made again by itself
    "fii_dii_history.json", "fund_filings.json", "fund_snapshot.json", "oi_baseline.json",
    "option_latest.json", "participant_oi.json", "portfolio_caps.json", "quality_list.json",
    "scan_cache.json", "screener_indices.json", "screener_snapshot.json", "stock_universe.json",
    "sessions.json", "presence.json", "swing_prices.json",
}


def _files() -> list[Path]:
    out = []
    for p in sorted(DATA.iterdir()):
        if not p.is_file() or p.name.startswith(".") or p.name in _SKIP:
            continue
        if p.suffix.lower() in _KEEP_EXT:
            out.append(p)
    return out


def _add_db(z: zipfile.ZipFile, p: Path) -> None:
    """A consistent copy of a live SQLite database (never half-written)."""
    fd, tmp = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    try:
        src = sqlite3.connect(str(p))
        dst = sqlite3.connect(tmp)
        with dst:
            src.backup(dst)
        src.close()
        dst.close()
        z.write(tmp, p.name)
    finally:
        try:
            os.remove(tmp)
        except OSError:
            pass


def make_bytes() -> tuple[bytes, dict]:
    buf = io.BytesIO()
    files = _files()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for p in files:
            try:
                _add_db(z, p) if p.suffix.lower() == ".db" else z.write(p, p.name)
            except Exception:
                pass
        # Trade Journal chart pictures (journal_images/<user>/…), 16 Dec 2026
        import journal_images
        pics = journal_images.backup_files()
        for p, arc in pics:
            try:
                z.write(p, arc)
            except Exception:
                pass
        info = {"made_at": mh.now_ist().isoformat(timespec="seconds"), "app": "Garuda Pro",
                "files": [p.name for p in files], "journal_pictures": len(pics)}
        z.writestr("BACKUP-INFO.json", json.dumps(info, indent=1))
    return buf.getvalue(), info


def file_name(stamp: datetime.datetime | None = None) -> str:
    t = stamp or mh.now_ist()
    return f"Garuda-Pro-backup-{t.strftime('%Y-%m-%d-%H%M')}.zip"


def save_nightly() -> str:
    """Write tonight's backup into backups/ and keep the newest 14."""
    DIR.mkdir(parents=True, exist_ok=True)
    data, _ = make_bytes()
    name = file_name()
    tmp = DIR / (name + ".part")
    tmp.write_bytes(data)
    os.replace(tmp, DIR / name)
    for old in sorted(DIR.glob("Garuda-Pro-backup-*.zip"))[:-KEEP]:
        try:
            old.unlink()
        except OSError:
            pass
    return name


def listing() -> dict:
    rows = []
    if DIR.exists():
        for p in sorted(DIR.glob("Garuda-Pro-backup-*.zip"), reverse=True):
            st = p.stat()
            rows.append({"name": p.name, "size": st.st_size,
                         "made_at": datetime.datetime.fromtimestamp(st.st_mtime, mh.IST).replace(tzinfo=None).isoformat(timespec="minutes")})
    return {"saved": rows, "keep": KEEP, "files_in_backup": [p.name for p in _files()]}


def saved_path(name: str) -> Path | None:
    """Only a real saved backup's file name — never any other path."""
    if not name.startswith("Garuda-Pro-backup-") or not name.endswith(".zip") or "/" in name or "\\" in name or ".." in name:
        return None
    p = DIR / name
    return p if p.is_file() else None
