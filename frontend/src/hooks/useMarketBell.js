import { useEffect, useState } from 'react'
import { useNotifications } from './useNotifications'

/* Market bells in the open app (owner, 14 Dec 2026): when the server puts a
   bell (9:45 scan, 3:00 exit, optional 12:45) into my bell list, this returns
   it once so the app can ring the chime and show it. Each bell rings once a
   day per device; a bell older than 10 minutes (app opened late) is not rung. */
const SEEN = 'garuda_bells_rung'

function rung() {
  try { return JSON.parse(localStorage.getItem(SEEN) || '[]') } catch { return [] }
}

export function useMarketBell() {
  const { items } = useNotifications()
  const [bell, setBell] = useState(null)
  useEffect(() => {
    const done = rung()
    const fresh = items.find((n) => n.kind === 'bell' && !done.includes(n.id)
      && Date.now() - new Date(`${n.ts.slice(0, 19)}+05:30`).getTime() < 10 * 60_000)  // server time is India time
    if (!fresh) return
    try { localStorage.setItem(SEEN, JSON.stringify([fresh.id, ...done].slice(0, 30))) } catch { /* private mode */ }
    setBell(fresh)
  }, [items])
  return { bell, dismiss: () => setBell(null) }
}
