import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpRight, Bot, Cpu, Eye, FileText, Keyboard, LayoutGrid, Mic, Puzzle, Radar,
  Rocket, Settings2, SlidersHorizontal, Sparkles, Square, Trash2, Upload, Wand2,
} from 'lucide-react'
import { KiteGate, PdfButton, SymbolPicker, TvLink, TvWatchlist } from '@/components/common'
import {
  Alert, Avatar, Badge, BubbleLegend, Button, Calendar, CalendarLegend, Card, CardContent, CardDescription, CardHeader, CardTitle, Checkbox,
  DataTable, DatePicker, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
  DotMeter, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
  FeatureTile, GlowBubbles, GlowPill, HeroCard, IconTile, Input, Kbd, Label, Progress, ProjectSwitcher, PromoCard, SearchInput,
  RingGauge, SegmentedProgress, Select, Skeleton, Slider, SplitButton, StatCard, StatusDot, Stepper, Switch, Tabs, TabsContent, TabsList,
  TabsTrigger, Textarea, ThemeToggle, ThinBar, Tooltip,
} from '@/components/ui'

const DESKS = [{ id: 'a', name: 'Sample desk A', initial: 'A', color: 'bg-coral' }, { id: 'b', name: 'Sample desk B', initial: 'B', color: 'bg-ink' }]   // design-kit sample only
const ROWS = [
  { id: 1, name: 'Nifty50 Selling', spec: 'Intraday · weekly', endpoint: 'https://garuda.app/scan/n50', created: '16 May 2026', time: '17:46', status: 'active', rep: 3 },
  { id: 2, name: 'Stock Scan', spec: 'F&O · 210 stocks', endpoint: 'https://garuda.app/scan/stk', created: '16 May 2026', time: '17:48', status: 'pending', rep: 0 },
  { id: 3, name: 'BankNifty Analysis', spec: 'Directional', endpoint: 'https://garuda.app/scan/bnf', created: '17 May 2026', time: '09:12', status: 'active', rep: 3 },
  { id: 4, name: 'Akhilesh Scan', spec: 'Two-stage', endpoint: 'https://garuda.app/scan/akh', created: '18 May 2026', time: '08:50', status: 'stopped', rep: 1 },
]

/* Living style guide — every component in src/components/ui, on one page.
   Open /ui (no login) or Account menu → UI kit. */
