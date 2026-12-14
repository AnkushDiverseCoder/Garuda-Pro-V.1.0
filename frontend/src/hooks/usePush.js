import { useEffect, useState } from 'react'
import { req } from '@/lib/api'
import { refreshShared, useShared } from './useShared'

/* Phone alerts + market bells (owner, 14 Dec 2026).
   settings = { public_key, devices:[{id,name,added}], kinds:[{id,label,on}], bells:[{id,time,on,title,text}] }
   This phone is "on" when the browser has a push subscription for Garuda. */
const post = (path, body = {}) => req(path, { method: 'POST', body: JSON.stringify(body) })
const KEY = 'alert-settings'

function b64ToBytes(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

function deviceName() {
  const ua = navigator.userAgent
  const os = /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android phone' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows computer' : 'This device'
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser'
  return `${os} · ${br}`
}

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const isIphone = () => /iPhone|iPad/.test(navigator.userAgent)
export const isInstalled = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true

/* Register the small alert worker once (safe to call many times). */
export function registerAlertWorker() {
  if (!pushSupported()) return Promise.resolve(null)
  return navigator.serviceWorker.register('/sw.js').catch(() => null)
}

export function useAlertSettings() {
  const r = useShared(KEY, () => req('/api/alerts/settings'))
  const [subscribed, setSubscribed] = useState(null)   // null = still checking
  const [busy, setBusy] = useState('')

  useEffect(() => {
    let live = true
    ;(async () => {
      const reg = await registerAlertWorker()
      const sub = reg ? await reg.pushManager.getSubscription() : null
      if (live) setSubscribed(!!sub)
    })()
    return () => { live = false }
  }, [])

  const run = async (name, fn) => {
    setBusy(name)
    try { return await fn() } finally { setBusy(''); refreshShared(KEY) }
  }
  const fail = (x) => x?.error || (x?._offline ? 'The Garuda server is not reachable.' : x?._error ? `Could not save (${x._error}).` : '')

  const turnOn = () => run('on', async () => {
    if (!pushSupported()) return { ok: false, error: isIphone() ? 'On iPhone: open Garuda in Safari → Share → "Add to Home Screen", open it from the Home Screen, then turn alerts on there.' : 'This browser cannot show alerts. Use Chrome or Edge.' }
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') return { ok: false, error: 'Alerts are blocked for this site. Allow "Notifications" in the browser\'s site settings, then try again.' }
    const reg = await registerAlertWorker()
    const key = r.data?.public_key
    if (!reg || !key) return { ok: false, error: 'Could not start alerts on this device. Reload the page and try again.' }
    await navigator.serviceWorker.ready
    let sub = await reg.pushManager.getSubscription()
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) })
    const x = await post('/api/push/subscribe', { subscription: sub.toJSON(), name: deviceName() })
    if (fail(x)) return { ok: false, error: fail(x) }
    setSubscribed(true)
    return { ok: true, text: 'Alerts are on for this device. Press "Send a test" to check.' }
  })

  const turnOff = () => run('off', async () => {
    const reg = await registerAlertWorker()
    const sub = reg ? await reg.pushManager.getSubscription() : null
    if (sub) { await post('/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe().catch(() => {}) }
    setSubscribed(false)
    return { ok: true, text: 'Alerts are off for this device.' }
  })

  const removeDevice = (id) => run('rm:' + id, async () => {
    const x = await post('/api/push/unsubscribe', { id })
    return fail(x) ? { ok: false, error: fail(x) } : { ok: true, text: 'Device removed.' }
  })
  const setKind = (id, on) => run('kind:' + id, async () => {
    const x = await post('/api/push/kinds', { kinds: { [id]: on } })
    return fail(x) ? { ok: false, error: fail(x) } : { ok: true }
  })
  const test = () => run('test', async () => {
    const x = await post('/api/push/test')
    if (fail(x)) return { ok: false, error: fail(x) }
    return x.ok ? { ok: true, text: x.text || `Test alert sent to ${x.sent} device(s).` } : { ok: false, error: x.text || 'No device received it. Turn alerts on again on this device.' }
  })
  const saveBells = (bells) => run('bells', async () => {
    const x = await post('/api/bells', { bells })
    return fail(x) ? { ok: false, error: fail(x) } : { ok: true, text: 'Bells saved.' }
  })

  const d = r.data && !r.data.error ? r.data : null
  return { ...r, devices: d?.devices || [], kinds: d?.kinds || [], bells: d?.bells || [], subscribed, busy,
    turnOn, turnOff, removeDevice, setKind, test, saveBells }
}
