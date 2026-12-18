import { useEffect, useId, useState } from 'react'
import { cn } from '@/lib/utils'
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui'
import { useSymbols } from '@/hooks/useSymbols'
import { runIntradayFiveCheck, saveIntradayFiveList, useIntradayFiveList } from '@/hooks/useIntradayFive'

/* Settings → Intraday 5 (Admin, owner 18 Dec 2026): the five intraday stocks
   and up to six spares, plus the 5-year check (beta, daily move, turnover
   each year) used to choose them. The bell reminds the Admin on the 1st–3rd
   of each month to run the check. */
export function IntradayFiveSettings({ className }) {
  const list = useIntradayFiveList()
  const symbols = useSymbols().symbols
  const dl = useId()
  const [main, setMain] = useState(['', '', '', '', ''])
  const [spares, setSpares] = useState(['', '', '', '', '', ''])
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState('')
  const [check, setCheck] = useState(null)

  useEffect(() => {
    const d = list.data
    if (!d?.main) return
    setMain([...d.main, '', '', '', '', ''].slice(0, 5))
    setSpares([...(d.spares || []), '', '', '', '', '', ''].slice(0, 6))
  }, [list.data])

  const put = (arr, set, i) => (e) => { const n = [...arr]; n[i] = e.target.value.toUpperCase(); set(n) }
  const save = async () => {
    setBusy('save'); setMsg(null)
    const r = await saveIntradayFiveList(main.filter(Boolean), spares.filter(Boolean))
    setBusy('')
    if (r?.error || r?._error) setMsg({ tone: 'danger', text: r.error || r._error })
    else { setMsg({ tone: 'success', text: 'Saved. The Intraday 5 tab uses the new list from the next check.' }); list.reload({ quiet: true }) }
  }
  const run = async () => {
    setBusy('check'); setCheck(null)
    const r = await runIntradayFiveCheck([...main, ...spares].filter(Boolean))
    setBusy(''); setCheck(r)
  }
  const years = check?.rows?.find((r) => r.years?.length)?.years.map((y) => y.year) || []

  return (
    <Card className={className}>
      <CardHeader className="block">
        <CardTitle>Intraday 5 stocks</CardTitle>
        <CardDescription>Five cash-intraday stocks from five sectors, shown in Dashboard → Top Movers → Intraday 5. Keep the same five for years; change one only when the 5-year check says it no longer fits.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <datalist id={dl}>{symbols.slice(0, 6000).map((s) => <option key={s} value={s} />)}</datalist>
        <div className="space-y-1.5">
          <Label>Main five</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {main.map((v, i) => <Input key={i} list={dl} value={v} onChange={put(main, setMain, i)} placeholder={`Stock ${i + 1}`} aria-label={`Main stock ${i + 1}`} />)}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>Spares (shown on "Show spares")</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {spares.map((v, i) => <Input key={i} list={dl} value={v} onChange={put(spares, setSpares, i)} placeholder={`Spare ${i + 1}`} aria-label={`Spare stock ${i + 1}`} />)}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={save} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save list'}</Button>
          <Button variant="outline" onClick={run} disabled={!!busy}>{busy === 'check' ? 'Checking 5 years…' : 'Run 5-year check'}</Button>
        </div>
        {list.data?.changed_at && <p className="text-xs text-muted-foreground">Last changed {list.data.changed_at.replace('T', ' ')}</p>}
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {check?.error && <Alert tone="danger">{check.error}</Alert>}
        {check?.rows && (
          <div className="overflow-x-auto rounded-2xl border border-border">
            <table className="w-full text-xs tabular-nums">
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Stock</th><th className="px-3 py-2 text-right">Beta</th>
                  {years.map((y) => <th key={y} className="px-3 py-2 text-right">{y} move</th>)}
                  <th className="px-3 py-2 text-right">Traded / day now</th><th className="px-3 py-2 text-left">Fits?</th>
                </tr>
              </thead>
              <tbody>
                {check.rows.map((r) => (
                  <tr key={r.sym} className="border-t border-border">
                    <td className="px-3 py-2 font-semibold">{r.sym}</td>
                    {r.error ? <td colSpan={years.length + 3} className="px-3 py-2 text-muted-foreground">{r.error}</td> : (
                      <>
                        <td className="px-3 py-2 text-right">{r.beta ?? '—'}</td>
                        {years.map((y) => { const x = r.years.find((q) => q.year === y); return <td key={y} className={cn('px-3 py-2 text-right', x && x.move < 2 && 'text-danger')}>{x ? `${x.move}%` : '—'}</td> })}
                        <td className="px-3 py-2 text-right">₹{r.years.at(-1)?.turnover?.toLocaleString('en-IN') ?? '—'} cr</td>
                        <td className={cn('px-3 py-2 font-semibold', r.passes ? 'text-success' : 'text-danger')}>{r.passes ? 'Pass' : 'Fail'}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="px-3 py-2 text-[11px] text-muted-foreground">{check.rule}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
