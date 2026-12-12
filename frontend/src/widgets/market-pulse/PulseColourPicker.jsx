import { Check, Palette, RotateCcw } from 'lucide-react'
import { BUBBLE_TONES, BubbleSwatch, Popover, PopoverContent, PopoverTrigger, Tooltip } from '@/components/ui'
import { PULSE_DEFAULT, PULSE_LOOKS } from '@/hooks/usePulseColours'
import { cn } from '@/lib/utils'

const same = (a, b) => a.adv === b.adv && a.dec === b.dec && a.vix === b.vix

/* Palette button + menu: pick a colour for each Market Pulse bubble. */
export function PulseColourPicker({ rows, colours, onPick, onLook, onReset }) {
  return (
    <Popover>
      <Tooltip content="Change bubble colours">
        <PopoverTrigger asChild>
          <button type="button" aria-label="Change bubble colours"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-hero text-primary shadow-soft transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4">
            <Palette />
          </button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="end" className="w-[19rem] p-4">
        <p className="text-sm font-semibold">Bubble colours</p>
        <p className="text-xs text-muted-foreground">Saved on this browser only.</p>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {PULSE_LOOKS.map((l) => {
            const on = same(colours, l.colours)
            return (
              <button key={l.id} type="button" onClick={() => onLook(l.colours)}
                className={cn('rounded-xl border px-2 py-1.5 text-left text-[11px] font-semibold transition hover:bg-muted', on ? 'border-foreground bg-muted' : 'border-border')}>
                <span className="mb-1 flex gap-0.5">{['adv', 'dec', 'vix'].map((k) => <BubbleSwatch key={k} tone={l.colours[k]} className="h-2 w-4" />)}</span>
                {l.label}
              </button>
            )
          })}
        </div>

        <div className="mt-4 space-y-3">
          {rows.map((r) => (
            <div key={r.key}>
              <p className="mb-1.5 text-xs font-medium text-muted-foreground">{r.label}</p>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(BUBBLE_TONES).map(([id, t]) => {
                  const on = colours[r.key] === id
                  return (
                    <button key={id} type="button" aria-label={`${r.label}: ${t.label}`} aria-pressed={on} title={t.label}
                      onClick={() => onPick(r.key, id)}
                      className={cn('flex size-7 items-center justify-center rounded-full shadow-soft transition hover:scale-110 focus-visible:outline-none',
                        on ? 'ring-2 ring-foreground ring-offset-2 ring-offset-popover' : t.dark && 'ring-1 ring-border')}
                      style={{ background: t.color }}>
                      {on && <Check className={cn('size-3.5', t.dark ? 'text-hero-foreground' : 'text-primary-foreground')} strokeWidth={3} />}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>

        <button type="button" onClick={onReset} disabled={same(colours, PULSE_DEFAULT)}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground disabled:opacity-40">
          <RotateCcw className="size-3.5" /> Reset to default
        </button>
      </PopoverContent>
    </Popover>
  )
}
