import { cn } from '@/lib/utils'

/* Plain table parts. On phones the wrapper scrolls sideways. */
export const Table = ({ className, wrapperClassName, ...p }) => (
  <div className={cn('w-full overflow-x-auto scrollbar-none', wrapperClassName)}>
    <table className={cn('w-full caption-bottom border-separate border-spacing-y-1.5 text-sm', className)} {...p} />
  </div>
)
export const THead = ({ className, ...p }) => <thead className={cn('[&_th]:pb-1', className)} {...p} />
export const TBody = (p) => <tbody {...p} />
export const TR = ({ className, selected, ...p }) => (
  <tr
    data-state={selected ? 'selected' : undefined}
    className={cn('group [&>td]:border-y [&>td]:border-border/70 [&>td]:bg-card [&>td:first-child]:rounded-l-xl [&>td:first-child]:border-l [&>td:last-child]:rounded-r-xl [&>td:last-child]:border-r',
      'transition-colors hover:[&>td]:bg-muted/50 data-[state=selected]:[&>td]:bg-primary-soft/50', className)}
    {...p}
  />
)
export const TH = ({ className, ...p }) => (
  <th className={cn('h-8 whitespace-nowrap px-3 text-left text-xs font-medium text-muted-foreground', className)} {...p} />
)
export const TD = ({ className, ...p }) => <td className={cn('whitespace-nowrap px-3 py-3 align-middle', className)} {...p} />
