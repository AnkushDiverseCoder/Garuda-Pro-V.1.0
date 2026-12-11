import * as T from '@radix-ui/react-tooltip'
import { cn } from '@/lib/utils'

export const TooltipProvider = T.Provider

/* <Tooltip content="…"><button/></Tooltip> */
export function Tooltip({ content, children, side = 'top', className }) {
  if (!content) return children
  return (
    <T.Root delayDuration={200}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content side={side} sideOffset={6} className={cn('z-50 max-w-xs animate-fade-in whitespace-pre-line rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-ink-foreground shadow-lift', className)}>
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  )
}
