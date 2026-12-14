import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Bell, X } from 'lucide-react'
import { playChime, unlockChime } from '@/lib/chime'
import { registerAlertWorker } from '@/hooks/usePush'
import { useMarketBell } from '@/hooks/useMarketBell'

/* Mounted once in the app frame (owner, 14 Dec 2026): rings the chime when a
   market bell is due (9:45 scan, 3:00 exit, optional 12:45) and shows it for
   a minute. Also starts the small phone-alert worker. */
export function MarketBellRinger() {
  const { bell, dismiss } = useMarketBell()

  useEffect(() => {
    registerAlertWorker()
    const unlock = () => unlockChime()
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  useEffect(() => {
    if (!bell) return undefined
    playChime(3)
    const t = setTimeout(dismiss, 90_000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bell])

  if (!bell) return null
  return (
    <div role="status" className="fixed inset-x-3 bottom-24 z-50 flex animate-fade-in items-center gap-3 rounded-3xl bg-ink p-4 text-ink-foreground shadow-lift sm:inset-x-auto sm:right-6 sm:w-96 lg:bottom-6">
      <span className="flex size-11 shrink-0 animate-pulse items-center justify-center rounded-full bg-primary text-primary-foreground"><Bell className="size-5" /></span>
      <Link to={bell.link || '/app/dashboard'} onClick={dismiss} className="min-w-0 flex-1">
        <p className="font-semibold">{bell.title}</p>
        <p className="text-sm opacity-70">{bell.text}</p>
      </Link>
      <button type="button" onClick={dismiss} aria-label="Close" className="rounded-full p-1.5 hover:bg-white/10"><X className="size-4" /></button>
    </div>
  )
}
