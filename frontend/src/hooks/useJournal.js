import { useCallback } from 'react'
import { api, downloadFile, req } from '@/lib/api'
import { useRequest } from './useRequest'

const fail = (r) => (!r || r._offline ? 'The Garuda server is not reachable.' : r._error || r.error || '')

/* Trade Journal: trades + stats + lists for a filter (q = { start, end,
   status, underlying, strategy, style, q, user }). Every change reloads.
   Actions return '' on success or the error text. */
export function useJournal(q) {
  const key = JSON.stringify(q || {})
  const r = useRequest(() => api.journal(q || {}), [key])
  const after = useCallback(async (res) => { const e = fail(res); if (!e) await r.reload({ quiet: true }); return e }, [r])
  const save = useCallback(async (t, id) => after(await (id ? api.journalEdit(id, t) : api.journalAdd(t))), [after])
  const close = useCallback(async (id, body) => after(await api.journalClose(id, body)), [after])
  const remove = useCallback(async (id) => after(await api.journalDelete(id)), [after])
  const saveSettings = useCallback(async (b) => after(await api.journalSettings(b)), [after])
  /* best / worst / if-held for one trade, from Zerodha 5-minute candles */
  const measure = useCallback(async (id) => after(await req(`/api/journal/trades/${id}/excursion`, { method: 'POST', body: '{}' })), [after])
  const applyImport = useCallback(async (rows, style) => {
    const res = await api.journalImportApply({ rows, style })
    const e = fail(res)
    if (!e) await r.reload({ quiet: true })
    return e ? { error: e } : res
  }, [r])
  const excel = useCallback(() => {
    const d = new Date().toISOString().slice(0, 10)
    return downloadFile(api.journalExportPath(q || {}), `Garuda_Trade_Journal_${r.data?.user_name || 'Me'}_${d}.xlsx`.replace(/\s+/g, '_'))
  }, [q, r.data])
  return {
    trades: r.data?.trades || [], stats: r.data?.stats || null, meta: r.data?.meta || null, today: r.data?.today || null,
    own: r.data?.own !== false, userName: r.data?.user_name || '', state: r.state, error: r.error, reload: r.reload,
    save, close, remove, saveSettings, applyImport, excel, measure,
  }
}

/* Live Zerodha charges for the legs being typed. */
export const journalCharges = (legs, style, underlying) => api.journalCharges({ legs, style, underlying })

/* Import previews: today's Zerodha trades, or a broker tradebook file. */
export const journalImportZerodha = () => api.journalImportZerodha()
export async function journalImportFile(file, source) {
  const buf = await file.arrayBuffer()
  let bin = ''
  const bytes = new Uint8Array(buf)
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return api.journalImportFile({ filename: file.name, content_b64: btoa(bin), source })
}

/* A new trade pre-filled from a scan report (?scan=<history id>). */
export function useScanPrefill(id) {
  const r = useRequest(() => api.journalFromScan(id), [id], { enabled: !!id })
  return { prefill: r.data?.prefill || null, scan: r.data?.scan || null, error: r.error || r.data?.error, state: r.state }
}

/* Admin Team view: every member's numbers for the period. */
export function useJournalTeam(q, enabled) {
  const r = useRequest(() => api.journalTeam(q || {}), [JSON.stringify(q || {})], { enabled })
  return { members: r.data?.members || [], total: r.data?.total || null, state: r.state, error: r.error, reload: r.reload }
}
