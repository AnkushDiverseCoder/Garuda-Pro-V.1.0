"""
dhan_client.py — Garuda Pro: Dhan as a member's own broker (owner, 14 Dec 2026).

Two team members trade on Dhan, not Zerodha. For them:
  * LIVE MARKET DATA (prices, scans, option chain) still comes from Zerodha —
    the Admin's daily Zerodha login is borrowed for data only (kite_client
    maps the member to it). Dhan's paid data service is never needed.
  * THEIR OWN ACCOUNT (holdings, positions, funds, orders, today's trades)
    comes from THEIR OWN Dhan login, through `DhanAccount` below, which answers
    with the same shapes Kite does — so My Broker and the Journal import reuse
    the Zerodha code unchanged. A Dhan member can never see the Admin's account.

The Admin always stays on Zerodha (his login feeds the team's live data).

Dhan login (DhanHQ v2): either
  * paste an access token made on web.dhan.co (Profile → Trading & Data APIs;
    valid 24 hours), or
  * save an API key + secret once, then log in each day with one click
    (generate-consent → Dhan's login page → /dhan/callback?tokenId → consume).
A live token is renewed for another 24 hours when it is near its end.
"""

import datetime
import re
import time

import requests

import config
import market_hours as mh
import secure_store as ss
from ctx import current_user

API = "https://api.dhan.co/v2"
AUTH = "https://auth.dhan.co"
_TIMEOUT = 15

_FILE = config.data_path("user_dhan.json")
_SECRET = ("access_token", "app_secret")
_STORE = ss.SecureRows(_FILE, _SECRET)
ss.migrate_json(_FILE, _SECRET)

BROKERS = ("zerodha", "dhan")
LABEL = {"zerodha": "Zerodha", "dhan": "Dhan"}


def _rows() -> dict:
    return _STORE.read()


def _save(d: dict) -> None:
    _STORE.write(d)


def _now() -> datetime.datetime:
    return mh.now_ist().replace(tzinfo=None)


# ---------------- which broker ----------------
def broker_of(uid=None) -> str:
    uid = uid or current_user()
    if uid == "admin":
        return "zerodha"
    return "dhan" if (_rows().get(uid) or {}).get("broker") == "dhan" else "zerodha"


def set_broker(uid: str, broker: str) -> dict:
    if uid == "admin":
        return {"error": "The Admin stays on Zerodha — his login gives the team its live prices."}
    with _STORE.lock:
        d = _rows()
        row = d.get(uid, {})
        row["broker"] = "dhan" if broker == "dhan" else "zerodha"
        d[uid] = row
        _save(d)
    _cache.pop(uid, None)
    return settings(uid)


# ---------------- talking to Dhan ----------------
class DhanError(Exception):
    pass


def _err_text(r) -> str:
    try:
        j = r.json()
        msg = j.get("errorMessage") or j.get("message") or j.get("remarks") or ""
        code = j.get("errorCode") or ""
        if code == "DH-901" or r.status_code == 401:
            return "Dhan says the login has ended or is not valid — please connect Dhan again."
        if code == "DH-902":
            return "API access is not turned on in your Dhan account (Dhan → Profile → Trading & Data APIs)."
        return f"Dhan: {msg or r.status_code}"
    except Exception:
        return f"Dhan did not answer properly (HTTP {r.status_code})."


def _get(token: str, path: str, client_id: str = ""):
    h = {"access-token": token, "Accept": "application/json"}
    if client_id:
        h["client-id"] = client_id
    r = requests.get(API + path, headers=h, timeout=_TIMEOUT)
    if r.status_code >= 400:
        raise DhanError(_err_text(r))
    try:
        return r.json()
    except ValueError:
        return {}


def _row(uid=None) -> dict:
    return _rows().get(uid or current_user()) or {}


def _live_token(uid=None) -> tuple[str, str]:
    """(token, client_id) if this user has a Dhan login that has not run out."""
    row = _row(uid)
    tok, exp = row.get("access_token") or "", row.get("expiry") or ""
    if not tok:
        return "", ""
    if exp and exp < _now().isoformat(timespec="seconds"):
        return "", ""
    return tok, row.get("client_id") or ""


def _store_login(uid: str, token: str, client_id: str, name: str = "", expiry: str = "") -> None:
    with _STORE.lock:
        d = _rows()
        row = d.get(uid, {})
        row.update(access_token=token.strip(), client_id=(client_id or row.get("client_id") or "").strip(),
                   expiry=expiry or (_now() + datetime.timedelta(hours=24)).isoformat(timespec="seconds"),
                   connected_at=_now().isoformat(timespec="minutes"))
        if name:
            row["name"] = name
        d[uid] = row
        _save(d)
    _cache.pop(uid, None)


