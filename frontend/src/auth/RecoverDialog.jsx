import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { api } from '@/lib/api.js'
import {
  Alert, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, Label,
} from '@/components/ui'

/* Admin password recovery — uses the GARUDA_ADMIN_PW env value as the key. */
export function RecoverDialog({ open, onOpenChange }) {
  const [key, setKey] = useState('')
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    const r = await api.adminRecover(key, pw)
    setBusy(false)
    if (r?.ok) { setMsg({ tone: 'success', text: r.message }); setKey(''); setPw('') }
    else setMsg({ tone: 'danger', text: r?.error || r?._error || 'Could not reset the password.' })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setMsg(null) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><span className="flex size-8 items-center justify-center rounded-full bg-hero text-primary"><KeyRound className="size-4" /></span>Reset admin password</DialogTitle>
          <DialogDescription>Enter the server's recovery key (the GARUDA_ADMIN_PW value) and a new password.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="rk">Recovery key</Label><Input id="rk" type="password" value={key} onChange={(e) => setKey(e.target.value)} required /></div>
          <div className="space-y-2"><Label htmlFor="np">New password</Label><Input id="np" type="password" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
          {msg && <Alert tone={msg.tone} title={msg.text} />}
          <DialogFooter><Button type="submit" variant="ink" disabled={busy}>{busy ? 'Resetting…' : 'Reset password'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
