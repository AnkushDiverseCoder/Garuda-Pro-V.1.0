import { useState } from 'react'
import { downloadFile, req } from '@/lib/api'
import { useRequest } from './useRequest'
import { refreshShared, useShared } from './useShared'

/* Data hooks for the 14 Dec 2026 additions (server: backend/pro_api.py). */
const post = (path, body = {}) => req(path, { method: 'POST', body: JSON.stringify(body) })
const fail = (x) => x?.error || (x?._offline ? 'The Garuda server is not reachable.' : x?._error ? `Could not do it (${x._error}).` : '')

/* Scan Scorecard: which scan can we trust more? period 1m|3m|12m|all */
export function useScorecard(period = '3m', instrument = '') {
  return useRequest(() => req(`/api/scorecard?period=${period}&instrument=${encodeURIComponent(instrument)}`), [period, instrument])
}

/* Swing Scan: latest picks + picks being followed + closed. Admin can run it now. */
export function useSwing() {
  const r = useShared('swing', () => req('/api/swing'), { pollMs: 0 })
  const running = !!r.data?.status?.running
  const run = async () => {
    const x = await post('/api/admin/swing/run')
    if (fail(x)) return { ok: false, error: fail(x) }
    const tick = setInterval(async () => {
      const y = await r.reload({ quiet: true })
      if (!y?.status?.running) clearInterval(tick)
    }, 4000)
    await r.reload({ quiet: true })
    return { ok: true }
  }
  return { ...r, running, run }
}

/* My Watchlist with price alerts. */
export function useWatchlist() {
  const r = useShared('watchlist', () => req('/api/watchlist'), { pollMs: 60_000 })
  const act = async (path, body) => {
    const x = await post(path, body)
    if (fail(x)) return { ok: false, error: fail(x) }
    refreshShared('watchlist')
    return { ok: true }
  }
  return {
    ...r,
    rows: r.data?.rows || [], rules: r.data?.rules || [], live: !!r.data?.live,
    save: (row) => act('/api/watchlist', row),
    remove: (id) => act('/api/watchlist/remove', { id }),
    rearm: (id) => act('/api/watchlist/rearm', { id }),
  }
}

/* Admin: download a backup now, list / download the nightly ones. */
export function useBackup() {
  const list = useRequest(() => req('/api/admin/backups'), [])
  const [busy, setBusy] = useState('')
  const stamp = () => { const d = new Date(Date.now() + 330 * 60_000).toISOString(); return `${d.slice(0, 10)}-${d.slice(11, 13)}${d.slice(14, 16)}` }   // India time
  const now = async () => {
    setBusy('now')
    const ok = await downloadFile('/api/admin/backup', `Garuda-Pro-backup-${stamp()}.zip`)
    setBusy('')
    return ok ? { ok: true, text: 'Backup downloaded. Keep it safe on your computer or Google Drive.' } : { ok: false, error: 'Could not make the backup. Try again.' }
  }
  const getSaved = async (name) => {
    setBusy(name)
    const ok = await downloadFile(`/api/admin/backups/${encodeURIComponent(name)}`, name)
    setBusy('')
    list.reload({ quiet: true })
    return ok ? { ok: true } : { ok: false, error: 'Could not download that backup.' }
  }
  return { ...list, saved: list.data?.saved || [], files: list.data?.files_in_backup || [], busy, now, getSaved }
}
