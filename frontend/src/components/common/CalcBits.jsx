import { useRef } from 'react'
import { FileDown, Info, TriangleAlert, CircleCheck, CircleX } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Checkbox, Table, TBody, TD, TH, THead, TR, toneBg } from '@/components/ui'
import { printElement } from '@/lib/pdf'

/* Building blocks shared by every calculator (Garuda Pro Calculator,
   owner approved 12 Dec 2026). Pure display — the maths is in lib/calc. */

/* "Follow the money": one colour per kind of money, the same on every tab. */
export const MONEY = { in: 'coral', out: 'sand', growth: 'primary', erode: 'muted', corpus: 'ink' }
export function MoneyKey({ className }) {
  const items = [[MONEY.in, 'money you put in'], [MONEY.out, 'money you take out'], [MONEY.growth, 'what it earned'], [MONEY.erode, 'inflation & tax'], [MONEY.corpus, 'what you end with']]
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl bg-sand-soft/60 px-4 py-2', className)}>
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Follow the money</span>
      {items.map(([t, l]) => <span key={l} className="inline-flex items-center gap-1.5 text-xs font-semibold"><i className={cn('size-2.5 rounded-sm', toneBg(t))} />{l}</span>)}
    </div>
  )
}

/* A labelled number box. Everything is typed as text, read with num(). */
export function CalcField({ label, value, onChange, suffix, hint, type = 'number', disabled, className, inputClassName }) {
  return (
    <label className={cn('block min-w-0', className)}>
      {label && <span className="mb-1 block text-xs font-semibold text-foreground/80">{label}</span>}
      <span className="relative block">
        <input type={type} value={value} disabled={disabled} inputMode={type === 'number' ? 'decimal' : undefined}
          onChange={(e) => onChange(e.target.value)}
          className={cn('h-10 w-full rounded-xl border border-input bg-card px-2.5 text-sm font-semibold tabular-nums shadow-soft',
            'focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25 disabled:opacity-60',
            suffix && (String(suffix).length <= 2 ? 'pr-8' : String(suffix).length <= 6 ? 'pr-14' : 'pr-20'), inputClassName)} />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 max-w-16 -translate-y-1/2 truncate text-xs text-muted-foreground">{suffix}</span>}
      </span>
      {hint && <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{hint}</span>}
    </label>
  )
}

/* A full-width native select with a label (options = [{v,l}] or strings). */
export function CalcSelect({ label, value, onChange, options, hint, className }) {
  return (
    <label className={cn('block min-w-0', className)}>
      {label && <span className="mb-1 block text-xs font-semibold text-foreground/80">{label}</span>}
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-xl border border-input bg-card px-3 text-sm font-semibold shadow-soft focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25">
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{o}</option> : <option key={o.v} value={o.v}>{o.l}</option>))}
      </select>
      {hint && <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{hint}</span>}
    </label>
  )
}

export function CalcTick({ checked, onChange, label, note, className }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5 rounded-xl bg-muted/60 px-3 py-2.5 text-sm', className)}>
      <Checkbox checked={!!checked} onCheckedChange={(v) => onChange(!!v)} className="mt-0.5" />
      <span><b>{label}</b>{note && <span className="block text-xs text-muted-foreground">{note}</span>}</span>
    </label>
  )
}

/* Section heading inside the inputs column (tinted pill). */
export function CalcGroup({ title, tone = 'sand', children, className }) {
  const bg = { sand: 'bg-sand-soft', coral: 'bg-coral-soft', primary: 'bg-primary-soft', muted: 'bg-muted' }[tone]
  return (
    <div className={cn('space-y-3', className)}>
      <p className={cn('rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider', bg)}>{title}</p>
      {children}
    </div>
  )
}

/* Tinted figure tile (Scan History look). tone = a background class. */
export function CalcTile({ label, value, note, tone = 'bg-muted', big, className }) {
  return (
    <div className={cn('min-w-0 rounded-2xl px-4 py-3', tone, className)}>
      <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-foreground/70">{label}</p>
      <p className={cn('mt-0.5 truncate font-bold tabular-nums', big ? 'text-2xl' : 'text-lg')}>{value}</p>
      {note && <p className="truncate text-xs text-foreground/70">{note}</p>}
    </div>
  )
}
export const TILE = { in: 'bg-coral-soft', out: 'bg-sand-soft', growth: 'bg-primary-soft', erode: 'bg-muted', corpus: 'bg-sand-soft/60 ring-1 ring-ink/15', plain: 'bg-muted/70' }

/* Dark headline card: the one number a calculator ends on. */
export function CalcHero({ label, value, note, children, className }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl bg-hero p-5 text-hero-foreground shadow-lift', className)}>
      <div aria-hidden className="absolute -right-12 -top-12 size-44 rounded-full bg-hero-glow/15 blur-3xl" />
      <p className="text-[11px] font-bold uppercase tracking-widest text-primary">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums sm:text-4xl">{value}</p>
      {note && <p className="mt-1 text-sm opacity-80">{note}</p>}
      {children}
    </div>
  )
}

