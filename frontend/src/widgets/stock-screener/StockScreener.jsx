import { useEffect, useState } from 'react'
import { CircleHelp, Download, FolderOpen, Info, Pencil, Plus, RefreshCw, Save, Share2, SlidersHorizontal, Trash2, Users } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext.jsx'
import { cn } from '@/lib/utils'
import {
  Badge, Button, Card, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
  Input, Label, Popover, PopoverContent, PopoverTrigger, SearchInput, Skeleton, Switch, Textarea, ThinBar,
} from '@/components/ui'
import { useScreener } from '@/hooks/useScreener'
import { AddFilterDialog } from './AddFilterDialog'
import { FilterPanel } from './FilterPanel'
import { ResultsTable } from './ResultsTable'

/* Stock Screener (owner approved 12 Dec 2026): a universal, Tickertape-style
   screener over every NSE stock. Filters on the left, results on the right,
   saved screens private or shared with the team. */
export function StockScreener({ className }) {
  const sc = useScreener()
  const { user } = useAuth()
  const admin = user?.role === 'admin'
  const [adding, setAdding] = useState(false)
  const [sheet, setSheet] = useState(false)
  const st = sc.meta.status || {}

  if (sc.metaState === 'loading' && !sc.meta.fields) return <Skeleton className={cn('h-[70dvh] rounded-3xl', className)} />
  if (sc.meta.empty) return <NotBuilt st={st} admin={admin} onBuild={sc.build} building={sc.building} className={className} />

  const panel = (
    <FilterPanel sc={sc} onAdd={() => { setSheet(false); setAdding(true) }} className="h-full" />
  )
  const nActive = sc.screen.filters.length

  return (
    <div className={cn('grid gap-4 lg:h-[calc(100dvh-9.5rem)] lg:min-h-[560px] lg:grid-cols-[300px_1fr] lg:gap-5 2xl:grid-cols-[340px_1fr] 2xl:gap-6', className)}>
      <Card className="hidden overflow-hidden p-0 lg:flex lg:flex-col">{panel}</Card>

      <Card className="flex min-h-[70dvh] min-w-0 flex-col overflow-hidden p-0 lg:min-h-0">
        <Header sc={sc} />
        {sc.building && <BuildBar st={st} />}
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5">
          <Button size="sm" variant="ink" className="lg:hidden" onClick={() => setSheet(true)}>
            <SlidersHorizontal />Filters{nActive > 0 && <Badge className="ml-0.5 h-4 bg-primary px-1.5 text-[10px] text-primary-foreground">{nActive}</Badge>}
          </Button>
          <p className="text-sm">
            Showing <b>{(sc.result.data?.total || 0).toLocaleString('en-IN')}</b> of {(sc.result.data?.of || st.count || 0).toLocaleString('en-IN')} NSE stocks
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <SearchInput value={sc.search} onChange={(e) => sc.setSearch(e.target.value)} placeholder="Find a stock" wrapperClassName="w-40 sm:w-52" className="h-8 text-xs" />
            <DataStamp st={st} admin={admin} onBuild={sc.build} />
            <Button size="sm" variant="outline" onClick={sc.exportXlsx}><Download />Export</Button>
            <Help />
          </div>
        </div>
        <ResultsTable sc={sc} />
      </Card>

      <Dialog open={sheet} onOpenChange={setSheet}>
        <DialogContent side="right" className="flex flex-col p-0 pt-10">{panel}</DialogContent>
      </Dialog>
      <AddFilterDialog open={adding} onOpenChange={setAdding} fields={sc.meta.fields || []} categories={sc.meta.categories || []}
        picked={sc.screen.filters.map((f) => f.key)} onDone={sc.setFilterKeys} />
    </div>
  )
}

