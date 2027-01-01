// Build data/community/resources/*.json from the Purple Door Data Base export (Google Sheet
// 1BwUMV1gU4CvqpA9AyiwDM5MuxMERFHsDS08sKmbfCbE) plus the "Word Mantras" and "Worts A-Z" sheets.
//
// Input : data/community/drive/raw/*.csv  (tab exports; formulas kept so IMAGE()/HYPERLINK() targets survive)
// Output: data/community/resources/resources.json, plates.json, conflicts.json
//
// Refresh: re-export the tabs into data/community/drive/raw (the agent does this with the Google Sheets
// connector, read-only), then run  node scripts/build-resources.mjs  and review the diff.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const raw = path.join(root, 'data', 'community', 'drive', 'raw')
const out = path.join(root, 'data', 'community', 'resources')
const codex = JSON.parse(fs.readFileSync(path.join(root, 'data', 'community', 'codex', 'codex.json'), 'utf8')).entries

function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false
  text = text.replace(/^\uFEFF/, '')
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c
    } else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row) }
  return rows
}
const read = f => parseCsv(fs.readFileSync(path.join(raw, f), 'utf8'))
const clean = s => (s ?? '').replace(/\s+/g, ' ').trim()
const norm = s => clean(s).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
const slug = s => clean(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70) || 'entry'
const imageUrl = c => (c ?? '').match(/=IMAGE\("([^"]+)"/)?.[1] ?? undefined
const plateId = c => (c ?? '').match(/drive\.google\.com\/file\/d\/([\w-]+)/)?.[1] ?? undefined
const urlIn = s => (s ?? '').match(/https?:\/\/\S+/)?.[0]?.replace(/[.,;)]+$/, '')
const table = (rows, firstHeader) => {
  const i = rows.findIndex(r => clean(r[0]).toLowerCase() === firstHeader.toLowerCase())
  if (i < 0) throw new Error('header not found: ' + firstHeader)
  return { header: rows[i].map(clean), body: rows.slice(i + 1).filter(r => r.some(c => clean(c))) }
}

const CATEGORIES = [
  { id: 'plants', name: 'Plant Majick', group: 'green', tab: 'Plant Majick', codex: 'plants' },
  { id: 'baneful', name: 'Baneful Worts', group: 'green', tab: 'Baneful Worts', codex: 'baneful' },
  { id: 'worts', name: 'Worts A-Z', group: 'green', tab: 'Worts A-Z (separate sheet)', codex: null },
  { id: 'trees', name: 'Druid Tree Calendar', group: 'green', tab: 'Druid Tree Calendar', codex: 'trees' },
  { id: 'minerals', name: 'Majickal Minerals', group: 'work', tab: 'Majickal Minerals', codex: 'minerals' },
  { id: 'colors', name: 'Color Majick', group: 'work', tab: 'Color Majick', codex: 'colors' },
  { id: 'tools', name: 'Common Tools', group: 'work', tab: 'Common Tools', codex: 'tools' },
  { id: 'terms', name: 'Common Terms', group: 'work', tab: 'Common Terms', codex: 'terms' },
  { id: 'emotions', name: 'Positive Emotions', group: 'work', tab: 'Positive Emotions', codex: 'emotions' },
  { id: 'mantras', name: 'Word Mantras', group: 'work', tab: 'Word Mantra + Word Mantras sheet', codex: 'mantras' },
  { id: 'intentions', name: 'Majickal Intention', group: 'work', tab: 'Majickal Intention + Intention Links', codex: 'intentions' },
  { id: 'traditions-paths', name: 'Traditions & Paths', group: 'work', tab: 'Traditions & Paths', codex: null },
  { id: 'deities', name: 'Deities', group: 'sacred', tab: 'Deities', codex: 'deities' },
  { id: 'wheel', name: 'Wheel of The Year', group: 'sacred', tab: 'Wheel of The Year', codex: 'wheel' },
  { id: 'full-moons', name: '2025 Full Moon', group: 'sacred', tab: '2025 Full Moon', codex: 'full-moons' },
  { id: 'new-moons', name: '2025 New Moon', group: 'sacred', tab: '2025 New Moon', codex: 'new-moons' },
  { id: 'zodiac', name: 'Zodiac', group: 'sacred', tab: 'Zodiac', codex: 'zodiac' },
  { id: 'peace', name: 'Pause For Peace', group: 'year', tab: 'Pause For Peace', codex: 'peace' },
]

