import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ExternalLink, Loader2, Plug } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { useKiteLogin, useSetupStatus } from '@/hooks/useKite'

/* Shown on every page while THIS user's Zerodha is not connected today.
   Live pages stay switched off until they connect (see KiteLock).
   Not shown when Zerodha is not set up at all — SetupBanner explains that. */
export function ConnectZerodhaBanner({ hideOn = ['/app/settings'], className }) {
  const { pathname } = useLocation()
  const { data: setup } = useSetupStatus()
  const login = useKiteLogin()
  const [err, setErr] = useState('')

  if (login.statusState === 'loading' || login.statusState === 'offline' || login.connected) return null
  if (!setup?.kite?.ok) return null
  if (hideOn.some((p) => pathname.startsWith(p))) return null

  const go = async () => { setErr(''); const r = await login.open(); if (!r.ok) setErr(r.error) }
  if (setup.kite.team) {
    // a Dhan member: nothing to connect here — the Admin's Zerodha login feeds live data
    return (
      <div role="status" className={cn('mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-hero px-4 py-3 text-white lg:mb-5', className)}>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground [&_svg]:size-4"><Plug /></span>
        <p className="min-w-0 flex-1 basis-56 text-sm"><b>Live prices are not on yet today.</b>{' '}
          <span className="text-white/70">They come from the team’s Zerodha, which the Admin connects each morning. This page unlocks by itself.</span></p>
      </div>
    )
  }
  return (
    <div role="alert" className={cn('mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-hero px-4 py-3 text-white sm:flex-nowrap lg:mb-5', className)}>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground [&_svg]:size-4"><Plug /></span>
      <p className="min-w-0 flex-1 basis-56 text-sm">
        <b>Zerodha is not connected today.</b>{' '}
        <span className="text-white/70">
          {login.waiting ? 'Finish logging in on the Zerodha tab — this page unlocks by itself.' : 'Live prices and scans are switched off until you connect. One login lasts until tomorrow morning.'}
        </span>
        {err && <span className="block text-primary">{err}</span>}
      </p>
      <Button size="sm" onClick={go} disabled={login.waiting}>
        {login.waiting ? <Loader2 className="animate-spin" /> : <ExternalLink />}{login.waiting ? 'Waiting…' : 'Connect Zerodha'}
      </Button>
    </div>
  )
}
