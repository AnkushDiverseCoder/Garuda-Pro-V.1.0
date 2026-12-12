/* Number helpers for the Calculator (same as the old app's Calculator.jsx). */
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export const inr = (n) => '₹' + Math.round(n || 0).toLocaleString('en-IN')
export const inrS = (n) => {
  n = n || 0
  const s = n < 0 ? '−' : ''
  const a = Math.abs(n)
  return s + (a >= 1e7 ? '₹' + (a / 1e7).toFixed(2) + ' Cr'
    : a >= 1e5 ? '₹' + (a / 1e5).toFixed(2) + ' L'
      : '₹' + Math.round(a).toLocaleString('en-IN'))
}
export const inr2 = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const pct = (n) => (n || 0).toFixed(1) + '%'
export const num = (v, d = 0) => { const x = parseFloat(v); return isNaN(x) ? d : x }
export const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, d.getDate())
export const fmtDate = (d) => String(d.getDate()).padStart(2, '0') + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear()
export const ym = (mth) => `${Math.floor(mth / 12)}y ${mth % 12}m`
