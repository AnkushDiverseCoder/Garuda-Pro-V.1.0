import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldHalf, User as UserIcon } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { api } from '@/lib/api.js'
import { cn } from '@/lib/utils'
import {
  Alert, Badge, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  Input, Label, ThemeToggle,
} from '@/components/ui'

/* Login skeleton — same flow as Garuda Investment:
   Admin / User toggle → POST /api/auth/login → token → /app/dashboard.
   "Forgot admin password?" appears only when the server has GARUDA_ADMIN_PW set. */
export default function Login() {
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
    nav('/app/dashboard')
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[1.1fr_1fr]">
      {/* ---------- left: dark charcoal panel with glow bubbles ---------- */}
      <aside className="relative isolate m-4 hidden overflow-hidden rounded-3xl bg-hero p-10 text-hero-foreground shadow-lift lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="absolute right-[5%] top-[20%] -z-10 size-64 rounded-full bg-[radial-gradient(circle_at_50%_45%,#FFE36E_0%,#FFD43B_45%,#FFD43B80_70%,transparent_72%)] opacity-90" />
        <div aria-hidden className="absolute right-[24%] top-[46%] -z-10 size-40 rounded-full bg-[radial-gradient(circle_at_50%_45%,#FF8A78_0%,#FF6B5B_45%,#FF6B5B80_70%,transparent_72%)] opacity-90" />
        <div aria-hidden className="absolute right-[20%] top-[12%] -z-10 size-24 rounded-full bg-[radial-gradient(circle_at_40%_35%,#555_0%,#2a2a2a_60%,transparent_72%)] shadow-knob" />
        <div aria-hidden className="absolute -left-20 bottom-0 -z-10 size-72 animate-glow rounded-full bg-hero-glow/15 blur-3xl" />

        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
            <img src="/namam.svg" alt="Sri Venkateshwara Namam" className="size-7" />
          </span>
          <span className="text-lg font-extrabold tracking-tight">Garuda<span className="text-coral">.pro</span></span>
        </div>

        <div className="max-w-md">
          <p className="text-xs font-medium text-white/50">Team trading desk</p>
          <h1 className="mt-2 text-4xl font-semibold leading-tight tracking-tight">One desk for the whole team.</h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            Trade journal, strategy, live scanners, option chain and analysis — powered by real market data.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {['Live Zerodha data', 'Real-time scanners', 'Option chain & OI', 'Admin oversight'].map((f) => (
              <span key={f} className="rounded-full bg-hero-muted px-3 py-1.5 text-xs font-medium text-white/85 shadow-knob">{f}</span>
            ))}
          </div>
        </div>
        <p className="text-xs text-white/40">© {new Date().getFullYear()} Garuda Pro · private team platform</p>
      </aside>

      {/* ---------- right: form ---------- */}
      <main className="relative flex items-center justify-center p-5 sm:p-10">
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <div className="w-full max-w-sm">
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
        </div>
      </main>

      <RecoverDialog open={recoverOpen} onOpenChange={setRecoverOpen} />
    </div>
  )
}

/* Admin password recovery — uses the GARUDA_ADMIN_PW env value as the key. */
function RecoverDialog({ open, onOpenChange }) {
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
