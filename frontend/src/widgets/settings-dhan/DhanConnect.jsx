import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ClipboardPaste, Copy, ExternalLink, KeyRound, Loader2, Plug, RefreshCw, Unplug } from 'lucide-react'
import { cn } from '@/lib/utils'
import { timeLabel } from '@/lib/time'
import { Alert, Badge, Button, Card, Input, Label, Skeleton } from '@/components/ui'
import { useBroker, useBrokerActions } from '@/hooks/useBroker'

/* Dhan tab for a member whose demat account is with Dhan (owner, 14 Dec 2026).
   Two ways in: paste a 24-hour access token from web.dhan.co, or save an API
   key + secret once and log in each day with one click.
   `tokenFromUrl` = the login code Dhan sent back, when it arrived in the address. */
export function DhanConnect({ tokenFromUrl = '', onTokenUsed, className }) {
  const b = useBroker()
  const act = useBrokerActions()
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const used = useRef('')
  const d = b.dhan

  useEffect(() => {
    if (!tokenFromUrl || used.current === tokenFromUrl) return
    used.current = tokenFromUrl
    act.consume(tokenFromUrl).then((r) => { setMsg(r.ok ? { tone: 'success', text: r.text } : { tone: 'danger', text: r.error }); onTokenUsed?.() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenFromUrl])
  useEffect(() => { if (act.result) setMsg(act.result.ok ? { tone: 'success', text: act.result.text } : { tone: 'danger', text: act.result.error }) }, [act.result])

  if (b.state === 'loading' && !b.data) return <Skeleton className={cn('h-64 w-full rounded-3xl', className)} />

  const connected = !!d.connected
  const since = timeLabel(d.connected_at)
  const till = d.expiry ? new Date(d.expiry).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
  const oneClick = !!(d.app_id && d.has_secret && d.client_id)
  const login = async () => { setBusy(true); setMsg(null); const r = await act.open(); setBusy(false); if (!r.ok) setMsg({ tone: 'danger', text: r.error }) }
  const off = async () => { const r = await act.disconnect(); setMsg(r.ok ? { tone: 'success', text: r.text } : { tone: 'danger', text: r.error }) }

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <Card tone={connected ? 'sand' : 'dark'} className="relative isolate overflow-clip p-6 sm:p-8">
        <div className="flex flex-wrap items-start gap-4">
          <span className={cn('flex size-14 shrink-0 items-center justify-center rounded-full [&_svg]:size-6', connected ? 'bg-hero text-primary' : 'bg-primary text-primary-foreground')}>
            {connected ? <CheckCircle2 /> : <Plug />}
          </span>
          <div className="min-w-0 flex-1 basis-72">
            <Badge variant={connected ? 'ink' : 'butter'}>{connected ? 'Dhan connected' : 'Dhan not connected'}</Badge>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              {connected ? `Connected as ${d.name || d.client_id || 'your Dhan account'}` : 'Connect your Dhan account'}
            </h2>
            <p className={cn('mt-1 text-sm', connected ? 'text-foreground/70' : 'text-white/60')}>
              {connected
                ? `${since ? `Since ${since} · ` : ''}${till ? `valid till ${till} — ` : ''}Garuda renews it by itself while it is still live.`
                : d.error || 'Your holdings, funds and today’s trades come from here. Live prices and scans already work — they use the team’s Zerodha.'}
            </p>
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            {oneClick && (
              <Button size="lg" variant={connected ? 'outline' : 'default'} className="flex-1 sm:flex-none" onClick={login} disabled={busy || act.waiting}>
                {act.waiting ? <Loader2 className="animate-spin" /> : <ExternalLink />}
                {busy ? 'Opening Dhan…' : act.waiting ? 'Waiting for Dhan…' : connected ? 'Log in again' : 'Log in with Dhan'}
              </Button>
            )}
            <Button size="icon" variant={connected ? 'outline' : 'secondary'} aria-label="Check connection again" onClick={() => b.reload({ quiet: true })}><RefreshCw /></Button>
            {connected && <Button size="icon" variant="outline" aria-label="Disconnect Dhan" title="Disconnect Dhan" onClick={off}><Unplug /></Button>}
          </div>
        </div>
        {act.waiting && <p className="mt-4 text-sm text-white/70">Dhan opened in a new tab. Log in there — this page turns connected by itself.</p>}
      </Card>

      {msg && <Alert tone={msg.tone} title={msg.text} />}

      <div className="grid gap-4 xl:grid-cols-2 xl:gap-5 2xl:gap-6">
        <PasteToken clientId={d.client_id} onSave={act.saveToken} />
        <ApiKey d={d} onSave={act.saveApp} />
      </div>
    </div>
  )
}

/* Way 1: paste the 24-hour access token made on web.dhan.co. */
function PasteToken({ clientId, onSave }) {
  const [cid, setCid] = useState(clientId || '')
  const [tok, setTok] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  useEffect(() => { if (clientId && !cid) setCid(clientId) }, [clientId]) // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const r = await onSave(cid, tok)
    setBusy(false)
    setMsg(r.ok ? { tone: 'success', text: r.text } : { tone: 'danger', text: r.error })
    if (r.ok) setTok('')
  }
  return (
    <Card className="space-y-4 p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold"><ClipboardPaste className="size-5" />Quick way — paste today’s token</h3>
        <p className="mt-1 text-sm text-muted-foreground">Nothing to set up. A token lasts 24 hours.</p>
      </div>
      <ol className="space-y-2 text-sm">
        {['Open web.dhan.co and log in.', 'Go to Profile → “Trading & Data APIs” (DhanHQ).', 'Press “Generate Access Token”, copy it and paste it below with your Dhan Client ID.'].map((t, i) => (
          <li key={t} className="flex gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-hero text-xs font-bold text-primary">{i + 1}</span>{t}</li>
        ))}
      </ol>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
          <div className="space-y-2"><Label htmlFor="dcid">Dhan Client ID</Label><Input id="dcid" value={cid} onChange={(e) => setCid(e.target.value)} placeholder="e.g. 1100012345" autoComplete="off" required /></div>
          <div className="space-y-2"><Label htmlFor="dtok">Access token</Label><Input id="dtok" type="password" value={tok} onChange={(e) => setTok(e.target.value)} placeholder="Paste the token from Dhan" autoComplete="off" required /></div>
        </div>
        <Button type="submit" variant="ink" disabled={busy}>{busy ? 'Checking with Dhan…' : 'Connect Dhan'}</Button>
        {msg && <Alert tone={msg.tone} title={msg.text} />}
      </form>
    </Card>
  )
}

