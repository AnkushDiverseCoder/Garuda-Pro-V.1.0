import { useState } from 'react'
import { KeyRound } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Alert, Button, Card } from '@/components/ui'
import { PasswordField } from '@/components/common'
import { useChangePassword } from '@/hooks/useAccount'

/* Change my own password: current, new (with strength), confirm. */
export function PasswordCard({ minLength = 6, className }) {
  const change = useChangePassword()
  const [oldPw, setOld] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const mismatch = pw2 && pw !== pw2

  const submit = async (e) => {
    e.preventDefault()
    if (pw !== pw2) return setMsg({ tone: 'danger', text: 'The two new passwords are not the same.' })
    setBusy(true); setMsg(null)
    const r = await change(oldPw, pw)
    setBusy(false)
    setMsg({ tone: r.ok ? 'success' : 'danger', text: r.message })
    if (r.ok) { setOld(''); setPw(''); setPw2('') }
  }

  return (
    <Card className={cn('p-6', className)}>
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-hero text-primary"><KeyRound className="size-5" /></span>
        <div><h3 className="text-lg font-semibold">Change my password</h3><p className="mt-0.5 text-sm text-muted-foreground">At least {minLength} characters. Longer is stronger.</p></div>
      </div>
      <form onSubmit={submit} className="space-y-4">
        <PasswordField label="Current password" autoComplete="current-password" value={oldPw} onChange={setOld} required />
        <PasswordField label="New password" value={pw} onChange={setPw} showStrength minLength={minLength} required />
        <PasswordField label="New password again" value={pw2} onChange={setPw2} minLength={minLength} required />
        {mismatch && <p className="text-xs font-semibold text-danger">The two new passwords are not the same yet.</p>}
        {msg && <Alert tone={msg.tone} title={msg.text} />}
        <Button type="submit" variant="ink" disabled={busy || mismatch}>{busy ? 'Saving…' : 'Change password'}</Button>
      </form>
    </Card>
  )
}
