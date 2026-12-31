import { Eye } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Card } from '@/components/ui'

/* A table of possible actions, each with its state, the reason and what would change it.
   rows = [{ key, label, state: now|on|ready|no|na, text, change, badge? }], watch = one line (optional). */
const STATE = {
  now: { label: 'Do it now', tone: 'yellow' },
  on: { label: 'In place', tone: 'ink' },
  ready: { label: 'Be ready', tone: 'butter' },
  no: { label: 'Not now', tone: 'muted' },
  na: { label: 'Not possible', tone: 'neutral' },
}
const COLS = 'lg:grid lg:grid-cols-[11rem_7rem_minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-4'

export function ActionBoard({ title = 'What to do now', note = '', rows = [], watch = '', footer = '', className }) {
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </div>
      {watch && <p className="mt-2 flex items-start gap-2 rounded-xl bg-info-soft/60 px-3 py-2 text-sm tabular-nums"><Eye className="mt-0.5 size-4 shrink-0 text-info" /><span><b>Watch next:</b> {watch}</span></p>}
      <div role="table" aria-label={title} className="mt-3">
        <div role="row" className={cn('hidden px-3 pb-1.5 text-xs text-muted-foreground', COLS)}>
          {['Action', 'Now', 'Why, and what it means in rupees', 'When this changes'].map((h) => <span key={h} role="columnheader">{h}</span>)}
        </div>
        <div className="space-y-1.5">
          {rows.map((x) => {
            const s = STATE[x.state] || STATE.no
            return (
              <div role="row" key={x.key} className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2.5 text-sm tabular-nums lg:items-start', COLS, x.state === 'now' ? 'bg-primary-soft' : 'bg-muted/50')}>
                <b role="cell" className="mr-auto">{x.label}</b>
                <span role="cell"><Badge variant={s.tone}>{x.badge || s.label}</Badge></span>
                <span role="cell" className="w-full lg:w-auto">{x.text}</span>
                <span role="cell" className={cn('w-full text-muted-foreground lg:w-auto', !x.change && 'hidden lg:block')}>{x.change && <span className="lg:hidden">Changes: </span>}{x.change || '—'}</span>
              </div>
            )
          })}
        </div>
      </div>
      {footer && <p className="mt-2 text-xs text-muted-foreground">{footer}</p>}
    </Card>
  )
}