const entries = []
const used = new Set()
function add(category, title, summary, fields, extra = {}) {
  title = clean(title)
  if (!title) return null
  let id = category + '-' + slug(title); let n = 2
  while (used.has(id)) id = category + '-' + slug(title) + '-' + n++
  used.add(id)
  const e = { id, category, title, summary: clean(summary), fields: fields.filter(f => clean(f.value)).map(f => ({ label: f.label, value: clean(f.value) })), ...extra }
  entries.push(e)
  return e
}
const photoExtra = (cell, src) => {
  const photo = imageUrl(cell)
  return { ...(photo ? { photo } : {}), ...(urlIn(src) ? { sourceUrl: urlIn(src) } : {}) }
}

// ---- plants (the "Your notes" column is the reader's own blank space and is not imported)
{
  const t = table(read('plant-majick.csv'), 'Photograph')
  for (const r of t.body) {
    const name = clean(r[1]); if (!name) continue
    const notes = clean(r[6]).replace(/\s*Public page:\s*\S+/i, '')
    add('plants', name, r[5], [
      { label: 'Public name', value: clean(r[2]) !== name ? r[2] : '' }, { label: 'Element', value: r[3] },
      { label: 'Associations', value: r[4] }, { label: 'Folklore', value: r[5] }, { label: 'Notes', value: notes },
    ], { ...photoExtra(r[0], r[6]), ...(plateId(r[8]) ? { plateDriveId: plateId(r[8]) } : {}) })
  }
}
// ---- baneful worts (columns after the 7th hold a reminder block, not data)
{
  const rows = read('baneful-worts.csv')
  const reminder = rows.map(r => r.slice(7).map(clean).filter(Boolean).join(' ')).filter(Boolean)
  for (const r of rows.slice(1)) {
    if (!clean(r[0])) continue
    add('baneful', r[0], r[2], [
      { label: 'Magical associations', value: r[1] }, { label: 'Health risks', value: r[2] }, { label: 'Element', value: r[3] },
      { label: 'Scientific name', value: r[4] }, { label: 'Gardening', value: r[5] }, { label: 'Notes', value: r[6] },
    ], { warning: 'Toxic. Lore and identification only. Never ingest, burn or prepare.' })
  }
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, 'baneful-reminders.json'), JSON.stringify(reminder))
}
// ---- trees
{
  const t = table(read('druid-tree-calendar.csv'), 'Photograph')
  for (const r of t.body) add('trees', r[1], r[3], [
    { label: 'Dates', value: r[2] }, { label: 'Traits', value: r[3] }, { label: 'About', value: r[4] },
  ], photoExtra(r[0], r[5]))
}
// ---- minerals (first column is a photograph OR a link to an original plate)
{
  const t = table(read('majickal-minerals.csv'), 'Photograph')
  for (const r of t.body) {
    const name = clean(r[1]); if (!name) continue
    add('minerals', name, r[2], [
      { label: 'Properties', value: r[2] }, { label: 'About the stone', value: /^No public summary/i.test(clean(r[3])) ? '' : r[3] },
    ], { ...photoExtra(r[0], r[4]), ...(plateId(r[0]) ? { plateDriveId: plateId(r[0]) } : {}) })
  }
}
// ---- deities
{
  const t = table(read('deities.csv'), 'Photograph')
  for (const r of t.body) add('deities', r[1], r[3] || r[4], [
    { label: 'Culture', value: r[2] }, { label: 'Title', value: r[3] }, { label: 'Domain', value: r[4] }, { label: 'Summary', value: r[5] },
    { label: 'Note', value: 'A name from a living tradition is here to be learned, not taken.' },
  ], photoExtra(r[0], r[6]))
}
// ---- colors
{
  const t = table(read('color-majick.csv'), 'Color')
  for (const r of t.body) add('colors', r[0], [r[1], r[2], r[3]].filter(Boolean).join(', '), [{ label: 'Majick', value: [r[1], r[2], r[3]].filter(Boolean).join(', ') }])
}
// ---- tools / terms / emotions
{
  for (const r of table(read('common-tools.csv'), 'Tool Name').body) add('tools', r[0], r[1], [
    { label: 'Purpose', value: r[1] }, { label: 'Element', value: r[2] }, { label: 'Notes', value: r[3] }])
  for (const r of table(read('common-terms.csv'), 'Words').body) add('terms', r[0], r[1], [{ label: 'Definition', value: r[1] }])
  for (const r of table(read('positive-emotions.csv'), 'Emotion').body) add('emotions', r[0], r[1], [{ label: 'Attributes', value: r[1] }])
}
// ---- sacred calendar
{
  for (const r of table(read('wheel-of-the-year.csv'), 'Date').body) add('wheel', r[1], r[4], [
    { label: 'Date (2025 reference)', value: r[0] }, { label: 'Corresponding deity', value: r[2] }, { label: 'Season', value: r[3] },
    { label: 'Meaning', value: r[4] }, { label: 'Symbol', value: r[5] }, { label: 'Correspondences', value: r[6] }, { label: 'Historical origins', value: r[7] }])
  for (const [file, cat, head] of [['2025-full-moon.csv', 'full-moons', 'Full Moon Name'], ['2025-new-moon.csv', 'new-moons', 'New Moon Name']]) {
    const t = table(read(file), 'Date')
    for (const r of t.body) add(cat, r[1], r[2], [{ label: 'Date (2025)', value: r[0] }, { label: 'Description', value: r[2] }, { label: 'Magical working', value: r[3] }])
  }
  for (const r of table(read('zodiac.csv'), 'Zodiac').body) add('zodiac', r[0], r[6], [
    { label: 'Dates', value: r[1] }, { label: 'Ruling planet', value: r[2] }, { label: 'Ruling element', value: r[3] },
    { label: 'Ruling plant', value: r[4] }, { label: 'Birthstone', value: r[5] }, { label: 'Traits', value: r[6] }])
  for (const r of table(read('pause-for-peace.csv'), 'Date').body) add('peace', r[1], r[2], [{ label: 'Date (2025)', value: r[0] }, { label: 'Principle', value: r[2] }])
}
// ---- mantras: Word Mantra tab + the separate "Word Mantras" sheet, grouped by word
const mantraSets = { tab: new Map(), sheet: new Map() }
for (const [file, key] of [['word-mantra.csv', 'tab'], ['word-mantras-sheet.csv', 'sheet']]) {
  for (const r of table(read(file), 'Word').body) {
    const w = clean(r[0]); const q = clean(r[1]); if (!w || !q) continue
    const m = mantraSets[key]; if (!m.has(w.toLowerCase())) m.set(w.toLowerCase(), { word: w, quotes: [] })
    m.get(w.toLowerCase()).quotes.push(q)
  }
}
const mantraWords = new Map()
for (const key of ['tab', 'sheet']) for (const [k, v] of mantraSets[key]) {
  const cur = mantraWords.get(k) ?? { word: v.word, quotes: [], from: new Set() }
  for (const q of v.quotes) if (!cur.quotes.some(x => norm(x) === norm(q))) cur.quotes.push(q)
  cur.from.add(key); mantraWords.set(k, cur)
}
for (const v of [...mantraWords.values()].sort((a, b) => a.word.localeCompare(b.word)))
  add('mantras', v.word, v.quotes[0], v.quotes.map((q, i) => ({ label: v.quotes.length > 1 ? 'Quote ' + (i + 1) : 'Quote', value: q })), { quotes: v.quotes })
