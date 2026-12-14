import { useState } from 'react'
import { Archive, Download } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Button, Card } from '@/components/ui'
import { useBackup } from '@/hooks/usePro'

/* Admin backup (owner, 14 Dec 2026): one click downloads everything the team
   has saved (logins, journal, scans, settings…) as one .zip. The server also
   makes one every night at 2:30 am and keeps the newest 14. */
const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function BackupCard({ className }) {
  const b = useBackup()
  const [msg, setMsg] = useState(null)
  const show = (r) => setMsg(r.ok ? (r.text ? { tone: 'success', text: r.text } : null) : { tone: 'danger', text: r.error })

  return (
    <Card className={cn('space-y-5 p-6', className)}>
      <div className="flex flex-wrap items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-ink-foreground"><Archive className="size-6" /></span>
        <div className="min-w-0 flex-1 basis-64">
          <h3 className="text-lg font-semibold">Backup</h3>
          <p className="mt-1 text-sm text-muted-foreground">Everything the team saved — logins, Trade Journal, scan history, watchlists, settings — in one file. Keep a copy every week on your computer or Google Drive.</p>
        </div>
        <Button onClick={async () => show(await b.now())} disabled={!!b.busy}><Download />{b.busy === 'now' ? 'Making the backup…' : 'Download backup now'}</Button>
      </div>
      {msg && <Alert tone={msg.tone} title={msg.text} />}

      <div className="space-y-2">
        <h4 className="text-sm font-semibold">Automatic backups on the server <span className="font-normal text-muted-foreground">— every night at 2:30 am, newest 14 kept</span></h4>
        {b.saved.length === 0
          ? <p className="rounded-2xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">{b.state === 'loading' ? 'Loading…' : 'The first automatic backup is made tonight at 2:30 am.'}</p>
          : <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {b.saved.map((f) => (
                <li key={f.name} className="flex items-center gap-3 rounded-2xl bg-muted/50 px-4 py-3">
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{when(f.made_at)}</span><span className="block text-xs text-muted-foreground">{size(f.size)}</span></span>
                  <Button variant="outline" size="sm" disabled={!!b.busy} onClick={async () => show(await b.getSaved(f.name))}>{b.busy === f.name ? '…' : 'Download'}</Button>
                </li>
              ))}
            </ul>}
      </div>
    </Card>
  )
}
