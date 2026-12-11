import { useMemo, useState } from 'react'
import { ChevronRight, CalendarRange } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card, Label, SearchInput, Select, Skeleton, Switch } from '@/components/ui'
import { PctText, TvLink, fmtIn, niceDate } from '@/components/common'
import { filterEvents, useResultCalendar } from '@/hooks/useFlows'

const ORDER = ['Today', 'Tomorrow', 'This week', 'Next week', 'Later']

function DateBlock({ iso, today }) {
  const d = new Date(`${iso}T00:00:00`)
  return (
    <div className={cn('flex w-14 shrink-0 flex-col items-center rounded-2xl py-1.5', today ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
      <span className="text-[10px] font-bold uppercase">{d.toLocaleDateString('en-IN', { month: 'short' })}</span>
      <span className="text-xl font-bold leading-none tabular-nums">{d.getDate()}</span>
      <span className="text-[10px] font-semibold">{d.toLocaleDateString('en-IN', { weekday: 'short' })}</span>
    </div>
  )
}

/* The calendar itself: filters, then the companies grouped by Today /
   Tomorrow / This week / Next week / Later. Click a company → onSelect(symbol). */
export function ResultList({ onSelect, selected, className }) {
  const { events, industries, state, live, connected, asOf } = useResultCalendar()
  const [f, setF] = useState({ q: '', fnoOnly: false, showOther: false, industry: '' })
  const shown = useMemo(() => filterEvents(events, f), [events, f])
  const groups = ORDER.map((w) => [w, shown.filter((e) => e.when === w)]).filter(([, l]) => l.length)
  if (!events.length && state === 'loading') return <Skeleton className={cn('h-96 w-full rounded-3xl', className)} />
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><CalendarRange className="size-5" />Upcoming results</h3>
        <span className="text-xs text-muted-foreground">from NSE’s board-meeting calendar · {asOf}{live ? ' · live prices' : connected ? '' : ' · connect Zerodha for live prices'}</span>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <SearchInput wrapperClassName="w-full min-w-0 flex-1 sm:basis-64" className="bg-muted/60" placeholder="Search company or symbol" value={f.q} onChange={(e) => set('q')(e.target.value)} aria-label="Search company or symbol" />
        <Select aria-label="Industry" value={f.industry} onChange={(e) => set('industry')(e.target.value)} className="w-full sm:w-auto sm:min-w-[12rem]">
          <option value="">All industries</option>
          {industries.map((i) => <option key={i} value={i}>{i}</option>)}
        </Select>
        <Label className="flex items-center gap-2 text-sm"><Switch checked={f.fnoOnly} onCheckedChange={set('fnoOnly')} />F&amp;O only</Label>
        <Label className="flex items-center gap-2 text-sm"><Switch checked={f.showOther} onCheckedChange={set('showOther')} />Other meetings too</Label>
      </div>

      {!groups.length && (
        <p className="mt-6 rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">
          {events.length ? 'No company matches these filters.' : 'NSE has no result dates announced yet.'}
          {!f.showOther && events.some((e) => !e.is_result) ? ' Turn on “Other meetings too” to see dividends, bonus and splits.' : ''}
        </p>
      )}

      <div className="mt-4 space-y-5">
        {groups.map(([when, list]) => (
          <section key={when} aria-label={when}>
            <h4 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {when}<Badge variant="muted">{list.length}</Badge>
            </h4>
            <div className="grid grid-cols-1 gap-2 xl:grid-cols-2 min-[1800px]:grid-cols-3">
              {list.map((e) => (
                <button key={`${e.symbol}-${e.date}`} type="button" onClick={() => onSelect?.(e.symbol)}
                  className={cn('flex min-w-0 items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    selected === e.symbol && 'bg-primary-soft/50', !e.is_result && 'opacity-80')}>
                  <DateBlock iso={e.date} today={when === 'Today'} />
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <b className="truncate">{e.symbol}</b><TvLink name={e.symbol} />
                      {e.fno && <Badge variant="ink" title={e.lot ? `Lot size ${e.lot}` : undefined}>F&amp;O{e.lot ? ` · ${e.lot}` : ''}</Badge>}
                      {e.dividend && <Badge variant="butter">Dividend</Badge>}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{e.company}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{e.is_result ? (e.industry || (e.nifty500 ? '' : 'Outside NIFTY 500')) : e.purpose}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    {e.ltp != null ? (
                      <>
                        <p className="text-sm font-semibold tabular-nums">₹{fmtIn(e.ltp, 2)}</p>
                        <PctText v={e.pct} className="text-xs font-semibold" />
                      </>
                    ) : <p className="text-[11px] text-muted-foreground">{niceDate(e.date)}</p>}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </Card>
  )
}
