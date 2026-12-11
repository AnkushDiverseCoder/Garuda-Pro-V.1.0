/*
  Report → printable PDF (ported from Garuda Investment's lib/pdf.js).
  We store a report's markdown (not a binary PDF) and rebuild the printable
  page on demand, so a saved report re-prints exactly as it first did.
  `marked` is the same library the old app loaded from a CDN — now bundled.
*/
import { marked } from 'marked'

export function renderMarkdown(md) {
  try { return marked.parse(md || '') } catch { /* fall through */ }
  return `<pre style="white-space:pre-wrap">${(md || '').replace(/</g, '&lt;')}</pre>`
}

export function pdfWindow(title, html) {
  const w = window.open('', '_blank')
  if (!w) return false
  w.document.write(`<!doctype html><html><head><title>${title}</title><style>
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

export const downloadPdf = (title, md) => pdfWindow(title, renderMarkdown(md))

/* Several reports in one PDF, each on its own page: [[heading, markdown], ...] */
export const downloadPdfSections = (title, sections) => pdfWindow(
  title,
  sections.map(([h, md], i) => `${i ? '<div class="pagebreak"></div>' : ''}<h1>${h}</h1>${renderMarkdown(md)}`).join(''),
)
