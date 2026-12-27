// Overlay from the Purple Door Database Keeper JSON batch (data/community/purple-door/*.json).
// Built by scripts/import-purple-door-json.mjs. Community-side only; read-only reference data.
// Applied on top of the resources / guilds / library / events imports without editing those files.
import entriesJson from '@/data/community/purple-door/entries.json'
import guildsJson from '@/data/community/purple-door/guilds.json'
import zinesJson from '@/data/community/purple-door/zines.json'
import eventsJson from '@/data/community/purple-door/events.json'
import type { Resource } from './resources'
import { festivalNamesDeep } from './festival-names'

export type PdEntry = {
  id: string; type: string; name: string; resourceIds: string[]; codexIds: string[]
  aliases: string[]; tags: string[]; toxic: boolean; warning?: string; deityNotice: boolean
  summary: string; sourceTab: string; culture?: string
  /** Verified Wikipedia description from the cleanup pass (crystals and deities). */
  body?: string
  /** Codex_Entries.cultural_care_notice (closed-practice deities). */
  culturalCareNotice?: string
  plateDriveId?: string; plate?: string; imageUrl?: string
  /** Guild expansion entries (1,519 batch) with no Data Base row: shown on their own guild shelf. */
  standalone?: boolean; category?: string; subtype?: string
  fields?: { label: string; value: string }[]; details?: string; crossLinks?: string[]; sourceUrl?: string
}

export const GUILD_SHELVES: { id: string; name: string; tab: string }[] = [
  { id: 'astrology', name: 'Astrology Guild', tab: 'Astrology Guild Expansion' },
  { id: 'divination', name: 'Divination Guild', tab: 'Divination Guild Expansion' },
  { id: 'animal', name: 'Animal Guild', tab: 'Animal Guild Expansion' },
  { id: 'musician', name: 'Musicians Guild', tab: 'Musicians Guild Expansion' },
  { id: 'artisan', name: 'Artisan Guild', tab: 'Artisan Guild Expansion' },
  { id: 'forager', name: 'Forager Guild', tab: 'Forager Guild Expansion' },
  { id: 'eco', name: 'Eco Guild', tab: 'Eco Guild Expansion' },
  { id: 'ancestor', name: 'Ancestor Guild', tab: 'Ancestor Guild Expansion' },
  { id: 'oracle', name: 'Oracle Guild', tab: 'Oracle Guild Expansion' },
  { id: 'healer', name: 'Healers Guild', tab: 'Healer Guild Expansion' },
  { id: 'warrior', name: 'Warrior Guild', tab: 'Warrior Guild Expansion' },
  { id: 'witchling', name: 'Witchling Guild', tab: 'Witchling & Elder Guild Expansion' },
  { id: 'elder', name: 'Elder Guild', tab: 'Witchling & Elder Guild Expansion' },
]
export type PdGuild = { id: string; name: string; description: string; about?: string; weeklyWheel?: string; icon?: string | null; banner?: string | null; sigilFiles?: string[]; descriptionNote?: string; links: { label: string; href: string }[]; sigilDriveId?: string }
export type ZineFile = { kind: string; href: string; public?: boolean; httpStatus?: number }
export type ZineIssue = { id: string; title: string; edition: string; issueMonth: string; files: ZineFile[]; publicShared?: boolean; note?: string }
export type PdEvent = {
  id: string; date: string; title: string; time: string; occasion: string; location: string; description: string
  images: { driveFileId: string; src: string | null; unavailable?: boolean }[]; mediaFolders: string[]
  kind?: 'sabbat' | 'gathering'
  /** Sabbats: clock time only if the keeper gave one (none so far); astronomical moment for solstices/equinoxes. */
  astroTime?: string | null; dateBasis?: string | null; sourceNote?: string
}

