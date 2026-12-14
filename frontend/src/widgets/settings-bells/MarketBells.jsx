import { useEffect, useState } from 'react'
import { Bell, Volume2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { playChime } from '@/lib/chime'
import { Alert, Button, Card, Input, Switch } from '@/components/ui'
import { useAlertSettings } from '@/hooks/usePush'

/* Market bells (owner, 14 Dec 2026): 9:45 scan time, 3:00 exit time, and the
   optional 12:45 second scan time. Each one on / off with its own time.
   On a trading day the open app rings a chime and an alert goes to the phone. */
const NOTE = { scan1: 'First scan window starts', exit: 'Close any open intraday trade', scan2: 'Second scan window (optional)' }

export function MarketBells({ className }) {
  const a = useAlertSettings()
  const [rows, setRows] = useState([])
  const [msg, setMsg] = useState(null)
  useEffect(() => { if (a.bells.length) setRows(a.bells) }, [a.bells])
  const changed = JSON.stringify(rows) !== JSON.stringify(a.bells)
  const set = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const save = async () => {
    const r = await a.saveBells(rows.map(({ id, time, on }) => ({ id, time, on })))
    setMsg(r.ok ? { tone: 'success', text: r.text } : { tone: 'danger', text: r.error })
  }

  return (
    <Card className={cn('space-y-5 p-6', className)}>
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-coral text-white"><Bell className="size-6" /></span>
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-lg font-semibold">Market bells</h3>
          <p className="mt-1 text-sm text-muted-foreground">A bell rings in the app and on your phone at these times, on trading days only (no weekends or NSE holidays).</p>
        </div>
        <Button variant="outline" onClick={() => playChime(2)}><Volume2 />Hear the bell</Button>
      </div>

      <ul className="grid gap-3 lg:grid-cols-3">
        {rows.map((b) => (
          <li key={b.id} className={cn('space-y-3 rounded-2xl border-2 p-4 transition-colors', b.on ? 'border-foreground bg-primary-soft' : 'border-transparent bg-muted')}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">{b.title}</p>
                <p className="text-xs text-muted-foreground">{NOTE[b.id] || b.text}</p>
              </div>
              <Switch checked={b.on} onCheckedChange={(v) => set(b.id, { on: v })} aria-label={`${b.title} on or off`} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Time</span>
              <Input type="time" value={b.time} onChange={(e) => set(b.id, { time: e.target.value })} className="h-9 w-32" disabled={!b.on} />
            </label>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={!changed || a.busy === 'bells'}>{a.busy === 'bells' ? 'Saving…' : 'Save bells'}</Button>
        <p className="text-xs text-muted-foreground">Tip: tap anywhere in the app once after opening it — browsers play sound only after a tap.</p>
      </div>
      {msg && <Alert tone={msg.tone} title={msg.text} />}
    </Card>
  )
}