export default function UiKit({ embedded = false }) {
  const [desk, setDesk] = useState('admin')
  const [date, setDate] = useState(new Date(2026, 11, 12))
  const [param, setParam] = useState([4.8])   // kg lost of an 8 kg plan
  const d = (n) => new Date(2026, 11, n)

  return (
    <div className={embedded ? '' : 'w-full bg-background px-4 py-6 sm:px-6 lg:px-8 2xl:px-10'}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Badge variant="yellow" className="mb-2"><Sparkles />Garuda Pro UI kit</Badge>
          <h1 className="text-3xl font-bold tracking-tight">Components</h1>
          <p className="mt-1 text-sm text-muted-foreground">Every building block in <code className="rounded bg-muted px-1">src/components/ui</code>, in light and dark.</p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {!embedded && <Button variant="outline" asChild><Link to="/">Back to app</Link></Button>}
        </div>
      </div>

      <div className="space-y-10">
        <Section title="Colour palette">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {[['Backdrop', 'bg-backdrop'], ['Page', 'bg-background border'], ['Card', 'bg-card border'], ['Muted row', 'bg-muted'],
              ['Butter yellow', 'bg-yellow-grad'], ['Yellow tint', 'bg-primary-soft'], ['Coral', 'bg-coral-grad'], ['Coral tint', 'bg-coral-soft'],
              ['Sand', 'bg-sand'], ['Sand tint', 'bg-sand-soft'], ['Charcoal', 'bg-hero'], ['Ink pill', 'bg-ink'],
              ['Market up', 'bg-success'], ['Market down', 'bg-danger'], ['Yellow bar', 'bg-yellow-bar'], ['Coral bar', 'bg-coral-bar']].map(([n, c]) => (
              <div key={n}><div className={`h-14 rounded-xl ${c}`} /><p className="mt-1.5 text-xs font-semibold">{n}</p></div>
            ))}
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>View All <ArrowUpRight /></Button>
            <Button variant="ink"><Upload />Top-Up</Button>
            <Button variant="coral">Coral</Button>
            <Button variant="soft" size="sm">Increase Limit</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="success">Success</Button>
            <Button variant="danger"><Trash2 />Delete</Button>
            <Button variant="link">Link button</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large <Rocket /></Button>
            <Button variant="outline" size="icon" aria-label="Settings"><Settings2 /></Button>
            <Button disabled>Disabled</Button>
            <SplitButton label="Deploy Model" title="Deploy Model" options={[
              { label: 'Custom', icon: <Puzzle />, active: true },
              { label: 'From catalog', icon: <LayoutGrid /> },
            ]} />
          </div>
        </Section>

        <Section title="Sand card + glow bubbles · dark card + calendar">
          <div className="grid gap-5 lg:grid-cols-12">
            <PromoCard className="lg:col-span-7" title="Your Workout Results for Today" icon={<Rocket />}>
              <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-end">
                <BubbleLegend className="sm:pb-4" items={[{ label: 'Calories intake', tone: 'yellow' }, { label: 'Calories burned', tone: 'coral' }, { label: 'Activity time', tone: 'ink' }]} />
                <GlowBubbles className="h-60 w-full flex-none sm:flex-1" items={[
                  { label: 'kcal', value: '1.875', tone: 'yellow', size: 190, x: 64, y: 46 },
                  { label: 'kcal', value: '850', tone: 'coral', size: 120, x: 36, y: 70 },
                  { label: 'hours', value: '2.30', tone: 'ink', size: 84, x: 36, y: 24 },
                ]} />
              </div>
            </PromoCard>
            <Card tone="dark" className="p-6 lg:col-span-5">
              <h3 className="mb-4 text-lg font-semibold">Your Training Days</h3>
              <Calendar dark initialMonth={d(1)} done={[d(3), d(5)]} scheduled={[d(14), d(17), d(19), d(23), d(28)]} />
              <CalendarLegend dark className="mt-4" />
            </Card>
            <HeroCard className="lg:col-span-7" eyebrow="Welcome to Garuda Pro" title="One dark hero, soft yellow glow"
              caption="Use it once per page for the most important call-to-action.">
              <GlowPill icon={<Radar />}>Browse scanner catalog</GlowPill>
            </HeroCard>
            <PromoCard className="lg:col-span-5" title="Build your own scan" description="Easily set up your own strategy with our tools."
              action={<Button variant="ink" size="sm">Start <ArrowUpRight /></Button>} />
          </div>
        </Section>

        <Section title="Stat cards + progress">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="GPU Count" value={4} of={5} icon={<Cpu />} action="Increase Limit" progress={80} />
            <StatCard title="RAM Size" value={32} of={64} unit="GiB" icon={<Cpu />} tone="coral" action="Increase Limit" progress={50} />
            <StatCard title="Current spend rate" value="₹1,40,000" hint="/Aug, 2026"><Button variant="soft" size="sm" className="self-start">View Cost Report</Button></StatCard>
            <Card className="space-y-4 p-5">
              <p className="text-sm font-semibold">Thin bars</p>
              <ThinBar value={72} /><ThinBar value={48} tone="coral" /><ThinBar value={60} tone="ink" />
              <div className="flex items-center justify-between text-xs"><span>Sessions completed: <b>9/12</b></span><SegmentedProgress value={9} max={12} /></div>
              <div className="flex items-center justify-between text-xs"><span>Yellow segments</span><SegmentedProgress value={6} max={10} tone="yellow" /></div>
              <Progress value={65} showScale={false} tone="ink" />
            </Card>
          </div>
        </Section>

        <Section title="Category tags, badges, status">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="butter" shape="tag">Option selling</Badge>
            <Badge variant="coral" shape="tag">Analysis</Badge>
            <Badge variant="sand" shape="tag">Scanner</Badge>
            <Badge variant="yellow">Admin</Badge>
            <Badge>By: Open AI</Badge>
            <Badge variant="muted">ID</Badge>
            <Badge variant="butter">Free during beta</Badge>
            <Badge variant="success">Live</Badge>
            <Badge variant="warning">Sample</Badge>
            <Badge variant="danger">Error</Badge>
            <Badge variant="ink">Pro</Badge>
            <StatusDot status="active" pulse />
            <StatusDot status="pending" />
            <StatusDot status="scheduled" />
            <StatusDot status="stopped" />
            <StatusDot status="online" label="Online" />
            <DotMeter value={3} max={3} />
            <DotMeter value={0} max={3} />
          </div>
        </Section>

        <Section title="Feature tiles (catalog)">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FeatureTile by="Garuda" highlight="Nifty50" title="Option Selling scan" tag="Option selling" tone="butter" art={<Mic />} description="Intraday + weekly selling setups from live chain data." />
            <FeatureTile by="Garuda" highlight="BankNifty" title="Directional analysis" tag="Analysis" tone="coral" art={<Puzzle />} description="Trend, ATM probability and news sentiment in one report." />
            <FeatureTile by="Garuda" highlight="Stock" title="F&O stock scan" tag="Scanner" tone="sand" art={<Keyboard />} description="Pick any of ~210 F&O stocks and run a strategy scan." />
          </div>
        </Section>

        <Section title="Data table (checkboxes, sort, row menu)">
          <Card className="p-4">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <SearchInput wrapperClassName="w-full sm:w-64" />
              <div className="ml-auto flex gap-2">
                <Select label="Status" defaultValue="5"><option value="5">5/5</option><option value="3">3/5</option></Select>
                <Select defaultValue=""><option value="">Group</option><option>Scanners</option></Select>
              </div>
            </div>
            <DataTable
              rows={ROWS}
              columns={[
                { key: 'name', header: 'Name', sortable: true, cell: (r) => <div><p className="font-bold">{r.name}</p><p className="text-xs text-muted-foreground">{r.spec}</p></div> },
                { key: 'id', header: '', cell: () => <Badge variant="muted">ID</Badge> },
                { key: 'endpoint', header: 'Endpoint', cell: (r) => <span className="underline decoration-primary decoration-2 underline-offset-4">{r.endpoint.slice(0, 24)}…</span> },
                { key: 'created', header: 'Created', sortable: true, cell: (r) => <div><p className="font-semibold">{r.created}</p><p className="text-xs text-muted-foreground">{r.time}</p></div> },
                { key: 'status', header: 'Status', sortable: true, cell: (r) => <StatusDot status={r.status} /> },
                { key: 'rep', header: 'Running replicas', cell: (r) => <DotMeter value={r.rep} max={3} /> },
              ]}
              rowActions={[
                { label: 'Overview', icon: <LayoutGrid /> },
                { label: 'Stop', icon: <Square /> },
                { label: 'Delete', icon: <Trash2 />, destructive: true, separatorBefore: true },
              ]}
            />
          </Card>
        </Section>

        <div className="grid gap-5 lg:grid-cols-3">
          <Section title="Project switcher + menus">
            <Card className="flex flex-wrap items-center gap-3 p-5">
              <ProjectSwitcher label="Desks" items={DESKS} value={desk} onChange={setDesk} onCreate={() => {}} onViewAll={() => {}} />
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline">Menu</Button></DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem><Eye />Overview</DropdownMenuItem>
                  <DropdownMenuItem><Square />Stop</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive><Trash2 />Delete</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Tooltip content="Tooltips use the ink colour"><Button variant="ghost">Hover me</Button></Tooltip>
              <div className="flex -space-x-2">{['Admin Desk', 'Trader One', 'Trader Two', 'My Desk'].map((n) => <Avatar key={n} name={n} className="ring-2 ring-card" />)}</div>
            </Card>
          </Section>

          <Section title="Stepper">
            <Card className="p-5">
              <Stepper current={2} steps={[{ title: 'Step 1', icon: <Upload /> }, { title: 'Step 2', icon: <Settings2 /> }, { title: 'Step 3', icon: <Bot /> }, { title: 'Step 4', icon: <FileText /> }, { title: 'Step 5', icon: <SlidersHorizontal /> }]} />
            </Card>
          </Section>

          <Section title="Calendar + date picker + ring gauge">
            <Card className="space-y-4 p-5">
              <Calendar selected={date} onSelect={setDate} />
              <DatePicker value={date} onChange={setDate} />
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted p-4">
                <div><p className="font-semibold">Steps for Today</p><p className="text-xs text-muted-foreground">Keep your body toned</p></div>
                <RingGauge value={5201} max={8500} label="Goal" display="8.500" tag="5.201" size={116} />
              </div>
            </Card>
          </Section>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Section title="Form controls">
            <Card className="space-y-5 p-5">
              <div className="space-y-2"><Label htmlFor="k-name">Name</Label><Input id="k-name" placeholder="Example input" /></div>
              <div className="space-y-2"><Label>Search</Label><SearchInput shortcut="/" /></div>
              <div className="space-y-2"><Label htmlFor="k-note">Note</Label><Textarea id="k-note" placeholder="This information will help us process your request faster." /></div>
              <div>
                <div className="flex justify-between"><Label>Weight Loss Plan</Label><span className="text-sm font-bold">{Math.round((param[0] / 8) * 100)}%</span></div>
                <Slider value={param} onValueChange={setParam} min={0} max={8} step={0.1} format={(v) => `${(58 - v).toFixed(1)} kg`} />
                <div className="mt-1 flex justify-between text-xs font-bold"><span>58 kg</span><span>50 kg</span></div>
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 text-sm font-medium"><Checkbox defaultChecked />Checked</label>
                <label className="flex items-center gap-2 text-sm font-medium"><Checkbox />Unchecked</label>
                <label className="flex items-center gap-2 text-sm font-medium"><Switch defaultChecked />Autoscaling</label>
                <Kbd>esc</Kbd>
              </div>
            </Card>
          </Section>

          <Section title="Tabs, alerts, dialog, skeleton">
            <Card className="space-y-5 p-5">
              <Tabs defaultValue="about">
                <TabsList><TabsTrigger value="about">About</TabsTrigger><TabsTrigger value="api">API examples</TabsTrigger><TabsTrigger value="play">Playground</TabsTrigger></TabsList>
                <TabsContent value="about" className="text-sm text-muted-foreground">Pill tabs — the active one is a black pill.</TabsContent>
                <TabsContent value="api" className="text-sm text-muted-foreground">API examples go here.</TabsContent>
                <TabsContent value="play" className="text-sm text-muted-foreground">Playground goes here.</TabsContent>
              </Tabs>
              <Alert tone="info" icon={<Sparkles />} title="Information">Something worth knowing.</Alert>
              <Alert tone="warning" icon={<AlertTriangle />} title="This field is required" />
              <div className="flex items-center gap-3">
                <Dialog>
                  <DialogTrigger asChild><Button variant="ink">Open dialog</Button></DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>Send request</DialogTitle><DialogDescription>This information will help us process your request faster.</DialogDescription></DialogHeader>
                    <Textarea placeholder="Describe your request…" />
                    <DialogFooter><Button variant="ghost">Cancel</Button><Button variant="ink">Send request</Button></DialogFooter>
                  </DialogContent>
                </Dialog>
                <IconTile tone="yellow"><Wand2 /></IconTile><IconTile tone="coral"><Cpu /></IconTile><IconTile tone="sand"><Bot /></IconTile><IconTile tone="ink"><Rocket /></IconTile>
              </div>
              <div className="space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
            </Card>
          </Section>
        </div>

        {/* Shared app pieces call the API, so they show only on the signed-in /app/ui
            (the public /ui would be sent to the login page by a 401). */}
        {embedded && <FoundationDemo />}

        <Section title="Plain card">
          <Card className="max-w-md">
            <CardHeader><div><CardTitle dot="coral">Product Documentation</CardTitle><CardDescription className="mt-1">Explore our tutorials and use cases to get started.</CardDescription></div></CardHeader>
            <CardContent><Button size="sm">Explore <ArrowUpRight /></Button></CardContent>
          </Card>
        </Section>
      </div>
    </div>
  )
}