// ---- intentions + links
const linkRows = table(read('intention-links.csv'), 'Intention').body
const intentionList = (() => { const rows = read('majickal-intention.csv'); const i = rows.findIndex(r => clean(r[0]) === 'Intention' && !clean(r[1])); return rows.slice(i + 1).map(r => clean(r[0])).filter(Boolean) })()
const CAT_MAP = { Plants: 'plants', Crystals: 'minerals', Terms: 'terms', Moons: null, Deities: 'deities', 'Baneful Worts': 'baneful', Tools: 'tools', Colors: 'colors', Trees: 'trees', Emotions: 'emotions', 'Wheel of the Year': 'wheel', Zodiac: 'zodiac' }
const byCatNorm = new Map(); for (const e of entries) byCatNorm.set(e.category + '|' + norm(e.title), e.id)
const moonIds = new Map(); for (const e of entries) if (e.category.endsWith('moons')) moonIds.set(norm(e.title), e.id)
const links = new Map()
for (const r of linkRows) {
  const k = clean(r[0]).toLowerCase(); if (!k) continue
  const cat = clean(r[1]); const name = clean(r[2])
  const target = cat === 'Moons' ? moonIds.get(norm(name)) : (CAT_MAP[cat] ? byCatNorm.get(CAT_MAP[cat] + '|' + norm(name)) : undefined)
  if (!links.has(k)) links.set(k, [])
  links.get(k).push({ category: cat, name, why: clean(r[3]), ...(target ? { resourceId: target } : {}) })
}
for (const name of intentionList) {
  const l = links.get(name.toLowerCase()) ?? []
  add('intentions', name, l.length ? l.length + ' places in the workbook name this intention' : 'Nothing in the workbook matches this intention yet.', [], { links: l })
}
// ---- worts lore (Worts A-Z): tabs with content -> entries; also attached to the matching plant
const wortDir = path.join(raw, 'worts')
const wortNames = new Map()
const wortList = fs.existsSync(path.join(wortDir, 'WORT_LIST.csv')) ? read('worts/WORT_LIST.csv').map(r => clean(r[0])).filter(Boolean) : []
const wortEmpty = []
for (const f of fs.readdirSync(wortDir).filter(f => f !== 'WORT_LIST.csv').sort()) {
  const rows = read('worts/' + f).filter(r => r.some(c => clean(c)))
  const tabLabel = f.replace(/\.csv$/, '').replace(/_/g, ' ')
  if (rows.length < 2) { wortEmpty.push(tabLabel); continue }
  const head = rows[0].map(clean)
  const plantName = clean(rows[1][0]) || clean(head[0])
  const col = k => head.findIndex(h => new RegExp(k, 'i').test(h))
  const ia = col('attribute'), im = col('mantra'), ir = col('recipe|spell'), il = col('lore')
  const items = rows.slice(1).map(r => ({ attribute: clean(r[ia]), mantra: clean(r[im]).replace(/^"|"$/g, ''), recipe: ir >= 0 ? clean(r[ir]) : '', lore: clean(r[il]) })).filter(x => x.attribute || x.mantra)
  const title = plantName || head[0]
  wortNames.set(norm(title), items)
  const pid = byCatNorm.get('plants|' + norm(title))
  const plant = pid ? entries.find(e => e.id === pid) : null
  const e = add('worts', title, items[0]?.lore ?? '', [], { worts: items, ...(pid ? { plantId: pid } : {}) })
  if (plant && e) plant.wortsId = e.id
}