/* ---------------- name, note, saved screens, share, save ---------------- */
function Header({ sc }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const { screen } = sc
  const mine = sc.screens.filter((s) => s.mine)
  const team = sc.screens.filter((s) => !s.mine)

  return (
    <div className="flex flex-wrap items-start gap-3 border-b border-border px-4 py-3">
      <div className="min-w-0 flex-1 basis-64">
        {editing ? (
          <div className="space-y-2">
            <Input autoFocus value={screen.name} maxLength={60} onChange={(e) => sc.setInfo({ name: e.target.value })} className="h-9 font-semibold" aria-label="Screen name" />
            <Textarea value={screen.note} maxLength={240} rows={2} onChange={(e) => sc.setInfo({ note: e.target.value })}
              placeholder='Add a note to remember why you made this — e.g. "Strong uptrend, RSI not overbought"' aria-label="Note" />
            <Button size="sm" variant="ink" onClick={() => setEditing(false)}>Done</Button>
          </div>
        ) : (
          <>
            <h1 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <span className="truncate">{screen.name || 'Stock Screener'}</span>
              {screen.shared && <Badge variant="sand" className="shrink-0 text-[10px]"><Users className="mr-1 size-3" />Shared</Badge>}
              {sc.dirty && screen.id && <span className="shrink-0 text-xs font-normal text-muted-foreground">· unsaved changes</span>}
            </h1>
            <button type="button" onClick={() => setEditing(true)} className="text-left text-sm text-muted-foreground hover:text-foreground">
              {screen.note || 'Add a note to remember why you made this screen.'}
            </button>
          </>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button size="sm" variant="outline"><FolderOpen />Screens{sc.screens.length > 0 && ` (${sc.screens.length})`}</Button></DropdownMenuTrigger>
          <DropdownMenuContent className="max-h-[60dvh] w-72 overflow-y-auto">
            <DropdownMenuItem onSelect={sc.startNew}><Plus />New screen</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>My screens</DropdownMenuLabel>
            {!mine.length && <p className="px-2 py-1.5 text-xs text-muted-foreground">None saved yet.</p>}
            {mine.map((s) => <ScreenItem key={s.id} s={s} sc={sc} />)}
            {team.length > 0 && <><DropdownMenuSeparator /><DropdownMenuLabel>Shared by the team</DropdownMenuLabel></>}
            {team.map((s) => <ScreenItem key={s.id} s={s} sc={sc} />)}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button size="icon-sm" variant="outline" aria-label="Edit name and note" onClick={() => setEditing((e) => !e)}><Pencil /></Button>
        <SharePop sc={sc} />
        <Button size="sm" variant="ink" disabled={!sc.dirty && !!screen.id} onClick={() => setSaving(true)}><Save />Save</Button>
      </div>
      <SaveDialog open={saving} onOpenChange={setSaving} sc={sc} />
    </div>
  )
}

function ScreenItem({ s, sc }) {
  const { user } = useAuth()
  const canDelete = s.mine || (user?.role === 'admin' && s.shared)
  return (
    <DropdownMenuItem onSelect={() => sc.open(s)} className="items-start">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{s.name}</span>
        <span className="block truncate text-[11px] text-muted-foreground">
          {s.mine ? (s.shared ? 'Shared with team · ' : '') : `by ${s.owner_name} · `}{(s.filters || []).length} filters · {s.saved_at}
        </span>
      </span>
      {canDelete && (
        <button type="button" aria-label={`Delete ${s.name}`} className="rounded-full p-1 text-muted-foreground hover:bg-danger-soft hover:text-danger"
          onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (window.confirm(`Delete the screen "${s.name}"?`)) sc.remove(s.id) }}>
          <Trash2 className="size-3.5" />
        </button>
      )}
    </DropdownMenuItem>
  )
}

function SharePop({ sc }) {
  const on = sc.screen.shared
  return (
    <Popover>
      <PopoverTrigger asChild><Button size="icon-sm" variant={on ? 'ink' : 'outline'} aria-label="Share with the team"><Share2 /></Button></PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Share with the team</p>
            <p className="text-xs text-muted-foreground">Everyone can open it; only you can change it. Others get their own copy when they edit.</p>
          </div>
          <Switch checked={on} onCheckedChange={(v) => sc.setInfo({ shared: v })} aria-label="Share with the team" />
        </div>
        {sc.screen.id
          ? <Button size="sm" variant="ink" className="w-full" onClick={() => sc.save()}>Save sharing</Button>
          : <p className="text-xs text-muted-foreground">Save the screen to share it.</p>}
      </PopoverContent>
    </Popover>
  )
}

