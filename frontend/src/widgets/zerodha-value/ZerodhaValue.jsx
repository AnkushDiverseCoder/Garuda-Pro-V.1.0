import { useState } from 'react'
import { LineChart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, GrowthChart, Skeleton } from '@/components/ui'
import { usePortfolio, usePortfolioTrend, rupees } from '@/hooks/usePortfolio'

const day = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' })

/* Invested vs current value — two views:
   "Daily record": saved once a day from the day this page went live;
   "Last 1 year vs Nifty 50": today's holdings priced on every past day. */
export function ZerodhaValue({ className }) {
  const { history, broker } = usePortfolio()
  const tr = usePortfolioTrend()
  const [view, setView] = useState('year')

  const rec = history.map((h) => ({ label: day(h.date), invested: h.invested, value: h.value }))
  const yr = tr.backtest.filter((b) => b.mine != null && b.nifty != null).map((b) => ({ label: day(b.date), mine: b.mine, nifty: b.nifty }))

  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-2 pb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold"><LineChart className="size-5" />How your money has moved</h3>
        <div className="ml-auto flex rounded-full bg-muted p-1 text-xs font-semibold">
          {[['year', 'Last 1 year vs Nifty 50'], ['record', 'Daily record']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => setView(k)}
              className={cn('rounded-full px-3 py-1.5', view === k ? 'bg-card shadow-soft' : 'text-muted-foreground')}>{l}</button>
          ))}
        </div>
      </div>
      {view === 'year' ? (
        tr.state === 'loading' && !tr.ready ? (
          <div className="space-y-2"><Skeleton className="h-60 w-full rounded-2xl" /><p className="text-xs text-muted-foreground">Reading one year of prices for each of your stocks (first time today takes a little while)…</p></div>
        ) : yr.length > 1 ? (
          <>
            <div className="mb-3 flex flex-wrap gap-3 text-sm">
              <span className="rounded-xl bg-muted px-3 py-1.5">Your holdings: <b className={tr.mine1y >= 0 ? 'text-success' : 'text-danger'}>{tr.mine1y > 0 ? '+' : ''}{tr.mine1y?.toFixed(1)}%</b></span>
              <span className="rounded-xl bg-muted px-3 py-1.5">Nifty 50: <b className={tr.nifty1y >= 0 ? 'text-success' : 'text-danger'}>{tr.nifty1y > 0 ? '+' : ''}{tr.nifty1y?.toFixed(1)}%</b></span>
              {tr.mine1y != null && tr.nifty1y != null && (
                <span className="rounded-xl bg-muted px-3 py-1.5">{tr.mine1y >= tr.nifty1y ? 'Beat' : 'Behind'} Nifty by <b>{Math.abs(tr.mine1y - tr.nifty1y).toFixed(1)}% pts</b></span>
              )}
            </div>
            <GrowthChart data={yr} zero={false} height={260} fmtY={(v) => v.toFixed(0)} hint="· both start at 100 · hover for any day"
              series={[{ name: 'Your current holdings', key: 'mine', tone: 'coral', area: true }, { name: 'Nifty 50', key: 'nifty', tone: 'ink' }]} />
            <p className="mt-2 text-xs text-muted-foreground">
              Shows how the stocks you hold TODAY (same quantities) moved over the last year{tr.from ? `, from ${day(tr.from)}` : ''}, next to Nifty 50. It is not your real past return — {broker} does not give buy dates.
              {tr.shortHistory.length ? ` Left out (less than a year listed): ${tr.shortHistory.join(', ')}.` : ''}
            </p>
          </>
        ) : <p className="py-10 text-center text-sm text-muted-foreground">{tr.error || 'No price history yet for your holdings.'}</p>
      ) : rec.length > 1 ? (
        <>
          <GrowthChart data={rec} zero={false} height={260} fmtY={(v) => rupees(v, { short: true })} hint="· hover for any day"
            series={[{ name: 'Current value', key: 'value', tone: 'coral', area: true }, { name: 'Invested', key: 'invested', tone: 'ink' }]} />
          <p className="mt-2 text-xs text-muted-foreground">Saved once a day when you open this page. Only you can see it.</p>
        </>
      ) : (
        <p className="rounded-2xl bg-muted/60 p-4 text-sm text-muted-foreground">
          The daily record starts today{history[0] ? ` (${day(history[0].date)})` : ''}. Garuda saves your invested amount and current value once a day when you open this page — the line appears from the second day. Only you can see it.
        </p>
      )}
    </Card>
  )
}
