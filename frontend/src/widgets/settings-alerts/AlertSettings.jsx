import { useState } from 'react'
import { BellRing, Smartphone, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { agoLabel } from '@/lib/time'
import { Alert, Button, Card, Switch } from '@/components/ui'
import { isInstalled, isIphone, pushSupported, useAlertSettings } from '@/hooks/usePush'

/* Phone alerts (owner, 14 Dec 2026): turn on for this phone / computer,
   choose which alerts come, see every device that gets them, send a test. */
export function AlertSettings({ className }) {
  const a = useAlertSettings()
  const [msg, setMsg] = useState(null)
  const show = (r) => r && setMsg(r.ok ? (r.text ? { tone: 'success', text: r.text } : null) : { tone: 'danger', text: r.error })
  const iphoneNeedsInstall = isIphone() && !isInstalled()

  return (
    <Card className={cn('space-y-5 p-6', className)}>
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground"><BellRing className="size-6" /></span>
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-lg font-semibold">Phone alerts</h3>
          <p className="mt-1 text-sm text-muted-foreground">Get Garuda's alerts on this phone or computer even when the app is closed — market bells, new scans, results, your swing trades and news on shares you hold.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {a.subscribed
            ? <>
                <Button variant="ink" onClick={async () => show(await a.test())} disabled={!!a.busy}>{a.busy === 'test' ? 'Sending…' : 'Send a test'}</Button>
                <Button variant="outline" onClick={async () => show(await a.turnOff())} disabled={!!a.busy}>Turn off here</Button>
              </>
            : <Button onClick={async () => show(await a.turnOn())} disabled={!!a.busy || a.subscribed === null || a.state === 'loading'}>
                {a.busy === 'on' ? 'Turning on…' : 'Turn on alerts on this device'}
              </Button>}
        </div>
      </div>

      {a.subscribed && <Alert tone="success" title="Alerts are ON for this device." />}
      {iphoneNeedsInstall && (
        <Alert tone="info" title="On iPhone, alerts work only from the Home Screen app">
          In Safari tap <b>Share</b> → <b>Add to Home Screen</b>. Open Garuda from the new icon, come back here and press "Turn on alerts".
        </Alert>
      )}
      {!pushSupported() && !iphoneNeedsInstall && <Alert tone="warning" title="This browser cannot show alerts. Please use Chrome, Edge or Safari." />}
      {msg && <Alert tone={msg.tone} title={msg.text} />}

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Which alerts do I want?</h4>
          <ul className="divide-y divide-border rounded-2xl bg-muted/50">
            {a.kinds.map((k) => (
              <li key={k.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <label htmlFor={`kind-${k.id}`} className="text-sm">{k.label}</label>
                <Switch id={`kind-${k.id}`} checked={k.on} disabled={a.busy === `kind:${k.id}`}
                  onCheckedChange={async (v) => show(await a.setKind(k.id, v))} />
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Devices getting my alerts</h4>
          {a.devices.length === 0
            ? <p className="rounded-2xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">No device yet. Press "Turn on alerts" on each phone or computer you use.</p>
            : <ul className="divide-y divide-border rounded-2xl bg-muted/50">
                {a.devices.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 px-4 py-3">
                    <Smartphone className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{d.name}</span><span className="block text-xs text-muted-foreground">Added {agoLabel(d.added)}</span></span>
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove ${d.name}`} disabled={!!a.busy}
                      onClick={async () => show(await a.removeDevice(d.id))}><Trash2 /></Button>
                  </li>
                ))}
              </ul>}
        </div>
      </div>
    </Card>
  )
}
