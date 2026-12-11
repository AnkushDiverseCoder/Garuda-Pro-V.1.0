import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { KeyRound, Plug, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'
import { useSetupStatus } from '@/hooks/useKite'

const KEY = 'garuda_setup_hidden'
const readHidden = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || '{}') } catch { return {} } }

/* "Kite / Claude not set up → Open Settings". Each notice can be dismissed for
   this browser session; it comes back next login if still unset (as before). */
export function SetupBanner({ settingsPath = '/app/settings', className }) {
  const nav = useNavigate()
  const { data: st } = useSetupStatus()
  const [hidden, setHidden] = useState(readHidden)

  const dismiss = (k) => {
    const next = { ...hidden, [k]: true }
    setHidden(next)
    try { sessionStorage.setItem(KEY, JSON.stringify(next)) } catch { /* ignore */ }
  }

  if (!st) return null
  const items = []
  if (st.kite && !st.kite.ok && !hidden.kite) items.push({ k: 'kite', icon: <Plug />, label: 'Zerodha Kite not set up', reason: st.kite.reason })
  if (st.claude && !st.claude.ok && !hidden.claude) items.push({ k: 'claude', icon: <KeyRound />, label: 'Claude AI key not set', reason: st.claude.reason })
  if (!items.length) return null

  return (
    <div className={cn('mb-4 grid gap-2 lg:mb-5', className)}>
      {items.map((it) => (
        <div key={it.k} role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-primary-soft px-4 py-3 sm:flex-nowrap">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-hero text-primary [&_svg]:size-4">{it.icon}</span>
          <p className="min-w-0 flex-1 basis-56 text-sm"><b>{it.label}</b><span className="text-muted-foreground"> — {it.reason}</span></p>
          <Button size="sm" variant="ink" onClick={() => nav(settingsPath)}>Open Settings</Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Dismiss: ${it.label}`} onClick={() => dismiss(it.k)}><X /></Button>
        </div>
      ))}
    </div>
  )
}
