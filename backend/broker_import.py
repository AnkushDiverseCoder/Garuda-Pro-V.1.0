"""
broker_import.py — turn broker fills into Trade Journal entries.

Sources:
  • live Zerodha Kite  -> kite.trades()  (today's executed fills)
  • an uploaded CSV / Excel tradebook (Zerodha console, Dhan, or similar)

Fills (individual buy/sell legs) are NET-ted per symbol into round-trip trades:
matched buy+sell -> one Closed trade (with P&L); the leftover qty -> one Open
trade. Nothing is saved here — the caller previews the result first.
"""

import io
import re
import csv
import base64
import datetime

# ---- header aliases for flexible CSV/Excel column detection ----
# Covers Zerodha, Dhan, Angel One and Kotak Neo tradebook exports (and most others).
_ALIASES = {
    "symbol": ["tradingsymbol", "symbol", "symbolname", "instrument", "instrumentname", "contract",
               "scrip", "scripname", "scripcode", "security", "securityname", "companyname", "name", "stock"],
    "side": ["trade_type", "transaction_type", "transaction", "buy/sell", "buy_sell", "buysell",
             "b/s", "side", "tradeside", "orderside", "type"],
    "qty": ["quantity", "qty", "traded_quantity", "tradedqty", "filled_qty", "filledquantity",
            "trade_qty", "traded qty", "netqty", "net_qty"],
    "price": ["trade_price", "average_price", "avg_price", "avgprice", "averagerate", "price",
              "rate", "traded_price", "tradedrate", "traderate", "net_rate", "netrate", "executedprice", "fillprice"],
    "date": ["order_execution_time", "trade_date", "tradedate", "trade_time", "tradetime",
             "exchange_timestamp", "order_timestamp", "trade_date_time", "tradedatetime",
             "date/time", "executedon", "date", "time", "timestamp"],
}


def _norm(h: str) -> str:
    return "".join(ch for ch in (h or "").lower().strip() if ch.isalnum() or ch in " /_").strip()


def _pick_columns(headers: list[str]) -> dict:
    """Map our field -> the actual header name, using fuzzy alias matching."""
    norm = {h: _norm(h) for h in headers}
    used, chosen = set(), {}
    for field, aliases in _ALIASES.items():
        best = None
        for alias in aliases:                      # exact-ish first
            for h in headers:
                if h in used:
                    continue
                if norm[h] == alias or norm[h].replace(" ", "") == alias.replace("_", ""):
                    best = h; break
            if best:
                break
        if not best:                               # then substring
            for alias in aliases:
                for h in headers:
                    if h in used:
                        continue
                    if alias.replace("_", "") in norm[h].replace(" ", "").replace("_", ""):
                        best = h; break
                if best:
                    break
        if best:
            chosen[field] = best; used.add(best)
    return chosen


def _num(v) -> float:
    try:
        return float(str(v).replace(",", "").replace("₹", "").strip())
    except (TypeError, ValueError):
        return 0.0


def _side(v) -> str:
    s = str(v or "").strip().lower()
    if s in ("b", "buy", "bought", "1") or s.startswith("buy"):
        return "BUY"
    if s in ("s", "sell", "sold", "-1", "2") or s.startswith("sell"):
        return "SELL"
    return ""


_DT_FORMATS = ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%d-%m-%Y %H:%M:%S", "%d-%m-%Y",
               "%d/%m/%Y %H:%M:%S", "%d/%m/%Y", "%m/%d/%Y %H:%M:%S", "%m/%d/%Y",
               "%d-%b-%Y %H:%M:%S", "%d-%b-%Y", "%Y/%m/%d")


def _parse_date(v) -> str:
    s = str(v or "").strip().replace("T", " ")
    if not s:
        return datetime.date.today().isoformat()
    for fmt in _DT_FORMATS:
        try:
            return datetime.datetime.strptime(s[:len(fmt) + 4].strip(), fmt).date().isoformat()
        except ValueError:
            continue
    return s[:10]


