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
