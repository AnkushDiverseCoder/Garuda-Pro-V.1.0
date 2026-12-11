import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Lock, ShieldHalf, User as UserIcon } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { api } from '@/lib/api.js'
import { cn } from '@/lib/utils'
import { Alert, Badge, Button, Input, Label } from '@/components/ui'
import { RecoverDialog } from './RecoverDialog'

/* Sign-in form — same flow as Garuda Investment:
   Admin / User toggle → POST /api/auth/login → token → `redirectTo`.
   "Forgot admin password?" appears only when the server has GARUDA_ADMIN_PW set. */
export function LoginForm({ redirectTo = '/app/dashboard', className }) {
  const { login } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState('admin')
  const [id, setId] = useState('')
  const [pass, setPass] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [recoverOk, setRecoverOk] = useState(false)
  const [recoverOpen, setRecoverOpen] = useState(false)

  useEffect(() => { api.recoveryAvailable().then((r) => r?.available && setRecoverOk(true)) }, [])

  // demo credentials are offered only on the local machine, never in production
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname)

  function pick(m) {
    setMode(m)
    setId(m === 'admin' ? 'admin' : 'user1')
    if (isLocal) setPass(m === 'admin' ? 'garuda@admin' : 'garuda@123')
    setErr('')
  }

  async function submit(e) {
    e.preventDefault()
    setErr(''); setBusy(true)
    const res = await login(id, pass)
    setBusy(false)
    if (!res.ok) { setErr(res.error); return }
    nav(redirectTo)
  }

  return (
    <div className={cn('w-full max-w-sm 2xl:max-w-md', className)}>
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex size-10 items-center justify-center rounded-full bg-hero"><img src="/namam.svg" alt="" className="size-6" /></span>
            <span className="text-lg font-extrabold tracking-tight">Garuda<span className="text-coral">.pro</span></span>
          </div>

          <h2 className="text-[28px] font-semibold tracking-tight">Hi there!</h2>
          <p className="mt-1 text-sm text-muted-foreground">Sign in to take a look at the market today.</p>

          {/* Admin / User toggle */}
          <div className="mt-6 grid grid-cols-2 gap-2 rounded-full bg-card p-1.5 shadow-soft" role="tablist">
            {[{ k: 'admin', label: 'Admin', icon: ShieldHalf }, { k: 'user', label: 'User', icon: UserIcon }].map(({ k, label, icon: Icon }) => (
              <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => pick(k)}
                className={cn('flex h-9 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-all',
                  mode === k ? 'bg-hero text-primary shadow-lift' : 'text-muted-foreground hover:text-foreground')}>
                <Icon className="size-4" />{label}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login-id">Login ID</Label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="login-id" autoComplete="username" className="h-12 pl-11" placeholder={mode === 'admin' ? 'admin' : 'user1'}
                  value={id} onChange={(e) => setId(e.target.value)} required />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-pass">Password</Label>
                {recoverOk && mode === 'admin' && (
                  <button type="button" onClick={() => setRecoverOpen(true)} className="text-xs font-semibold underline decoration-primary decoration-2 underline-offset-4 hover:decoration-coral">Forgot admin password?</button>
                )}
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="login-pass" type={show ? 'text' : 'password'} autoComplete="current-password" className="h-12 pl-11 pr-11"
                  value={pass} onChange={(e) => setPass(e.target.value)} required />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-muted">
                  {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {err && <Alert tone="danger" title={err} />}

            <Button type="submit" variant="ink" size="lg" className="w-full" disabled={busy}>
              {busy ? 'Signing in…' : <>Sign in as {mode === 'admin' ? 'Admin' : 'User'} <ArrowRight /></>}
            </Button>
          </form>

          {isLocal && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="butter">Local only</Badge>
              Demo:
              <button type="button" className="font-semibold text-foreground hover:underline" onClick={() => pick('admin')}>admin</button> ·
              <button type="button" className="font-semibold text-foreground hover:underline" onClick={() => pick('user')}>user1</button>
            </div>
          )}

          <p className="mt-8 text-xs text-muted-foreground">
            Users cannot reset a forgotten password themselves — please ask the Admin.
          </p>
      <RecoverDialog open={recoverOpen} onOpenChange={setRecoverOpen} />
    </div>
  )
}