def _parse_ts(v) -> str:
    """Sortable ISO datetime (keeps intra-day time so buy/sell order is known)."""
    s = str(v or "").strip().replace("T", " ")
    if not s:
        return ""
    for fmt in _DT_FORMATS:
        try:
            return datetime.datetime.strptime(s[:19].strip(), fmt).isoformat()
        except ValueError:
            continue
    d = _parse_date(s)
    return d + "T00:00:00" if len(d) == 10 else ""


def _classify(symbol: str):
    """Guess instrument + option type from a trading symbol.
    An option ends in CE/PE preceded by a STRIKE number (e.g. NIFTY...24000CE),
    so plain equities that merely end in those letters (RELIANCE, ONGC → no) are
    not mistaken for options."""
    u = (symbol or "").upper()
    m = re.search(r"\d(CE|PE)$", u)
    if m:
        return "Options", m.group(1)
    if u.endswith("FUT"):
        return "Futures", ""
    return "Equity", ""


def _normalise_symbol(sym: str) -> str:
    """Dhan / Angel style option names ("NIFTY 26 DEC 25900 PUT",
    "NIFTY-Dec2026-25900-PE") → NIFTY…25900PE, so options are read as options
    and the scan match works (14 Dec 2026). Zerodha symbols are left as they are."""
    u = (sym or "").upper().strip()
    m = re.search(r"[\s\-](\d+(?:\.\d+)?)[\s\-]*(CALL|PUT|CE|PE)$", u)
    if not m:
        return u
    base = (re.match(r"[A-Z&]+", u) or [""])[0]
    if not base:
        return u
    mid = re.sub(r"[^A-Z0-9]", "", u[len(base):m.start()])   # the expiry, kept so two expiries never mix
    k = m.group(1)
    k = k[:-2] if k.endswith(".0") else k
    return f"{base}{mid}{k}{'CE' if m.group(2) in ('CALL', 'CE') else 'PE'}"


