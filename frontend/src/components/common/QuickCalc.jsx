import { useCallback, useEffect, useState } from 'react'
import { Calculator, Delete } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger, Tooltip } from '@/components/ui'

/* Pocket calculator for quick sums from any page (logic unchanged from the
   old app's QuickCalc: two-operand, % of the pending number, keyboard). */
const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '×': (a, b) => a * b, '÷': (a, b) => (b === 0 ? NaN : a / b) }
const fmt = (n) => (!isFinite(n) ? 'Error' : (Math.round((n + Number.EPSILON) * 1e10) / 1e10).toLocaleString('en-IN', { maximumFractionDigits: 10 }))
const val = (s) => parseFloat(String(s).replace(/,/g, '')) || 0

export function QuickCalc({ side = 'bottom', align = 'end', className }) {
  const [open, setOpen] = useState(false)
  const [display, setDisplay] = useState('0')
  const [acc, setAcc] = useState(null)
  const [op, setOp] = useState(null)
  const [waiting, setWaiting] = useState(false)
  const [expr, setExpr] = useState('')

  const clearAll = useCallback(() => { setDisplay('0'); setAcc(null); setOp(null); setWaiting(false); setExpr('') }, [])
  const digit = useCallback((d) => setDisplay((cur) => {
    if (waiting) { setWaiting(false); return d }
    if (cur === '0') return d
    if (cur.replace(/[-.,]/g, '').length >= 14) return cur
    return cur.replace(/,/g, '') + d
  }), [waiting])
  const dot = useCallback(() => setDisplay((cur) => { if (waiting) { setWaiting(false); return '0.' } return cur.includes('.') ? cur : cur.replace(/,/g, '') + '.' }), [waiting])
  const back = useCallback(() => setDisplay((cur) => { if (waiting) return cur; const n = cur.replace(/,/g, '').slice(0, -1); return !n || n === '-' ? '0' : n }), [waiting])
  const negate = useCallback(() => setDisplay((cur) => (cur === '0' ? cur : cur.startsWith('-') ? cur.slice(1) : '-' + cur)), [])
  const percent = useCallback(() => setDisplay((cur) => (op != null && acc != null ? fmt(acc * val(cur) / 100) : fmt(val(cur) / 100))), [op, acc])
  const applyOp = useCallback((next) => {
    const cur = val(display)
    if (op != null && acc != null && !waiting) { const res = OPS[op](acc, cur); setAcc(res); setDisplay(fmt(res)); setExpr(`${fmt(res)} ${next} `) } else { setAcc(cur); setExpr(`${fmt(cur)} ${next} `) }
    setOp(next); setWaiting(true)
  }, [display, op, acc, waiting])
  const equals = useCallback(() => {
    if (op == null || acc == null) return
    const cur = val(display), res = OPS[op](acc, cur)
    setExpr(`${fmt(acc)} ${op} ${fmt(cur)} =`); setDisplay(fmt(res)); setAcc(null); setOp(null); setWaiting(true)
  }, [display, op, acc])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      const k = e.key
      if (k >= '0' && k <= '9') digit(k)
      else if (k === '.') dot()
      else if (k === '+') applyOp('+')
      else if (k === '-') applyOp('-')
      else if (k === '*') applyOp('×')
      else if (k === '/') applyOp('÷')
      else if (k === '%') percent()
      else if (k === 'Enter' || k === '=') equals()
      else if (k === 'Backspace') back()
      else if (k === 'c' || k === 'C') clearAll()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, digit, dot, applyOp, percent, equals, back, clearAll])

  const K = ({ l, on, kind, wide }) => (
    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={on}
      className={cn('h-11 rounded-xl text-base font-bold transition-colors', wide && 'col-span-2',
        kind === 'op' ? 'bg-primary-soft hover:bg-primary/40' : kind === 'eq' ? 'bg-ink text-ink-foreground hover:bg-ink/85' : kind === 'fn' ? 'bg-coral-soft hover:bg-coral/30' : 'bg-muted hover:bg-muted/60')}>{l}</button>
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip content="Quick calculator" side={side === 'right' ? 'right' : 'bottom'}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="Quick calculator" className={cn('relative flex size-10 items-center justify-center rounded-full text-foreground/70 hover:bg-muted hover:text-foreground', open && 'bg-primary-soft text-foreground', className)}>
            <Calculator className="size-[18px]" />
          </button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent side={side} align={align} className="w-72 p-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-muted-foreground"><Calculator className="size-3.5" />Quick calculator</p>
        <div className="mb-2.5 rounded-xl bg-sand-soft/70 px-3 py-2 text-right">
          <p className="min-h-4 truncate text-[11px] text-muted-foreground">{expr || ' '}</p>
          <p className="truncate text-2xl font-bold tabular-nums">{display}</p>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          <K l="AC" kind="fn" on={clearAll} /><K l="±" kind="fn" on={negate} /><K l="%" kind="fn" on={percent} /><K l="÷" kind="op" on={() => applyOp('÷')} />
          <K l="7" on={() => digit('7')} /><K l="8" on={() => digit('8')} /><K l="9" on={() => digit('9')} /><K l="×" kind="op" on={() => applyOp('×')} />
          <K l="4" on={() => digit('4')} /><K l="5" on={() => digit('5')} /><K l="6" on={() => digit('6')} /><K l="−" kind="op" on={() => applyOp('-')} />
          <K l="1" on={() => digit('1')} /><K l="2" on={() => digit('2')} /><K l="3" on={() => digit('3')} /><K l="+" kind="op" on={() => applyOp('+')} />
          <K l="0" wide on={() => digit('0')} /><K l="." on={dot} /><K l="=" kind="eq" on={equals} />
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-muted-foreground"><Delete className="size-3" />Backspace ⌫ · type on your keyboard · Esc to close</p>
      </PopoverContent>
    </Popover>
  )
}
