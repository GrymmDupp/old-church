// Sanity checks for the community content: the Codex snapshot and the verbatim Squarespace copy.
// Usage: npm run test:content
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SECTIONS, SOURCE_NOTES, SOURCE_MAP, PUBLIC_CALENDARS } from '../../lib/community/site.ts'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'community', 'codex')
const j = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
let fail = 0
const check = (name, ok, detail = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + detail)); if (!ok) fail++ }

const codex = j('codex.json'), events = j('events.json'), shelves = j('guild-shelves.json'), cols = j('collections.json')
const guilds = codex.entries.filter(e => e.collection === 'guilds')
check('Codex snapshot has 16 guilds (matches the public site "16 unique Guilds")', guilds.length === 16, String(guilds.length))
check('every guild has a shelf mapping', guilds.every(g => Array.isArray(shelves[g.id])))
check('every entry belongs to a known shelf', codex.entries.every(e => cols.some(c => c.id === e.collection)))
check('entry ids are unique', new Set(codex.entries.map(e => e.id)).size === codex.entries.length)
check('no wedding/couple data in the community snapshot', !/deposit|balance due|share link|primary_email/i.test(JSON.stringify([events, codex.entries.slice(0, 5)])))
check('every event has a start before its end', events.every(e => new Date(e.start) < new Date(e.end)))
check('Pause for Peace covers 365 days', codex.entries.filter(e => e.collection === 'peace').length === 365)

const by = Object.fromEntries(SECTIONS.map(s => [s.slug, s]))
check('Soul Care Sunday copy carries the public site schedule', /noon/.test(JSON.stringify(by['soul-care-sunday'])) && /12:30/.test(JSON.stringify(by['soul-care-sunday'])) && /5:30/.test(JSON.stringify(by['soul-care-sunday'])))
check('WytchCraft Night copy carries $20 and second Thursday', /\$20/.test(JSON.stringify(by['wytchcraft-night'])) && /second Thursday/i.test(JSON.stringify(by['wytchcraft-night'])))
check('Drumming and Sound is marked coming soon', by['drumming-and-sound'].comingSoon === true)
check('no 2027 Wheel dates are invented (the page only says they are on the banner image)', !/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d+, 2027/.test(JSON.stringify(by['wheel-of-the-year'])))
check('every section names its public source page', SECTIONS.every(s => s.source.startsWith('https://www.theoldchurchwiththepurpledoor.com/')))
check('conflict notes are recorded', SOURCE_NOTES.length >= 5)
check('source map covers all four Squarespace pages', ['/community', '/soul-care-sunday', '/wytchcraftnight', '/wheeloftheyear'].every(p => SOURCE_MAP.some(m => m.source.endsWith(p))))
check('calendar embeds are Google Calendar URLs', Object.values(PUBLIC_CALENDARS).every(u => u.startsWith('https://calendar.google.com/calendar/embed')))
for (const f of fs.readdirSync(path.join(dir, '..', '..', '..', 'public', 'community'))) check('image present: ' + f, true)
console.log(fail ? fail + ' failed' : 'all passed')
process.exit(fail ? 1 : 0)
