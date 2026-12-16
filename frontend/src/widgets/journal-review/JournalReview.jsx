import { useEffect, useState } from 'react'
import { BookOpenCheck, ChevronLeft, ChevronRight, NotebookPen, Trophy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Skeleton, Textarea } from '@/components/ui'
import { compactInr, inr, plTone, when } from '@/lib/journal'

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const R = (v) => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}R`)

function Chip({ on, children, ...p }) {
  return (
    <button type="button" {...p} className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors disabled:opacity-60',
      on ? 'border-ink bg-ink text-ink-foreground' : 'border-border bg-card hover:bg-muted')}>{children}</button>
  )
}

/* One day's card: its P&L and trades, and my note (market, how I felt, note,
   lesson). Saved with the button; `readOnly` for the Admin viewing a member. */
function DayCard({ day, note, markets, feelings, onSave, readOnly }) {
  const [f, setF] = useState({ market: '', feeling: '', note: '', lesson: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => { setF({ market: note?.market || '', feeling: note?.feeling || '', note: note?.note || '', lesson: note?.lesson || '' }); setMsg('') }, [note, day.date])
  const dirty = (note?.market || '') !== f.market || (note?.feeling || '') !== f.feeling || (note?.note || '') !== f.note || (note?.lesson || '') !== f.lesson
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const save = async () => { setBusy(true); const e = await onSave(day.date, f); setBusy(false); setMsg(e || 'Saved') }
  const wd = WD[(new Date(`${day.date}T00:00`).getDay() + 6) % 7]
  return (
    <section className="flex flex-col rounded-2xl border border-border/60 bg-card p-3.5 shadow-soft">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold">{wd} <span className="text-xs font-normal text-muted-foreground">{when(day.date)}</span></p>
        <p className="text-right text-xs">
          {day.trades ? <><b className={cn('tabular-nums', plTone(day.net_pl))}>{inr(day.net_pl, { sign: true })}</b><span className="text-muted-foreground"> · {day.trades} trade{day.trades === 1 ? '' : 's'}{day.open ? `, ${day.open} open` : ''}</span></> : <span className="text-muted-foreground">no trades</span>}
        </p>
      </div>
      {readOnly ? (
        <div className="mt-2 space-y-1 text-xs">
          {!note && <p className="text-muted-foreground">No note.</p>}
          {(note?.market || note?.feeling) && <p className="text-muted-foreground">{[note.market, note.feeling].filter(Boolean).join(' · ')}</p>}
          {note?.note && <p className="whitespace-pre-wrap">{note.note}</p>}
          {note?.lesson && <p><b>Lesson:</b> {note.lesson}</p>}
        </div>
      ) : (
        <div className="mt-2 flex flex-1 flex-col gap-2">
          <div className="flex flex-wrap gap-1">{markets.map((m) => <Chip key={m} on={f.market === m} onClick={() => set('market', f.market === m ? '' : m)}>{m}</Chip>)}</div>
          <div className="flex flex-wrap gap-1">{feelings.map((m) => <Chip key={m} on={f.feeling === m} onClick={() => set('feeling', f.feeling === m ? '' : m)}>{m}</Chip>)}</div>
          <Textarea rows={2} value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="What happened today — market, my trades…" className="text-xs" />
          <Textarea rows={1} value={f.lesson} onChange={(e) => set('lesson', e.target.value)} placeholder="Lesson I learnt" className="text-xs" />
          <div className="mt-auto flex items-center justify-end gap-2">
            {msg && <span className={cn('text-[11px] font-semibold', msg === 'Saved' ? 'text-success' : 'text-danger')}>{msg}</span>}
            <Button size="sm" variant={dirty ? 'ink' : 'outline'} className="h-7" disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : 'Save note'}</Button>
          </div>
        </div>
      )}
    </section>
  )
}

/* The weekly review: the week's numbers, one card per day with its note,
   and three questions (went well / went wrong / one rule for next week).
   `data` = /api/journal/review. onWeek(dateInOtherWeek). */
export function JournalReview({ data: d, state, feelings = [], readOnly = false, onWeek, onSaveNote, onSaveReview, className }) {
  const [rv, setRv] = useState({ went_well: '', went_wrong: '', next_rule: '' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => { setRv({ went_well: d?.review?.went_well || '', went_wrong: d?.review?.went_wrong || '', next_rule: d?.review?.next_rule || '' }); setMsg('') }, [d?.week, d?.review])
  if (!d) return state === 'loading' ? <Skeleton className="h-[420px] w-full rounded-2xl" /> : null
  const shift = (n) => { const x = new Date(`${d.week}T00:00`); x.setDate(x.getDate() + n); onWeek?.(x.toLocaleDateString('en-CA')) }
  const thisWeek = new Date() <= new Date(`${d.end}T23:59`)
  const n = d.numbers || {}
  const noteOf = Object.fromEntries((d.notes || []).map((x) => [x.day, x]))
  const tiles = [
    ['Net P&L', <span key="a" className={plTone(n.net_pl)}>{inr(n.net_pl, { sign: true })}</span>, `${n.closed || 0} closed · ${n.total_trades || 0} trades`],
    ['Win rate', `${n.win_rate ?? 0}%`, `${n.wins || 0} won · ${n.losses || 0} lost`],
    ['R this week', R(n.total_r), `average ${R(n.avg_r)}`],
    ['Mistakes cost', inr(-(n.mistakes_cost || 0)), d.mistake ? `costliest: ${d.mistake.name}` : 'no mistake tagged'],
  ]
  const extra = [
    d.best && ['Best trade', `${d.best.underlying}${d.best.strategy ? ` · ${d.best.strategy}` : ''}`, d.best.net_pl, when(d.best.entry_at)],
    d.worst && d.worst.id !== d.best?.id && ['Worst trade', `${d.worst.underlying}${d.worst.strategy ? ` · ${d.worst.strategy}` : ''}`, d.worst.net_pl, when(d.worst.entry_at)],
    d.guard?.on && ['Daily rules broken', `${d.guard.days_broken} day${d.guard.days_broken === 1 ? '' : 's'} · ${d.guard.after_trades} trade${d.guard.after_trades === 1 ? '' : 's'} after the limit`, d.guard.after_trades ? d.guard.after_pl : null, ''],
    d.table?.measured > 0 && ['Left on the table', `${d.table.left_trades} trade${d.table.left_trades === 1 ? '' : 's'} closed too soon`, d.table.left ? -d.table.left : null, ''],
    d.plan?.trades > 0 && ['Plan kept', d.plan.captured_pct != null ? `${d.plan.captured_pct}% of the planned reward on winners` : '—', null, `planned ${R(d.plan.avg_planned)} · got ${R(d.plan.avg_actual)}`],
  ].filter(Boolean)
  const save = async () => { setBusy(true); const e = await onSaveReview(rv); setBusy(false); setMsg(e || 'Saved') }
  const dirty = ['went_well', 'went_wrong', 'next_rule'].some((k) => (d.review?.[k] || '') !== rv[k])

  return (
    <div className={cn('space-y-4 lg:space-y-5', className)}>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="icon" variant="outline" className="size-8" title="Week before" onClick={() => shift(-7)}><ChevronLeft /></Button>
        <p className="min-w-0 text-lg font-semibold">Week of {when(d.week)} – {when(d.end)}</p>
        <Button size="icon" variant="outline" className="size-8" title="Next week" disabled={thisWeek} onClick={() => shift(7)}><ChevronRight /></Button>
        {!thisWeek && <Button size="sm" variant="ghost" onClick={() => onWeek?.(new Date().toLocaleDateString('en-CA'))}>This week</Button>}
        {d.last_rule && <span className="ml-auto rounded-full bg-primary-soft px-3 py-1 text-xs">Your rule for this week: <b>{d.last_rule}</b></span>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([k, v, note]) => (
          <div key={k} className="rounded-2xl border border-border/60 bg-card px-4 py-3 shadow-soft">
            <p className="text-[11px] text-muted-foreground">{k}</p>
            <p className="text-2xl font-bold tabular-nums">{v}</p>
            <p className="text-[11px] text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>
      {extra.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {extra.map(([k, v, pl, note]) => (
            <div key={k} className="rounded-xl bg-muted/60 px-3 py-2 text-xs">
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">{k === 'Best trade' && <Trophy className="size-3" />}{k}</p>
              <p className="font-semibold">{v}</p>
              {(pl != null || note) && <p>{pl != null && <b className={cn('tabular-nums', plTone(pl))}>{compactInr(pl)}</b>}{note && <span className="text-muted-foreground"> {note}</span>}</p>}
            </div>
          ))}
        </div>
      )}

      <div>
        <p className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"><NotebookPen className="size-4" />Daily notes</p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 min-[1800px]:grid-cols-5">
          {d.days.map((day) => (
            <DayCard key={day.date} day={day} note={noteOf[day.date]} markets={d.market_choices || []} feelings={feelings} onSave={onSaveNote} readOnly={readOnly} />
          ))}
        </div>
      </div>

      <section className="rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground"><BookOpenCheck className="size-4" />Weekly review</p>
        <div className="grid gap-3 lg:grid-cols-3">
          {[['went_well', 'What went well', 'I kept my stop loss on every trade…'], ['went_wrong', 'What went wrong', 'I exited early twice…'], ['next_rule', 'One rule for next week', 'Hold every winner to the target']].map(([k, l, ph]) => (
            <div key={k} className="space-y-1">
              <p className="text-xs font-semibold">{l}</p>
              {readOnly ? <p className="whitespace-pre-wrap rounded-xl bg-muted/60 px-3 py-2 text-sm">{rv[k] || '—'}</p>
                : <Textarea rows={k === 'next_rule' ? 2 : 4} value={rv[k]} placeholder={ph} onChange={(e) => setRv((x) => ({ ...x, [k]: e.target.value }))} />}
            </div>
          ))}
        </div>
        {!readOnly && (
          <div className="mt-3 flex items-center justify-end gap-2">
            {msg && <span className={cn('text-xs font-semibold', msg === 'Saved' ? 'text-success' : 'text-danger')}>{msg}</span>}
            {d.review?.updated_at && !msg && <span className="text-[11px] text-muted-foreground">last saved {when(d.review.updated_at.slice(0, 16))}</span>}
            <Button variant={dirty ? 'ink' : 'outline'} disabled={busy || !dirty} onClick={save}>{busy ? 'Saving…' : 'Save review'}</Button>
          </div>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground">Your rule for next week shows at the top of next week's review. A reminder comes every Saturday morning.</p>
      </section>
    </div>
  )
}
