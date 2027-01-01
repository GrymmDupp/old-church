// Import a Purple Door Database Keeper JSON batch into the community side of the app.
//
//   node scripts/import-purple-door-json.mjs [batch-dir] [--check-links] [--no-media]
//
// batch-dir defaults to data/community/purple-door/source (the committed copy of the last batch).
// To take a refreshed batch: copy the keeper's json/*.json into data/community/purple-door/source,
// run this script, review data/community/purple-door/IMPORT_REPORT.json and the git diff, commit.
//
// Reads : Codex_Entries.app_ready.json, Guilds.json, Zine_Issues.json, Events.json, Image_Map.json (optional)
//         data/community/resources/{resources,extra-photos}.json, data/community/guilds/guilds.json (for matching only)
// Writes: data/community/purple-door/{entries,guilds,zines,events}.json and IMPORT_REPORT.json
//         public/community/events/<date>-<n>.jpg  (event media that Drive serves publicly)
//         public/community/plates/<driveFileId>.jpg (only plates that Drive serves publicly, or that are
//           dropped as data/community/art-src/<driveFileId>.(jpg|png|webp))
//
// The import never edits resources.json, guilds.json or library.json, so re-running the older build
// scripts does not undo it. Overlay data is applied when the app reads those files (lib/community/*).
// Community-side only: nothing here touches wedding data.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const checkLinks = args.includes('--check-links')
const noMedia = args.includes('--no-media')
const srcDir = path.resolve(args.find(a => !a.startsWith('--')) ?? path.join(root, 'data/community/purple-door/source'))
const outDir = path.join(root, 'data/community/purple-door')
const platesDir = path.join(root, 'public/community/plates')
const eventsDir = path.join(root, 'public/community/events')
const artSrc = path.join(root, 'data/community/art-src')

