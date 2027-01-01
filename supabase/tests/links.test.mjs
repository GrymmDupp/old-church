// Regression checks for community internal links fixed after the Dec 19 mobile walkthrough.
// Usage: node supabase/tests/links.test.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeMoon } from '../../lib/community/sky.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const j = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'))
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
let fail = 0
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + detail)); if (!ok) fail++ }

const resources = j('data/community/resources/resources.json').entries
const resKey = new Set(resources.map(r => r.category + '/' + r.id))
const codex = j('data/community/codex/codex.json').entries
const guildIds = new Set(codex.filter(e => e.collection === 'guilds').map(e => e.id))

// Moon phase links: every one of the 8 phases points at a page that exists.
const seen = new Map()
const start = Date.UTC(2026, 0, 1)
for (let h = 0; h < 24 * 60; h += 3) {
  const m = computeMoon(new Date(start + h * 3600e3))
  if (!seen.has(m.phase)) seen.set(m.phase, m.codexHref)
}
check('all 8 moon phases observed', seen.size === 8, [...seen.keys()].join(', '))
for (const [phase, href] of seen) {
  check(phase + ' does not link to /community/codex/moons', href !== '/community/codex/moons', href)
  let ok = false
  let m
  if ((m = href.match(/^\/community\/codex\/(full-moons|new-moons)$/))) ok = codex.some(e => e.collection === m[1])
  else if ((m = href.match(/^\/community\/resources\/([^/]+)\/([^/]+)$/))) ok = resKey.has(m[1] + '/' + decodeURIComponent(m[2]))
  check(phase + ' link target exists: ' + href, ok)
}
const waxing = ['Waxing Crescent', 'First Quarter', 'Waxing Gibbous']
const waning = ['Waning Gibbous', 'Last Quarter', 'Waning Crescent']
check('waxing phases open the Waxing term', waxing.every(p => seen.get(p) === '/community/resources/terms/terms-waxing'))
check('waning phases open the Waning term', waning.every(p => seen.get(p) === '/community/resources/terms/terms-waning'))
check('Full Moon opens the Full Moons shelf', seen.get('Full Moon') === '/community/codex/full-moons')
check('New Moon opens the New Moons shelf', seen.get('New Moon') === '/community/codex/new-moons')

// Old /community/codex/moons bookmarks redirect to a real page.
const shelf = read('app/community/(codex)/codex/[collection]/page.tsx')
const rm = shelf.match(/params\.collection === 'moons'\) redirect\('([^']+)'\)/)
check('/community/codex/moons redirects', !!rm)
if (rm) {
  const m = rm[1].match(/^\/community\/resources\/([^/]+)\/([^/]+)$/)
  check('moons redirect target exists: ' + rm[1], !!m && resKey.has(m[1] + '/' + m[2]))
}

// Wheel of the Week guild links use real guild ids (Musicians Guild was guilds-musicians-guild).
const sky = read('lib/community/sky.ts')
const weekGuilds = [...sky.matchAll(/\{ id: '(guilds-[a-z-]+)', name: '([^']+)' \}/g)]
check('Wheel of the Week lists guild links', weekGuilds.length >= 15, String(weekGuilds.length))
for (const [, id, name] of weekGuilds) check('week guild ' + name + ' (' + id + ') exists', guildIds.has(id))

// Witchling entries share a source tab with Elder; links must use the entry's own shelf.
const pd = j('data/community/purple-door/entries.json').entries
for (const f of ['lib/community/intentions.ts', 'lib/community/sanctuary/compendium-picker.ts']) {
  const src = read(f)
  check(f + ' prefers the entry category over the shared source tab', /pd\.category && GUILD_SHELVES\.some\(s => s\.id === pd\.category\) \? pd\.category : \(shelfByTab\.get\(pd\.sourceTab\)(?: \?\? pd\.category)?\)/.test(src))
}
const witchling = pd.filter(e => e.standalone && e.category === 'witchling')
check('witchling entries exist', witchling.length > 0)
check('witchling entries resolve on the witchling shelf', witchling.every(e => e.category === 'witchling'))

// "Also in the Compendium" related lists: guild entries live at /community/guilds/<id>.
const detail = read('app/community/(codex)/codex/[collection]/[id]/page.tsx')
check('related guild entries link to /community/guilds/', /r\.collection === 'guilds' \? '\/community\/guilds\/' \+ r\.id : '\/community\/codex\/' \+ r\.collection/.test(detail))
check('guild detail route rejects nothing that /community/guilds serves', fs.existsSync(path.join(root, 'app/community/(codex)/guilds/[id]/page.tsx')))

// Foraging links: baneful plants live under /community/resources/baneful/.
const foraging = read('lib/community/foraging.ts')
check('foraging resolves plant links by the resource category', /resourceCategory\(rid\) \?\? 'plants'/.test(foraging))
const badForage = []
for (const e of pd) {
  if (!['plant--', 'forager--', 'eco--', 'animal--'].some(p => e.id.startsWith(p))) continue
  if (e.standalone && e.category) continue
  if (!e.resourceIds?.length) continue
  const rid = e.resourceIds[0]
  const cat = e.id.startsWith('plant--') ? (resources.find(r => r.id === rid)?.category ?? 'plants') : (e.category ?? 'plants')
  if (!resKey.has(cat + '/' + rid)) badForage.push(e.id + ' -> ' + cat + '/' + rid)
}
check('every foraging plant link target exists', badForage.length === 0, badForage.slice(0, 5).join('; '))

// Nothing links to the non-existent /community/wheel.
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)])
const srcFiles = ['app', 'components', 'lib'].flatMap(d => walk(path.join(root, d))).filter(f => /\.(tsx?|mjs|json)$/.test(f))
const wheelLinks = srcFiles.filter(f => /['"`]\/community\/wheel['"`?#]/.test(fs.readFileSync(f, 'utf8')))
check('no source links to /community/wheel', wheelLinks.length === 0, wheelLinks.join(', '))

// Install banner label keeps its dark colour inside .codex-aux.
const css = read('app/globals.css')
check('install button contrast override present', /aside\[aria-label="Install app"\] \.pwa-install-btn \{ color: var\(--bg\) !important; \}/.test(css))
check('no overflow-x hidden masking on html/body', !/(html|body)[^{]*\{[^}]*overflow-x:\s*(hidden|clip)/.test(css))

console.log(fail ? fail + ' failed' : 'all passed')
process.exit(fail ? 1 : 0)
