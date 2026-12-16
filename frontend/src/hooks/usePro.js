import { useState } from 'react'
import { downloadFile, req } from '@/lib/api'
import { useRequest } from './useRequest'

/* Data hooks for the 14 Dec 2026 additions (server: backend/pro_api.py). */

/* Scan Scorecard: which scan can we trust more? period 1m|3m|12m|all */
export function useScorecard(period = '3m', instrument = '') {
  return useRequest(() => req(`/api/scorecard?period=${period}&instrument=${encodeURIComponent(instrument)}`), [period, instrument])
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
