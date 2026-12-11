import { HardDrive, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Card, Skeleton } from '@/components/ui'
import { useStorageCheck } from '@/hooks/useAccount'

const when = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d) ? iso : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
}

const MOUNT = {
  named: { label: 'Yes — a named volume' },
  bind: { label: 'Yes — a folder on the server' },
  anonymous: { label: 'NO — a throw-away volume, replaced on every redeploy' },
  none: { label: 'NO — inside the container only' },
  unknown: { label: 'Can’t tell on this computer' },
}

/* Admin: how saved keys are kept — encrypted, and on a folder that survives redeploys. */
export function StorageCard({ className }) {
  const { data, state } = useStorageCheck()
  if (state === 'loading') return <Skeleton className={cn('h-40 w-full rounded-3xl', className)} />
  if (!data || data.error) return null
  return (
    <Card className={cn('space-y-4 p-6', className)}>
      <div>
        <h3 className="flex items-center gap-2 text-lg font-semibold"><Lock className="size-5" />How saved keys are kept</h3>
        <p className="mt-1 text-sm text-muted-foreground">Everyone’s Zerodha secret, today’s Zerodha login and Claude keys are locked (encrypted) before they are saved. Only this server can open them.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-muted p-3">
          <p className="text-xs text-muted-foreground">Saved-data folder</p>
          <p className="flex items-center gap-1.5 text-sm font-semibold"><HardDrive className="size-4" />{data.data_dir}</p>
        </div>
        <div className="rounded-2xl bg-muted p-3">
          <p className="text-xs text-muted-foreground">Keeping data since</p>
          <p className="text-sm font-semibold">{when(data.since)}</p>
        </div>
      </div>
      <div className="rounded-2xl bg-muted p-3">
        <p className="text-xs text-muted-foreground">Kept across redeploys?</p>
        <p className="text-sm font-semibold">{MOUNT[data.mount]?.label || 'Unknown'}{data.mount_detail && data.mount === 'named' ? ` (volume “${data.mount_detail}”)` : ''}</p>
      </div>
      {data.kept === false && (
        <Alert tone="danger" title="Every redeploy starts this server with an EMPTY data folder.">
          That is why passwords go back to the Dokploy GARUDA_ADMIN_PW value and saved keys disappear.
          Fix once in Dokploy: open the app → <b>Advanced → Volumes</b> → <b>Add Volume</b> → type <b>Volume</b>, name <b>garuda-pro-data</b>, mount path <b>/data</b> → Save → Redeploy.
          After that one redeploy, set your password again — from then on it is kept.
        </Alert>
      )}
      <p className="text-xs text-muted-foreground">If “Keeping data since” changes to the time of every new deploy, the server is not keeping its folder — saved keys and logins would vanish. Then the Dokploy volume needs fixing.</p>
      {!data.volume && <Alert tone="warning" title="This server is not using the kept /data folder (GARUDA_DATA_DIR is not set)." />}
      {!data.strong_secret && <Alert tone="danger" title="AUTH_SECRET is missing or too short on this server.">Set a long random AUTH_SECRET in Dokploy — the locks on saved keys and logins depend on it.</Alert>}
    </Card>
  )
}
