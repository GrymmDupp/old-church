// Build data/community/guilds/guilds.json: Drive guild descriptions cross-checked against the Compendium, Drive guild
// folder names, Charm Quest outlines, and the guild art that is present in public/community/guilds/.
//   Inputs : data/community/drive/raw/what-are-the-guilds.csv   (Drive sheet "what are the guilds")
//            data/community/drive/raw/docs/*-charm-quest.md     (Drive docs, outlines only)
//            data/community/drive/raw/guild-folders.json        (Drive "01_Guild Content" folder names)
//            data/community/codex/codex.json
//            public/community/guilds/<guild-id>.webp            (art; see scripts/import-guild-art.mjs)
// Run: node scripts/build-guilds.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const raw = f => fs.readFileSync(path.join(root, 'data/community/drive/raw', f), 'utf8')
const norm = s => s.toLowerCase().replace(/\s+/g, ' ').replace(/[^a-z0-9 ]/g, '').trim()

function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows
}

const codex = JSON.parse(fs.readFileSync(path.join(root, 'data/community/codex/codex.json'), 'utf8')).entries.filter(e => e.collection === 'guilds')
const sheet = parseCsv(raw('what-are-the-guilds.csv')).slice(1).filter(r => r[0]?.trim())
const folders = JSON.parse(raw('guild-folders.json'))
const pipeline = JSON.parse(raw('guild-content-pipeline.json'))
// Drive folder names use short forms ("Music Guild", "Healers Guild"); map them to Compendium guild names
const FOLDER_KEY = { 'musician guild': 'Musician', 'healer guild': 'Healer' }
const keyOf = name => name.replace(/ Guild$/, '')

function outline(file) {
  const t = raw('docs/' + file)
  const charms = []
  let cur = null
  for (const line of t.split('\n')) {
    const m = line.match(/^(?:#+\s*)?\*\*(Charm \d+:[^*]+)\*\*/)
    if (m) { cur = { name: m[1].trim(), requirements: [] }; charms.push(cur); continue }
    if (/^#+\s*\*\*(Gussy|Your)/.test(line)) cur = null
    const r = line.match(/^\d+\.\s+\*\*([^*:]+?):?\*\*/)
    if (r && cur) cur.requirements.push(r[1].trim())
  }
  return { title: t.split('\n')[0].replace(/[#*]/g, '').trim(), charms }
}
const quests = { 'guilds-herbalist-guild': { ...outline('herbalist-charm-quest.md'), source: 'Drive doc "Herbalist Guild Charm Quest"' },
  'guilds-astrology-guild': { ...outline('astrology-charm-quest.md'), source: 'Drive doc "Astrology Guild Charm Quest"' } }

const out = []
const conflicts = []
for (const g of codex) {
  const name = keyOf(g.title)
  const row = sheet.find(r => { const n = r[0].replace(/^\d+\.\s*/, '').trim(); return keyOf(n) === name })
  const driveDesc = row ? row[1].trim() : null
  const codexDesc = g.fields.find(f => f.label === 'Role')?.value ?? g.summary
  const dNote = driveDesc?.match(/\(([^)]*first three[^)]*)\)/i)?.[1] ?? null
  const dClean = driveDesc ? driveDesc.replace(/\s*\([^)]*first three[^)]*\)\.?/i, '').trim() : null
  const same = dClean ? norm(dClean) === norm(codexDesc.replace(/\.$/, '')) || norm(dClean) === norm(codexDesc) : false
  if (!driveDesc) conflicts.push({ guild: g.title, issue: 'No row in the Drive sheet "what are the guilds".' })
  else if (!same) conflicts.push({ guild: g.title, issue: 'Description differs; the app shows the Compendium wording (the Drive sheet adds a member count and names the leaders, which is not confirmed as public).', drive: dClean, codex: codexDesc })
  const folderKey = Object.keys(folders).find(k => keyOf(k) === name || (FOLDER_KEY[k.toLowerCase() + ' guild'] === name))
  const folder = Object.keys(folders).find(k => k === name || k === name + 's') ?? folderKey
  const artFile = fs.existsSync(path.join(root, 'public/community/guilds', g.id + '.webp')) ? '/community/guilds/' + g.id + '.webp' : null
  out.push({ id: g.id, name, description: same ? dClean : codexDesc, descriptionSource: same ? 'Drive sheet "what are the guilds" (matches the Compendium)' : 'Compendium (the Drive wording differs; see /admin/community-sources)', codexDescription: codexDesc,
    agrees: same, note: dNote ? dNote.replace(/\.$/, '') : (g.fields.find(f => f.label === 'Note')?.value ?? null),
    driveFolder: folder ? { name: folder, id: folders[folder].id } : null,
    pipelineCounts: (() => { const c = pipeline[folder ?? ''] ?? []; return { submissions: c.filter(x => x.stage === '01').length, inReview: c.filter(x => x.stage === '02').length, approved: c.filter(x => x.stage === '03').length } })(),
    charmQuest: quests[g.id] ?? null, art: artFile })
}
fs.writeFileSync(path.join(root, 'data/community/guilds/guilds.json'), JSON.stringify({ guilds: out, conflicts }, null, 1))
console.log('guilds', out.length, 'agree', out.filter(o => o.agrees).length, 'art', out.filter(o => o.art).length, 'folders', out.filter(o => o.driveFolder).length, 'quests', out.filter(o => o.charmQuest).length)
console.log(JSON.stringify(conflicts, null, 1).slice(0, 1500))
console.log(out.map(o => o.name + ':' + (o.driveFolder?.name ?? 'NOFOLDER')).join(' | '))
