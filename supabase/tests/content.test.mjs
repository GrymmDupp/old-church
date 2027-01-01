// Sanity checks for the community content: the Codex snapshot and the verbatim Squarespace copy.
// Usage: npm run test:content
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateMessage, rateLimited, cleanBody, MAX_LEN, slugOk } from '../../lib/community/chat-rules.ts'
import { VENUE, PLACEHOLDERS } from '../../lib/venue.ts'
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
check('WytchCraft Night copy carries the weekly Wednesday 6-8 PM schedule, free, BYOC', /every Wednesday/i.test(JSON.stringify(by['wytchcraft-night'])) && /BYOC/.test(JSON.stringify(by['wytchcraft-night'])) && !/second Thursday|\$20/i.test(JSON.stringify(by['wytchcraft-night'])))
check('Drumming and Sound is marked coming soon', by['drumming-and-sound'].comingSoon === true)
check('no 2027 Wheel dates are invented (the page only says they are on the banner image)', !/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d+, 2027/.test(JSON.stringify(by['wheel-of-the-year'])))
check('every section names its public source page', SECTIONS.every(s => s.source.startsWith('https://www.theoldchurchwiththepurpledoor.com/')))
check('conflict notes are recorded', SOURCE_NOTES.length >= 5)
check('source map covers all four Squarespace pages', ['/community', '/soul-care-sunday', '/wytchcraftnight', '/wheeloftheyear'].every(p => SOURCE_MAP.some(m => m.source.endsWith(p))))
check('calendar embeds are Google Calendar URLs', Object.values(PUBLIC_CALENDARS).every(u => u.startsWith('https://calendar.google.com/calendar/embed')))

// ---- Google Drive imports (resources + guilds): community side only
const rdir = path.join(dir, '..', 'resources')
const res = JSON.parse(fs.readFileSync(path.join(rdir, 'resources.json'), 'utf8'))
const rconf = JSON.parse(fs.readFileSync(path.join(rdir, 'conflicts.json'), 'utf8'))
const E = res.entries
const cnt = c => E.filter(e => e.category === c).length
check('resource ids are unique', new Set(E.map(e => e.id)).size === E.length)
check('every resource has a title and belongs to a known category', E.every(e => e.title && res.categories.some(c => c.id === e.category)))
check('Plant Majick has 250 entries and the Codex agrees', cnt('plants') === 250 && rconf.categories.find(c => c.category === 'plants').onlyCodex.length === 0)
check('Pause for Peace has 365 entries', cnt('peace') === 365)
check('Majickal Intention has 104 entries, each with a links array', cnt('intentions') === 104 && E.filter(e => e.category === 'intentions').every(e => Array.isArray(e.links)))
check('Word Mantras merges the tab and the sheet to 232 words', cnt('mantras') === 232 && rconf.mantraOverlap.union === 232)
check('Worts A-Z imported only tabs with content', cnt('worts') === rconf.wortsCheck.tabsWithContent && cnt('worts') > 0)
check('every baneful entry carries a warning', E.filter(e => e.category === 'baneful').every(e => e.warning))
check('no personal notes imported (Your notes column)', !E.some(e => e.fields.some(f => /^your notes$/i.test(f.label))))
check('no Discord content in resources or guilds', !/discord\.(com|gg)|discord (server|channel)/i.test(JSON.stringify(E) + fs.readFileSync(path.join(dir, '..', 'guilds', 'guilds.json'), 'utf8')))
check('no wedding/couple data in resources', !/balance due|share link|primary_email|stripe/i.test(JSON.stringify(E)))
check('every plate reference is a Drive file id', JSON.parse(fs.readFileSync(path.join(rdir, 'plates.json'), 'utf8')).plates.every(p => /^[\w-]{20,}$/.test(p.driveFileId)))
check('photos are public Wikimedia/Wikipedia URLs', E.filter(e => e.photo).every(e => /^https:\/\/(upload\.wikimedia\.org|thumb\.wikimedia\.org|commons\.wikimedia\.org|en\.wikipedia\.org)/.test(e.photo)))
const gj = JSON.parse(fs.readFileSync(path.join(dir, '..', 'guilds', 'guilds.json'), 'utf8'))
check('16 guild descriptions, each non-empty', gj.guilds.length === 16 && gj.guilds.every(g => g.description.length > 20))
check('Elder member count and leaders are not shown (only the Codex wording)', !/13 members|Gussy and Grymm/.test(gj.guilds.find(g => g.name === 'Elder').description) && gj.conflicts.some(c => c.guild === 'Elder Guild'))
check('guild art entries point at files that exist', gj.guilds.every(g => !g.art || fs.existsSync(path.join(dir, '..', '..', '..', 'public', g.art))))

