import { ChevronLeft, ChevronRight, LineChart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Skeleton, Table, TBody, TD, TH, THead, TR } from '@/components/ui'
import { MoonPhase } from '@/components/common'

const NAME = { panchak: 'Panchak', amavasya: 'Amavasya', trayodashi: 'Trayodashi' }
const dt = (s) => { const [hm, d] = String(s).split('·').map((x) => x.trim()); return { d, hm, label: new Date(`${d}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) } }

/* A year's Amavasya / Trayodashi / Panchak dates with start and end times;
   past ones dimmed, the next one marked. list = /api/panchang/list. */
export function PanchangList({ kind, list, year, onYear, loading, className }) {
  const items = list?.items || []
  const today = new Date().toISOString().slice(0, 10)
  const nextIdx = items.findIndex((r) => (kind === 'panchak' ? dt(r.end).d : r.date) >= today)
  return (
    <section className={cn('min-w-0 rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl bg-sand-soft/70 p-2 pl-3">
        <h3 className="text-lg font-bold">{NAME[kind]} {year}</h3>
        <span className="text-xs text-muted-foreground">{items.length} {kind === 'panchak' ? 'periods' : 'dates'}{kind === 'panchak' ? ' · same everywhere in India' : ` · for ${list?.place || ''}`}</span>
        <span className="ml-auto inline-flex gap-1">
          <Button size="icon-sm" variant="outline" onClick={() => onYear?.(year - 1)} aria-label="Previous year"><ChevronLeft /></Button>
          <Button size="icon-sm" variant="outline" onClick={() => onYear?.(year + 1)} aria-label="Next year"><ChevronRight /></Button>
        </span>
      </div>
      {list?.study && <p className="mb-3 flex gap-2 rounded-xl bg-primary-soft/60 px-3 py-2 text-xs"><LineChart className="mt-0.5 size-3.5 shrink-0" /><span><b>Your Nifty study:</b> {list.study.text}</span></p>}
      {loading && !items.length ? <Skeleton className="h-64 w-full rounded-xl" /> : (
        <Table>
          <THead><tr><TH className="w-8" /><TH>{kind === 'panchak' ? 'Starts' : 'Date'}</TH><TH>{kind === 'panchak' ? 'Ends' : 'Runs from'}</TH><TH>{kind === 'panchak' ? 'Type' : 'Runs till'}</TH>{kind === 'trayodashi' && <TH>Paksha</TH>}<TH /></tr></THead>
          <TBody>
            {items.map((r, i) => {
              const past = i < nextIdx || nextIdx === -1
              const next = i === nextIdx
              const s = kind === 'panchak' ? dt(r.start) : null, e = kind === 'panchak' ? dt(r.end) : null
              return (
                <TR key={i} className={cn('[&>td:first-child]:border-l-4', kind === 'panchak' ? '[&>td:first-child]:border-l-coral' : kind === 'amavasya' ? '[&>td:first-child]:border-l-ink' : r.paksha === 'Shukla' ? '[&>td:first-child]:border-l-primary' : '[&>td:first-child]:border-l-sand', past && 'opacity-50', next && '[&>td]:bg-primary-soft')}>
                  <TD><MoonPhase no={kind === 'amavasya' ? 30 : kind === 'panchak' ? 22 : r.paksha === 'Shukla' ? 13 : 28} size={16} /></TD>
                  {kind === 'panchak' ? (
                    <><TD><b>{s.label}</b> <span className="text-muted-foreground">{s.hm}</span></TD><TD><b>{e.label}</b> <span className="text-muted-foreground">{e.hm}</span></TD><TD>{r.type}</TD></>
                  ) : (
                    <><TD><b>{new Date(`${r.date}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</b></TD><TD className="text-muted-foreground">{r.starts}</TD><TD className="text-muted-foreground">{r.ends}</TD></>
                  )}
                  {kind === 'trayodashi' && <TD>{r.paksha}</TD>}
                  <TD>{next && <span className="rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-bold text-ink-foreground">Next</span>}</TD>
                </TR>
              )
            })}
          </TBody>
        </Table>
      )}
    </section>
  )
}
