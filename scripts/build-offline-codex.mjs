#!/usr/bin/env node
// Builds public/offline/codex-app-ready.json from data/community/purple-door/entries.json
// Preserves all 1,550 app-ready entries, foraging guides, toxic-plant warnings, and cultural-care notices.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const root = process.cwd()
const srcPath = path.join(root, 'data/community/purple-door/entries.json')
const outDir = path.join(root, 'public/offline')
const outPath = path.join(outDir, 'codex-app-ready.json')

const raw = JSON.parse(fs.readFileSync(srcPath, 'utf8'))
const list = Array.isArray(raw) ? raw : (raw.entries ?? [])

const resourceEntries = JSON.parse(fs.readFileSync(path.join(root, 'data/community/resources/resources.json'), 'utf8')).entries
const resourcesById = new Map(resourceEntries.map(e => [e.id, e]))
const offlineLabels = new Set(['Notes', 'Note', 'Purpose', 'Health risks', 'Culinary, herbal & craft uses', 'Safety / baneful / pet safety'])

function offlineNotes(e) {
  if (!['Plant', 'Tool', 'Crystal', 'Tree Calendar'].includes(e.type)) return []
  const ids = [...(Array.isArray(e.resourceIds) ? e.resourceIds : []), ...(Array.isArray(e.codexIds) ? e.codexIds : [])]
  const fields = []
  const seen = new Set([e.summary, e.body].filter(Boolean))
  for (const id of Array.from(new Set(ids))) {
    const resource = resourcesById.get(id)
    for (const f of resource?.fields ?? []) {
      if (offlineLabels.has(f.label) && typeof f.value === 'string' && f.value.trim() && !seen.has(f.value)) {
        fields.push({ label: f.label, value: f.value })
        seen.add(f.value)
      }
    }
  }
  return fields
}

const entries = list.map(e => ({
  id: e.id,
  name: e.name,
  type: e.type,
  category: e.category ?? null,
  summary: e.summary ?? '',
  body: e.body ?? null,
  toxic: !!e.toxic,
  warning: e.warning ?? (e.toxic ? 'Toxic / baneful. Lore and identification only; never ingest, burn or prepare.' : null),
  deityNotice: !!e.deityNotice,
  culturalCareNotice: e.culturalCareNotice ?? null,
  tags: Array.isArray(e.tags) ? e.tags : [],
  ...(Array.isArray(e.aliases) && e.aliases.length ? { aliases: e.aliases } : {}),
  codexIds: Array.isArray(e.codexIds) ? e.codexIds : [],
  resourceIds: Array.isArray(e.resourceIds) ? e.resourceIds : [],
  ...(offlineNotes(e).length ? { notes: offlineNotes(e) } : {}),
  standalone: !!e.standalone,
  sourceTab: e.sourceTab ?? null,
}))