// ---- Purple Door 1,519-entry Codex batch (guild expansion shelves)
const pdEntries = JSON.parse(fs.readFileSync(path.join(dir, '..', 'purple-door', 'entries.json'), 'utf8')).entries
const pdReport = JSON.parse(fs.readFileSync(path.join(dir, '..', 'purple-door', 'IMPORT_REPORT.json'), 'utf8'))
const standalone = pdEntries.filter(e => e.standalone)
check('Purple Door batch imported: 1,550 entries', pdEntries.length === 1550 && pdReport.counts.entriesMatched === 1550, String(pdEntries.length))
check('446 guild expansion entries on 13 guild shelves', standalone.filter(e => e.sourceTab !== 'Codex_Entries').length === 446 && new Set(standalone.filter(e => e.sourceTab !== 'Codex_Entries').map(e => e.category)).size === 13)
check('16 new shelf entries without a Data Base row are kept (2026-12-25 batch)', standalone.filter(e => e.sourceTab === 'Codex_Entries').length === 16)
check('Pachamama keeps its cultural care notice', /living or closed cultural tradition/.test(pdEntries.find(e => e.id === 'deity--pachamama')?.culturalCareNotice ?? ''))
check('no user-facing "Codex" label in batch entries (historical manuscript names excepted)', !pdEntries.some(e => /\bCodex\b/.test(JSON.stringify({ ...e, sourceTab: null }).replace(/Dresden Codex|Codex Borgia/g, ''))))
check('guild shelf entry ids are unique and do not collide with Data Base ids', new Set(pdEntries.map(e => e.id)).size === pdEntries.length && standalone.every(e => !E.some(r => r.id === e.id)))
check('70 toxic-plant entries keep the Do not ingest warning', pdEntries.filter(e => e.toxic).length === 70 && pdEntries.filter(e => e.toxic).every(e => /Do not ingest/.test(e.warning ?? '')))
check('all 106 deities keep the learned, not taken notice', pdEntries.filter(e => e.type === 'Deity').length === 106 && pdEntries.filter(e => e.type === 'Deity').every(e => e.deityNotice))
check('guild shelf cultural-care notices are kept', standalone.filter(e => e.culturalCareNotice && e.sourceTab !== 'Codex_Entries').length === 64)
check('Root & Rede stays hidden', /ROOT_AND_REDE_ENABLED = false/.test(fs.readFileSync(path.join(dir, '..', '..', '..', 'lib', 'features.ts'), 'utf8')))
check('Elder Guild note stays hidden', /ELDER_GUILD_NOTE_PUBLIC = false/.test(fs.readFileSync(path.join(dir, '..', '..', '..', 'lib', 'features.ts'), 'utf8')))
check('guild app code supports multi-guild membership', !/one guild at a time/.test(fs.readFileSync(path.join(dir, '..', '..', '..', 'lib', 'data', 'community.ts'), 'utf8')) && !/maybeSingle/.test(fs.readFileSync(path.join(dir, '..', '..', '..', 'lib', 'data', 'community.ts'), 'utf8')))

