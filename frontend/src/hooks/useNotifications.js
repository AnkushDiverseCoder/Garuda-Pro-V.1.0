import { req } from '@/lib/api'
import { useShared } from './useShared'

/* The bell: new scans, evening results, scan reminders and alerts (server
   builds the list from saved scans; last 3 days). One request shared by the
   desktop rail and the phone top bar, refreshed every minute.
   markSeen() = "I opened the bell" → the unread count goes to 0. */
export function useNotifications() {
  const r = useShared('notifications', () => req('/api/notifications'), { pollMs: 60_000 })
  const markSeen = async () => {
    await req('/api/notifications/seen', { method: 'POST', body: '{}' })
    await r.reload({ quiet: true })
  }
  return { items: r.data?.items || [], unread: r.data?.unread || 0, state: r.state, markSeen }
}
