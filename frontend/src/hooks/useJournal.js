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
    trades: r.data?.trades || [], stats: r.data?.stats || null, meta: r.data?.meta || null, today: r.data?.today || null, lessons: r.data?.lessons || [],
    own: r.data?.own !== false, userName: r.data?.user_name || '', state: r.state, error: r.error, reload: r.reload,
    save, close, remove, saveSettings, applyImport, excel, measure,
  }
}

/* Chart pictures on one trade: load (as data URLs), add (a File, shrunk to
   1600 px in the browser first), remove. `user` = the owner (Admin viewing). */
export function useTradeImages(id, user, enabled = true) {
  const q = user ? `?user=${encodeURIComponent(user)}` : ''
  const r = useRequest(() => req(`/api/journal/trades/${id}/images${q}`), [id, user], { enabled: !!id && enabled })
  const add = useCallback(async (file, kind) => {
    const b64 = await shrinkImage(file)
    if (!b64) return 'That file is not a picture this browser can read.'
    const res = await req(`/api/journal/trades/${id}/images`, { method: 'POST', body: JSON.stringify({ content_b64: b64, kind }) })
    const e = fail(res)
    if (!e) await r.reload({ quiet: true })
    return e
  }, [id, r])
  const remove = useCallback(async (file) => {
    const e = fail(await req(`/api/journal/trades/${id}/images/${encodeURIComponent(file)}`, { method: 'DELETE' }))
    if (!e) await r.reload({ quiet: true })
    return e
  }, [id, r])
  return { images: r.data?.images || [], state: r.state, error: r.error || r.data?.error, add, remove }
}

/* A picture file → base64 WebP/JPEG, longest side at most `max` px. */
async function shrinkImage(file, max = 1600) {
  try {
    const url = URL.createObjectURL(file)
    const img = await new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = url })
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    URL.revokeObjectURL(url)
    let d = c.toDataURL('image/webp', 0.85)
    if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.85)
    return d.split(',')[1]
  } catch { return '' }
}

/* One week of the journal: numbers, days, daily notes and the weekly
   review. `week` = any date in the week (YYYY-MM-DD); `user` = the member
   (Admin). Saves return '' or the error. */
export function useJournalReview(week, user, enabled = true) {
  const q = new URLSearchParams({ week: week || '', ...(user ? { user } : {}) }).toString()
  const r = useRequest(() => req(`/api/journal/review?${q}`), [q], { enabled })
  const put = (path, body) => req(path, { method: 'PUT', body: JSON.stringify(body) })
  const saveNote = useCallback(async (day, d) => { const e = fail(await put(`/api/journal/notes/${day}`, d)); if (!e) await r.reload({ quiet: true }); return e }, [r])
  const saveReview = useCallback(async (d) => { const e = fail(await put(`/api/journal/review/${r.data?.week || week}`, d)); if (!e) await r.reload({ quiet: true }); return e }, [r, week])
  return { data: r.data && !r.data.error ? r.data : null, state: r.state, error: r.error || r.data?.error, saveNote, saveReview }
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
