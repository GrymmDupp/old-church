#!/usr/bin/env node
// Builds public/offline/codex-app-ready.json from data/community/purple-door/entries.json
// Preserves all 1,519 app-ready entries, foraging guides, toxic-plant warnings, and cultural-care notices.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const root = process.cwd()
const srcPath = path.join(root, 'data/community/purple-door/entries.json')
const outDir = path.join(root, 'public/offline')
const outPath = path.join(outDir, 'codex-app-ready.json')

const raw = JSON.parse(fs.readFileSync(srcPath, 'utf8'))
const list = Array.isArray(raw) ? raw : (raw.entries ?? [])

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
