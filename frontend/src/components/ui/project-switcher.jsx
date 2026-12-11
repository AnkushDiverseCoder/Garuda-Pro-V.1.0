import { Check, ChevronDown, GripVertical, LayoutGrid, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuLabel } from './dropdown-menu'

/* "Projects ▾ Indatalabs" switcher. items: [{ id, name, initial?, color?, logo? }] */
export function ProjectSwitcher({ label = 'Projects', items, value, onChange, onCreate, onViewAll, compact = false, className }) {
  const cur = items.find((i) => i.id === value) || items[0]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button aria-label={`${label}: ${cur?.name ?? ''}`} className={cn('group flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2 text-left shadow-soft transition-colors hover:bg-muted data-[state=open]:bg-muted', className)}>
          <ProjectMark item={cur} />
          {!compact && (
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-[10px] font-medium text-muted-foreground">{label}</span>
              <span className="text-xs font-bold">{cur?.name}</span>
            </span>
          )}
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>Switch {label.replace(/s$/, '')}</DropdownMenuLabel>
        {items.map((i) => (
          <DropdownMenuItem key={i.id} onSelect={() => onChange?.(i.id)} className="justify-between">
            <span className="flex items-center gap-2"><GripVertical className="!size-3.5 opacity-50" /><ProjectMark item={i} small />{i.name}</span>
            {i.id === cur?.id && <Check className="!text-foreground" />}
          </DropdownMenuItem>
        ))}
        {onCreate && (
          <DropdownMenuItem onSelect={onCreate} className="font-semibold">
            <span className="flex size-5 items-center justify-center rounded-full bg-hero"><Plus className="!size-3 !text-primary" /></span>Create new
          </DropdownMenuItem>
        )}
        {onViewAll && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onViewAll}><LayoutGrid />View all</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ProjectMark({ item, small }) {
  const size = small ? 'size-6 text-[10px] rounded-md' : 'size-8 text-xs rounded-full'
  if (item?.logo) return <img src={item.logo} alt="" className={cn(size, 'rounded-full bg-hero object-contain p-1')} />
  return <span className={cn(size, 'flex shrink-0 items-center justify-center font-bold text-white', item?.color || 'bg-ink')}>{item?.initial || item?.name?.[0]}</span>
}
