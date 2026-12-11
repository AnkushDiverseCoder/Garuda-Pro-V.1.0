import { useState } from 'react'
import { KeyRound, MoreHorizontal, Plus, Trash2, UserPlus, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { agoLabel } from '@/lib/time'
import {
  Alert, Avatar, Badge, Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
  Input, Label, Skeleton, Switch, Table, TBody, TD, TH, THead, TR, Tooltip,
} from '@/components/ui'
import { PasswordField } from '@/components/common'
import { useAuth } from '@/auth/AuthContext.jsx'
import { useTeam } from '@/hooks/useTeam'

/* Admin: every team login in one table — online dot, last active, on/off,
   company Zerodha key allowed, reset password, delete. Refreshes every 30 s. */
export function TeamTable({ className }) {
  const { user: me } = useAuth()
  const team = useTeam()
  const [dialog, setDialog] = useState(null)     // {kind:'add'|'reset'|'delete', user}
  const [flash, setFlash] = useState(null)
  const say = (r) => setFlash({ tone: r.ok ? 'success' : 'danger', text: r.message || (r.ok ? 'Done.' : 'Something went wrong.') })

  if (team.state === 'loading' && !team.data) return <Skeleton className={cn('h-80 w-full rounded-3xl', className)} />
  const online = team.users.filter((u) => u.online).length

  return (
    <Card className={cn('overflow-hidden', className)}>
      <div className="flex flex-wrap items-center gap-3 p-6 pb-4">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero text-primary"><Users className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold">Team logins</h3>
          <p className="text-sm text-muted-foreground">{team.users.length} logins · <span className="font-semibold text-success">{online} online now</span></p>
        </div>
        <Button variant="ink" onClick={() => setDialog({ kind: 'add' })}><UserPlus />Add user</Button>
      </div>
      {flash && <Alert className="mx-6 mb-3" tone={flash.tone} title={flash.text} />}
      {team.state === 'offline' && <Alert className="mx-6 mb-3" tone="danger" title="The Garuda server is not reachable." />}

      <div className="px-3 pb-3 sm:px-4">
        <Table>
          <THead>
            <TR><TH>Person</TH><TH>Role</TH><TH>Last active</TH>
              <TH><Tooltip content="May this person log in through the company Zerodha key?"><span>Company Zerodha key</span></Tooltip></TH>
              <TH>Login on</TH><TH className="w-12"><span className="sr-only">Actions</span></TH></TR>
          </THead>
          <TBody>
            {team.users.map((u) => {
              const isAdmin = u.role === 'admin'
              return (
                <TR key={u.id}>
                  <TD>
                    <div className="flex items-center gap-3">
                      <span className="relative">
                        <Avatar name={u.name || u.id} className="size-10" />
                        <span title={u.online ? 'Online now' : 'Offline'}
                          className={cn('absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full ring-2 ring-card', u.online ? 'bg-success' : 'bg-muted-foreground/40')} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold">{u.name || u.id}{u.id === me?.id && <span className="ml-1.5 text-xs font-medium text-muted-foreground">(you)</span>}</p>
                        <p className="text-xs text-muted-foreground">{u.id}</p>
                      </div>
                    </div>
                  </TD>
                  <TD><Badge variant={isAdmin ? 'yellow' : 'sand'}>{isAdmin ? 'Admin' : 'Team'}</Badge></TD>
                  <TD>
                    <p className={cn('text-sm font-medium', u.online && 'text-success')}>{u.online ? 'Online now' : agoLabel(u.seen)}</p>
                    {u.last && <p className="text-xs text-muted-foreground">{u.last}</p>}
                  </TD>
                  <TD>
                    <Switch aria-label={`Company Zerodha key for ${u.id}`} checked={!!u.shared_allowed} disabled={isAdmin}
                      onCheckedChange={async (on) => say(await team.setSharedKite(u.id, on))} />
                  </TD>
                  <TD>
                    <Switch aria-label={`Login on for ${u.id}`} checked={u.active !== false} disabled={isAdmin}
                      onCheckedChange={async (on) => say({ ...(await team.setActive(u.id, on)), message: `${u.id} ${on ? 'can log in again' : 'is switched off'}.` })} />
                  </TD>
                  <TD>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={`Actions for ${u.id}`}><MoreHorizontal /></Button></DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem onSelect={() => setDialog({ kind: 'reset', user: u })}><KeyRound />Reset password</DropdownMenuItem>
                        {!isAdmin && <><DropdownMenuSeparator /><DropdownMenuItem destructive onSelect={() => setDialog({ kind: 'delete', user: u })}><Trash2 />Delete login</DropdownMenuItem></>}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TD>
                </TR>
              )
            })}
          </TBody>
        </Table>
      </div>
      <p className="px-6 pb-5 text-xs text-muted-foreground">The green dot means active in the last few minutes. The Admin login can never be switched off or deleted.</p>

      <AddUserDialog open={dialog?.kind === 'add'} onClose={() => setDialog(null)} onCreate={team.create} onDone={say} />
      <ResetDialog user={dialog?.kind === 'reset' ? dialog.user : null} onClose={() => setDialog(null)} onReset={team.resetPassword} onDone={say} />
      <DeleteDialog user={dialog?.kind === 'delete' ? dialog.user : null} onClose={() => setDialog(null)} onDelete={team.remove} onDone={say} />
    </Card>
  )
}

function AddUserDialog({ open, onClose, onCreate, onDone }) {
  const [f, setF] = useState({ user_id: '', name: '', password: '', role: 'user' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => { onClose(); setErr(''); setF({ user_id: '', name: '', password: '', role: 'user' }) }
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    const r = await onCreate({ ...f, user_id: f.user_id.trim().toLowerCase() })
    setBusy(false)
    if (r.ok) { onDone(r); close() } else setErr(r.message)
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Plus className="size-5" />Add a team login</DialogTitle>
          <DialogDescription>They sign in with this login ID and password.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="nu-name">Full name</Label><Input id="nu-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Ravi Kumar" required /></div>
          <div className="space-y-2"><Label htmlFor="nu-id">Login ID</Label><Input id="nu-id" value={f.user_id} onChange={(e) => setF({ ...f, user_id: e.target.value })} placeholder="e.g. ravi" autoComplete="off" required />
            <p className="text-xs text-muted-foreground">Small letters and numbers, at least 3.</p></div>
          <PasswordField label="Password" value={f.password} onChange={(v) => setF({ ...f, password: v })} showStrength minLength={6} required />
          <div className="space-y-2"><Label>Role</Label>
            <div className="grid grid-cols-2 gap-2 rounded-full bg-muted p-1">
              {[['user', 'Team member'], ['admin', 'Admin']].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={f.role === k} onClick={() => setF({ ...f, role: k })}
                  className={cn('h-9 rounded-full text-sm font-semibold', f.role === k ? 'bg-hero text-primary' : 'text-muted-foreground')}>{l}</button>
              ))}
            </div>
          </div>
          {err && <Alert tone="danger" title={err} />}
          <DialogFooter><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button type="submit" variant="ink" disabled={busy}>{busy ? 'Creating…' : 'Create login'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function ResetDialog({ user, onClose, onReset, onDone }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const close = () => { onClose(); setPw(''); setErr('') }
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    const r = await onReset(user.id, pw)
    setBusy(false)
    if (r.ok) { onDone(r); close() } else setErr(r.message)
  }
  return (
    <Dialog open={!!user} onOpenChange={(o) => !o && close()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Reset password for {user?.name || user?.id}</DialogTitle>
          <DialogDescription>They will be signed out everywhere and must use this new password.</DialogDescription></DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <PasswordField label="New password" value={pw} onChange={setPw} showStrength minLength={6} required />
          {err && <Alert tone="danger" title={err} />}
          <DialogFooter><Button type="button" variant="ghost" onClick={close}>Cancel</Button><Button type="submit" variant="ink" disabled={busy}>{busy ? 'Resetting…' : 'Reset password'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function DeleteDialog({ user, onClose, onDelete, onDone }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const go = async () => {
    setBusy(true); setErr('')
    const r = await onDelete(user.id)
    setBusy(false)
    if (r.ok) { onDone(r); onClose() } else setErr(r.message)
  }
  return (
    <Dialog open={!!user} onOpenChange={(o) => { if (!o) { onClose(); setErr('') } }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Delete {user?.name || user?.id}?</DialogTitle>
          <DialogDescription>This removes the login <b>{user?.id}</b>. It cannot be undone. To stop someone for a while, switch their login off instead.</DialogDescription></DialogHeader>
        {err && <Alert tone="danger" title={err} />}
        <DialogFooter><Button variant="ghost" onClick={onClose}>Keep it</Button><Button variant="danger" onClick={go} disabled={busy}><Trash2 />{busy ? 'Deleting…' : 'Delete login'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
