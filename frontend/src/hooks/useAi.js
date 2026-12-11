import { api } from '@/lib/api'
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

/* The team's shared AI balance (prepaid wallet). Admin can record a recharge
   and set the low-balance warning level. */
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
  return { ...r, recharge, setLowAlert }
}