const readJson = (dir, f, optional = false) => {
  const p = path.join(dir, f)
  if (!fs.existsSync(p)) { if (optional) return null; throw new Error('missing ' + p) }
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim()
const norm = s => clean(s).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const splitList = s => clean(s).split(/\s*[,;|]\s*/).map(x => x.trim()).filter(Boolean)
const https = u => { u = clean(u); if (!u) return null; return /^https?:\/\//i.test(u) ? u.replace(/^http:/, 'https:') : 'https://' + u.replace(/^\/+/, '') }
const driveIdOk = id => /^[\w-]{20,}$/.test(id ?? '')

const entriesIn = readJson(srcDir, 'Codex_Entries.app_ready.json')
const guildsIn = readJson(srcDir, 'Guilds.json')
const zinesIn = readJson(srcDir, 'Zine_Issues.json')
const eventsIn = readJson(srcDir, 'Events.json')
const imageMap = readJson(srcDir, 'Image_Map.json', true) ?? []

const resources = readJson(path.join(root, 'data/community/resources'), 'resources.json').entries
const extraPhotos = readJson(path.join(root, 'data/community/resources'), 'extra-photos.json', true) ?? {}
const guildInfo = readJson(path.join(root, 'data/community/guilds'), 'guilds.json').guilds

const report = { batchDir: path.relative(root, srcDir) || '.', counts: {}, unmatched: [], ambiguous: [], plates: { referenced: 0, local: 0, publicDrive: 0, fallbackUrl: 0, existingPhoto: 0, none: 0, notPublic: [] }, links: {}, notes: [] }

// ---------------------------------------------------------------- entries
const CATS = {
  Plant: ['plants', 'baneful'], Crystal: ['minerals'], Deity: ['deities'], 'Tree Calendar': ['trees'], Sabbat: ['wheel'],
  Zodiac: ['zodiac'], Tool: ['tools'], Term: ['terms'], Color: ['colors'], Emotion: ['emotions'], Mantra: ['mantras'],
}
// Guild expansion entries (1,519 batch) have no Data Base resource row; each guild type gets its own shelf.
const GUILD_SHELVES = {
  Astrology: ['astrology', 'Astrology Guild'], Divination: ['divination', 'Divination Guild'], Animal: ['animal', 'Animal Guild'],
  Musician: ['musician', 'Musicians Guild'], Artisan: ['artisan', 'Artisan Guild'], Forager: ['forager', 'Forager Guild'],
  Eco: ['eco', 'Eco Guild'], Ancestor: ['ancestor', 'Ancestor Guild'], Oracle: ['oracle', 'Oracle Guild'],
  Healer: ['healer', 'Healers Guild'], Warrior: ['warrior', 'Warrior Guild'], Witchling: ['witchling', 'Witchling Guild'],
  Elder: ['elder', 'Elder Guild'],
}
const guildEntries = []
// Natural resource shelf for each non-guild type, used for app-ready entries that have no Data Base row.
const SHELF_FOR_TYPE = {
  Plant: 'plants', Crystal: 'minerals', Deity: 'deities', 'Tree Calendar': 'trees', Sabbat: 'wheel',
  Zodiac: 'zodiac', Tool: 'tools', Term: 'terms', Color: 'colors', Emotion: 'emotions', Mantra: 'mantras',
}
const shelfEntries = []
const catsFor = e => e.type === 'Moon' ? [/^new/i.test(e.subtype) ? 'new-moons' : 'full-moons'] : CATS[e.type]
const isToxic = e => /\b(toxic|baneful)\b/i.test(String(e.tags ?? ''))   // tags only (subtype is blank on the newly tagged plants)
const TOXIC_WARNING = 'Toxic / baneful. Do not ingest. Lore and identification only; never ingest, burn or prepare.'
const DEITY_NOTICE = 'Learned, not taken. A name from a living tradition is here to be learned, not taken.'

function findResource(e) {
  const cats = catsFor(e)
  if (!cats) return { error: 'unknown type ' + e.type }
  for (const c of cats) { const r = resources.find(x => x.id === c + '-' + e.slug); if (r) return { r } }
  const m = resources.filter(x => cats.includes(x.category) && norm(x.title) === norm(e.name))
  if (m.length === 1) return { r: m[0] }
  // A baneful plant listed in both Plant Majick and Baneful Worts: start from the Plant Majick row; the baneful twin is added below.
  if (m.length > 1 && e.type === 'Plant') { const pl = m.find(x => x.category === 'plants'); if (pl && m.every(x => x.category === 'plants' || x.category === 'baneful')) return { r: pl } }
  if (m.length > 1) return { error: 'ambiguous', ids: m.map(x => x.id) }
  return { error: 'unmatched' }
}
const banefulTwin = r => {
  if (r.category !== 'plants') return null
  const slugPart = r.id.replace(/^plants-/, '')
  return resources.find(x => x.category === 'baneful' && (x.id === 'baneful-' + slugPart || norm(x.title) === norm(r.title))) ?? null
}

// local plate file for a Drive id: public/community/plates/<id>.* or data/community/art-src/<id>.*
const IMG_EXT = ['.webp', '.jpg', '.jpeg', '.png']
function localPlate(id) {
  for (const ext of IMG_EXT) if (fs.existsSync(path.join(platesDir, id + ext))) return '/community/plates/' + id + ext
  return null
}
function artSrcPlate(id) {
  for (const ext of IMG_EXT) { const p = path.join(artSrc, id + ext); if (fs.existsSync(p)) return p }
  return null
}
async function fetchImage(url) {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25000) })
    const type = res.headers.get('content-type') ?? ''
    if (!res.ok || !/^image\//.test(type)) return { ok: false, status: res.status, type }
    return { ok: true, status: res.status, type, buf: Buffer.from(await res.arrayBuffer()) }
  } catch (err) { return { ok: false, status: 0, type: String(err?.cause?.code ?? err) } }
}
const extFor = type => /png/.test(type) ? '.png' : /webp/.test(type) ? '.webp' : '.jpg'

