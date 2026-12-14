import { useId, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, SearchInput } from '@/components/ui'
import { useSymbols } from '@/hooks/useSymbols'

/* One stock / index search box for every page: type or pick from every NSE
   symbol, plus optional quick chips. Calls onPick('RELIANCE'). `initial` = already typed in. */
export function SymbolPicker({ onPick, chips = [], placeholder = 'Search a stock or index…', action = 'Analyse', list, disabled = false, initial = '', className }) {
  const all = useSymbols().symbols
  const symbols = list || all   /* `list` = pick only from these (e.g. F&O stocks) */
  const [input, setInput] = useState(initial)
  const listId = useId()
  const submit = (e) => { e?.preventDefault(); const v = input.trim().toUpperCase(); if (v) onPick?.(v) }

  return (
    <div className={cn('space-y-3', className)}>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <SearchInput wrapperClassName="w-full sm:w-80 2xl:w-96" list={listId} value={input}
          onChange={(e) => setInput(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
        <datalist id={listId}>{symbols.slice(0, 6000).map((s) => <option key={s} value={s} />)}</datalist>
        <Button type="submit" variant="ink" disabled={disabled}>{action}<ArrowRight /></Button>
      </form>
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {chips.map((s) => (
            <button key={s} type="button" onClick={() => onPick?.(s)}
              className="rounded-full bg-card px-3 py-1 text-xs font-semibold shadow-soft transition-colors hover:bg-primary hover:text-primary-foreground">{s}</button>
          ))}
        </div>
      )}
    </div>
  )
}