// ---- Codex cross-links + conflicts
const codexByCol = new Map()
for (const c of codex) { if (!codexByCol.has(c.collection)) codexByCol.set(c.collection, new Map()); codexByCol.get(c.collection).set(norm(c.title), c.id) }
const conflicts = []
for (const cat of CATEGORIES) {
  if (!cat.codex) continue
  const mine = entries.filter(e => e.category === cat.id)
  const theirs = codex.filter(c => c.collection === cat.codex)
  const map = codexByCol.get(cat.codex) ?? new Map()
  for (const e of mine) { const id = map.get(norm(e.title)); if (id) e.codexId = id }
  const mineSet = new Set(mine.map(e => norm(e.title)))
  const onlyDrive = mine.filter(e => !e.codexId).map(e => e.title)
  const onlyCodex = theirs.filter(c => !mineSet.has(norm(c.title))).map(c => c.title)
  conflicts.push({ category: cat.id, name: cat.name, drive: mine.length, codex: theirs.length, matched: mine.length - onlyDrive.length, onlyDrive, onlyCodex })
}
// Display-spelling fixes. The entry id stays as built from the sheet title so links and bookmarks keep working.
const DISPLAY_SPELLINGS = { 'tools-bolline': { title: 'Boline', alsoCalled: 'Bolline' } }
for (const e of entries) {
  const fix = DISPLAY_SPELLINGS[e.id]
  if (!fix) continue
  e.title = fix.title
  if (fix.alsoCalled && !e.fields.some(f => f.label === 'Also called')) e.fields.push({ label: 'Also called', value: fix.alsoCalled })
}
// Mismatched sheet photos removed in the photo audit (2026-12-19); keep them out if resources are rebuilt from the raw CSVs.
const REMOVED_SHEET_PHOTOS = new Set(['deities-jarilo', 'deities-perun', 'deities-simargl', 'deities-corn-mother'])
for (const e of entries) if (REMOVED_SHEET_PHOTOS.has(e.id)) delete e.photo

