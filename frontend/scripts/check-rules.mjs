// Garuda Pro — automatic check of the owner's mandatory rules (see ../CLAUDE.md).
// Run: npm run check:rules   (also runs before every build)
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const SRC = new URL('../src/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const files = []
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : /\.(jsx?|mjs)$/.test(f) && files.push(p) })
walk(SRC)

const errors = []
const rel = (p) => relative(SRC, p).split(sep).join('/')
const importsOf = (code) => [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1])

for (const f of files) {
  const r = rel(f), code = readFileSync(f, 'utf8'), imps = importsOf(code)
  const top = r.split('/')[0]

  // 1. widgets are independent: a widget folder may not import another widget folder
  if (top === 'widgets' && r !== 'widgets/index.js') {
    const own = r.split('/')[1]
    for (const i of imps) {
      if (i === '@/widgets') errors.push(`${r}: imports the widgets barrel — widgets must not use other widgets`)
      const m = i.match(/^@\/widgets\/([^/]+)/) || i.match(/^\.\.\/([^/.][^/]*)\//)
      if (m && m[1] !== own) errors.push(`${r}: imports another widget (${i})`)
    }
  }
  // 2. pages are independent: a page may not import another page
  if (top === 'pages') for (const i of imps) if (/^@\/pages\//.test(i) || /^\.\/[A-Z]/.test(i)) errors.push(`${r}: imports another page (${i})`)
  // 3. ui primitives stay free of app logic and data
  if (top === 'components' && r.startsWith('components/ui/'))
    for (const i of imps) if (/^@\/(hooks|widgets|pages|data|auth|layout|templates)|lib\/api/.test(i)) errors.push(`${r}: ui primitive imports app code (${i})`)
  // 4. widgets / pages / layout get data through hooks, never straight from data files or the API
  if (['widgets', 'pages', 'templates', 'layout'].includes(top) && r !== 'pages/UiKit.jsx')
    for (const i of imps) if (/^@\/data\/|lib\/api/.test(i)) errors.push(`${r}: reads data directly (${i}) — go through a hook in src/hooks`)
  // 5. full width: no fixed max-width cap on frames, pages or grids
  if (['pages', 'layout', 'templates', 'widgets'].includes(top))
    for (const m of code.matchAll(/max-w-\[(\d+)px\]|max-w-(screen-\w+|[4-7]xl)\b/g)) errors.push(`${r}: width cap "${m[0]}" — the UI must use the full width`)
}

if (errors.length) {
  console.error(`\n✗ Garuda Pro rules broken (${errors.length}):\n  - ` + errors.join('\n  - ') + '\n')
  process.exit(1)
}
console.log(`✓ Garuda Pro rules OK (${files.length} files checked)`)