/* A plain-words note. tone: info | good | warn | bad (no green/red: those are
   kept for market up/down and profit/loss). */
export function CalcNote({ tone = 'info', children, className }) {
  const t = {
    info: ['border-l-sand bg-sand-soft/60', Info],
    good: ['border-l-primary bg-primary-soft/70', CircleCheck],
    warn: ['border-l-coral bg-coral-soft/60', TriangleAlert],
    bad: ['border-l-coral bg-coral-soft', CircleX],
  }[tone]
  const Icon = t[1]
  return (
    <div className={cn('flex gap-2.5 rounded-xl border-l-4 px-3.5 py-2.5 text-sm leading-relaxed', t[0], className)}>
      <Icon className="mt-0.5 size-4 shrink-0" /><div className="min-w-0">{children}</div>
    </div>
  )
}

/* Table with optional total row. columns = [{key,label,align,fmt,cls}] where
   cls(row) returns a text class. money ('out' | 'gain', or row => one of them)
   puts the value in a light accounting pill: 'out' = money going out / a cost
   (light red); 'gain' = growth or profit (light green, light red if negative).
   Long tables scroll inside. */
const moneyCls = (kind, loss) => kind === 'out' || (kind === 'gain' && loss) ? 'bg-danger-soft/70 text-danger/90' : kind === 'gain' ? 'bg-success-soft/70 text-success/90' : ''
const Money = ({ kind, loss, bold, children }) => (kind
  ? <span className={cn('inline-block rounded-md px-2 py-0.5', bold ? 'font-bold' : 'font-medium', moneyCls(kind, loss))}>{children}</span>
  : children)
export function CalcTable({ columns, rows, footer, maxHeight = 'max-h-[28rem]', highlight, className }) {
  return (
    <div className={cn('overflow-auto rounded-2xl border border-border/60 bg-muted/30 px-2', maxHeight, className)}>
      <Table>
        <THead className="sticky top-0 z-[1] bg-sand-soft/90 backdrop-blur"><tr>{columns.map((c) => <TH key={c.key} className={c.align === 'left' ? '' : 'text-right'}>{c.label}</TH>)}</tr></THead>
        <TBody>
          {rows.map((r, i) => (
            <TR key={i} className={cn(highlight?.(r) && '[&>td]:bg-primary-soft')}>
              {columns.map((c) => (
                <TD key={c.key} className={cn('py-2 tabular-nums', c.align === 'left' ? 'font-semibold' : 'text-right', c.cls?.(r))}>
                  <Money kind={r[c.key] ? (typeof c.money === 'function' ? c.money(r) : c.money) : null} loss={Number(r[c.key]) < 0}>{c.fmt ? c.fmt(r[c.key], r) : r[c.key]}</Money>
                </TD>
              ))}
            </TR>
          ))}
          {footer && (
            <TR className="[&>td]:bg-sand-soft [&>td]:font-bold">
              {columns.map((c) => <TD key={c.key} className={cn('py-2 tabular-nums', c.align === 'left' ? '' : 'text-right')}>{footer[c.key] != null && footer[c.key] !== '' ? <Money bold kind={typeof c.money === 'function' ? null : c.money} loss={/[-−]/.test(String(footer[c.key]))}>{footer[c.key]}</Money> : ''}</TD>)}
            </TR>
          )}
        </TBody>
      </Table>
    </div>
  )
}

export function CalcHead({ icon, title, right, className }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <h3 className="flex items-center gap-2 font-bold [&_svg]:size-4">{icon}{title}</h3>
      {right && <span className="ml-auto rounded-full bg-muted px-3 py-0.5 text-xs font-semibold">{right}</span>}
    </div>
  )
}

/* Two columns: what you type (left, sticky on big screens) and the answer
   (right). The answer prints as a PDF in the light theme. */
export function CalcShell({ inputs, results, title, pdf = true, className }) {
  const ref = useRef(null)
  return (
    <div className={cn('grid gap-4 lg:grid-cols-12 lg:gap-5', className)}>
      <section className="min-w-0 space-y-4 self-start rounded-2xl border border-border/60 bg-card p-4 shadow-soft sm:p-5 lg:sticky lg:top-4 lg:col-span-4 2xl:col-span-3">
        {inputs}
      </section>
      <section className="min-w-0 space-y-4 lg:col-span-8 2xl:col-span-9">
        {pdf && title && (
          <div className="flex justify-end">
            <Button size="sm" variant="outline" onClick={() => printElement(title, ref.current)}><FileDown />PDF</Button>
          </div>
        )}
        <div ref={ref} className="space-y-4">{results}</div>
      </section>
    </div>
  )
}
