/* Pure helpers for the Trade Journal (formatting only — no data, no API). */

export const inr = (v, { sign = false, dp = 0 } = {}) => {
  if (v == null || v === '' || Number.isNaN(Number(v))) return '—'
  const n = Number(v)
  const s = Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: dp, minimumFractionDigits: dp })
  return `${n < 0 ? '−' : sign && n > 0 ? '+' : ''}₹${s}`
}
export const compactInr = (v) => {
  if (v == null) return '—'
  const a = Math.abs(v), s = v < 0 ? '−' : ''
  return a >= 1e7 ? `${s}₹${(a / 1e7).toFixed(2)}Cr` : a >= 1e5 ? `${s}₹${(a / 1e5).toFixed(2)}L` : a >= 1e3 ? `${s}₹${(a / 1e3).toFixed(1)}K` : `${s}₹${Math.round(a)}`
}
export const plTone = (v) => (v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')
/* Light accounting pill for P&L in table rows (same look as the calculators). */
export const plPill = (v) => (v > 0 ? 'inline-block rounded-md px-2 py-0.5 bg-success-soft/70 text-success/90' : v < 0 ? 'inline-block rounded-md px-2 py-0.5 bg-danger-soft/70 text-danger/90' : '')
export const num = (v, dp = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString('en-IN', { maximumFractionDigits: dp }))
export const holdText = (m) => {
  if (m == null) return '—'
  if (m < 60) return `${m}m`
  if (m < 60 * 24) return `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim()
  return `${Math.round(m / 1440)}d`
}
export const legLabel = (l) => `${l.side === 'SELL' ? 'SELL' : 'BUY'} ${num(l.qty, 0)} ${l.symbol}`
export const when = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso.length <= 10 ? `${iso}T00:00` : iso)
  if (Number.isNaN(d.getTime())) return iso
  const day = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
  return iso.length > 10 && iso.slice(11, 16) !== '00:00' ? `${day} · ${iso.slice(11, 16)}` : day
}
/* 'YYYY-MM' → first / last day */
export const monthRange = (ym) => {
  if (!ym) return { start: '', end: '' }
  const [y, m] = ym.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return { start: `${ym}-01`, end: `${ym}-${String(last).padStart(2, '0')}` }
}
export const lastMonths = (n = 12) => {
  const out = [], d = new Date()
  for (let i = 0; i < n; i++) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1)
    out.push({ value: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`, label: x.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) })
  }
  return out
}