const mantraOverlap = { tab: mantraSets.tab.size, sheet: mantraSets.sheet.size, union: mantraWords.size,
  onlyTab: [...mantraSets.tab.keys()].filter(k => !mantraSets.sheet.has(k)), onlySheet: [...mantraSets.sheet.keys()].filter(k => !mantraSets.tab.has(k)) }
const wortsCheck = { listNames: wortList.length, tabsWithContent: entries.filter(e => e.category === 'worts').length, emptyTabs: wortEmpty,
  listNotInPlants: wortList.filter(n => !byCatNorm.has('plants|' + norm(n)) && !byCatNorm.has('baneful|' + norm(n))) }

// ---- plates manifest: original plate images referenced by the sheet (Drive file ids), plus the Crystals folder file names
const plates = entries.filter(e => e.plateDriveId).map(e => ({ entryId: e.id, title: e.title, category: e.category, driveFileId: e.plateDriveId }))
const platesPath = path.join(out, 'plates.json')
const prev = fs.existsSync(platesPath) ? JSON.parse(fs.readFileSync(platesPath, 'utf8')) : { crystalsFolder: [], codexArtFolder: [] }

const extraPhotosPath = path.join(out, 'extra-photos.json')
const extraPhotos = fs.existsSync(extraPhotosPath) ? JSON.parse(fs.readFileSync(extraPhotosPath, 'utf8')) : {}
for (const e of entries) {
  if (!e.photo && extraPhotos[e.id]) e.photo = extraPhotos[e.id]
  const f = path.join(root, 'public', 'community', 'resources', e.id + '.webp')
  if (fs.existsSync(f)) e.plate = '/community/resources/' + e.id + '.webp'
}
// Verified replacement tool images (Database Keeper, 2026-12-19): 2 Wikimedia CC photos (with photographer
// credit) and 10 local Purple Door illustrated plates in public/community/tools. Applied last so a rebuild
// from the raw CSVs keeps all 12. See data/community/resources/tool-images.json.
const toolImagesPath = path.join(out, 'tool-images.json')
const toolImages = fs.existsSync(toolImagesPath) ? JSON.parse(fs.readFileSync(toolImagesPath, 'utf8')) : {}
for (const e of entries) {
  const t = toolImages[e.id]
  if (!t) continue
  if (t.plate) { e.plate = t.plate; delete e.photo }
  else if (t.photo) { e.photo = t.photo; delete e.plate }
  for (const k of ['imageCredit', 'imageCreditUrl', 'licenseUrl']) { if (t[k]) e[k] = t[k]; else delete e[k] }
}
// Traditions & Paths live in their own source file. Append after cross-link matching so existing entries stay as they are.
const traditionsPath = path.join(out, 'traditions-paths-batch1.json')
if (fs.existsSync(traditionsPath)) {
  const traditions = JSON.parse(fs.readFileSync(traditionsPath, 'utf8'))
  const guildPath = path.join(root, 'data', 'community', 'purple-door', 'entries.json')
  const guildData = fs.existsSync(guildPath) ? JSON.parse(fs.readFileSync(guildPath, 'utf8')) : []
  const existingIds = new Set([
    ...entries.map(e => e.id),
    ...codex.map(e => e.id),
    ...(Array.isArray(guildData) ? guildData : (guildData.entries ?? [])).filter(p => p.standalone && p.category).map(p => p.id),
  ])
  for (const e of traditions) {
    if (existingIds.has(e.id)) { console.log('Skipped existing entry', e.id); continue }
    entries.push(e)
    existingIds.add(e.id)
  }
}

fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'resources.json'), JSON.stringify({
  source: 'Purple Door Data Base (Google Sheet 1BwUMV1gU4CvqpA9AyiwDM5MuxMERFHsDS08sKmbfCbE), Word Mantras and Worts A-Z sheets',
  categories: CATEGORIES.map(c => ({ ...c, count: entries.filter(e => e.category === c.id).length })), entries,
}))
fs.writeFileSync(platesPath, JSON.stringify({ ...prev, plates }, null, 1))
fs.writeFileSync(path.join(out, 'conflicts.json'), JSON.stringify({ categories: conflicts, mantraOverlap, wortsCheck }, null, 1))
console.log(CATEGORIES.map(c => c.id + ':' + entries.filter(e => e.category === c.id).length).join('  '))
console.log('total', entries.length, 'with photo', entries.filter(e => e.photo).length, 'plates referenced', plates.length, 'codex-linked', entries.filter(e => e.codexId).length)
