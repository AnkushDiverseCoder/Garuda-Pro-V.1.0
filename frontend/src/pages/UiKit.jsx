import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, ArrowUpRight, Bot, Cpu, Eye, FileText, Keyboard, LayoutGrid, Mic, Puzzle, Radar,
  Rocket, Settings2, SlidersHorizontal, Sparkles, Square, Trash2, Upload, Wand2,
} from 'lucide-react'
import { DESKS } from '@/data/dummy'
import {
  Alert, Avatar, Badge, Button, Calendar, Card, CardContent, CardDescription, CardHeader, CardTitle, Checkbox,
  DataTable, DatePicker, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
  DotMeter, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
  FeatureTile, GlowPill, HeroCard, IconTile, Input, Kbd, Label, Progress, ProjectSwitcher, PromoCard, SearchInput,
  Select, Skeleton, Slider, SplitButton, StatCard, StatusDot, Stepper, Switch, Tabs, TabsContent, TabsList,
  TabsTrigger, Textarea, ThemeToggle, ThinBar, Tooltip,
} from '@/components/ui'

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
  const [param, setParam] = useState([45])

  return (
    <div className={embedded ? '' : 'mx-auto max-w-[1440px] px-3 py-6 sm:px-5'}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Badge variant="orange" className="mb-2"><Sparkles />Garuda Pro UI kit</Badge>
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
            {[['Page', 'bg-background border'], ['Card', 'bg-card border'], ['Primary', 'bg-orange-grad'], ['Ink', 'bg-ink'],
              ['Success', 'bg-success'], ['Warning', 'bg-warning'], ['Violet', 'bg-violet-soft'], ['Peach', 'bg-peach-soft'],
              ['Lime', 'bg-lime-soft'], ['Orange tint', 'bg-primary-soft'], ['Hero', 'bg-hero'], ['Danger', 'bg-danger'],
              ['Muted', 'bg-muted'], ['Green bar', 'bg-green-bar'], ['Orange bar', 'bg-orange-bar'], ['Card orange', 'bg-orange-card']].map(([n, c]) => (
              <div key={n}><div className={`h-14 rounded-xl ${c}`} /><p className="mt-1.5 text-xs font-semibold">{n}</p></div>
            ))}
          </div>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-3">
            <Button>View All <ArrowUpRight /></Button>
            <Button variant="ink"><Upload />Top-Up</Button>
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

        <Section title="Hero + promo cards">
          <div className="grid gap-5 lg:grid-cols-3">
            <HeroCard className="lg:col-span-2" eyebrow="Welcome to Garuda Pro" title="Welcome to the desk"
              caption={<>Effortlessly run scans from <span className="text-violet">our catalog</span> or <span className="text-violet">your own</span></>}>
              <GlowPill icon={<Radar />}>Browse scanner catalog</GlowPill>
            </HeroCard>
            <PromoCard title="Build your own scan" description="Easily set up your own strategy with our tools."
              action={<Button variant="outline" size="sm" className="border-white bg-white text-foreground">Start <ArrowUpRight /></Button>} />
          </div>
        </Section>

        <Section title="Stat cards + progress">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard title="GPU Count" value={4} of={5} icon={<Cpu />} action="Increase Limit" progress={80} />
            <StatCard title="RAM Size" value={32} of={64} unit="GiB" icon={<Cpu />} tone="orange" action="Increase Limit" progress={50} />
            <StatCard title="Current spend rate" value="₹1,40,000" hint="/Aug, 2026"><Button variant="soft" size="sm" className="self-start">View Cost Report</Button></StatCard>
            <Card className="space-y-4 p-5">
              <p className="text-sm font-semibold">Thin bars</p>
              <ThinBar value={72} /><ThinBar value={48} tone="orange" /><ThinBar value={30} tone="red" /><ThinBar value={60} tone="violet" />
              <Progress value={65} showScale={false} />
            </Card>
          </div>
        </Section>

        <Section title="Category tags, badges, status">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="violet" shape="tag">Speech recognition</Badge>
            <Badge variant="peach" shape="tag">Image generation</Badge>
            <Badge variant="lime" shape="tag">Text generation</Badge>
            <Badge>By: Open AI</Badge>
            <Badge variant="muted">ID</Badge>
            <Badge variant="orange">Free during beta</Badge>
            <Badge variant="success">Live</Badge>
            <Badge variant="warning">Sample</Badge>
            <Badge variant="danger">Error</Badge>
            <Badge variant="ink">Pro</Badge>
            <StatusDot status="active" pulse />
            <StatusDot status="pending" />
            <StatusDot status="stopped" />
            <StatusDot status="online" label="Online" />
            <DotMeter value={3} max={3} />
            <DotMeter value={0} max={3} />
          </div>
        </Section>

        <Section title="Feature tiles (catalog)">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FeatureTile by="Garuda" highlight="Nifty50" title="Option Selling scan" tag="Option selling" tone="violet" art={<Mic />} description="Intraday + weekly selling setups from live chain data." />
            <FeatureTile by="Garuda" highlight="BankNifty" title="Directional analysis" tag="Analysis" tone="peach" art={<Puzzle />} description="Trend, ATM probability and news sentiment in one report." />
            <FeatureTile by="Garuda" highlight="Stock" title="F&O stock scan" tag="Scanner" tone="lime" art={<Keyboard />} description="Pick any of ~210 F&O stocks and run a strategy scan." />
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
                { key: 'endpoint', header: 'Endpoint', cell: (r) => <span className="text-violet underline-offset-2 hover:underline">{r.endpoint.slice(0, 24)}…</span> },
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

          <Section title="Calendar + date picker">
            <Card className="space-y-4 p-5">
              <Calendar selected={date} onSelect={setDate} />
              <DatePicker value={date} onChange={setDate} />
            </Card>
          </Section>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Section title="Form controls">
            <Card className="space-y-5 p-5">
              <div className="space-y-2"><Label htmlFor="k-name">Name</Label><Input id="k-name" placeholder="Example input" /></div>
              <div className="space-y-2"><Label>Search</Label><SearchInput shortcut="/" /></div>
              <div className="space-y-2"><Label htmlFor="k-note">Note</Label><Textarea id="k-note" placeholder="This information will help us process your request faster." /></div>
              <div className="pt-4"><Label>Parameter 1</Label><Slider className="mt-6" value={param} onValueChange={setParam} max={100} step={1} /></div>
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
                <IconTile tone="orange"><Wand2 /></IconTile><IconTile tone="green"><Cpu /></IconTile><IconTile tone="violet"><Bot /></IconTile><IconTile tone="ink"><Rocket /></IconTile>
              </div>
              <div className="space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
            </Card>
          </Section>
        </div>

        <Section title="Plain card">
          <Card className="max-w-md">
            <CardHeader><div><CardTitle dot="violet">Product Documentation</CardTitle><CardDescription className="mt-1">Explore our tutorials and use cases to get started.</CardDescription></div></CardHeader>
            <CardContent><Button size="sm">Explore <ArrowUpRight /></Button></CardContent>
          </Card>
        </Section>
      </div>
    </div>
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