/* Cycle 0 shared pieces, each used exactly as a page will use it */
function FoundationDemo() {
  const [picked, setPicked] = useState('')
  return (
    <Section title="Shared app pieces (Cycle 0)">
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-5 2xl:gap-6">
        <Card className="space-y-4 p-6">
          <CardTitle dot="yellow">TradingView + PDF</CardTitle>
          <p className="text-sm">
            RELIANCE<TvLink name="RELIANCE" /> · NIFTY 50<TvLink name="NIFTY 50" tf="daily" /> · NIFTY IT<TvLink name="NIFTY IT" label /> · Unknown index<TvLink name="SOME NEW INDEX" />
          </p>
          <TvWatchlist names={['TCS', 'INFY', 'TCS', 'NIFTY BANK', 'SOME NEW INDEX']} file="Demo watchlist" />
          <PdfButton title="Demo report" markdown={'# Demo report\n\n| Stock | Signal |\n|---|---|\n| TCS | Breakout |\n| INFY | Pullback |\n\nPrinted with the same engine as the old app.'} label="Print demo PDF" />
        </Card>
        <Card className="space-y-4 p-6">
          <CardTitle dot="coral">Symbol picker</CardTitle>
          <SymbolPicker onPick={setPicked} chips={['NIFTY 50', 'NIFTY BANK', 'RELIANCE', 'HDFCBANK']} />
          <p className="text-sm text-muted-foreground">Picked: <b className="text-foreground">{picked || '—'}</b></p>
        </Card>
        <div className="lg:col-span-2">
          <KiteGate what="this demo">
            <Alert tone="success" title="Kite is connected — a page wrapped in KiteGate shows its content here." />
          </KiteGate>
        </div>
      </div>
    </Section>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h2 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">{title}</h2>
      {children}
    </section>
  )
}