def _iso_expiry(v) -> str:
    s = str(v or "").strip().replace("T", " ")[:19]
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M"):
        try:
            return datetime.datetime.strptime(s, fmt).isoformat(timespec="seconds")
        except ValueError:
            continue
    return ""


def _renew_if_due(uid: str) -> None:
    """Dhan lets a live token be renewed for another 24 h — do it in its last 4 hours."""
    row = _row(uid)
    tok, exp = row.get("access_token"), row.get("expiry") or ""
    if not tok or not exp or not row.get("client_id"):
        return
    left = datetime.datetime.fromisoformat(exp) - _now()
    if left > datetime.timedelta(hours=4) or left <= datetime.timedelta(0):
        return
    try:
        r = requests.get(API + "/RenewToken", headers={"access-token": tok, "dhanClientId": row["client_id"]}, timeout=_TIMEOUT)
        if r.status_code < 400:
            j = r.json()
            if j.get("accessToken"):
                _store_login(uid, j["accessToken"], row["client_id"], j.get("dhanClientName") or "", _iso_expiry(j.get("expiryTime")))
    except Exception:
        pass


# 60-second memory of "is the Dhan login working" per user
_cache: dict = {}


def status(uid=None, force: bool = False) -> dict:
    uid = uid or current_user()
    c = _cache.get(uid)
    if c and not force and time.time() - c["ts"] < 60:
        return c["v"]
    _renew_if_due(uid)
    tok, cid = _live_token(uid)
    row = _row(uid)
    v = {"connected": False, "name": row.get("name") or "", "client_id": row.get("client_id") or "", "error": ""}
    if tok:
        try:
            _get(tok, "/profile", cid)
            v["connected"] = True
        except DhanError as e:
            v["error"] = str(e)
        except Exception:
            v["error"] = "Dhan could not be reached just now."
    _cache[uid] = {"ts": time.time(), "v": v}
    return v


def settings(uid=None) -> dict:
    """What Settings shows (never the token or the secret)."""
    uid = uid or current_user()
    row = _row(uid)
    st = status(uid) if broker_of(uid) == "dhan" else {"connected": False, "error": ""}
    return {
        "broker": broker_of(uid), "label": LABEL[broker_of(uid)], "can_choose": uid != "admin",
        "dhan": {
            "client_id": row.get("client_id", ""), "name": row.get("name", ""),
            "connected": st["connected"], "error": st.get("error", ""),
            "connected_at": row.get("connected_at", "") if st["connected"] else "",
            "expiry": row.get("expiry", "") if st["connected"] else "",
            "app_id": row.get("app_id", ""), "has_secret": bool(row.get("app_secret")),
        },
    }


# ---------------- connecting ----------------
def connect_with_token(uid: str, client_id: str, token: str) -> dict:
    client_id, token = (client_id or "").strip(), (token or "").strip()
    if not client_id or not token:
        return {"error": "Enter your Dhan Client ID and the access token."}
    try:
        _get(token, "/profile", client_id)
    except DhanError as e:
        return {"error": str(e)}
    except Exception:
        return {"error": "Dhan could not be reached just now — please try again."}
    _store_login(uid, token, client_id)
    return settings(uid)


def save_app(uid: str, client_id: str, app_id: str, app_secret: str) -> dict:
    with _STORE.lock:
        d = _rows()
        row = d.get(uid, {})
        if client_id:
            row["client_id"] = client_id.strip()
        if app_id:
            row["app_id"] = app_id.strip()
        if app_secret:
            row["app_secret"] = app_secret.strip()
        d[uid] = row
        _save(d)
    return settings(uid)


def login_url(uid: str) -> dict:
    """Step 1 of the one-click login: ask Dhan for a consent id, return its login page."""
    row = _row(uid)
    if not (row.get("client_id") and row.get("app_id") and row.get("app_secret")):
        return {"error": "Save your Dhan Client ID, API key and API secret first."}
    try:
        r = requests.post(f"{AUTH}/app/generate-consent", params={"client_id": row["client_id"]},
                          headers={"app_id": row["app_id"], "app_secret": row["app_secret"]}, timeout=_TIMEOUT)
        if r.status_code >= 400:
            return {"error": _err_text(r)}
        cid = (r.json() or {}).get("consentAppId")
    except Exception:
        return {"error": "Dhan could not be reached just now — please try again."}
    if not cid:
        return {"error": "Dhan did not give a login link — check the API key and secret."}
    return {"url": f"{AUTH}/login/consentApp-login?consentAppId={cid}"}