/* Way 2: save the API key + secret once → one-click login every day. */
function ApiKey({ d, onSave }) {
  const [cid, setCid] = useState(d.client_id || '')
  const [key, setKey] = useState(d.app_id || '')
  const [secret, setSecret] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState(null)
  const [copied, setCopied] = useState(false)
  const redirectUrl = `${window.location.origin}/dhan/callback`
  const copy = async () => { try { await navigator.clipboard.writeText(redirectUrl); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* ignore */ } }
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setMsg(null)
    const r = await onSave(cid, key, secret)
    setBusy(false); setSecret('')
    setMsg(r.ok ? { tone: 'success', text: r.text } : { tone: 'danger', text: r.error })
  }
  return (
    <Card className="space-y-4 p-6">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold"><KeyRound className="size-5" />One-click way — your Dhan API key</h3>
        <p className="mt-1 text-sm text-muted-foreground">Set up once, then each day press <b>Log in with Dhan</b> above. On web.dhan.co → Profile → “Trading & Data APIs”, create an API key with this Redirect URL:</p>
      </div>
      <div className="flex items-center gap-2 rounded-2xl bg-muted p-3">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-card px-2 py-1.5 text-xs font-semibold">{redirectUrl}</code>
        <Button type="button" size="sm" variant="soft" onClick={copy}><Copy />{copied ? 'Copied' : 'Copy'}</Button>
      </div>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-2"><Label htmlFor="acid">Dhan Client ID</Label><Input id="acid" value={cid} onChange={(e) => setCid(e.target.value)} placeholder="e.g. 1100012345" autoComplete="off" required /></div>
          <div className="space-y-2"><Label htmlFor="akey">API key</Label><Input id="akey" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Dhan API key" autoComplete="off" required /></div>
          <div className="space-y-2"><Label htmlFor="asec">API secret</Label><Input id="asec" type="password" value={secret} onChange={(e) => setSecret(e.target.value)} placeholder={d.has_secret ? 'Saved — type to replace' : 'Dhan API secret'} autoComplete="off" required={!d.has_secret} /></div>
        </div>
        <Button type="submit" variant="ink" disabled={busy}>{busy ? 'Saving…' : 'Save key'}</Button>
        {msg && <Alert tone={msg.tone} title={msg.text} />}
      </form>
      <p className="text-xs text-muted-foreground">Your key, secret and token are stored locked (encrypted) on the Garuda server and are used only for your own account.</p>
    </Card>
  )
}
