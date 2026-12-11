import { useEffect, useState } from 'react'
import { CheckCircle2, ChevronDown, ExternalLink, KeyRound, Plug, RefreshCw, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { timeLabel } from '@/lib/time'
import { Alert, Badge, Button, Card, Input, Label, Skeleton } from '@/components/ui'
import { useKiteConnection } from '@/hooks/useKite'

/* Zerodha tab: one big status card + one-click connect + shared/own key choice.
   `notice` = 'connected' | 'failed' when Zerodha has just sent the user back. */
export function ZerodhaConnect({ notice, className }) {
  const { status, settings, refresh, openLogin, connectWithCode, saveMode } = useKiteConnection()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)

  useEffect(() => {
    if (notice === 'connected') setMsg({ tone: 'success', text: 'Zerodha is connected for today.' })
    if (notice === 'failed') setMsg({ tone: 'danger', text: 'Zerodha did not connect. Please press Connect Zerodha and log in again.' })
  }, [notice])

  if (status.state === 'loading' || !settings) return <Skeleton className={cn('h-64 w-full rounded-3xl', className)} />

  const connected = status.connected
  const since = timeLabel(settings.connected_at)
  const who = status.kiteUser || settings.kite_user
  const go = async () => { setBusy(true); setMsg(null); const r = await openLogin(); if (!r.ok) { setMsg({ tone: 'danger', text: r.error }); setBusy(false) } }

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      {/* ---- the big status card ---- */}
      <Card tone={connected ? 'sand' : 'dark'} className="relative isolate overflow-clip p-6 sm:p-8">
        {!connected && <div aria-hidden className="absolute -right-10 -top-16 -z-10 size-56 animate-glow rounded-full bg-hero-glow/25 blur-3xl" />}
        <div className="flex flex-wrap items-start gap-4">
          <span className={cn('flex size-14 shrink-0 items-center justify-center rounded-full [&_svg]:size-6', connected ? 'bg-hero text-primary' : 'bg-primary text-primary-foreground')}>
            {connected ? <CheckCircle2 /> : <Plug />}
          </span>
          <div className="min-w-0 flex-1 basis-72">
            <Badge variant={connected ? 'ink' : 'butter'}>{connected ? 'Connected' : 'Not connected today'}</Badge>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {connected ? `Connected as ${who || 'your Zerodha account'}` : 'Connect Zerodha to start the day'}
            </h2>
            <p className={cn('mt-1 text-sm', connected ? 'text-foreground/70' : 'text-white/60')}>
              {connected
                ? `${since ? `Since ${since} · ` : ''}valid till tomorrow morning (Zerodha ends every login around 6 AM).`
                : 'One login a day brings in live prices for every page. It lasts until tomorrow morning.'}
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <Button size="lg" variant={connected ? 'outline' : 'default'} className="flex-1 sm:flex-none" onClick={go} disabled={busy}>
              <ExternalLink />{busy ? 'Opening Zerodha…' : connected ? 'Log in again' : 'Connect Zerodha'}
            </Button>
            <Button size="icon" variant={connected ? 'outline' : 'secondary'} aria-label="Check connection again" onClick={refresh}><RefreshCw /></Button>
          </div>
        </div>
        {status.state === 'offline' && <Alert className="mt-5" tone="danger" title="The Garuda server is not reachable." />}
      </Card>

      {msg && <Alert tone={msg.tone} title={msg.text} />}

      <div className="grid gap-4 xl:grid-cols-2 xl:gap-5 2xl:gap-6">
        <KeyChoice settings={settings} onSave={saveMode} />
        <HowItWorks onPaste={connectWithCode} />
      </div>
    </div>
  )
}