# ---------- readers ----------
def _rows_from_csv(text: str) -> list[dict]:
    text = text.lstrip("﻿")
    try:
        dialect = csv.Sniffer().sniff(text[:2048], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    reader = csv.DictReader(io.StringIO(text), dialect=dialect)
    return [dict(r) for r in reader], (reader.fieldnames or [])


def _rows_from_xlsx(data: bytes) -> list[dict]:
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if not rows:
        return [], []
    headers = [str(c) if c is not None else "" for c in rows[0]]
    out = []
    for r in rows[1:]:
        out.append({headers[i]: r[i] for i in range(min(len(headers), len(r)))})
    return out, headers


def _grid_from_csv(text: str) -> list[list]:
    text = text.lstrip("﻿")
    try:
        dialect = csv.Sniffer().sniff(text[:2048], delimiters=",;\t|")
    except csv.Error:
        dialect = csv.excel
    return [list(r) for r in csv.reader(io.StringIO(text), dialect=dialect)]


def _grid_from_xlsx(data: bytes) -> list[list]:
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    ws = wb.active
    return [list(r) for r in ws.iter_rows(values_only=True)]


def _grid_to_rows(grid: list[list]):
    """Find the real header row (broker files often have title/summary rows on top),
    then turn the rows below it into dicts. Returns (rows, headers)."""
    grid = [g for g in grid if any(c is not None and str(c).strip() != "" for c in g)]
    if not grid:
        return [], []
    best_i, best_cols = 0, {}
    for i, row in enumerate(grid[:25]):
        headers = [str(c) if c is not None else "" for c in row]
        cols = _pick_columns(headers)
        if len(cols) > len(best_cols):
            best_i, best_cols = i, cols
        if all(f in cols for f in ("symbol", "side", "qty", "price")):
            best_i, best_cols = i, cols
            break
    headers = [str(c) if c is not None else "" for c in grid[best_i]]
    rows = []
    for r in grid[best_i + 1:]:
        rows.append({headers[j]: (r[j] if j < len(r) else "") for j in range(len(headers))})
    return rows, headers


def parse_upload(filename: str, content_b64: str) -> dict:
    """Decode a base64 upload (CSV or XLSX) into fills. Returns {fills, headers, error}."""
    try:
        raw = base64.b64decode(content_b64)
    except Exception:
        return {"fills": [], "headers": [], "error": "Could not read the uploaded file."}

    name = (filename or "").lower()
    try:
        if name.endswith(".xlsx") or name.endswith(".xls"):
            grid = _grid_from_xlsx(raw)
        else:
            grid = _grid_from_csv(raw.decode("utf-8", errors="replace"))
        rows, headers = _grid_to_rows(grid)
    except Exception as e:
        return {"fills": [], "headers": [], "error": f"Could not parse the file: {e}"}

    cols = _pick_columns(headers)
    missing = [f for f in ("symbol", "side", "qty", "price") if f not in cols]
    if missing:
        return {"fills": [], "headers": headers,
                "error": f"Could not find these columns: {', '.join(missing)}. "
                         f"Detected headers: {', '.join(str(h) for h in headers)}"}

    fills = []
    for r in rows:
        side = _side(r.get(cols["side"]))
        sym = _normalise_symbol(str(r.get(cols["symbol"]) or ""))
        qty = _num(r.get(cols["qty"]))
        price = _num(r.get(cols["price"]))
        if not (side and sym and qty > 0 and price > 0):
            continue
        instr, ot = _classify(sym)
        raw_dt = r.get(cols["date"]) if "date" in cols else ""
        fills.append({
            "symbol": sym, "side": side, "qty": qty, "price": price,
            "date": _parse_date(raw_dt) if "date" in cols else datetime.date.today().isoformat(),
            "ts": _parse_ts(raw_dt), "instrument": instr, "option_type": ot,
        })
    return {"fills": fills, "headers": headers, "error": "" if fills else "No valid trade rows found in the file."}


def fills_from_kite(trades: list[dict]) -> list[dict]:
    """Normalise kite.trades() output into our fill shape."""
    out = []
    for t in trades or []:
        side = _side(t.get("transaction_type"))
        sym = str(t.get("tradingsymbol") or "").strip().upper()
        qty = _num(t.get("quantity") or t.get("filled") or 0)
        price = _num(t.get("average_price") or t.get("price") or 0)
        if not (side and sym and qty > 0 and price > 0):
            continue
        ts = t.get("fill_timestamp") or t.get("order_timestamp") or t.get("exchange_timestamp")
        ts = str(ts) if ts else ""
        instr, ot = _classify(sym)
        out.append({
            "symbol": sym, "side": side, "qty": qty, "price": price,
            "date": _parse_date(ts), "ts": _parse_ts(ts),
            "instrument": instr, "option_type": ot,
        })
    return out


def net_to_trades(fills: list[dict], source: str = "Import") -> list[dict]:
    """Net buy/sell legs per symbol into Closed (round-trip) + Open trades."""
    groups: dict[str, list[dict]] = {}
    order: list[str] = []
    for f in fills:
        k = f["symbol"]
        if k not in groups:
            groups[k] = []; order.append(k)
        groups[k].append(f)

    trades = []
    for sym in order:
        legs = groups[sym]
        buys = [l for l in legs if l["side"] == "BUY"]
        sells = [l for l in legs if l["side"] == "SELL"]
        bqty = sum(l["qty"] for l in buys); sqty = sum(l["qty"] for l in sells)
        bval = sum(l["qty"] * l["price"] for l in buys)
        sval = sum(l["qty"] * l["price"] for l in sells)
        avg_buy = round(bval / bqty, 2) if bqty else 0.0
        avg_sell = round(sval / sqty, 2) if sqty else 0.0
        bdate = min((l["date"] for l in buys), default="")
        sdate = min((l["date"] for l in sells), default="")
        bts = min((l.get("ts") or "" for l in buys), default="")
        sts = min((l.get("ts") or "" for l in sells), default="")
        instr = legs[0]["instrument"]; ot = legs[0]["option_type"]
        base = {"symbol": sym, "instrument": instr, "option_type": ot,
                "strategy": "", "notes": f"Imported from {source}"}

        matched = min(bqty, sqty)
        if matched > 0:
            # who opened first? use intra-day time when we have it, else fall back to date
            if bts and sts:
                long_first = bts <= sts
            elif bdate and sdate and bdate != sdate:
                long_first = bdate <= sdate
            else:
                long_first = True
            if long_first:
                trades.append({**base, "direction": "Long", "qty": matched,
                               "entry_price": avg_buy, "entry_date": bdate,
                               "exit_price": avg_sell, "exit_date": sdate, "charges": 0})
            else:
                trades.append({**base, "direction": "Short", "qty": matched,
                               "entry_price": avg_sell, "entry_date": sdate,
                               "exit_price": avg_buy, "exit_date": bdate, "charges": 0})

        rem = round(bqty - sqty, 4)
        if rem > 0:
            trades.append({**base, "direction": "Long", "qty": rem,
                           "entry_price": avg_buy, "entry_date": bdate,
                           "exit_price": None, "exit_date": None, "charges": 0})
        elif rem < 0:
            trades.append({**base, "direction": "Short", "qty": -rem,
                           "entry_price": avg_sell, "entry_date": sdate,
                           "exit_price": None, "exit_date": None, "charges": 0})
    return trades


# ── matching an import against positions that are already open ───────────
def _d(s):
    """dd-mm-yyyy for humans."""
    s = str(s or "")[:10]
    try:
        y, m, d = s.split("-")
        return f"{d}-{m}-{y}"
    except Exception:
        return s or "—"


def annotate_against_open(trades: list[dict], open_trades: list[dict]) -> list[dict]:
    """Work out, for every netted import row, whether it EXITS something the
    journal already holds or starts something new.

    Why this exists: a broker file only says "bought 75 of X". It cannot say
    whether that buy opened a long or closed a short taken days earlier. Netting
    inside the file alone therefore turned an exit into a brand-new opposite
    position, leaving the original trade open forever. Here the incoming legs
    are matched against the user's OPEN positions in the same symbol, oldest
    first (FIFO), exactly as a broker nets a book.

    Rows already complete inside the import (bought and sold the same day) are
    left alone — they are self-contained trades.
    """
    pool: dict[str, list[dict]] = {}
    for t in open_trades or []:
        pool.setdefault((t.get("symbol") or "").upper(), []).append({
            "id": t.get("id"), "direction": t.get("direction"),
            "qty": _num(t.get("qty")), "left": _num(t.get("qty")),
            "entry_price": t.get("entry_price"), "entry_date": t.get("entry_date"),
            "strategy": t.get("strategy") or "",
        })
    for k in pool:
        pool[k].sort(key=lambda p: ((p["entry_date"] or ""), p["id"] or 0))

    out = []
    for tr in trades or []:
        row = dict(tr)
        row.setdefault("matches", [])
        # a round trip that completed inside this import is its own trade
        if tr.get("exit_price") is not None:
            row.update(action="open", close_qty=0,
                       open_qty=_num(tr.get("qty")),
                       match_text="New trade (opened and closed within this import).")
            out.append(row)
            continue

        want = _num(tr.get("qty"))
        opposite = "Short" if tr.get("direction") == "Long" else "Long"
        matches = []
        for p in pool.get((tr.get("symbol") or "").upper(), []):
            if want <= 0:
                break
            if p["direction"] != opposite or p["left"] <= 0:
                continue
            use = min(want, p["left"])
            p["left"] -= use
            want -= use
            matches.append({"id": p["id"], "direction": p["direction"], "use_qty": use,
                            "open_qty": p["qty"], "entry_price": p["entry_price"],
                            "entry_date": p["entry_date"], "strategy": p["strategy"]})

        closed_qty = round((_num(tr.get("qty"))) - want, 4)
        row["matches"] = matches
        row["close_qty"] = closed_qty
        row["open_qty"] = round(want, 4)
        if matches:
            m = matches[0]
            more = f" (+{len(matches) - 1} more)" if len(matches) > 1 else ""
            tail = f" · {row['open_qty']} left over will open a new trade" if row["open_qty"] > 0 else ""
            row["action"] = "close"
            row["match_text"] = (f"Exits your {m['direction']} {m['use_qty']:g} @ {m['entry_price']} "
                                 f"from {_d(m['entry_date'])}{more}{tail}")
        else:
            row["action"] = "open"
            row["match_text"] = "New position — nothing open in this symbol to exit."
        out.append(row)
    return out
