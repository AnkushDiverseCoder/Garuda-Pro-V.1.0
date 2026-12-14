import { useState } from 'react'
import { Bot, CheckCircle2, FlaskConical, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Button, Card, Input, Label, Skeleton } from '@/components/ui'
import { useAiSettings } from '@/hooks/useAi'

const savedOn = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

function Choice({ value, mode, setMode, title, text }) {
  return (
    <button type="button" onClick={() => setMode(value)} aria-pressed={mode === value} aria-label={title}
      className={cn('flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors',
        mode === value ? 'border-foreground bg-primary-soft' : 'border-transparent bg-muted hover:border-border')}>
      <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2', mode === value ? 'border-foreground' : 'border-muted-foreground/40')}>
        {mode === value && <span className="size-2.5 rounded-full bg-foreground" />}
      </span>
      <span><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted-foreground">{text}</span></span>
    </button>
  )
}

/* Claude key: company key (paid by the company; Admin may set a limit) or my own key,
   with a free "Test key" check before leaving the page. */
export function AiKeyCard({ className }) {
  const { data: s, state, save, test } = useAiSettings()
  const [mode, setMode] = useState(null)
  const [key, setKey] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState('')

  if (state === 'loading' || !s) return <Skeleton className={cn('h-72 w-full rounded-3xl', className)} />
  const m = mode ?? (s.mode === 'own' ? 'own' : 'prepaid')

  const onSave = async () => {
    setBusy('save'); setMsg(null)
    const r = await save(m, key)
    setBusy(''); setKey('')
    setMsg(r.ok ? { tone: 'success', text: 'Saved.' } : { tone: 'danger', text: r.error })
  }
  const onTest = async () => {
    setBusy('test'); setMsg(null)
    const r = await test(m === 'own' ? key : '')
    setBusy('')
    setMsg({ tone: r.ok ? 'success' : 'danger', text: r.message })
  }

  return (
    <Card className={cn('space-y-4 p-6', className)}>
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero text-primary"><Bot className="size-5" /></span>
        <div>
          <h3 className="text-lg font-semibold">Claude AI key</h3>
          <p className="mt-0.5 text-sm text-muted-foreground">The AI scans use Claude. Pick which key pays for them.</p>
        </div>
      </div>
      <Choice value="prepaid" mode={m} setMode={setMode} title="Company key (recommended)"
        text={s.shared_available ? 'Paid by the company — the Admin may give you a limit.' : 'Not set on the server yet — ask the Admin.'} />
      <Choice value="own" mode={m} setMode={setMode} title="My own key" text="Billed straight to your own Anthropic account." />
      {s.has_key && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-muted/70 px-4 py-3 text-sm">
          <ShieldCheck className="size-4 shrink-0" />
          <span>Your own key <b className="font-mono">{s.key_hint || 'saved'}</b> is stored encrypted on the server{s.key_saved_at ? ` · saved ${savedOn(s.key_saved_at)}` : ''}.</span>
          <span className="text-xs text-muted-foreground">It stays after sign-out and updates.</span>
        </div>
      )}
      {s.key_locked && (
        <Alert tone="warning" title="A saved key can’t be opened with this server’s current secret.">
          It is kept safely, not deleted. Ask the Admin to check AUTH_SECRET in the server settings — or type your key again to replace it.
        </Alert>
      )}
      {m === 'own' && (
        <div className="space-y-2">
          <Label htmlFor="ak">Anthropic API key</Label>
          <Input id="ak" type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)}
            placeholder={s.has_key ? `Saved (${s.key_hint || 'hidden'}) — type only to replace it` : 'sk-ant-…'} />
        </div>
      )}
      {msg && <Alert tone={msg.tone} icon={msg.tone === 'success' ? <CheckCircle2 /> : undefined} title={msg.text} />}
      <div className="flex flex-wrap gap-2">
        <Button variant="ink" onClick={onSave} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save'}</Button>
        <Button variant="soft" onClick={onTest} disabled={!!busy || (m === 'own' && !key && !s.has_key)}>
          <FlaskConical />{busy === 'test' ? 'Testing…' : 'Test key'}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Test key is free — it only asks Anthropic whether the key is valid.</p>
    </Card>
  )
}
