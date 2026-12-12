/* How each screener number is written. `f` = the field from /api/screener/meta. */
const RETURNS = ['r1d', 'r1w', 'r1m', 'r3m', 'r6m', 'r1y', 'gap', 'rs_3m', 'rs_1y']

const num = (v, d = 2) => Number(v).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d })

/* 1,23,45,678 shares → "1.23 Cr", 4,56,000 → "4.56 L" */
export function compact(v) {
  const a = Math.abs(v)
  if (a >= 1e7) return `${num(v / 1e7)} Cr`
  if (a >= 1e5) return `${num(v / 1e5)} L`
  return num(v, 0)
}

export function fmt(v, f) {
  if (v == null || v === '') return '–'
  if (!f || typeof v === 'string') return String(v)
  switch (f.unit) {
    case '₹': return `₹${num(v)}`
    case '₹ Cr': return `₹${num(v)} Cr`
    case '%': return `${RETURNS.includes(f.key) && v > 0 ? '+' : ''}${num(v)}%`
    case 'x': return `${num(v)}×`
    case 'shares': return compact(v)
    case 'days': return num(v, 0)
    default: return num(v, f.key === 'beta' ? 2 : 2)
  }
}

/* Short value for a slider bubble / filter summary */
export const short = (v, f) => (f?.unit === 'shares' ? compact(v) : f?.unit === '₹ Cr' ? `₹${num(v, 0)} Cr` : fmt(v, f))

/* Returns are coloured as market up / down (the only use of green / red here). */
export const tone = (v, key) => (!RETURNS.includes(key) || v == null ? '' : v > 0 ? 'text-success' : v < 0 ? 'text-danger' : '')

/* A sensible slider step for a range */
export function stepFor(lo, hi) {
  const span = Math.abs(hi - lo) || 1
  const raw = span / 200
  const p = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw) || p
}

export const round = (v, step) => Number((Math.round(v / step) * step).toFixed(Math.max(0, -Math.floor(Math.log10(step)))))
