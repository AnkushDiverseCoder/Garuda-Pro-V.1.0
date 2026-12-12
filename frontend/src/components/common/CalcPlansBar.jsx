import { useState } from 'react'
import { FolderOpen, Loader2, Save, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui'

/* "My saved plans" strip for a calculator. A plan keeps what was TYPED
   (inputs), so opening it puts every box back and the answer is worked out
   again. plans/save/remove come from useCalcPlans(kind). */
export function CalcPlansBar({ plans, save, remove, inputs, summary, onOpen, defaultName = '', className }) {
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState('')

  async function doSave() {
    setBusy(true); setMsg('')
    const r = await save({ name: name || defaultName, inputs, summary, plan_id: open || undefined })
    setBusy(false)
    if (r.error) setMsg(r.error)
    else { setMsg(`Saved "${r.plan.name}"`); setOpen(r.plan.id); setName(r.plan.name) }
  }

  return (
    <div className={cn('space-y-2 rounded-2xl bg-sand-soft/70 p-3', className)}>
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"><FolderOpen className="size-3.5" />My saved plans</p>
      <div className="flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={defaultName || 'Plan name'} maxLength={60}
          className="h-9 min-w-0 flex-1 rounded-full border border-input bg-card px-3 text-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/25" />
        <Button size="sm" variant="ink" onClick={doSave} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Save />}Save</Button>
      </div>
      {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
      {plans.length > 0 && (
        <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
          {plans.map((p) => (
            <div key={p.id} className={cn('flex items-center gap-2 rounded-xl bg-card px-3 py-1.5 text-sm', open === p.id && 'ring-2 ring-primary')}>
              <button type="button" className="min-w-0 flex-1 truncate text-left font-semibold hover:underline"
                onClick={() => { onOpen(p.inputs); setOpen(p.id); setName(p.name); setMsg('') }}>
                {p.name}
                <span className="block truncate text-[11px] font-normal text-muted-foreground">{p.summary?.line || p.saved_at}</span>
              </button>
              <Button size="icon-sm" variant="ghost" aria-label={`Delete ${p.name}`}
                onClick={async () => { if (window.confirm(`Delete the plan "${p.name}"?`)) { await remove(p.id); if (open === p.id) setOpen('') } }}><Trash2 /></Button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