async function resolvePlate(driveId) {
  // returns a local public path or null
  const have = localPlate(driveId); if (have) return { path: have, how: 'local' }
  const src = artSrcPlate(driveId)
  if (src) {
    fs.mkdirSync(platesDir, { recursive: true })
    const ext = path.extname(src).toLowerCase()
    fs.copyFileSync(src, path.join(platesDir, driveId + ext))
    return { path: '/community/plates/' + driveId + ext, how: 'art-src' }
  }
  if (noMedia) return { path: null, how: 'not-checked' }
  const got = await fetchImage('https://drive.google.com/thumbnail?id=' + driveId + '&sz=w1200')
  if (got.ok) {
    fs.mkdirSync(platesDir, { recursive: true })
    const ext = extFor(got.type)
    fs.writeFileSync(path.join(platesDir, driveId + ext), got.buf)
    return { path: '/community/plates/' + driveId + ext, how: 'drive-public' }
  }
  return { path: null, how: 'drive-not-public', status: got.status, type: got.type }
}

const entries = []
const ready = entriesIn.filter(e => String(e.app_ready ?? 'Y').toUpperCase() !== 'N')
report.counts.entriesInBatch = entriesIn.length
report.counts.entriesReady = ready.length
const plateJobs = []
for (const e of ready) {
  if (GUILD_SHELVES[e.type]) {
    const [category] = GUILD_SHELVES[e.type]
    const details = Object.fromEntries(String(e.details ?? '').split(/\s*\|\s*/).map(x => { const i = x.indexOf(':'); return i > 0 ? [x.slice(0, i).trim(), x.slice(i + 1).trim()] : ['', ''] }).filter(x => x[0]))
    const safety = clean(details['Safety'] ?? details['Safety note'] ?? details['Caution'] ?? '')
    const toxic = isToxic(e) || /do not (ingest|eat|consume)/i.test(safety + ' ' + clean(e.summary))
    const out = {
      id: e.id, type: e.type, name: clean(e.name), category, standalone: true,
      resourceIds: [e.id], codexIds: [],
      aliases: splitList(e.aliases), tags: splitList(e.tags),
      toxic,
      ...(toxic ? { warning: TOXIC_WARNING } : {}),
      deityNotice: !!clean(e.cultural_care_notice),
      ...(clean(e.cultural_care_notice) ? { culturalCareNotice: clean(e.cultural_care_notice) } : {}),
      summary: clean(e.summary),
      ...(clean(e.body) ? { body: String(e.body).trim() } : {}),
      subtype: clean(e.subtype),
      fields: [
        ['Element', e.element], ['Planet', e.planet], ['Chakra', e.chakra], ['Deity', e.deity], ['Sabbat', e.sabbat],
        ['Zodiac', e.zodiac], ['Color', e.color], ['Intentions', e.intentions],
      ].map(([label, v]) => ({ label, value: clean(v) })).filter(f => f.value),
      details: clean(e.details),
      crossLinks: splitList(e.cross_links),
      ...(https(e.source_url) ? { sourceUrl: https(e.source_url) } : {}),
      sourceTab: clean(e.source_tab),
    }
    guildEntries.push(out)
    entries.push(out)
    continue
  }
  const m = findResource(e)
  if (!m.r && m.error === 'unmatched' && SHELF_FOR_TYPE[e.type]) {
    // App-ready entries with no Data Base row (e.g. the 2026-12-25 daily expansion) are kept as standalone
    // entries on their natural shelf instead of being dropped, with their own text, details and image.
    const category = SHELF_FOR_TYPE[e.type]
    const toxic = isToxic(e)
    const out = {
      id: e.id, type: e.type, name: clean(e.name), category, standalone: true,
      resourceIds: [e.id], codexIds: [],
      aliases: splitList(e.aliases), tags: splitList(e.tags),
      toxic,
      ...(toxic ? { warning: TOXIC_WARNING } : {}),
      deityNotice: e.type === 'Deity' || !!clean(e.cultural_care_notice),
      ...(clean(e.cultural_care_notice) ? { culturalCareNotice: clean(e.cultural_care_notice) } : {}),
      summary: clean(e.summary),
      ...(clean(e.body) ? { body: String(e.body).trim() } : {}),
      subtype: clean(e.subtype),
      fields: [
        ['Element', e.element], ['Planet', e.planet], ['Chakra', e.chakra], ['Deity', e.deity], ['Sabbat', e.sabbat],
        ['Zodiac', e.zodiac], ['Color', e.color], ['Intentions', e.intentions],
      ].map(([label, v]) => ({ label, value: clean(v) })).filter(f => f.value),
      details: clean(e.details),
      crossLinks: splitList(e.cross_links),
      ...(https(e.source_url) ? { sourceUrl: https(e.source_url) } : {}),
      sourceTab: clean(e.source_tab),
    }
    if (e.type === 'Deity') out.culture = splitList(e.tags).filter(t => !/^(care-note: learned|not taken)$/i.test(t)).join(', ')
    const fid = clean(e.image_file_id)
    if (fid && driveIdOk(fid)) { out.plateDriveId = fid; report.plates.referenced++; plateJobs.push(out) }
    else if (fid) report.notes.push(e.id + ': image_file_id is not a Drive id: ' + fid)
    const url = clean(e.image_url)
    if (url && /^https:\/\//.test(url)) out.imageUrl = url
    shelfEntries.push(out)
    entries.push(out)
    continue
  }
  if (!m.r) { (m.error === 'ambiguous' ? report.ambiguous : report.unmatched).push({ id: e.id, type: e.type, name: e.name, ...(m.ids ? { candidates: m.ids } : {}), reason: m.error }); continue }
  const r = m.r
  const resourceIds = [r.id]
  if (isToxic(e)) { const b = banefulTwin(r); if (b) resourceIds.push(b.id) }
  const codexIds = [...new Set(resourceIds.flatMap(id => { const x = resources.find(y => y.id === id); return [id, x?.codexId].filter(Boolean) }))]
  const out = {
    id: e.id, type: e.type, name: clean(e.name), resourceIds, codexIds,
    aliases: splitList(e.aliases), tags: splitList(e.tags),
    toxic: isToxic(e),
    ...(isToxic(e) ? { warning: TOXIC_WARNING } : {}),
    deityNotice: e.type === 'Deity' || !!clean(e.cultural_care_notice),
    ...(clean(e.cultural_care_notice) ? { culturalCareNotice: clean(e.cultural_care_notice) } : {}),
    summary: clean(e.summary),
    ...((e.type === 'Crystal' || e.type === 'Deity') && clean(e.body) ? { body: clean(e.body) } : {}),
    sourceTab: clean(e.source_tab),
  }
  if (e.type === 'Deity') out.culture = splitList(e.tags).filter(t => !/^(care-note: learned|not taken)$/i.test(t)).join(', ')
  // plate: image_file_id first, then image_url, then whatever photo the resources import already has
  const fid = clean(e.image_file_id)
  if (fid && driveIdOk(fid)) { out.plateDriveId = fid; report.plates.referenced++ }
  else if (fid) report.notes.push(e.id + ': image_file_id is not a Drive id: ' + fid)
  const url = clean(e.image_url)
  if (url && /^https:\/\//.test(url)) out.imageUrl = url
  entries.push(out)
  if (out.plateDriveId) plateJobs.push(out)
}
// resolve plates (small concurrency)
{
  let i = 0
  const worker = async () => {
    while (i < plateJobs.length) {
      const o = plateJobs[i++]
      const res = await resolvePlate(o.plateDriveId)
      if (res.path) { o.plate = res.path; if (res.how === 'drive-public') report.plates.publicDrive++; else report.plates.local++ }
      else report.plates.notPublic.push({ id: o.id, driveFileId: o.plateDriveId, reason: res.how, ...(res.status !== undefined ? { httpStatus: res.status, contentType: res.type } : {}) })
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}
for (const o of entries) {
  if (o.plate) continue
  const r = resources.find(x => x.id === o.resourceIds[0])
  if (o.plateDriveId || o.imageUrl) {
    if (o.imageUrl) report.plates.fallbackUrl++
    else if (r?.photo || extraPhotos[r?.id] || r?.plate) report.plates.existingPhoto++
    else report.plates.none++
  }
}
report.plates.notPublic.sort((a, b) => a.id.localeCompare(b.id))
entries.sort((a, b) => a.id.localeCompare(b.id))
report.counts.entriesMatched = entries.length
report.counts.guildExpansionEntries = guildEntries.length
report.counts.standaloneShelfEntries = shelfEntries.length
report.counts.guildShelves = Object.fromEntries(Object.values(GUILD_SHELVES).map(([c]) => [c, guildEntries.filter(e => e.category === c).length]))
report.counts.toxic = entries.filter(e => e.toxic).length
report.counts.toxicResourcePages = entries.filter(e => e.toxic).reduce((n, e) => n + e.resourceIds.length, 0)
report.counts.deities = entries.filter(e => e.deityNotice).length
report.counts.byType = entries.reduce((m, e) => (m[e.type] = (m[e.type] ?? 0) + 1, m), {})
// plates in Image_Map / resources that belong to entries not in this app-ready batch
const batchIds = new Set(ready.map(e => clean(e.image_file_id)).filter(Boolean))
report.plates.mappedButNotInBatch = imageMap.filter(x => x.category === 'Codex plate' && !batchIds.has(x.drive_id)).map(x => ({ file: x.file_name, matched: x.matched_entry_slug }))

// ---------------------------------------------------------------- guilds
const guilds = []
for (const g of guildsIn) {
  const id = clean(g.id).replace(/^guild--/, 'guilds-')
  const cur = guildInfo.find(x => x.id === id)
  if (!cur) { report.unmatched.push({ id: g.id, type: 'Guild', name: g.name, reason: 'no guild with id ' + id }); continue }
  // Drop the parenthetical "(One of the first three guilds established)." (already shown as the guild note),
  // and keep the Elder Guild member count / leaders out of the public description (existing owner decision).
  let desc = clean(g.description).replace(/\s*\(one of the first three guilds established\)\.?/i, '')
  let descNote
  if (/\b\d+ members\b|led by/i.test(desc) && cur.description) { descNote = 'Batch description names a member count or leaders; the app keeps the Codex wording.'; desc = cur.description }
  const links = [
    { label: 'Guild web page', href: https(g.web_page) },
    { label: 'Guild blog', href: https(g.blog) },
    { label: 'Facebook group', href: https(g.facebook_group) },
  ].filter(l => l.href)
  const sigil = clean(g.sigil_file_id)
  // sigil_file_id may list local export file names ("Alchemist_Sigil_Icon.png | ... | Alchemist_Banner.png").
  const sigilNames = sigil.split(/\s*\|\s*/).map(s => s.trim()).filter(Boolean)
  // Web-optimized art converted from the keeper's PNG exports into public/community/guilds/.
  const icon = fs.existsSync(path.join(root, 'public/community/guilds', id + '.webp')) ? '/community/guilds/' + id + '.webp' : null
  const banner = fs.existsSync(path.join(root, 'public/community/guilds', id + '-banner.webp')) ? '/community/guilds/' + id + '-banner.webp' : null
  // 2026 description: split off the "Weekly Wheel:" part so the page can show it on its own line.
  const wm = desc.match(/^(.*?)\s*Weekly Wheel:\s*(.+)$/s)
  guilds.push({ id, name: clean(g.name), description: desc, ...(wm ? { about: wm[1].trim(), weeklyWheel: wm[2].trim() } : { about: desc }),
    ...(descNote ? { descriptionNote: descNote } : {}), links, ...(sigil && driveIdOk(sigil) ? { sigilDriveId: sigil } : {}),
    ...(sigilNames.length && !driveIdOk(sigil) ? { sigilFiles: sigilNames } : {}), icon, banner })
}
guilds.sort((a, b) => a.id.localeCompare(b.id))
report.counts.guilds = guilds.length
report.counts.guildLinks = guilds.reduce((n, g) => n + g.links.length, 0)

// ---------------------------------------------------------------- zines
async function linkStatus(url) {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(25000) })
    const text = res.headers.get('content-type')?.includes('text/html') ? await res.text() : ''
    const title = text.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''
    const signIn = /<title>\s*Sign in/.test(text) || res.status === 401 || res.status === 403
    return { status: res.status, public: res.ok && !signIn, title: title.replace(/\s+/g, ' ').trim() }
  } catch (err) { return { status: 0, public: false, title: String(err) } }
}
const zines = []
for (const z of zinesIn) {
  if (String(z.app_ready).toUpperCase() !== 'Y') { report.notes.push('zine skipped (app_ready=' + z.app_ready + '): ' + z.id); continue }
  const files = String(z.files ?? '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^(.+?):\s*(https?:\/\/\S+)$/)
    return m ? { kind: m[1].trim(), href: m[2] } : { kind: 'file', href: l }
  }).filter(f => /^https:\/\/(drive|docs)\.google\.com\//.test(f.href))
  // Prefer the primary file first.
  const primary = clean(z.primary_file_id)
  files.sort((a, b) => Number(b.href.includes(primary)) - Number(a.href.includes(primary)))
  if (checkLinks) for (const f of files) { const s = await linkStatus(f.href); f.public = s.public; f.httpStatus = s.status }
  const month = clean(z.issue_month)
  // Public files first so the reader lands on a copy that opens without signing in.
  files.sort((a, b) => Number(b.public === true) - Number(a.public === true))
  const shared = z.public_shared === undefined ? undefined : String(z.public_shared).toUpperCase() === 'Y'
  if (checkLinks && shared !== undefined && shared !== files.some(f => f.public)) report.notes.push('zine ' + z.id + ': public_shared=' + z.public_shared + ' but link check found ' + (files.some(f => f.public) ? 'a public file' : 'no public file'))
  zines.push({ id: z.id, title: clean(z.title), edition: clean(z.edition), issueMonth: month, files, ...(shared !== undefined ? { publicShared: shared } : {}), ...(clean(z.notes) ? { note: clean(z.notes) } : {}) })
}
if (!checkLinks) {
  // Keep the public/httpStatus results of the last --check-links run instead of dropping them.
  const prev = readJson(outDir, 'zines.json', true)
  const prevFiles = new Map((prev?.issues ?? []).flatMap(z => z.files.map(f => [f.href, f])))
  for (const z of zines) for (const f of z.files) { const p = prevFiles.get(f.href); if (p && p.public !== undefined) { f.public = p.public; f.httpStatus = p.httpStatus } }
  for (const z of zines) z.files.sort((a, b) => Number(b.public === true) - Number(a.public === true))
}
zines.sort((a, b) => b.issueMonth.localeCompare(a.issueMonth))
report.counts.zines = zines.length
report.counts.zineFiles = zines.reduce((n, z) => n + z.files.length, 0)
if (checkLinks) report.links.zineFilesNotPublic = zines.flatMap(z => z.files.filter(f => !f.public).map(f => z.id + ' ' + f.href))

// ---------------------------------------------------------------- events
const events = []
for (const ev of eventsIn) {
  if (String(ev.app_ready).toUpperCase() !== 'Y') continue
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ev.date)) { report.notes.push('event without ISO date skipped: ' + ev.id); continue }
  const ids = splitList(ev.image_file_ids).filter(driveIdOk)
  const images = []
  let n = 0
  for (const id of ids) {
    n++
    const base = ev.date + '-' + n
    const existing = IMG_EXT.map(ext => base + ext).find(f => fs.existsSync(path.join(eventsDir, f)))
    if (existing && noMedia) { images.push({ driveFileId: id, src: '/community/events/' + existing }); continue }
    if (noMedia) { images.push({ driveFileId: id, src: null }); continue }
    const got = await fetchImage('https://drive.google.com/thumbnail?id=' + id + '&sz=w1200')
    if (got.ok) {
      fs.mkdirSync(eventsDir, { recursive: true })
      const f = base + extFor(got.type)
      fs.writeFileSync(path.join(eventsDir, f), got.buf)
      images.push({ driveFileId: id, src: '/community/events/' + f })
    } else {
      images.push({ driveFileId: id, src: existing ? '/community/events/' + existing : null, ...(!existing ? { unavailable: true } : {}) })
    }
  }
  const sabbat = /^event--sabbat-/.test(ev.id)
  const notes = clean(ev.notes)
  // Astronomical moment, only when the keeper recorded one (USNO, Detroit time) in notes.
  // Prefer Events.time ("21:42 EST", Detroit time); fall back to the moment recorded in notes.
  const tRaw = clean(ev.time)
  const tm = tRaw.match(/^(\d{1,2}:\d\d)\s*(E[SD]T)$/)
  const astro = sabbat && tm ? ev.date + ' ' + tm[1] + ' ' + tm[2] : (notes.match(/(\d{4}-\d{2}-\d{2} \d{1,2}:\d\d E[SD]T)/)?.[1] ?? null)
  const basis = notes.match(/2027 date set in cleanup:\s*([^.]+(?:\.[^\s][^.]*)*?)\.\s*(?:Prior note|$)/)?.[1] ?? null
  const folders = String(ev.media_pack_folder_links ?? '').split('\n').map(s => s.trim()).filter(u => /^https:\/\/drive\.google\.com\//.test(u))
  events.push({
    id: ev.id, date: ev.date, title: clean(ev.title), time: clean(ev.time), occasion: clean(ev.sabbat_or_occasion),
    location: clean(ev.location), description: clean(ev.description), images, mediaFolders: folders,
    kind: sabbat ? 'sabbat' : 'gathering',
    ...(sabbat ? { time: tm ? tRaw : null, astroTime: astro, dateBasis: basis, sourceNote: notes } : {}),
  })
}
events.sort((a, b) => a.date.localeCompare(b.date))
report.counts.events = events.length
report.counts.sabbats2027 = events.filter(e => e.kind === 'sabbat' && e.date.startsWith('2027-')).length
report.counts.sabbatsWithAstroTime = events.filter(e => e.kind === 'sabbat' && e.astroTime).length
report.counts.bodies = entries.filter(e => e.body).length
report.counts.culturalCareNoticeField = entries.filter(e => e.culturalCareNotice).length
report.counts.culturalCareNoticesGuildShelves = guildEntries.filter(e => e.culturalCareNotice).length
report.counts.guildsAppReady = guildsIn.filter(g => String(g.app_ready).toUpperCase() === 'Y').length
report.counts.guildIcons = guilds.filter(g => g.icon).length
report.counts.guildBanners = guilds.filter(g => g.banner).length
report.counts.guildsWithWeeklyWheel = guilds.filter(g => g.weeklyWheel).length
report.counts.zinesPublicShared = zines.filter(z => z.publicShared).length
report.counts.eventImages = events.reduce((n, e) => n + e.images.length, 0)
report.counts.eventImagesShown = events.reduce((n, e) => n + e.images.filter(i => i.src).length, 0)

