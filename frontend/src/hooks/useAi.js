import { api, req } from '@/lib/api'
import { useRequest } from './useRequest'

/* This user's Claude key choice: company key (team balance) or own key. */
export function useAiSettings() {
  const r = useRequest(() => api.aiSettings(), [])
  const save = async (mode, apiKey = '') => {
    const res = await api.aiSetSettings({ mode, api_key: apiKey })
    await r.reload({ quiet: true })
    return res?.error ? { ok: false, error: res.error } : { ok: true }
  }
  const test = async (apiKey = '') => {
    const res = await api.aiTestKey(apiKey)
    if (!res || res._offline || res._error) return { ok: false, message: 'Could not reach the Garuda server.' }
    return res
  }
  return { ...r, save, test }
}

/* AI wallet. Admin: the company balance (record a recharge, warning level)
   + every member's own wallet (give a limit). Member: ONLY their own wallet
   (record a recharge when on their own key, own warning level). */
export function useAiWallet({ pollMs = 120_000 } = {}) {
  const r = useRequest(() => api.aiWallet(), [], { pollMs })
  const recharge = async (amount, note = '') => {
    const res = await api.aiRecharge(Number(amount), note)
    await r.reload({ quiet: true })
    return res?.error ? { ok: false, error: res.error } : { ok: true }
  }
  const setLowAlert = async (amount) => {
    const res = await api.aiSetLowAlert(Number(amount))
    await r.reload({ quiet: true })
    return res?.error ? { ok: false, error: res.error } : { ok: true }
  }
  const post = async (path, body) => {
    const res = await req(path, { method: 'POST', body: JSON.stringify(body) })
    await r.reload({ quiet: true })
    return !res || res._offline || res._error || res.error ? { ok: false, error: res?.error || res?._error || 'Could not reach the Garuda server.' } : { ok: true }
  }
  const myRecharge = (amount, note = '') => post('/api/ai/my-wallet/recharge', { amount_inr: Number(amount), note })
  const myLowAlert = (amount) => post('/api/ai/my-wallet/low-alert', { amount_inr: Number(amount) })
  const allot = (uid, amount, note = '') => post('/api/admin/ai-wallet/allot', { uid, amount_inr: Number(amount), note })
  return { ...r, recharge, setLowAlert, myRecharge, myLowAlert, allot }
}
