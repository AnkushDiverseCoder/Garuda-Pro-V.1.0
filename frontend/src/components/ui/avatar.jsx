import * as A from '@radix-ui/react-avatar'
import { cn } from '@/lib/utils'

const tones = ['bg-sand', 'bg-ink', 'bg-coral', 'bg-primary !text-primary-foreground', 'bg-hero']

export function Avatar({ src, name = '', className, square = false }) {
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?'
  const tone = tones[[...name].reduce((s, c) => s + c.charCodeAt(0), 0) % tones.length]
  return (
    <A.Root className={cn('relative inline-flex size-9 shrink-0 overflow-hidden', square ? 'rounded-lg' : 'rounded-full', className)}>
      {src && <A.Image src={src} alt={name} className="size-full object-cover" />}
      <A.Fallback className={cn('flex size-full items-center justify-center text-xs font-bold text-white', tone)}>{initials}</A.Fallback>
    </A.Root>
  )
}