def consume(uid: str, token_id: str) -> dict:
    """Step 3: swap the tokenId Dhan sent back for this user's access token."""
    row = _row(uid)
    if not token_id:
        return {"error": "Dhan did not send a login code back."}
    if not (row.get("app_id") and row.get("app_secret")):
        return {"error": "Save your Dhan API key and secret first."}
    try:
        r = requests.post(f"{AUTH}/app/consumeApp-consent", params={"tokenId": token_id},
                          headers={"app_id": row["app_id"], "app_secret": row["app_secret"]}, timeout=_TIMEOUT)
        if r.status_code >= 400:
            return {"error": _err_text(r)}
        j = r.json() or {}
    except Exception:
        return {"error": "Dhan could not be reached just now — please try again."}
    if not j.get("accessToken"):
        return {"error": "Dhan did not return a login — please try again."}
    _store_login(uid, j["accessToken"], j.get("dhanClientId") or row.get("client_id", ""),
                 j.get("dhanClientName") or "", _iso_expiry(j.get("expiryTime")))
    return settings(uid)


def disconnect(uid: str) -> dict:
    with _STORE.lock:
        d = _rows()
        row = d.get(uid, {})
        for k in ("access_token", "expiry", "connected_at"):
            row.pop(k, None)
        d[uid] = row
        _save(d)
    _cache.pop(uid, None)
    return settings(uid)


# ---------------- Dhan symbols → Zerodha-style symbols ----------------
_MON = ("JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC")


def _strike(v) -> str:
    try:
        f = float(v)
        return str(int(f)) if f == int(f) else str(f)
    except (TypeError, ValueError):
        return ""


def kite_symbol(t: dict) -> str:
    """NIFTY + 26DEC + 25900 + PE — so the Journal and the scan match read a
    Dhan option exactly like a Zerodha one."""
    sym = str(t.get("tradingSymbol") or t.get("customSymbol") or "").upper().strip()
    ot = str(t.get("drvOptionType") or "").upper()
    ot = {"CALL": "CE", "PUT": "PE"}.get(ot, ot)
    base = (re.match(r"[A-Z&]+", sym) or [""])[0] or sym
    exp = str(t.get("drvExpiryDate") or "")[:10]
    ym = ""
    try:
        e = datetime.date.fromisoformat(exp)
        ym = f"{e.year % 100:02d}{_MON[e.month - 1]}"
    except ValueError:
        pass
    k = _strike(t.get("drvStrikePrice"))
    if ot in ("CE", "PE") and k and float(k) > 0:
        return f"{base}{ym}{k}{ot}"
    if "FNO" in str(t.get("exchangeSegment") or "").upper() or "FUT" in sym:
        return f"{base}{ym}FUT" if ym else sym
    return sym


def _f(v) -> float:
    try:
        return float(v)
    except (TypeError, ValueError):
        return 0.0


def _exch(seg: str) -> str:
    s = str(seg or "").upper()
    if s.startswith("BSE"):
        return "BFO" if "FNO" in s else "BSE"
    if s.startswith("MCX"):
        return "MCX"
    return "NFO" if "FNO" in s else "NSE"


