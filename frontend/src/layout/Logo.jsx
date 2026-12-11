import { cn } from '@/lib/utils'

/* Garuda Pro mark (Namam on charcoal) + optional word-mark. */
export function Logo({ withText = true, className }) {
  return (
    <span className={cn('flex flex-col items-center gap-1', className)}>
      <span className="flex size-10 items-center justify-center rounded-full bg-hero">
        <img src="/namam.svg" alt="Garuda Pro" className="size-6" />
      </span>
      {withText && <span className="text-[11px] font-extrabold tracking-tight">Garuda<span className="text-coral">.pro</span></span>}
    </span>
  )
}
