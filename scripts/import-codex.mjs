// Snapshot the Purple Door Codex content (https://theoldchurch.grok.me/) into data/community/codex/.
// Read-only: it only fetches the public site's static bundle. The Codex ships its content inside its
// JavaScript bundle (no public repo or API was found), so this script slices the data literals out of it.
// Re-run to refresh:  node scripts/import-codex.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = 'https://theoldchurch.grok.me'
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'community', 'codex')

async function get(p) {
  const r = await fetch(BASE + p, { headers: { 'user-agent': 'Mozilla/5.0 (old-church import)' } })
  if (!r.ok) throw new Error(p + ' -> ' + r.status)
  return r.text()
}

const html = await get('/')
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0]
const indexJs = await get(entry)
const routes = indexJs.match(/routes-[\w-]+\.js/)?.[0] ?? html.match(/routes-[\w-]+\.js/)?.[0]
if (!routes) throw new Error('could not find the routes bundle')
const js = await get('/assets/' + routes)

function sliceLiteral(start) {
  let depth = 0, q = null
  for (let i = start; i < js.length; i++) {
    const c = js[i]
    if (q) {
      if (c === '\\') { i++; continue }
      if (q === '`' && c === '$' && js[i + 1] === '{') throw new Error('template expression inside data at ' + i)
      if (c === q) q = null
      continue
    }
    if (c === '"' || c === "'" || c === '`') { q = c; continue }
    if (c === '[' || c === '{') depth++
    else if (c === ']' || c === '}') { depth--; if (depth === 0) return js.slice(start, i + 1) }
  }
  throw new Error('unbalanced literal')
}
// marker ends with the opening [ or { of the literal; 'find' optionally locates the marker more precisely
function grab(marker, find = marker) {
  const at = js.indexOf(find)
  if (at < 0) throw new Error('marker not found: ' + find)
  const open = at + (find === marker ? marker.length - 1 : marker.length - 1)
  return new Function('return ' + sliceLiteral(open))()
}

const events = grab(',u=[')                       // church events (Soul Care Sundays, Bond Fyres, Wheel of the Year days)
const codex = grab('var _={')                     // { entries: [...], guide: {...} }
const collections = grab(',T=[')                  // shelf list
const descriptions = grab(',Y={')                 // shelf descriptions
const guildShelves = grab('W={', 'W={"guilds-alchemist-guild"') // guild id -> shelves that guild studies

fs.mkdirSync(out, { recursive: true })
const write = (name, data) => fs.writeFileSync(path.join(out, name), JSON.stringify(data))
write('events.json', events)
write('codex.json', codex)
write('collections.json', collections)
write('collection-descriptions.json', descriptions)
write('guild-shelves.json', guildShelves)
fs.writeFileSync(path.join(out, 'SNAPSHOT.json'), JSON.stringify({
  source: BASE + '/', bundle: routes, fetchedAt: new Date().toISOString(),
  counts: { events: events.length, entries: codex.entries.length, collections: collections.length },
}, null, 1))
console.log('Codex snapshot written to', out, { events: events.length, entries: codex.entries.length })
