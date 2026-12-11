import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { Popover, PopoverTrigger, PopoverContent, PopoverClose } from './popover'

/* "Deploy Model ▾" — yellow button that opens a small panel of big choice tiles.
   options: [{ label, icon, onSelect, active? }] */
export function SplitButton({ label, options, title, className, size }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size={size} className={cn('group', className)}>
          {label}
          <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-3">
        {title && <p className="mb-2 text-sm font-bold">{title}</p>}
        <div className="grid grid-cols-2 gap-2">
          {options.map((o) => (
            <PopoverClose asChild key={o.label}>
              <button
                onClick={o.onSelect}
                className={cn('flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-semibold transition-colors [&_svg]:size-5',
                  o.active ? 'border-primary bg-primary-soft text-foreground' : 'border-transparent bg-muted hover:bg-sand-soft')}
              >
                {o.icon}{o.label}
              </button>
            </PopoverClose>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