function SaveDialog({ open, onOpenChange, sc }) {
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [shared, setShared] = useState(false)
  const [err, setErr] = useState('')
  const [asNew, setAsNew] = useState(false)
  const s = sc.screen
  useEffect(() => {
    if (open) { setName(s.name === 'Stock Screener' ? '' : s.name); setNote(s.note); setShared(s.shared); setErr(''); setAsNew(false) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = async () => {
    const r = await sc.save({ name: name.trim(), note, shared, ...(asNew ? { id: null } : {}) })
    if (r.error) setErr(r.error)
    else onOpenChange(false)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{s.id ? 'Save screen' : 'Save this screen'}</DialogTitle>
          <DialogDescription>Saves the filters, columns and sort. Open it again any day from Screens — the results use that day's prices.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5"><Label htmlFor="scr-name">Name</Label>
            <Input id="scr-name" value={name} maxLength={60} placeholder="e.g. Strong trend, not overbought" onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="scr-note">Note (optional)</Label>
            <Textarea id="scr-note" rows={2} maxLength={240} value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <label className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-3 py-2.5 text-sm">
            <span><b>Share with the team</b><span className="block text-xs text-muted-foreground">Everyone can open it; only you can change it.</span></span>
            <Switch checked={shared} onCheckedChange={setShared} />
          </label>
          {s.id && (
            <label className="flex items-center gap-2 text-sm"><Switch checked={asNew} onCheckedChange={setAsNew} />Save as a new screen instead</label>
          )}
          {err && <p className="text-sm text-danger">{err}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="ink" disabled={!name.trim()} onClick={go}><Save />Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ---------------- data freshness ---------------- */
function DataStamp({ st, admin, onBuild }) {
  const [msg, setMsg] = useState('')
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className={cn('inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground', !st.fresh && !st.running && 'text-coral')}>
          Prices of {day(st.as_of)}<Info className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-2 text-sm">
        <p><b>Closing prices of {day(st.as_of)}</b> for {(st.count || 0).toLocaleString('en-IN')} NSE stocks, built {st.built_at || '–'}.</p>
        <p className="text-xs text-muted-foreground">The server downloads every NSE stock's daily candles once a day, after 6:15 PM, and works out every number here. The whole team shares that one table, so screening needs no Zerodha login.</p>
        {!st.fresh && !st.running && <p className="text-xs font-semibold text-coral">Today's update has not run yet — it needs the Admin's Zerodha connection.</p>}
        {st.error && <p className="text-xs text-danger">Last try: {st.error}</p>}
        {admin && (
          <>
            <Button size="sm" variant="outline" disabled={st.running} onClick={async () => setMsg(await onBuild())}><RefreshCw />{st.running ? 'Updating…' : 'Update now (Admin)'}</Button>
            {msg && <p className="text-xs text-danger">{msg}</p>}
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

function BuildBar({ st }) {
  const pct = st.total ? Math.round((st.done / st.total) * 100) : 0
  return (
    <div className="flex items-center gap-3 border-b border-border bg-primary-soft/60 px-4 py-2 text-xs">
      <RefreshCw className="size-3.5 animate-spin" />
      <span className="font-semibold">Updating today's prices… {st.done} / {st.total || '…'} stocks</span>
      <ThinBar value={pct} className="flex-1" />
    </div>
  )
}

function NotBuilt({ st, admin, onBuild, building, className }) {
  const [msg, setMsg] = useState('')
  const pct = st.total ? Math.round((st.done / st.total) * 100) : 0
  return (
    <Card className={cn('flex flex-col items-center gap-3 px-6 py-14 text-center', className)}>
      <SlidersHorizontal className="size-8" />
      <h2 className="text-lg font-semibold">{building ? 'Building the screener table…' : 'The screener table has not been built yet'}</h2>
      <p className="max-w-lg text-sm text-muted-foreground">
        The screener works from one table of every NSE stock, made from Zerodha's daily candles. It is built automatically every evening after 6:15 PM
        while the Admin's Zerodha is connected{admin ? ' — or build it now (about 15 minutes).' : '. Please ask the Admin to build it.'}
      </p>
      {building && (
        <div className="w-full max-w-md space-y-1.5">
          <ThinBar value={pct} className="h-2" />
          <p className="text-xs tabular-nums text-muted-foreground">{st.done} / {st.total || '…'} stocks</p>
        </div>
      )}
      {st.error && !building && <p className="text-sm text-danger">{st.error}</p>}
      {admin && !building && <Button variant="ink" onClick={async () => setMsg(await onBuild())}><RefreshCw />Build now</Button>}
      {msg && <p className="text-sm text-danger">{msg}</p>}
    </Card>
  )
}

function Help() {
  return (
    <Popover>
      <PopoverTrigger asChild><Button size="icon-sm" variant="outline" aria-label="How to use the screener"><CircleHelp /></Button></PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-2 text-sm">
        <p className="font-semibold">How to use it</p>
        <ol className="list-decimal space-y-1 pl-4 text-xs text-muted-foreground">
          <li><b>Add Filter</b> — tick any filters; each one becomes a column.</li>
          <li>Open a filter on the left and set its range (slider or Min / Max) or tick boxes. A blank box means no limit.</li>
          <li>Click any column heading to sort all matching stocks.</li>
          <li><b>Save</b> to keep the screen; switch on sharing to give it to the team.</li>
          <li><b>Export</b> downloads every matching stock to Excel.</li>
        </ol>
        <p className="text-xs text-muted-foreground">A stock without enough history for a number (a new listing has no 200-day average) shows “–” and is left out by a filter on it.</p>
      </PopoverContent>
    </Popover>
  )
}

const day = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '–')
