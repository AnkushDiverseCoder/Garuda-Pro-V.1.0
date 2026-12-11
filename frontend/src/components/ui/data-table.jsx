import { useMemo, useState } from 'react'
import { ChevronDown, MoreHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Table, THead, TBody, TR, TH, TD } from './table'
import { Checkbox } from './checkbox'
import { Button } from './button'
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from './dropdown-menu'

/* Deployments-style table: row checkboxes, sortable headers, "…" row menu.
   columns: [{ key, header, cell?(row), sortable?, className? }]
   rowActions: [{ label, icon, onSelect(row), destructive?, separatorBefore? }]  */
export function DataTable({ columns, rows, rowKey = 'id', selectable = true, rowActions, footer, className }) {
  const [selected, setSelected] = useState(() => new Set())
  const [sort, setSort] = useState({ key: null, dir: 1 })

  const sorted = useMemo(() => {
    if (!sort.key) return rows
    return [...rows].sort((a, b) => (a[sort.key] > b[sort.key] ? 1 : a[sort.key] < b[sort.key] ? -1 : 0) * sort.dir)
  }, [rows, sort])

  const all = rows.length > 0 && selected.size === rows.length
  const some = selected.size > 0 && !all
  const toggleAll = () => setSelected(all ? new Set() : new Set(rows.map((r) => r[rowKey])))
  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  return (
    <div className={className}>
      <Table>
        <THead>
          <tr>
            {selectable && (
              <TH className="w-10">
                <Checkbox aria-label="Select all rows" checked={all ? true : some ? 'indeterminate' : false} onCheckedChange={toggleAll} />
              </TH>
            )}
            {columns.map((c) => (
              <TH key={c.key} className={c.className}>
                {c.sortable ? (
                  <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={() => setSort((s) => ({ key: c.key, dir: s.key === c.key ? -s.dir : 1 }))}>
                    {c.header}
                    <ChevronDown className={cn('size-3.5 transition-transform', sort.key === c.key && sort.dir === -1 && 'rotate-180')} />
                  </button>
                ) : c.header}
              </TH>
            ))}
            {rowActions && <TH className="w-12" />}
          </tr>
        </THead>
        <TBody>
          {sorted.map((r) => {
            const id = r[rowKey]
            return (
              <TR key={id} selected={selected.has(id)}>
                {selectable && (
                  <TD className="w-10"><Checkbox aria-label={`Select row ${id}`} checked={selected.has(id)} onCheckedChange={() => toggle(id)} /></TD>
                )}
                {columns.map((c) => <TD key={c.key} className={c.className}>{c.cell ? c.cell(r) : r[c.key]}</TD>)}
                {rowActions && (
                  <TD className="w-12 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon-sm" aria-label="Row actions"><MoreHorizontal /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-40">
                        {rowActions.map((a) => (
                          <div key={a.label}>
                            {a.separatorBefore && <DropdownMenuSeparator />}
                            <DropdownMenuItem destructive={a.destructive} onSelect={() => a.onSelect?.(r)}>
                              {a.icon}{a.label}
                            </DropdownMenuItem>
                          </div>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TD>
                )}
              </TR>
            )
          })}
        </TBody>
      </Table>
      <div className="mt-2 text-center text-xs text-muted-foreground">
        {footer ?? `Showing ${rows.length} of ${rows.length} items`}
        {selected.size > 0 && <span className="ml-2 font-semibold text-foreground">· {selected.size} selected</span>}
      </div>
    </div>
  )
}
