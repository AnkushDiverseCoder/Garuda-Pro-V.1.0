import { useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, Dialog, DialogContent, DialogTitle } from '@/components/ui'
import { useTradeImages } from '@/hooks/useJournal'

const KINDS = [['entry', 'At entry'], ['exit', 'At exit'], ['other', 'Other']]
const label = (k) => (KINDS.find((x) => x[0] === k) || KINDS[2])[1]

/* Chart pictures on one trade (part of the journal-trades widget).
   Paste a screenshot (click the box, Ctrl+V) or pick files. `readOnly` =
   view only (Admin looking at a member). */
export function TradePictures({ trade: t, readOnly = false }) {
  const count = t.images?.length || 0
  const img = useTradeImages(t.id, t.user, count > 0 || !readOnly)
  const [kind, setKind] = useState(() => (t.images || []).some((x) => x.kind === 'entry') ? 'exit' : 'entry')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [view, setView] = useState(null)
  const pick = useRef(null)
  if (readOnly && !count) return null
  const n = img.state === 'ok' ? img.images.length : count

  const addFiles = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'))
    if (!list.length) return
    setBusy(true); setErr('')
    for (const f of list) {
      const e = await img.add(f, kind)
      if (e) { setErr(e); break }
    }
    if (kind === 'entry') setKind('exit')
    setBusy(false)
  }
  const onPaste = (e) => {
    const files = [...(e.clipboardData?.items || [])].filter((i) => i.type.startsWith('image/')).map((i) => i.getAsFile()).filter(Boolean)
    if (files.length) { e.preventDefault(); addFiles(files) }
  }

  return (
    <div className="mt-3">
      <p className="mb-1 text-xs font-semibold text-muted-foreground">Chart pictures{n ? ` (${n})` : ''}</p>
      <div className="flex flex-wrap gap-2">
        {img.state === 'loading' && count > 0 && !img.images.length && Array.from({ length: count }).map((_, i) => <div key={i} className="h-24 w-40 animate-pulse rounded-xl bg-muted" />)}
        {img.images.map((x) => (
          <figure key={x.file} className="relative">
            <button type="button" onClick={() => setView(x)} className="block overflow-hidden rounded-xl border border-border bg-muted" title="Open large">
              <img src={x.data} alt={`Chart ${label(x.kind).toLowerCase()}`} className="h-24 w-40 object-cover" />
            </button>
            <figcaption className="mt-0.5 text-[10px] text-muted-foreground">{label(x.kind)}</figcaption>
            {!readOnly && (
              <button type="button" title="Remove this picture" onClick={() => { if (window.confirm('Remove this picture?')) img.remove(x.file) }}
                className="absolute right-1 top-1 rounded-full bg-card/90 p-1 text-danger opacity-70 shadow-soft hover:opacity-100"><Trash2 className="size-3.5" /></button>
            )}
          </figure>
        ))}
        {!readOnly && n < 6 && (
          <div tabIndex={0} onPaste={onPaste} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); addFiles(e.dataTransfer.files) }}
            className="flex h-24 min-w-56 flex-1 basis-56 flex-col justify-center gap-1.5 rounded-xl border border-dashed border-border px-3 text-[11px] text-muted-foreground outline-none focus:border-ink focus:bg-muted/40">
            <div className="flex flex-wrap items-center gap-1">
              {KINDS.map(([k, l]) => (
                <button key={k} type="button" onClick={() => setKind(k)}
                  className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', kind === k ? 'bg-ink text-ink-foreground' : 'bg-muted text-foreground')}>{l}</button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" className="h-7" disabled={busy} onClick={() => pick.current?.click()}><ImagePlus />{busy ? 'Adding…' : 'Add picture'}</Button>
              <span>or click here and press <b>Ctrl+V</b> to paste a screenshot</span>
            </div>
            <input ref={pick} type="file" accept="image/png,image/jpeg,image/webp" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
          </div>
        )}
      </div>
      {(err || img.error) && <p className="mt-1 text-[11px] font-semibold text-danger">{err || img.error}</p>}
      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-h-[94vh] max-w-[min(96rem,calc(100%-2rem))] overflow-auto p-3">
          <DialogTitle className="px-1 pr-10 text-sm">{t.underlying} · {label(view?.kind)}</DialogTitle>
          {view && <img src={view.data} alt={`Chart ${label(view.kind).toLowerCase()}`} className="mt-2 w-full rounded-xl" />}
        </DialogContent>
      </Dialog>
    </div>
  )
}