/* One radio-style choice card */
function Option({ value, title, text, disabled, mode, setMode }) {
  return (
    <button type="button" disabled={disabled} onClick={() => setMode(value)} aria-pressed={mode === value} aria-label={title}
      className={cn('flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors disabled:opacity-50',
        mode === value ? 'border-foreground bg-primary-soft' : 'border-transparent bg-muted hover:border-border')}>
      <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2', mode === value ? 'border-foreground' : 'border-muted-foreground/40')}>
        {mode === value && <span className="size-2.5 rounded-full bg-foreground" />}
      </span>
      <span><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted-foreground">{text}</span></span>
    </button>
  )
}

/* Which Zerodha app to log in through: the company's shared key, or your own. */
function KeyChoice({ settings, onSave }) {
  const [mode, setMode] = useState(settings.mode)
  const [key, setKey] = useState(settings.api_key || '')
  const [secret, setSecret] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const sharedOk = settings.shared_available && settings.shared_allowed

  const save = async () => {
    setBusy(true); setMsg(null)
    const r = await onSave(mode, key, secret)
    setBusy(false); setSecret('')
    setMsg(r.ok ? { tone: 'success', text: 'Saved. Now press Connect Zerodha above.' } : { tone: 'danger', text: r.error })
  }

  return (
    <Card className="space-y-4 p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="size-5" />Which Zerodha key?</h3>
        <p className="mt-1 text-sm text-muted-foreground">Most of the team uses the company key. Use your own only if you have your own Kite Connect app.</p>
      </div>
      <Option mode={mode} setMode={setMode} value="shared" title="Company key (recommended)" disabled={!settings.shared_allowed}
        text={!settings.shared_allowed ? 'The Admin has turned this off for you.' : settings.shared_available ? 'Set up once by the Admin — nothing to type.' : 'Not set on the server yet — ask the Admin.'} />
      <Option mode={mode} setMode={setMode} value="own" title="My own API key" text="Your own Kite Connect app's key and secret." />
      {mode === 'own' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="kk">API key</Label><Input id="kk" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Kite API key" autoComplete="off" /></div>
          <div className="space-y-2"><Label htmlFor="ks">API secret</Label><Input id="ks" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={settings.has_secret ? 'Saved — type to replace' : 'Kite API secret'} autoComplete="off" /></div>
        </div>
      )}
      {mode === 'shared' && !sharedOk && settings.shared_allowed && <Alert tone="warning" title="The company key is not on the server yet." />}
      {msg && <Alert tone={msg.tone} title={msg.text} />}
      <Button variant="ink" onClick={save} disabled={busy || (mode === settings.mode && mode === 'shared')}>{busy ? 'Saving…' : 'Save choice'}</Button>
    </Card>
  )
}

/* Plain-words explanation + the paste-the-code fallback, folded away. */
function HowItWorks({ onPaste }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const r = await onPaste(code)
    setBusy(false)
    setMsg(r.ok ? { tone: 'success', text: 'Connected for today.' } : { tone: 'danger', text: r.error })
    if (r.ok) setCode('')
  }
  return (
    <Card className="space-y-4 p-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck className="size-5" />How it works</h3>
      <ol className="space-y-3 text-sm">
        {['Press Connect Zerodha.', 'Log in on Zerodha’s own page (your password never touches Garuda).', 'Zerodha sends you back here, connected for the day.'].map((t, i) => (
          <li key={t} className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-hero text-xs font-bold text-primary">{i + 1}</span>{t}</li>
        ))}
      </ol>
      <p className="text-xs text-muted-foreground">Your login is yours alone — every team member connects their own Zerodha account.</p>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex items-center gap-1.5 text-sm font-semibold underline decoration-primary decoration-2 underline-offset-4">
        Didn’t come back connected? Paste the code instead <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-xs text-muted-foreground">After logging in, copy the value after <b>request_token=</b> from the address bar and paste it here.</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste request_token here" aria-label="request_token" required />
            <Button type="submit" variant="ink" disabled={busy}>{busy ? 'Connecting…' : 'Connect'}</Button>
          </div>
          {msg && <Alert tone={msg.tone} title={msg.text} />}
        </form>
      )}
    </Card>
  )
}
