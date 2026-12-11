"""
emailer.py — send Garuda reports by email (SMTP).

The Admin configures an SMTP account once (e.g. Gmail with an App Password),
stored in /data/email.json (gitignored). Any report in Scan History can then be
emailed to anyone — the report markdown is rendered to a clean HTML email.
No third-party service, no PDF attachment needed.
"""

import ssl
import json
import smtplib
from email.message import EmailMessage
from pathlib import Path

import config

_FILE = Path(config.data_path("email.json"))


def _load() -> dict:
    if _FILE.exists():
        try:
            return json.loads(_FILE.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


def _save(d: dict) -> None:
    try:
        _FILE.write_text(json.dumps(d, indent=1), encoding="utf-8")
    except Exception:
        pass


def get_config() -> dict:
    """What the Settings screen shows — never returns the password itself."""
    d = _load()
    return {
        "host": d.get("host", ""), "port": int(d.get("port", 587)),
        "user": d.get("user", ""), "from_email": d.get("from_email", ""),
        "from_name": d.get("from_name", "Garuda Investment"),
        "enabled": bool(d.get("enabled", False)),
        "has_password": bool(d.get("password")),
        "ready": is_ready(),
    }


def set_config(data: dict) -> dict:
    d = _load()
    for f in ("host", "user", "from_email", "from_name"):
        if f in data:
            d[f] = str(data.get(f) or "").strip()
    if data.get("port"):
        try:
            d["port"] = int(data["port"])
        except (TypeError, ValueError):
            pass
    if data.get("password"):                 # blank = keep the existing one
        d["password"] = str(data["password"])
    d["enabled"] = bool(data.get("enabled", d.get("enabled", False)))
    _save(d)
    return get_config()


def is_ready() -> bool:
    d = _load()
    return bool(d.get("enabled") and d.get("host") and d.get("user")
               and d.get("password") and d.get("from_email"))


def send(to: str, subject: str, html_body: str, text_body: str = ""):
    """(ok, message). Sends a multipart (text + HTML) email via the saved SMTP."""
    to = (to or "").strip()
    if not to or "@" not in to:
        return False, "Enter a valid recipient email address."
    d = _load()
    if not is_ready():
        return False, "Email is not set up yet — the Admin must configure it in Settings → Email."

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{d.get('from_name', 'Garuda Investment')} <{d['from_email']}>"
    msg["To"] = to
    msg.set_content(text_body or "This report is best viewed in an HTML email client.")
    msg.add_alternative(html_body, subtype="html")

    port = int(d.get("port", 587))
    host = d["host"]
    try:
        ctx = ssl.create_default_context()
        if port == 465:
            with smtplib.SMTP_SSL(host, port, timeout=25, context=ctx) as s:
                s.login(d["user"], d["password"])
                s.send_message(msg)
        else:
            with smtplib.SMTP(host, port, timeout=25) as s:
                s.ehlo()
                s.starttls(context=ctx)
                s.login(d["user"], d["password"])
                s.send_message(msg)
        return True, f"Sent to {to}."
    except smtplib.SMTPAuthenticationError:
        return False, "Login failed — check the username and App Password."
    except Exception as e:
        return False, f"Could not send: {e}"


def render_report_html(title: str, report_md: str, intro: str = "") -> str:
    """Render report markdown into a clean, branded HTML email body."""
    try:
        import markdown as md
        body = md.markdown(report_md or "", extensions=["tables", "sane_lists"])
    except Exception:
        body = "<pre style='white-space:pre-wrap'>" + (report_md or "").replace("<", "&lt;") + "</pre>"
    intro_html = f"<p style='font-size:14px'>{intro}</p>" if intro else ""
    return f"""<div style="font-family:Inter,Segoe UI,Arial,sans-serif;max-width:760px;margin:0 auto;color:#1a2027">
  <div style="background:linear-gradient(90deg,#37b3d8,#2596be);color:#fff;padding:18px 22px;border-radius:10px 10px 0 0">
    <div style="font-size:11px;letter-spacing:.26em;text-transform:uppercase;opacity:.85">Garuda Investment</div>
    <div style="font-size:21px;font-weight:800;margin-top:5px">{title}</div>
  </div>
  <div style="border:1px solid #e6eaef;border-top:none;padding:18px 22px;border-radius:0 0 10px 10px;line-height:1.65;font-size:13.5px">
    {intro_html}{body}
    <hr style="border:none;border-top:1px solid #eee;margin:18px 0">
    <div style="font-size:11px;color:#8a95a2">Sent from Garuda Investment · Research / education only — not investment advice.</div>
  </div>
</div>"""
