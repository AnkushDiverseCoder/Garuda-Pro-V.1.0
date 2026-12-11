import { cn } from '@/lib/utils'
import { useKiteStatus } from '@/hooks/useKite'

/* Wrap any live-data area. Until this user's Zerodha is connected the area is
   switched off: faded, not clickable, not reachable by keyboard. The reason is
   given once, by ConnectZerodhaBanner at the top of every page. */
export function KiteLock({ children, className }) {
  const { connected } = useKiteStatus()
  const locked = !connected
  return (
    <div aria-disabled={locked || undefined} inert={locked ? '' : undefined}
      className={cn('transition-[opacity,filter] duration-300', locked && 'pointer-events-none select-none opacity-45 grayscale', className)}>
      {children}
    </div>
  )
}