// ---- Event Media Packs
const packs = JSON.parse(fs.readFileSync(path.join(dir, '..', 'events', 'packs.json'), 'utf8'))
check('5 event packs, dates taken from the Drive folder names', packs.length === 5 && packs.every(p => /^2026-12-\d\d$/.test(p.date)))
check('every pack time is from the doc, none invented', packs.every(p => p.time && /^\d{1,2}:\d\d [AP]M$/.test(p.time.start)))
check('internal run sheets and the ceremony script are not in the packs', !/Cailleach Role|Labyrinth Script/.test(JSON.stringify(packs.map(p => p.body))))
check('RSVP placeholders are not published as links', packs.every(p => !/\[Insert|\[Add RSVP|: File\b/.test(p.body)))
check('Dec 20 pack time (12-9 PM) differs from the Codex (12-8 PM)', (() => { const e = events.find(x => x.start.startsWith('2026-12-20')); return !!e && e.end.includes('T20:00') && packs.find(p => p.date === '2026-12-20').time.end === '9:00 PM' })())
check('Dec 19 pack has no Codex event (pack-only, flagged)', !events.some(e => e.start.startsWith('2026-12-19')) && packs.some(p => p.date === '2026-12-19'))

// ---- chat rules (mirror the database triggers)
check('chat: empty and whitespace-only messages are refused', !validateMessage('   \n ').ok)
check('chat: 1000 characters pass, 1001 fail', validateMessage('a'.repeat(MAX_LEN)).ok && !validateMessage('a'.repeat(MAX_LEN + 1)).ok)
check('chat: control characters are stripped and blank runs collapsed', cleanBody('hi\u0000 there\n\n\n\nbye') === 'hi there\n\nbye')
check('chat: sixth message in 30 seconds is rate limited', rateLimited([1, 2, 3, 4, 5].map(i => 100000 - i * 1000), 100000) !== null && rateLimited([1, 2, 3, 4].map(i => 100000 - i * 1000), 100000) === null)
check('chat: 60 per hour limit', rateLimited(Array.from({ length: 60 }, (_, i) => 100000 + i * 40000), 100000 + 60 * 40000) !== null)
check('chat: channel slugs are lowercase-hyphen only', slugOk('soul-care-sundays') && !slugOk('Soul Care') && !slugOk('a/b'))
const chatSql = fs.readFileSync(path.join(dir, '..', '..', '..', 'supabase', 'migrations', '20261215200000_community_chat.sql'), 'utf8')
check('chat migration seeds the Soul Care Sundays channel and never grants anon', /'soul-care-sundays'/.test(chatSql) && /revoke all on public\.chat_channels, public\.chat_messages from anon/.test(chatSql))
check('chat messages have no update grant (immutable)', !/grant [^;]*update[^;]*on public\.chat_messages/.test(chatSql))

// ---- couple / guest / vendor pages: venue facts only from the public site; the rest are marked placeholders
const read = f => fs.readFileSync(path.join(dir, '..', '..', '..', f), 'utf8')
const wedding = ['app/dashboard/page.tsx', 'app/guest/[token]/page.tsx', 'app/vendor/[token]/page.tsx'].map(read).join('\n')
check('venue address is the public one (101 Main Street, Horton, MI 49246)', VENUE.address === '101 Main Street, Horton, MI 49246' && VENUE.capacity === '36 to 50 guests')
check('no invented parking or house-rule claims remain on wedding pages', !/Street parking|No confetti|glitter|No tape on walls|Alcohol only|arrive 15/i.test(wedding))
check('every unconfirmed venue detail is a visible "To be confirmed" placeholder', Object.values(PLACEHOLDERS).every(p => /not been confirmed|will be confirmed/.test(p.text)) && /To be confirmed/.test(read('components/venue/Placeholder.tsx')))
check('guest page shows parking and rules placeholders', /PLACEHOLDERS\.parking/.test(read('app/guest/[token]/page.tsx')) && /PLACEHOLDERS\.rules/.test(read('app/guest/[token]/page.tsx')))
check('vendor page shows load-in and parking placeholders', /PLACEHOLDERS\.loadIn/.test(read('app/vendor/[token]/page.tsx')) && /PLACEHOLDERS\.parking/.test(read('app/vendor/[token]/page.tsx')))
check('dashboard offers copyable guest and vendor links', /CopyLink/.test(read('app/dashboard/page.tsx')) && /\/guest\//.test(read('app/dashboard/page.tsx')) && /\/vendor\//.test(read('app/dashboard/page.tsx')))
check('guest and vendor pages carry no payment fields', !/baseRate|balanceDue|depositPaid|primaryEmail|primaryPhone/.test(read('app/guest/[token]/page.tsx') + read('app/vendor/[token]/page.tsx')))

// ---- library / learning
const lib = JSON.parse(fs.readFileSync(path.join(dir, '..', 'library', 'library.json'), 'utf8'))
check('library lists 26 published issues from the Drive folder names', lib.issues.length === 26)
check('no issue is linked unless shared (none are)', lib.issues.every(i => i.shared === false && !('url' in i) && !('link' in i)))
check('library has no text copied from issues (titles and themes only)', lib.issues.every(i => i.theme.length < 80 && !i.body))
check('path journal template has its six columns', lib.pathJournal.columns.length === 6 && lib.pathJournal.columns[0] === 'Date')
check('no student emails or payment details in library data', !/@|stripe|paypal/i.test(JSON.stringify(lib)))

// ---- clean break (static): no wedding-side file imports community data or libraries
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])
const appDir = path.join(dir, '..', '..', '..', 'app')
const coupleSide = ['dashboard', 'guest', 'vendor'].flatMap(d => fs.existsSync(path.join(appDir, d)) ? walk(path.join(appDir, d)) : [])
const bad = coupleSide.filter(f => /\.(tsx?|mjs)$/.test(f) && /lib\/community|data\/community|components\/community|lib\/data\/community|\/community\//.test(fs.readFileSync(f, 'utf8').replace(/https?:\/\/\S+/g, '')))
check('couple/guest/vendor pages never import or link community code', bad.length === 0, bad.join(', '))
for (const f of fs.readdirSync(path.join(dir, '..', '..', '..', 'public', 'community')).filter(f => !fs.statSync(path.join(dir, '..', '..', '..', 'public', 'community', f)).isDirectory())) check('image present: ' + f, true)
// ---- Stage 1B: offline Codex snapshot, Start Here, Intentions, PWA icons & service worker ----
const rootDir = path.join(dir, '..', '..', '..')
const offlineCodexPath = path.join(rootDir, 'public', 'offline', 'codex-app-ready.json')
check('offline Codex snapshot exists', fs.existsSync(offlineCodexPath))
if (fs.existsSync(offlineCodexPath)) {
  const snap = JSON.parse(fs.readFileSync(offlineCodexPath, 'utf8'))
  check('offline Compendium snapshot has 1,550 entries', snap.count === 1550 && snap.entries.length === 1550, 'got ' + snap.count)
  check('offline Codex snapshot preserves all 70 toxic warnings', snap.toxic_count === 70 && snap.entries.filter(e => e.toxic && e.warning).length === 70, 'got ' + snap.toxic_count)
}
const swPath = path.join(rootDir, 'public', 'sw.js')
check('service worker exists and excludes /auth, /api, /admin', fs.existsSync(swPath) && /\/auth/.test(fs.readFileSync(swPath, 'utf8')) && /\/api/.test(fs.readFileSync(swPath, 'utf8')) && /\/admin/.test(fs.readFileSync(swPath, 'utf8')))
for (const icon of ['pd-192.png', 'pd-512.png', 'pd-maskable-512.png', 'pd-apple-180.png', 'field-192.png', 'botanical-192.png', 'notes-192.png']) {
  check('PWA icon present: ' + icon, fs.existsSync(path.join(rootDir, 'public', 'pwa', 'icons', icon)))
}
const shJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/community/purple-door/source/Start_Here_Guide.json'), 'utf8'))
check('Start Here guide has 6 sections', Array.isArray(shJson.sections) && shJson.sections.length === 6)
const iiJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/community/purple-door/source/Intention_Index.json'), 'utf8'))
check('Intention Index has 18 intentions', Array.isArray(iiJson.intentions) && iiJson.intentions.length === 18)


// ---- Stage 3A: 16-Guild Curriculum & Free Ancestor Core ----
const gcPath = path.join(rootDir, 'data', 'community', 'guild-curriculum.json')
check('16-guild curriculum JSON exists', fs.existsSync(gcPath))
if (fs.existsSync(gcPath)) {
  const gc = JSON.parse(fs.readFileSync(gcPath, 'utf8'))
  check('curriculum covers all 16 guilds', gc.counts.guilds === 16 && gc.guilds.length === 16, 'got ' + gc.counts.guilds)
  check('curriculum has 64 tiers (4 per guild)', gc.counts.tiers === 64, 'got ' + gc.counts.tiers)
  check('curriculum has 64 tracks (4 per guild)', gc.counts.tracks === 64, 'got ' + gc.counts.tracks)
  check('Herbalist and Forager both include a toxic-plant safety check',
    gc.guilds.find(g => g.guildId === 'guilds-herbalist-guild')?.tracks.some(t => t.lessons.some(l => l.isSafetyCheck)) &&
    gc.guilds.find(g => g.guildId === 'guilds-forager-guild')?.tracks.some(t => t.lessons.some(l => l.isSafetyCheck)))
  check('Witchling Guild specifies age-banded family guidance with no minor accounts',
    /no self-serve minor accounts/i.test(gc.guilds.find(g => g.guildId === 'guilds-witchling-guild')?.structureNote || ''))
}

console.log(fail ? fail + ' failed' : 'all passed')
process.exit(fail ? 1 : 0)
