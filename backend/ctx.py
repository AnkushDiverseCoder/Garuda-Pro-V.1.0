"""
ctx.py — who is making the current request.

The auth middleware sets this once per request; kite_client, ai_scan and usage
all read it, so every connection, API key and rupee is attributed to the right
user without threading a `user` argument through every scanner module.
"""

import contextvars

_CURRENT = contextvars.ContextVar("garuda_current_user", default=None)


def set_current_user(uid):
    _CURRENT.set(uid)


def current_user() -> str:
    return _CURRENT.get() or "admin"
