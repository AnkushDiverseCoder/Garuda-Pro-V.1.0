import { useState } from 'react'
import { ChevronDown, Eye, EyeOff, Minus, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge, Button, Card } from '@/components/ui'
import { useSavedToggle } from '@/hooks/useSavedToggle'

/* A table of possible actions, each with its state, the reason and what would change it.
   rows = [{ key, label, state: now|on|ready|no|na, text, change, badge?, steps?: [text], groups?: [{ title, items: [{ src, side, text }] }] }]
   side: rule | up | down | info. watch = one line (optional). saveKey remembers hide / show on this device. */
const STATE = {
  now: { label: 'Do it now', tone: 'yellow' },
  on: { label: 'In place', tone: 'ink' },
  ready: { label: 'Be ready', tone: 'butter' },
  no: { label: 'Not now', tone: 'muted' },
  na: { label: 'Not possible', tone: 'neutral' },
}
const SIDE = {
  rule: { Icon: ShieldCheck, cls: 'text-info', word: 'Rule' },
  up: { Icon: TrendingUp, cls: 'text-success', word: 'Good for the stock' },
  down: { Icon: TrendingDown, cls: 'text-danger', word: 'Against the stock' },
  info: { Icon: Minus, cls: 'text-muted-foreground', word: 'Information' },
}
const COLS = 'lg:grid lg:grid-cols-[11rem_7rem_minmax(0,1.3fr)_minmax(0,1fr)_6rem] lg:gap-4'

function Reasons({ steps = [], groups = [] }) {
  return (
    <div className="mt-3 grid gap-3 border-t border-border pt-3 text-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-6">
      {steps.length > 0 && (
        <div>
          <p className="font-semibold">What to do</p>
          <ol className="mt-1.5 list-decimal space-y-1.5 pl-5">{steps.map((t) => <li key={t}>{t}</li>)}</ol>
        </div>
      )}
      <div className="grid content-start gap-4 2xl:grid-cols-2 2xl:gap-6">
        {groups.map((g) => (
          <div key={g.title}>
            <p className="font-semibold">{g.title}</p>
            <ul className="mt-1.5 space-y-1.5">
              {g.items.map((x, i) => {
                const { Icon, cls, word } = SIDE[x.side] || SIDE.info
                return (
                  <li key={i} className="flex gap-2">
                    <Icon className={cn('mt-0.5 size-4 shrink-0', cls)} aria-label={word} />
                    <span><b className="font-medium">{x.src}:</b> {x.text}</span>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ActionBoard({ title = 'What to do now', note = '', rows = [], watch = '', footer = '', saveKey = 'garuda:action-board', className }) {
  const [shown, setShown] = useSavedToggle(saveKey, true)
  const [open, setOpen] = useState({})                       // key → true / false; not set = the first "do it now" row
  const first = rows.find((x) => x.state === 'now')?.key
  const isOpen = (x) => !!x.groups && (open[x.key] ?? x.key === first)
  const all = rows.every(isOpen)
  const main = rows.filter((x) => x.state === 'now' || x.state === 'ready')
  return (
    <Card className={cn('p-4 sm:p-6', className)}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="mr-auto text-xs text-muted-foreground">{note}</span>
        {shown && rows.some((x) => x.groups) && <Button size="sm" variant="ghost" onClick={() => setOpen(Object.fromEntries(rows.map((x) => [x.key, !all])))}>{all ? 'Close all reasons' : 'Open all reasons'}</Button>}
        <Button size="sm" variant="outline" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? <EyeOff /> : <Eye />}{shown ? 'Hide' : 'Show'}</Button>
      </div>
      {!shown && main.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
          {main.map((x) => <span key={x.key} className="flex items-center gap-1.5"><b>{x.label}</b><Badge variant={STATE[x.state].tone}>{x.badge || STATE[x.state].label}</Badge></span>)}
        </p>
      )}
      {watch && <p className="mt-2 flex items-start gap-2 rounded-xl bg-info-soft/60 px-3 py-2 text-sm tabular-nums"><Eye className="mt-0.5 size-4 shrink-0 text-info" /><span><b>Watch next:</b> {watch}</span></p>}
      {shown && <>
        <div role="table" aria-label={title} className="mt-3">
          <div role="row" className={cn('hidden px-3 pb-1.5 text-xs text-muted-foreground', COLS)}>
            {['Action', 'Now', 'In short, with the rupee effect', 'When this changes', ''].map((h) => <span key={h} role="columnheader">{h}</span>)}
          </div>
          <div className="space-y-1.5">
            {rows.map((x) => {
              const s = STATE[x.state] || STATE.no, o = isOpen(x)
              return (
                <div key={x.key} className={cn('rounded-xl px-3 py-2.5 tabular-nums', x.state === 'now' ? 'bg-primary-soft' : 'bg-muted/50')}>
                  <div role="row" className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-sm lg:items-start', COLS)}>
                    <b role="cell" className="mr-auto">{x.label}</b>
                    <span role="cell"><Badge variant={s.tone}>{x.badge || s.label}</Badge></span>
                    <span role="cell" className="w-full lg:w-auto">{x.text}</span>
                    <span role="cell" className={cn('w-full text-muted-foreground lg:w-auto', !x.change && 'hidden lg:block')}>{x.change && <span className="lg:hidden">Changes: </span>}{x.change || '—'}</span>
                    <span role="cell" className="lg:text-right">{x.groups && (
                      <button type="button" aria-expanded={o} aria-label={`Reasons: ${x.label}`} onClick={() => setOpen({ ...open, [x.key]: !o })} className="inline-flex items-center gap-1 text-sm font-semibold">
                        Reasons<ChevronDown className={cn('size-4 transition-transform', o && 'rotate-180')} />
                      </button>
                    )}</span>
                  </div>
                  {o && <Reasons steps={x.steps} groups={x.groups} />}
                </div>
              )
            })}
          </div>
        </div>
        {footer && <p className="mt-2 text-xs text-muted-foreground">{footer}</p>}
      </>}
    </Card>
  )
}
