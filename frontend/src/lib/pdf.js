/*
  Report → printable PDF (ported from Garuda Investment's lib/pdf.js).
  We store a report's markdown (not a binary PDF) and rebuild the printable
  page on demand, so a saved report re-prints exactly as it first did.
  `marked` is the same library the old app loaded from a CDN — now bundled.
*/
import { marked } from 'marked'

/* ---- PDF file names ------------------------------------------------------
   The browser saves a printed PDF under the print window's <title>, so that
   title is the file name: short parts joined by "_" and the download date and
   time, e.g. "Option Selling_Nifty50_12Dec26_1830". The time has no ":"
   because Windows does not allow ":" in a file name. */
const SHORT = {
  'NIFTY': 'Nifty50', 'NIFTY 50': 'Nifty50', 'NIFTY50': 'Nifty50',
  'NIFTY BANK': 'BankNifty', 'BANKNIFTY': 'BankNifty', 'BANK NIFTY': 'BankNifty',
  'NIFTY FIN SERVICE': 'FinNifty', 'FINNIFTY': 'FinNifty',
  'NIFTY MID SELECT': 'MidcpNifty', 'MIDCPNIFTY': 'MidcpNifty',
  'NIFTY NEXT 50': 'NiftyNext50', 'SENSEX': 'Sensex', 'BANKEX': 'Bankex',
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const pad = (n) => String(n).padStart(2, '0')
const clean = (x) => String(x ?? '').replace(/[\\/:*?"<>|#%]/g, '').replace(/\s+/g, ' ').trim()

/* "NIFTY 50" -> "Nifty50", "NIFTY BANK" -> "BankNifty", a stock stays "RELIANCE" */
export const shortName = (label) => {
  const k = clean(label).toUpperCase()
  return SHORT[k] || clean(label).replace(/\s+/g, '')
}

/* "12Dec26" from a Date or an ISO date "2026-12-12" */
export const shortDay = (d = new Date()) => {
  const x = typeof d === 'string' ? new Date(`${d.slice(0, 10)}T00:00:00`) : d
  return isNaN(x) ? clean(d) : `${pad(x.getDate())}${MON[x.getMonth()]}${String(x.getFullYear()).slice(2)}`
}

/* pdfFileName('Option Selling', 'NIFTY 50') -> "Option Selling_Nifty50_12Dec26_1830" */
export function pdfFileName(...parts) {
  const now = new Date()
  return [...parts.map(clean).filter(Boolean), shortDay(now), `${pad(now.getHours())}${pad(now.getMinutes())}`].join('_')
}

/* A report title like "Trade Journal — Me — Dec 2026" -> its file name */
const fileFromTitle = (title) => pdfFileName(...String(title ?? 'Garuda Pro').split(/\s+[—·|]\s+/))

export function renderMarkdown(md) {
  try { return marked.parse(md || '') } catch { /* fall through */ }
  return `<pre style="white-space:pre-wrap">${(md || '').replace(/</g, '&lt;')}</pre>`
}

export function pdfWindow(title, html, file) {
  const w = window.open('', '_blank')
  if (!w) return false
  const name = clean(file || fileFromTitle(title)).replace(/</g, '')
  w.document.write(`<!doctype html><html><head><title>${name}</title><style>
    body{font-family:Manrope,Inter,Arial,sans-serif;color:#111;max-width:820px;margin:24px auto;padding:0 20px;line-height:1.5}
    h1{font-size:22px} h2{font-size:17px;border-bottom:1px solid #ddd;padding-bottom:4px;margin-top:22px} h3{font-size:15px}
    table{border-collapse:collapse;width:100%;margin:10px 0;font-size:13px} th,td{border:1px solid #ccc;padding:6px 9px;text-align:left} th{background:#f4f4f4}
    code{background:#f2f2f2;padding:1px 5px;border-radius:4px} hr{border:none;border-top:1px solid #eee;margin:16px 0}
    .pagebreak{page-break-before:always}
  </style></head><body>${html}</body></html>`)
  w.document.close()
  setTimeout(() => w.print(), 400)
  return true
}

export const downloadPdf = (title, md, file) => pdfWindow(title, renderMarkdown(md), file)

/* Several reports in one PDF, each on its own page: [[heading, markdown], ...] */
export const downloadPdfSections = (title, sections, file) => pdfWindow(
  title,
  sections.map(([h, md], i) => `${i ? '<div class="pagebreak"></div>' : ''}<h1>${h}</h1>${renderMarkdown(md)}`).join(''),
  file,
)

/* A designed report → A4 PDF. Prints the page's own element with the app's
   own styles (so the PDF looks exactly like the screen), always in the light
   theme, every folded section opened, with a page number on each page.
   `title` goes in the page footer; `file` (or one made from the title) is the
   saved file's name. */
export function printElement(title, el, file) {
  if (!el) return false
  const w = window.open('', '_blank')
  if (!w) return false
  const styles = [...document.querySelectorAll('link[rel="stylesheet"], style')].map((n) => n.outerHTML).join('')
  const clone = el.cloneNode(true)
  clone.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''))
  clone.querySelectorAll('.no-print').forEach((n) => n.remove())
  const safe = String(title).replace(/</g, '&lt;')
  const name = clean(file || fileFromTitle(title)).replace(/</g, '')
  w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name}</title>${styles}<style>
    @page { size: A4; margin: 11mm 10mm 13mm; @bottom-center { content: "Garuda Pro  ·  ${safe.replace(/"/g, "'")}  ·  page " counter(page) " of " counter(pages); font: 9px sans-serif; color: #777; } }
    html, body { background: #fff !important; }
    body { -webkit-print-color-adjust: exact; print-color-adjust: exact; padding: 0; margin: 0; }
    .print-root { font-size: 12px; }
    .print-root section, .print-root .avoid-break, .print-root tr { break-inside: avoid; }
    .print-root .shadow-soft, .print-root .shadow-lift { box-shadow: none !important; }
  </style></head><body><div class="print-root">${clone.outerHTML}</div></body></html>`)
  w.document.close()
  const go = () => { w.focus(); w.print() }
  if (w.document.readyState === 'complete') setTimeout(go, 500)
  else w.addEventListener('load', () => setTimeout(go, 300))
  return true
}
