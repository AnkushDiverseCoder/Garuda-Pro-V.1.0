/* "2026-12-11T09:02" → "9:02 AM" ;  "" → "" */
export function timeLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return isNaN(d) ? '' : d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
}

/* "seen" ISO → "just now" / "5 min ago" / "3 h ago" / "12 Dec" */
export function agoLabel(iso) {
  if (!iso) return 'Never'
  const d = new Date(iso)
  if (isNaN(d)) return ''
  const mins = Math.round((Date.now() - d.getTime()) / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins} min ago`
  if (mins < 24 * 60) return `${Math.round(mins / 60)} h ago`
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}