// Verified replacement tool images (tool-images.json): keep them on the matching batch entries after a re-import.
{
  const toolImagesPath = path.join(root, 'data/community/resources/tool-images.json')
  const toolImages = fs.existsSync(toolImagesPath) ? JSON.parse(fs.readFileSync(toolImagesPath, 'utf8')) : {}
  for (const o of entries) for (const rid of o.resourceIds ?? []) {
    const t = toolImages[rid]
    if (!t) continue
    if (t.plate) { o.plate = t.plate; delete o.imageUrl }
    else if (t.photo) o.imageUrl = t.photo
  }
}
// Earlier corrections that a refreshed keeper batch must not undo (2026-12-19 audit).
{
  // 1. User-facing "Codex" reads "Compendium". Historical manuscript names (Dresden Codex, Codex Borgia, ...)
  //    and Book of Shadows stay as written; ids, routes and sourceTab are not touched.
  const HISTORICAL = /\b(Dresden|Borgia|Madrid|Paris|Grolier|Florentine|Mendoza|Borbonicus|Fejervary[- ]Mayer|Vindobonensis|Zouche[- ]Nuttall|Laud|Cospi|Vaticanus|Telleriano[- ]Remensis|Rios|Boturini|Magliabechiano|Selden|Bodley|Colombino|Nuttall|Azcatitlan|Xolotl|Mexicanus)(\s+Codex|\s+codex)|Codex\s+(Borgia|Dresden|Madrid|Paris|Grolier|Fejervary|Mendoza|Borbonicus|Vindobonensis|Laud|Cospi|Vaticanus|Rios|Boturini|Magliabechiano|Selden|Bodley|Colombino|Nuttall|Azcatitlan|Xolotl|Mexicanus)\b/
  const fixLabel = s => typeof s === 'string'
    ? s.replace(/\bCodex\b/g, (m, off, str) => {
        const around = str.slice(Math.max(0, off - 24), off + 30)
        return HISTORICAL.test(around) ? m : 'Compendium'
      })
    : s
  const TEXT_KEYS = ['name', 'summary', 'body', 'details', 'culturalCareNotice', 'warning', 'culture', 'subtype']
  let relabeled = 0
  for (const o of entries) {
    for (const k of TEXT_KEYS) if (typeof o[k] === 'string') { const v = fixLabel(o[k]); if (v !== o[k]) { o[k] = v; relabeled++ } }
    if (Array.isArray(o.fields)) for (const f of o.fields) { const v = fixLabel(f.value); if (v !== f.value) { f.value = v; relabeled++ } }
    if (Array.isArray(o.aliases)) o.aliases = o.aliases.map(fixLabel)
  }
  report.counts.codexLabelsRestoredToCompendium = relabeled

  // 2. Boline is the display spelling (id tool--bolline / tools-bolline unchanged); Bolline stays an alias.
  for (const o of entries) if (o.id === 'tool--bolline' || (o.resourceIds ?? []).includes('tools-bolline')) {
    if (/^bolline$/i.test(o.name)) o.name = 'Boline'
    if (o.name === 'Boline' && !(o.aliases ?? []).some(a => /^bolline$/i.test(a))) o.aliases = [...(o.aliases ?? []), 'Bolline']
  }

  // 3. Photos removed in the 2026-12-19 photo audit stay removed, even if a batch brings the URL back.
  const removedPath = path.join(root, 'data/community/resources/removed-photos.json')
  const removed = fs.existsSync(removedPath) ? JSON.parse(fs.readFileSync(removedPath, 'utf8')) : []
  const fileOf = u => { try { return decodeURIComponent(String(u)).split('?')[0].split('/').pop().replace(/^\d+px-/, '').toLowerCase() } catch { return String(u).toLowerCase() } }
  const removedFor = new Map()
  for (const x of removed) { if (!removedFor.has(x.key)) removedFor.set(x.key, new Set()); removedFor.get(x.key).add(fileOf(x.removedUrl)) }
  const stripped = []
  for (const o of entries) {
    if (!o.imageUrl) continue
    const keys = [...(o.resourceIds ?? []), ...(o.codexIds ?? [])]
    if (keys.some(k => removedFor.get(k)?.has(fileOf(o.imageUrl)))) { stripped.push(o.id); delete o.imageUrl }
  }
  report.counts.removedPhotosKeptOut = stripped
}
// ---------------------------------------------------------------- write
fs.mkdirSync(outDir, { recursive: true })
const write = (f, d) => fs.writeFileSync(path.join(outDir, f), JSON.stringify(d, null, 1) + '\n')
const source = 'Purple Door Database Keeper JSON batch (Codex_Entries.app_ready, Guilds, Zine_Issues, Events)'
write('entries.json', { source, entries })
write('guilds.json', { source, guilds })
write('zines.json', { source, issues: zines })
write('events.json', { source, events })
write('IMPORT_REPORT.json', report)
console.log(JSON.stringify(report.counts, null, 1))
console.log('plates', JSON.stringify({ ...report.plates, notPublic: report.plates.notPublic.length }))
if (report.unmatched.length || report.ambiguous.length) console.log('unmatched', JSON.stringify(report.unmatched), 'ambiguous', JSON.stringify(report.ambiguous))
if (report.links.zineFilesNotPublic) console.log('zine files not public:', report.links.zineFilesNotPublic.length, 'of', report.counts.zineFiles)
