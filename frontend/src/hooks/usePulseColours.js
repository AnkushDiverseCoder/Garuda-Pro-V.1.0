import { useCallback, useSyncExternalStore } from 'react'

/* Market Pulse bubble colours (owner, 12 Dec 2026). Each person picks their
   own; the choice is remembered in this browser only. */
const KEY = 'garuda.pulse.colours'
export const PULSE_DEFAULT = { adv: 'yellow', dec: 'coral', vix: 'ink' }
/* One-click looks shown at the top of the picker. */
export const PULSE_LOOKS = [
  { id: 'classic', label: 'Classic', colours: PULSE_DEFAULT },
  { id: 'market', label: 'Market', colours: { adv: 'green', dec: 'red', vix: 'ink' } },
  { id: 'calm', label: 'Calm', colours: { adv: 'teal', dec: 'violet', vix: 'blue' } },
]

const subs = new Set()
let cache = null
let cacheRaw
const read = () => {
  let raw = null
  try { raw = localStorage.getItem(KEY) } catch { /* private mode */ }
  if (raw !== cacheRaw || !cache) {
    cacheRaw = raw
    try { cache = { ...PULSE_DEFAULT, ...(raw ? JSON.parse(raw) : {}) } } catch { cache = { ...PULSE_DEFAULT } }
  }
  return cache
}
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* ignore */ } subs.forEach((cb) => cb()) }

export function usePulseColours() {
  const colours = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, read)
  const setColour = useCallback((key, tone) => write({ ...read(), [key]: tone }), [])
  const setAll = useCallback((v) => write({ ...PULSE_DEFAULT, ...v }), [])
  const reset = useCallback(() => { try { localStorage.removeItem(KEY) } catch { /* ignore */ } subs.forEach((cb) => cb()) }, [])
  return { colours, setColour, setAll, reset }
}
