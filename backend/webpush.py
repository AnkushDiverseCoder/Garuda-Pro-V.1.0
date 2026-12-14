"""
webpush.py — send a phone / browser notification (Web Push) with no extra
package: only `cryptography` (already used) and `requests`.

  * VAPID (RFC 8292): the server's own key pair, made once and kept in the
    data folder (private key encrypted). The public key goes to the browser
    when someone turns alerts on.
  * Message encryption (RFC 8291, "aes128gcm"): every message is encrypted for
    that one phone, so the push service (Google / Apple / Mozilla) carries it
    without being able to read it.
"""

import base64
import json
import os
import struct
import time
import urllib.parse

import requests
from cryptography.hazmat.primitives import hashes, hmac, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

import config
import secure_store as ss

_KEYFILE = config.data_path("vapid.json")


def b64u(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).decode().rstrip("=")


def unb64u(s: str) -> bytes:
    s = str(s or "")
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def _pub_raw(pub) -> bytes:
    return pub.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)


_cached = None


def _keys():
    """(private_key, public_key_b64url) — made once, then read from vapid.json."""
    global _cached
    if _cached:
        return _cached
    priv = None
    try:
        with open(_KEYFILE, encoding="utf-8") as f:
            d = json.load(f)
        pem = ss.unseal(d.get("private_pem", "")).encode()
        priv = serialization.load_pem_private_key(pem, password=None)
    except Exception:
        priv = None
    if priv is None:
        priv = ec.generate_private_key(ec.SECP256R1())
        pem = priv.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                 serialization.NoEncryption()).decode()
        ss.write_text_atomic(_KEYFILE, json.dumps({"private_pem": ss.seal(pem),
                                                   "public": b64u(_pub_raw(priv.public_key()))}))
    _cached = (priv, b64u(_pub_raw(priv.public_key())))
    return _cached


def public_key() -> str:
    return _keys()[1]


def _hmac(key: bytes, data: bytes) -> bytes:
    h = hmac.HMAC(key, hashes.SHA256())
    h.update(data)
    return h.finalize()


def encrypt(payload: bytes, p256dh_b64: str, auth_b64: str) -> bytes:
    """RFC 8291 aes128gcm body for one subscription."""
    ua_pub = unb64u(p256dh_b64)
    auth = unb64u(auth_b64)
    ua_key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), ua_pub)
    as_priv = ec.generate_private_key(ec.SECP256R1())
    as_pub = _pub_raw(as_priv.public_key())
    shared = as_priv.exchange(ec.ECDH(), ua_key)
    prk_key = _hmac(auth, shared)
    ikm = _hmac(prk_key, b"WebPush: info\x00" + ua_pub + as_pub + b"\x01")
    salt = os.urandom(16)
    prk = _hmac(salt, ikm)
    cek = _hmac(prk, b"Content-Encoding: aes128gcm\x00\x01")[:16]
    nonce = _hmac(prk, b"Content-Encoding: nonce\x00\x01")[:12]
    ct = AESGCM(cek).encrypt(nonce, payload + b"\x02", None)
    return salt + struct.pack("!L", 4096) + bytes([len(as_pub)]) + as_pub + ct


def _jwt(aud: str, sub: str) -> str:
    priv, _ = _keys()
    head = b64u(json.dumps({"typ": "JWT", "alg": "ES256"}, separators=(",", ":")).encode())
    body = b64u(json.dumps({"aud": aud, "exp": int(time.time()) + 12 * 3600, "sub": sub}, separators=(",", ":")).encode())
    der = priv.sign(f"{head}.{body}".encode(), ec.ECDSA(hashes.SHA256()))
    r, s = decode_dss_signature(der)
    return f"{head}.{body}.{b64u(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))}"


def send(sub: dict, message: dict, contact: str = "", ttl: int = 6 * 3600) -> int:
    """Send one message to one subscription. Returns the HTTP status
    (201 = delivered to the push service; 404 / 410 = that phone is gone)."""
    ep = sub.get("endpoint") or ""
    keys = sub.get("keys") or {}
    u = urllib.parse.urlparse(ep)
    if u.scheme != "https" or not u.netloc:
        return 400
    body = encrypt(json.dumps(message).encode(), keys.get("p256dh", ""), keys.get("auth", ""))
    claim = contact if contact.startswith(("https://", "mailto:")) else "mailto:alerts@garuda-pro.invalid"
    headers = {
        "Authorization": f"vapid t={_jwt(f'{u.scheme}://{u.netloc}', claim)}, k={public_key()}",
        "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
        "TTL": str(ttl), "Urgency": "high",
    }
    try:
        return requests.post(ep, data=body, headers=headers, timeout=15).status_code
    except Exception:
        return 0