// Published on-demand pages are public and are read with the anonymous key.
async function publishedGeneratedEntries() {
  const env = { ...process.env }
  const envPath = path.join(root, '.env.local')
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
      const at = line.indexOf('=')
      if (at < 0) continue
      const name = line.slice(0, at).trim()
      if ((name === 'NEXT_PUBLIC_SUPABASE_URL' || name === 'NEXT_PUBLIC_SUPABASE_ANON_KEY') && !env[name]) {
        env[name] = line.slice(at + 1).trim().replace(/^["']|["']$/g, '')
      }
    }
  }
  const previous = () => {
    if (!fs.existsSync(outPath)) return []
    try {
      const old = JSON.parse(fs.readFileSync(outPath, 'utf8'))
      return (old.entries ?? []).filter(e => e.generated === true)
    } catch { return [] }
  }
  const url = env.NEXT_PUBLIC_SUPABASE_URL
  const key = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return previous()
  const text = v => {
    if (typeof v === 'string') return v.trim()
    if (typeof v === 'number' || typeof v === 'boolean') return String(v)
    if (Array.isArray(v)) return v.map(text).filter(Boolean).join(', ')
    if (v && typeof v === 'object') return Object.values(v).map(text).filter(Boolean).join(', ')
    return ''
  }
  try {
    const rows = []
    for (let from = 0; ; from += 1000) {
      const res = await fetch(url + '/rest/v1/compendium_generated_entries?select=slug,name,category,plate_image_url,fields,sources&status=eq.published&order=slug&limit=1000&offset=' + from, {
        headers: { apikey: key, Authorization: 'Bearer ' + key },
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const batch = await res.json()
      rows.push(...batch)
      if (batch.length < 1000) break
    }
    const types = { plants: 'Plant', baneful: 'Plant', minerals: 'Crystal', tools: 'Tool', trees: 'Tree Calendar', deities: 'Deity', wheel: 'Sabbat' }
    return rows.map(e => {
      const fields = Array.isArray(e.fields)
        ? e.fields.filter(f => f && typeof f === 'object').map(f => ({ label: text(f.label), value: text(f.value) })).filter(f => f.label && f.value)
        : Object.entries(e.fields && typeof e.fields === 'object' ? e.fields : {}).map(([k, v]) => ({ label: k.charAt(0).toUpperCase() + k.slice(1), value: text(v) })).filter(f => f.value)
      const toxic = fields.some(f => f.label.toLowerCase() === 'toxic' && /^(true|yes)$/i.test(f.value))
      return {
        id: 'generated-' + e.slug,
        name: e.name,
        type: types[e.category] ?? 'Term',
        category: e.category,
        summary: (fields.find(f => /^(summary|definition|description|about|folklore|associations)$/i.test(f.label)) ?? fields[0])?.value ?? e.name,
        body: fields.map(f => f.label + ': ' + f.value).join('\n'),
        toxic,
        warning: toxic ? (fields.find(f => /safety|warning/i.test(f.label))?.value ?? 'Toxic / baneful. Lore and identification only; never ingest, burn or prepare.') : null,
        deityNotice: e.category === 'deities',
        culturalCareNotice: fields.find(f => /culture notice|cultural care/i.test(f.label))?.value ?? null,
        tags: fields.filter(f => /association|intention|tag|correspondence/i.test(f.label)).map(f => f.value),
        codexIds: [],
        resourceIds: [],
        standalone: true,
        sourceTab: null,
        generated: true,
        href: '/community/codex/term/' + e.slug,
        plate: e.plate_image_url ?? null,
        sources: Array.isArray(e.sources) ? e.sources : [],
      }
    })
  } catch {
    console.warn('Could not load published generated entries; keeping the previous offline copies.')
    return previous()
  }
}

// Traditions & Paths: append by id without changing any existing offline entry.
const offlineIds = new Set(entries.map(e => e.id))
function offlineReading(books) {
  return (Array.isArray(books) ? books : []).filter(b => {
    try {
      const u = new URL(b.url)
      if (u.protocol !== 'https:') return false
      const host = u.hostname.toLowerCase()
      return !(host === 'a.co' || host.endsWith('.a.co') || host.split('.').some(p => /^(amazon|amzn|ebay|etsy)/.test(p)))
    } catch { return false }
  }).map(b => ({ title: b.title, author: b.author, note: b.note, url: b.url }))
}
for (const r of resourceEntries) {
  if (r.category !== 'traditions-paths' || offlineIds.has(r.id)) continue
  entries.push({
    id: r.id,
    name: r.title,
    type: 'Traditions & Paths',
    category: r.category,
    summary: r.summary ?? '',
    body: (r.fields ?? []).map(f => f.label + ': ' + f.value).join('\n\n'),
    toxic: !!r.toxic,
    warning: r.warning ?? null,
    deityNotice: false,
    culturalCareNotice: r.cultureNotice ?? null,
    tags: ['Traditions & Paths', ...(r.explore_your_path ? ['Explore Your Path'] : [])],
    codexIds: [],
    resourceIds: [r.id],
    standalone: true,
    sourceTab: 'Traditions & Paths',
    href: '/community/resources/traditions-paths/' + r.id,
    plate: r.plate ?? null,
    teen_safe: r.teen_safe === true,
    explore_your_path: r.explore_your_path === true,
    further_reading: offlineReading(r.further_reading),
  })
  offlineIds.add(r.id)
}

entries.push(...await publishedGeneratedEntries())

const toxicCount = entries.filter(e => e.toxic).length
const hash = crypto.createHash('sha256').update(JSON.stringify(entries)).digest('hex').slice(0, 16)

const payload = {
  generated_at: new Date().toISOString(),
  content_hash: hash,
  count: entries.length,
  toxic_count: toxicCount,
  entries,
}

fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(outPath, JSON.stringify(payload))
console.log(`Wrote ${outPath}: ${entries.length} entries (${toxicCount} toxic warnings), hash=${hash}`)
