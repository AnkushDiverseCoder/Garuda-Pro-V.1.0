import { useState } from 'react'

/* An on / off choice remembered on this device. */
export function useSavedToggle(key, start = true) {
  const [on, setOn] = useState(() => { try { const v = localStorage.getItem(key); return v == null ? start : v === '1' } catch { return start } })
  const set = (v) => {
    setOn(v)
    try { localStorage.setItem(key, v ? '1' : '0') } catch { /* private mode */ }
  }
  return [on, set]
}
