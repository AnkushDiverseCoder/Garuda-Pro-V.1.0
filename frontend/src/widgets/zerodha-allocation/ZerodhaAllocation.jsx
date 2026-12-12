import { PieChart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Card, ChartLegend, Donut, Skeleton, toneBg } from '@/components/ui'
import { usePortfolio, rupees } from '@/hooks/usePortfolio'

const TONES = ['coral', 'primary', 'ink', 'sand', 'muted']

/* Top 4 + "Others" so the ring stays readable with theme colours only. */
function top(rows, n = 4) {
  if (rows.length <= n + 1) return rows
  const rest = rows.slice(n).reduce((a, r) => a + r.value, 0)
  return [...rows.slice(0, n), { name: 'Others', value: rest }]
}

function Ring({ title, rows, total }) {
  const seg = top(rows).map((r, i) => ({ ...r, tone: TONES[i % TONES.length] }))
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl bg-muted/50 p-4">
      <b className="self-start text-sm">{title}</b>
      <Donut size={150} thickness={22} segments={seg} centerTop="Total" centerBottom={rupees(total, { short: true })} />
      <ChartLegend className="justify-center" items={seg.map((s) => ({ label: s.name, tone: s.tone, value: `${total ? ((s.value / total) * 100).toFixed(0) : 0}%` }))} />
    </div>
  )
}

/* Where your money is: kind, company size, sector (full list as bars). */
export function ZerodhaAllocation({ className }) {
  const { allocation: a, totals: t, state } = usePortfolio()
  if (!t) return state === 'loading' ? <Skeleton className={cn('h-80 w-full rounded-3xl', className)} /> : null
  const kindTotal = a.kind.reduce((s, r) => s + r.value, 0)
  const max = Math.max(1, ...a.sector.map((s) => s.value))
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <h3 className="flex items-center gap-2 pb-3 text-lg font-semibold"><PieChart className="size-5" />Where your money is</h3>
      <div className="grid gap-3 md:grid-cols-3">
        <Ring title="Shares · ETFs &amp; bonds · Funds · Cash" rows={a.kind} total={kindTotal} />
        <Ring title="Company size (holdings)" rows={a.size} total={t.stocks_value} />
        <Ring title="Sector (holdings)" rows={a.sector} total={t.stocks_value} />
      </div>
      {a.sector.length > 0 && (
        <div className="mt-5 grid gap-x-8 gap-y-2 lg:grid-cols-2 min-[1800px]:grid-cols-3">
          {a.sector.map((s, i) => (
            <div key={s.name} className="text-sm">
              <div className="flex justify-between gap-2"><span className="truncate">{s.name}</span><span className="tabular-nums text-muted-foreground">{rupees(s.value, { short: true })} · <b className="text-foreground">{s.pct.toFixed(1)}%</b></span></div>
              <div className="mt-1 h-2 rounded-full bg-muted"><div className={cn('h-2 rounded-full', toneBg(i < 4 ? TONES[i] : 'muted'))} style={{ width: `${(s.value / max) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Company size: Large = Nifty 100, Mid = Nifty Midcap 150, Small = the rest of the Nifty 500. Sector = NSE’s industry for the stock.</p>
    </Card>
  )
}