# ---------------- the member's own Dhan account, in Kite's shapes ----------------
class DhanAccount:
    """Answers like a KiteConnect for the account calls My Broker and the
    Journal use. Prices Dhan does not send (yesterday's close, token for the
    1-year chart) come from the team's Zerodha market data."""

    broker = "dhan"

    def __init__(self, uid: str):
        self.uid = uid
        self.token, self.client_id = _live_token(uid)
        self.name = _row(uid).get("name") or ""

    def _g(self, path):
        return _get(self.token, path, self.client_id)

    def profile(self):
        return {"user_name": self.name or self.client_id, "user_id": self.client_id}

    def holdings(self):
        raw = self._g("/holdings")
        if isinstance(raw, dict):
            raw = raw.get("data") or []
        out = []
        for h in raw or []:
            sym = str(h.get("tradingSymbol") or "").upper()
            out.append({
                "tradingsymbol": sym, "exchange": str(h.get("exchange") or "NSE").upper().replace("ALL", "NSE"),
                "isin": h.get("isin", ""), "quantity": _f(h.get("totalQty")), "t1_quantity": 0,
                "collateral_quantity": 0, "mtf": {},
                "average_price": _f(h.get("avgCostPrice")), "last_price": _f(h.get("lastTradedPrice")),
                "close_price": 0.0, "instrument_token": None,
            })
        _fill_prices(out)
        for r in out:          # Dhan gives no P&L fields — work them out as Zerodha does
            q, ltp, close = r["quantity"], r["last_price"], r["close_price"]
            r["pnl"] = round((ltp - r["average_price"]) * q, 2)
            r["day_change"] = round(ltp - close, 2) if close else 0.0
            r["day_change_percentage"] = round((ltp - close) / close * 100, 2) if close else 0.0
        return out

    def mf_holdings(self):
        return []          # Dhan's API does not share mutual funds

    def mf_sips(self):
        return []

    def margins(self):
        m = self._g("/fundlimit") or {}
        bal = _f(m.get("availabelBalance", m.get("availableBalance")))
        return {"equity": {"available": {"live_balance": bal, "opening_balance": _f(m.get("sodLimit")),
                                         "collateral": _f(m.get("collateralAmount"))},
                           "net": bal, "utilised": {"debits": _f(m.get("utilizedAmount"))}},
                "commodity": {}}

    def positions(self):
        raw = self._g("/positions") or []
        net = []
        for p in raw if isinstance(raw, list) else []:
            q = int(_f(p.get("netQty")))
            net.append({
                "tradingsymbol": kite_symbol(p), "exchange": _exch(p.get("exchangeSegment")),
                "product": p.get("productType", ""), "quantity": q,
                "average_price": _f(p.get("buyAvg") if q >= 0 else p.get("sellAvg")),
                "last_price": 0.0, "pnl": _f(p.get("realizedProfit")) + _f(p.get("unrealizedProfit")),
            })
        return {"net": net, "day": []}

    def orders(self):
        raw = self._g("/orders") or []
        return [{
            "order_timestamp": o.get("createTime") or "", "tradingsymbol": kite_symbol(o),
            "transaction_type": o.get("transactionType", ""), "quantity": _f(o.get("quantity")),
            "filled_quantity": _f(o.get("filledQty")), "average_price": _f(o.get("averageTradedPrice")),
            "price": _f(o.get("price")), "status": o.get("orderStatus", ""),
            "product": o.get("productType", ""), "order_type": o.get("orderType", ""),
        } for o in (raw if isinstance(raw, list) else [])]

    def trades(self):
        raw = self._g("/trades") or []
        return [{
            "tradingsymbol": kite_symbol(t), "transaction_type": t.get("transactionType", ""),
            "quantity": _f(t.get("tradedQuantity")), "average_price": _f(t.get("tradedPrice")),
            "fill_timestamp": t.get("exchangeTime") or t.get("updateTime") or t.get("createTime") or "",
        } for t in (raw if isinstance(raw, list) else [])]


def _fill_prices(rows: list) -> None:
    """Yesterday's close, a live price if Dhan gave none, and the chart token —
    from the team's Zerodha data (never from the member's account)."""
    try:
        import kite_client as kc
        k = kc.get_kite()
        keys = [f'{r["exchange"] if r["exchange"] in ("NSE", "BSE") else "NSE"}:{r["tradingsymbol"]}' for r in rows]
        q = {}
        for i in range(0, len(keys), 200):
            q.update(k.quote(keys[i:i + 200]) or {})
        for r, key in zip(rows, keys):
            d = q.get(key) or {}
            if d:
                r["close_price"] = _f((d.get("ohlc") or {}).get("close"))
                if not r["last_price"]:
                    r["last_price"] = _f(d.get("last_price"))
                r["instrument_token"] = d.get("instrument_token")
            if not r["last_price"]:
                r["last_price"] = r["average_price"]
    except Exception:
        for r in rows:
            r["last_price"] = r["last_price"] or r["average_price"]


# ---------------- one door for "this member's own account" ----------------
def account(uid=None):
    """(client, error, label): the member's own broker account. Zerodha →
    KiteConnect; Dhan → DhanAccount. Never the Admin's account for a member."""
    import kite_client as kc
    uid = uid or current_user()
    if broker_of(uid) == "dhan":
        if not status(uid).get("connected"):
            return None, "Connect your Dhan account first (Settings → Broker).", "Dhan"
        return DhanAccount(uid), "", "Dhan"
    if not kc.is_connected(uid=uid).get("connected"):
        return None, "Connect Zerodha Kite first (Settings → Zerodha).", "Zerodha"
    return kc.get_kite(uid), "", "Zerodha"
