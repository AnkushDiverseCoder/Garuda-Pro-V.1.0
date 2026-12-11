import { useId, useState } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { passwordStrength } from '@/lib/password'
import { Input, Label } from '@/components/ui'

/* Password box with show/hide eye and (optional) strength bar. */
export function PasswordField({ label, value, onChange, showStrength = false, autoComplete = 'new-password', placeholder, className, ...p }) {
  const id = useId()
  const [show, setShow] = useState(false)
  const st = passwordStrength(value)
  const bar = ['bg-danger', 'bg-coral', 'bg-primary', 'bg-success', 'bg-success'][st.score]
  return (
    <div className={cn('space-y-2', className)}>
      {label && <Label htmlFor={id}>{label}</Label>}
      <div className="relative">
        <Lock className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} className="h-11 pl-11 pr-11"
          value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} {...p} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-muted">
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {showStrength && value && (
        <div className="flex items-center gap-2">
          <div className="flex flex-1 gap-1">
            {[0, 1, 2, 3].map((i) => <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < Math.max(1, st.score) ? bar : 'bg-muted')} />)}
          </div>
          <span className="w-16 text-right text-xs font-semibold text-muted-foreground">{st.label}</span>
        </div>
      )}
    </div>
  )
}
