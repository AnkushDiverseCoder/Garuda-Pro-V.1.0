/* Garuda Pro — phone alerts (owner, 14 Dec 2026).
   Only shows alerts the Garuda server sends and opens the right page when
   one is tapped. It does not cache or change anything else in the app. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (e) => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { title: 'Garuda', body: e.data ? e.data.text() : '' } }
  e.waitUntil(self.registration.showNotification(d.title || 'Garuda', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
    icon: '/namam.svg', badge: '/namam.svg', data: { link: d.link || '/app/dashboard' },
  }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.link || '/app/dashboard', self.location.origin).href
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const c of all) {
      if (c.url.startsWith(self.location.origin)) { await c.focus(); return c.navigate(url).catch(() => null) }
    }
    return self.clients.openWindow(url)
  })())
})
