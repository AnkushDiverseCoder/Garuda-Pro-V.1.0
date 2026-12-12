import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { Alert, Button, Input, Select, Skeleton, Tabs, TabsList, TabsTrigger } from '@/components/ui'
import { usePanchangDay, usePanchangList, usePanchangLocations, usePanchangMonth, usePanchangPlace, usePanchangSpotlight } from '@/hooks/usePanchang'
import { PanchangCalendar, PanchangList, PanchangNow, PanchangTiles, PanchangToday } from '@/widgets'

/* Panchang (owner approved plan A–D, 12 Dec 2026): A today's panchang with
   the day's timings against market hours, B month calendar + Amavasya /
   Trayodashi / Panchak year lists with "now & next", C the owner's NIFTY
   study beside each period. The maths is the old app's, unchanged.
   URL: ?tab=today|calendar|amavasya|trayodashi|panchak &d=YYYY-MM-DD &ym= &y= */
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const step = (s, k) => { const d = new Date(`${s}T00:00`); d.setDate(d.getDate() + k); return iso(d) }
const KINDS = ['panchak', 'amavasya', 'trayodashi']

export default function Panchang() {
  const [params, setParams] = useSearchParams()
  const [place, setPlace] = usePanchangPlace()
  const today = iso(new Date())
  const tab = params.get('tab') || 'today'
  const date = params.get('d') || today
  const ym = params.get('ym') || date.slice(0, 7)
  const year = Number(params.get('y')) || new Date().getFullYear()
  const setP = (patch) => setParams((p) => { const n = new URLSearchParams(p); Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k))); return n }, { replace: true })

  const locs = usePanchangLocations()
  const day = usePanchangDay(date === today ? '' : date, place)
  const month = usePanchangMonth(ym, place)
  const isList = KINDS.includes(tab)
  const list = usePanchangList(isList ? tab : 'amavasya', year, place, isList)
  const spot = { panchak: usePanchangSpotlight('panchak', place), amavasya: usePanchangSpotlight('amavasya', place), trayodashi: usePanchangSpotlight('trayodashi', place) }

  const states = useMemo(() => {
    const g = {}
    for (const l of locs.data?.locations || []) (g[l.state] ||= []).push(l.city)
    return Object.entries(g).sort(([a], [b]) => a.localeCompare(b))
  }, [locs.data])

  const err = day.error || month.error

  return (
    <div className="space-y-4 lg:space-y-5 2xl:space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h1 className="text-2xl font-semibold tracking-tight">Panchang</h1>
          <p className="text-sm text-muted-foreground">Tithi, nakshatra and the day's timings for your city, with Amavasya, Trayodashi and Panchak — and what they have meant for Nifty.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-sand-soft/70 p-2">
          <span className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-1/2 z-10 size-4 -translate-y-1/2 text-muted-foreground" />
            <Select value={place} onChange={(e) => setPlace(e.target.value)} aria-label="City" className="w-48 [&_select]:pl-9">
              {!states.length && <option value={place}>{place}</option>}
              {states.map(([st, cities]) => <optgroup key={st} label={st}>{cities.map((c) => <option key={c} value={c}>{c}</option>)}</optgroup>)}
            </Select>
          </span>
          <span className="inline-flex items-center gap-1">
            <Button size="icon-sm" variant="outline" onClick={() => setP({ d: step(date, -1), ym: step(date, -1).slice(0, 7) })} aria-label="Previous day"><ChevronLeft /></Button>
            <Input type="date" value={date} onChange={(e) => e.target.value && setP({ d: e.target.value === today ? '' : e.target.value, ym: e.target.value.slice(0, 7) })} className="h-9 w-40" aria-label="Date" />
            <Button size="icon-sm" variant="outline" onClick={() => setP({ d: step(date, 1), ym: step(date, 1).slice(0, 7) })} aria-label="Next day"><ChevronRight /></Button>
          </span>
          {date !== today && <Button size="sm" variant="ink" onClick={() => setP({ d: '', ym: '' })}>Today</Button>}
        </div>
      </div>

      <Tabs className="min-w-0 max-w-full" value={tab} onValueChange={(v) => setP({ tab: v === 'today' ? '' : v })}>
        <TabsList aria-label="Panchang sections" className="max-w-full">
          <TabsTrigger value="today">Daily Panchang</TabsTrigger>
          <TabsTrigger value="calendar">Calendar</TabsTrigger>
          <TabsTrigger value="panchak">Panchak</TabsTrigger>
          <TabsTrigger value="amavasya">Amavasya</TabsTrigger>
          <TabsTrigger value="trayodashi">Trayodashi</TabsTrigger>
        </TabsList>
      </Tabs>

      {err && <Alert tone="danger" title={err} />}

      {tab === 'today' && day.data && (
        <PanchangTiles day={day.data} market={(month.data?.days || []).find((x) => x.date === date)?.market}
          spots={{ panchak: spot.panchak.data, amavasya: spot.amavasya.data, trayodashi: spot.trayodashi.data }}
          onOpen={(k) => setP({ tab: k })} />
      )}

      {(tab === 'today' || tab === 'calendar') && (
        day.state === 'loading' && !day.data ? <Skeleton className="h-80 w-full rounded-2xl" />
          : <PanchangToday day={day.data} isToday={date === today} />
      )}

      {tab === 'today' && (
        <div className="grid gap-4 md:grid-cols-3 lg:gap-5">
          {KINDS.map((k) => <PanchangNow key={k} kind={k} data={spot[k].data} onOpen={() => setP({ tab: k })} />)}
        </div>
      )}

      {tab === 'calendar' && (
        <PanchangCalendar month={month.data} ym={ym} loading={month.state === 'loading'} selected={date}
          onSelect={(d) => setP({ d: d === today ? '' : d, ym: d.slice(0, 7) })} onMonth={(m) => setP({ ym: m })} />
      )}

      {isList && (
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-5">
          <PanchangNow kind={tab} data={spot[tab].data} className="lg:col-span-4 2xl:col-span-3" />
          <PanchangList kind={tab} list={list.data} year={year} loading={list.state === 'loading'}
            onYear={(y) => setP({ y: String(y) })} className="lg:col-span-8 2xl:col-span-9" />
        </div>
      )}
    </div>
  )
}
