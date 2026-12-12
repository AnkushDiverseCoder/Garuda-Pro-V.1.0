import { useCallback, useSyncExternalStore } from 'react'
import { api } from '@/lib/api'
import { useRequest } from './useRequest'
import { useShared } from './useShared'

/* Panchang (owner plan A–D, 12 Dec 2026). The chosen city is remembered on
   this device and shared by the Panchang page, the Dashboard strip and the
   scanner note, so changing it once changes it everywhere. */
const KEY = 'garuda.panchang.place'
const subs = new Set()
const readPlace = () => { try { return localStorage.getItem(KEY) || 'Mumbai' } catch { return 'Mumbai' } }

export function usePanchangPlace() {
  const place = useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, readPlace)
  const setPlace = useCallback((p) => { try { localStorage.setItem(KEY, p) } catch { /* private mode */ } subs.forEach((cb) => cb()) }, [])
  return [place, setPlace]
}

export const usePanchangLocations = () => useShared('panchang:locations', () => api.panchangLocations())

/* One day's full panchang. `date` = 'YYYY-MM-DD' ('' = today). */
export const usePanchangDay = (date, place) => useRequest(() => api.panchangDay(date, place), [date, place])

/* One month of calendar cells. `ym` = 'YYYY-MM'. */
export const usePanchangMonth = (ym, place) => useRequest(() => api.panchangMonth(ym, place), [ym, place])

/* A year's Amavasya / Trayodashi / Panchak list. */
export const usePanchangList = (kind, year, place, enabled = true) =>
  useRequest(() => api.panchangList(kind, year, place), [kind, year, place], { enabled })

/* Running now + next, for one kind; refreshed every minute for the countdown. */
export const usePanchangSpotlight = (kind, place) =>
  useShared(`panchang:spot:${kind}:${place}`, () => api.panchangSpotlight(kind, place), { pollMs: 60000 })

/* Today in one line (Dashboard strip, scanner note); every 5 minutes. */
export function usePanchangBrief() {
  const [place] = usePanchangPlace()
  return useShared(`panchang:brief:${place}`, () => api.panchangBrief(place), { pollMs: 300000 })
}