export const PD_ENTRIES = (entriesJson as unknown as { entries: PdEntry[] }).entries.map(e => festivalNamesDeep(e))
export const PD_GUILDS = (guildsJson as unknown as { guilds: PdGuild[] }).guilds
export const ZINE_ISSUES = (zinesJson as unknown as { issues: ZineIssue[] }).issues
export const PD_EVENTS = (eventsJson as unknown as { events: PdEvent[] }).events.map(e => festivalNamesDeep(e))

export const TOXIC_BADGE = 'Toxic · do not ingest'
export const DEITY_NOTICE = 'Learned, not taken. A name from a living tradition is here to be learned, not taken.'

const byResource = new Map<string, PdEntry>()
const byCodex = new Map<string, PdEntry>()
for (const e of PD_ENTRIES) {
  for (const id of e.resourceIds) byResource.set(id, e)
  for (const id of e.codexIds) byCodex.set(id, e)
}
export const pdForResource = (id: string) => byResource.get(id)
export const pdForCodex = (id: string) => byCodex.get(id)
export const pdGuild = (id: string) => PD_GUILDS.find(g => g.id === id)
export const pdEventByDate = (date: string) => PD_EVENTS.find(e => e.date === date && e.kind !== 'sabbat')
export const SABBATS_2027 = PD_EVENTS.filter(e => e.kind === 'sabbat').slice().sort((a, b) => a.date.localeCompare(b.date))
const sabbatKey = (s: string) => { const k = s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]+/g, ' ').trim().split(' ')[0]; return k === 'lughnasadh' ? 'lammas' : k }
/** 2027 sabbat date for a Wheel shelf entry title ("Litha (Midsummer)", "Lammas"). */
export const sabbat2027For = (title: string) => SABBATS_2027.find(s => sabbatKey(s.title) === sabbatKey(title))
export const sabbatDayLabel = (date: string) => new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
/** "2027-03-20 16:25 EDT" -> "4:25 PM EDT" */
export const astroLabel = (a?: string | null) => {
  const m = a?.match(/\d{4}-\d{2}-\d{2} (\d{1,2}):(\d\d) (E[SD]T)/); if (!m) return null
  const h = Number(m[1]); return ((h + 11) % 12 + 1) + ':' + m[2] + ' ' + (h >= 12 ? 'PM' : 'AM') + ' ' + m[3]
}

/** Apply the verified batch to a resource: plate first, then image_url, then the existing photo; warnings and notices. */
export function applyPd(r: Resource): Resource {
  const p = byResource.get(r.id)
  if (!p) return r
  const out: Resource = { ...r }
  if (p.plate) out.plate = p.plate
  if (p.imageUrl) out.photo = p.imageUrl
  if (p.plateDriveId) out.plateDriveId = p.plateDriveId
  if (p.toxic) { out.toxic = true; if (!out.warning) out.warning = p.warning }
  if (p.deityNotice) out.cultureNotice = p.culturalCareNotice || DEITY_NOTICE
  if (p.summary && p.summary !== r.summary && p.type === 'Deity') out.summary = p.summary
  if (p.body && (p.type === 'Crystal' || p.type === 'Deity')) {
    const label = p.type === 'Crystal' ? 'About the stone' : 'Summary'
    const fields = r.fields.map(f => ({ ...f }))
    const i = fields.findIndex(f => f.label === label)
    if (i >= 0) fields[i] = { label, value: p.body }
    else fields.push({ label, value: p.body })
    out.fields = fields
    out.verifiedBody = p.body
  }
  out.pdId = p.id
  return out
}

export const pdCodexFlags = (codexId: string) => {
  const p = byCodex.get(codexId)
  return {
    toxic: !!p?.toxic, warning: p?.warning, cultureNotice: p?.deityNotice ? (p.culturalCareNotice || DEITY_NOTICE) : undefined, plate: p?.plate,
    body: p?.body && (p.type === 'Crystal' || p.type === 'Deity') ? p.body : undefined,
    bodyLabel: p?.type === 'Crystal' ? 'About the stone' : 'About',
  }
}

export const zineLabel = (z: ZineIssue) => z.edition || z.title
