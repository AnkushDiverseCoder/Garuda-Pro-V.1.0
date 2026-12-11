"""
secure_store.py — how Garuda Pro keeps saved keys safe on disk.

* Secrets (Kite API secret, today's Kite access token, Claude API keys) are
  ENCRYPTED before they are written (Fernet: AES-128 + HMAC). The key is
  derived from AUTH_SECRET, which lives only in the server's environment —
  never in the repo, never in the data files. A copy of the data folder alone
  reveals nothing.
* Files are written ATOMICALLY (temp file, then rename), so a crash or a
  redeploy in the middle of a save can never leave a half-written file, and
  they are readable by the server user only (chmod 600 on Linux).
* Old plain-text values are still read, and are encrypted on the next save
  (migrate_json() does it once at start-up).

If AUTH_SECRET is ever changed, saved secrets can no longer be read: people
re-enter their own key once. Logins in users.json are not affected.
"""

import base64
import hashlib
import json
import os
import tempfile
import threading
import time
from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken, MultiFernet

import config

PREFIX = "enc1:"
def _key(secret: str) -> Fernet:
    return Fernet(base64.urlsafe_b64encode(
        hashlib.sha256(("garuda-pro/secure-store/v1:" + secret).encode()).digest()))


# write with the current secret; still READ values sealed under the old public
# dev default (servers that never set AUTH_SECRET), re-sealed on the next save
_fernet = MultiFernet([_key(config.AUTH_SECRET)] +
                      [_key(s) for s in getattr(config, "LEGACY_SECRETS", []) if s != config.AUTH_SECRET])


def seal(value: str) -> str:
    """Encrypt a secret for storage ("" stays "")."""
    if not value or str(value).startswith(PREFIX):
        return value or ""
    return PREFIX + _fernet.encrypt(str(value).encode()).decode()


def unseal(value: str) -> str:
    """Decrypt a stored secret. Plain (old) values come back unchanged."""
    if not value:
        return ""
    if not str(value).startswith(PREFIX):
        return value
    try:
        return _fernet.decrypt(value[len(PREFIX):].encode()).decode()
    except (InvalidToken, ValueError):
        return ""          # encrypted under a different AUTH_SECRET: treat as not set


def write_text_atomic(path, text: str) -> None:
    """Write the whole file or nothing; owner-only permissions."""
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=f".{p.name}.", dir=str(p.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
            f.flush()
            os.fsync(f.fileno())
        try:
            os.chmod(tmp, 0o600)
        except OSError:
            pass
        os.replace(tmp, p)
    except Exception:
        try:
            os.unlink(tmp)
        except OSError:
            pass
        raise


def seal_rows(d: dict, fields) -> dict:
    """Copy of {uid: row} with the given fields encrypted. A secret that could
    not be opened on reading (kept aside in "_locked_<field>") is written back
    unchanged, so a read under the wrong key never wipes it."""
    out = {}
    for k, r in d.items():
        if not isinstance(r, dict):
            out[k] = r
            continue
        row = {x: y for x, y in r.items() if not str(x).startswith("_locked_")}
        for f in fields:
            if row.get(f):
                row[f] = seal(row[f])
            elif r.get(f"_locked_{f}"):
                row[f] = r[f"_locked_{f}"]
        out[k] = row
    return out


def unseal_rows(d: dict, fields) -> dict:
    """{uid: row} with the given fields decrypted (in place). A value that does
    not open is kept aside (never lost) and shown as not set."""
    for r in d.values():
        if isinstance(r, dict):
            for f in fields:
                if r.get(f):
                    raw = r[f]
                    r[f] = unseal(raw)
                    if not r[f] and str(raw).startswith(PREFIX):
                        r[f"_locked_{f}"] = raw
    return d


class SecureRows:
    """A {uid: row} JSON file with secret fields encrypted — safe to use from
    many requests at once:
      * one lock around every read-change-save (no lost updates),
      * reads come from memory and are re-read only when the file changes,
      * a file that exists but cannot be read is NEVER treated as empty — we
        keep the last good copy or the .bak written before each save, so a
        bad moment can't wipe everyone's saved keys.
    """

    def __init__(self, path, fields=()):
        self.path = Path(path)
        self.bak = Path(str(self.path) + ".bak")
        self.fields = tuple(fields)
        self.lock = threading.RLock()
        self._mtime = None
        self._rows = None

    def _parse(self, p: Path) -> dict:
        d = json.loads(p.read_text(encoding="utf-8"))
        if not isinstance(d, dict):
            raise ValueError("not a {uid: row} file")
        return d

    def read(self) -> dict:
        """A private, decrypted copy."""
        with self.lock:
            if not self.path.exists() and not self.bak.exists():
                return json.loads(json.dumps(self._rows)) if self._rows is not None else {}
            try:
                mtime = self.path.stat().st_mtime_ns
            except OSError:
                mtime = None
            if self._rows is None or mtime is None or mtime != self._mtime:
                raw = None
                for _ in range(3):
                    try:
                        raw = self._parse(self.path)
                        break
                    except Exception:
                        time.sleep(0.05)
                if raw is None and self._rows is None:
                    try:
                        raw = self._parse(self.bak)
                    except Exception:
                        raise RuntimeError(f"{self.path.name} cannot be read — refusing to treat it as empty")
                if raw is not None:
                    self._rows = unseal_rows(raw, self.fields)
                    self._mtime = mtime
            return json.loads(json.dumps(self._rows))

    def write(self, d: dict) -> None:
        with self.lock:
            if self.path.exists():
                try:
                    self._parse(self.path)                 # back up only a good file
                    write_text_atomic(self.bak, self.path.read_text(encoding="utf-8"))
                except Exception:
                    pass
            write_text_atomic(self.path, json.dumps(seal_rows(d, self.fields), indent=1))
            self._rows = json.loads(json.dumps(d))
            try:
                self._mtime = self.path.stat().st_mtime_ns
            except OSError:
                self._mtime = None


def migrate_json(path, fields) -> None:
    """Encrypt any plain-text secret still sitting in a {uid: row} file."""
    p = Path(path)
    if not p.exists():
        return
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return
    plain = any(isinstance(r, dict) and r.get(f) and not str(r[f]).startswith(PREFIX)
                for r in d.values() for f in fields)
    if plain:
        write_text_atomic(p, json.dumps(seal_rows(d, fields), indent=1))
        return
    # sealed under an older secret? open with any known key, seal with the current one
    # (a value no key opens is kept exactly as it is — see seal_rows)
    try:
        fresh = seal_rows(unseal_rows(json.loads(json.dumps(d)), fields), fields)
        if any(isinstance(r, dict) and r.get(f) and not _opens_with_primary(r[f])
               for r in d.values() for f in fields):
            write_text_atomic(p, json.dumps(fresh, indent=1))
    except Exception:
        pass


def _opens_with_primary(v: str) -> bool:
    try:
        _fernet._fernets[0].decrypt(str(v)[len(PREFIX):].encode())
        return True
    except Exception:
        return False
