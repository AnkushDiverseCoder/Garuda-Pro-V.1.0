import { useEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogTitle, SearchInput } from '@/components/ui'

/* "Add Filters" box: categories on the left, tick boxes on the right, a search
   across every filter, Done applies. `picked` = keys in use; onDone(keys). */
export function AddFilterDialog({ open, onOpenChange, fields = [], categories = [], picked = [], onDone }) {
  const [cat, setCat] = useState(categories[0])
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(picked)
  useEffect(() => { if (open) { setSel(picked); setQ('') } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!cat && categories.length) setCat(categories[0]) }, [categories, cat])

  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    return t ? fields.filter((f) => f.label.toLowerCase().includes(t) || (f.desc || '').toLowerCase().includes(t))
      : fields.filter((f) => f.cat === cat)
  }, [fields, cat, q])
  const count = (c) => fields.filter((f) => f.cat === c && sel.includes(f.key)).length
  const flip = (k) => setSel((s) => (s.includes(k) ? s.filter((x) => x !== k) : [...s, k]))

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88dvh] max-w-3xl flex-col gap-0 p-0 sm:h-[min(600px,88dvh)]">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4 pr-12">
          <div className="min-w-0 flex-1 basis-48">
            <DialogTitle>Add Filters</DialogTitle>
            <DialogDescription>Pick from {fields.length} filters. Each one also becomes a column.</DialogDescription>
          </div>
          <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search for filters" wrapperClassName="w-full sm:w-64" className="h-10" />
        </div>
        <div className="grid min-h-0 flex-1 grid-rows-[auto_1fr] sm:grid-cols-[230px_1fr] sm:grid-rows-1">
          {/* categories: a column on desktop, a sideways strip on phones */}
          <nav className={cn('flex gap-1 overflow-x-auto border-b border-border p-2 scrollbar-none sm:flex-col sm:overflow-y-auto sm:border-b-0 sm:border-r', q && 'opacity-50')}>
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => { setCat(c); setQ('') }}
                className={cn('flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm sm:whitespace-normal',
                  c === cat && !q ? 'bg-muted font-semibold' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground')}>
                <span className="flex-1">{c}</span>
                {count(c) > 0 && <span className="rounded-full bg-ink px-1.5 text-[10px] font-bold text-ink-foreground">{count(c)}</span>}
                <ChevronRight className={cn('hidden size-3.5 shrink-0 sm:block', c === cat && !q ? 'opacity-100' : 'opacity-0')} />
              </button>
            ))}
          </nav>
          <div className="min-h-0 overflow-y-auto p-2">
            {list.map((f) => (
              <label key={f.key} className="flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-muted/60">
                <Checkbox className="mt-0.5" checked={sel.includes(f.key)} onCheckedChange={() => flip(f.key)} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{f.label}{f.unit && <span className="text-muted-foreground"> · {f.unit}</span>}</span>
                  {f.desc && <span className="block text-xs text-muted-foreground">{f.desc}</span>}
                  {q && <span className="block text-[11px] font-semibold text-muted-foreground">{f.cat}</span>}
                </span>
              </label>
            ))}
            {!list.length && <p className="p-4 text-sm text-muted-foreground">No filter matches “{q}”.</p>}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3">
          <p className="text-xs text-muted-foreground">{sel.length} ticked · fundamentals (market cap, PE, ROE…) come in phase 2</p>
          <Button variant="ink" size="sm" onClick={() => { onDone(sel); onOpenChange(false) }}>Done</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
