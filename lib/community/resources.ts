// Typed reader for the Purple Door Data Base import (data/community/resources/*.json).
// Built by scripts/build-resources.mjs from the Google Sheet exports. Read-only reference data.
import resourcesJson from '@/data/community/resources/resources.json'
import conflictsJson from '@/data/community/resources/conflicts.json'
import platesJson from '@/data/community/resources/plates.json'
import extraPhotosJson from '@/data/community/resources/extra-photos.json'
import { applyPd, PD_ENTRIES, GUILD_SHELVES, DEITY_NOTICE } from './purple-door'
import { festivalNamesDeep } from './festival-names'
import { refreshCalendarFields, currentCalendarName } from './calendar-dates'

export type RField = { label: string; value: string }
export type IntentionLink = { category: string; name: string; why: string; resourceId?: string }
export type Wort = { attribute: string; mantra: string; recipe: string; lore: string }
export type Resource = {
  id: string; category: string; title: string; summary: string; fields: RField[]
  photo?: string; sourceUrl?: string; plate?: string; plateDriveId?: string; codexId?: string; imageCredit?: string; imageCreditUrl?: string; licenseUrl?: string
  warning?: string; toxic?: boolean;
  /** Guild shelf entries: full text, details line and cross links from the Codex batch. */
  body?: string; details?: string; crossLinks?: string[]; subtype?: string; cultureNotice?: string; pdId?: string; verifiedBody?: string; quotes?: string[]; links?: IntentionLink[]; worts?: Wort[]; plantId?: string; wortsId?: string
  teen_safe?: boolean
  explore_your_path?: boolean
  related_guilds?: string[]
  glossarium_terms?: string[]
  planner_practices?: { title: string; description: string; cadence: string; cost_or_tools: string }[]
  bos_prompts?: string[]
  further_reading?: { title: string; author: string; note: string; url: string }[]
}
export type RCategory = { id: string; name: string; group: string; tab: string; codex: string | null; count: number }

const data = resourcesJson as unknown as { source: string; categories: RCategory[]; entries: Resource[] }
export const RESOURCE_SOURCE = data.source
const EXTRA_PHOTOS = extraPhotosJson as Record<string, string>
const BASE_RESOURCES = data.entries.map(r => applyPd(!r.photo && EXTRA_PHOTOS[r.id] ? { ...r, photo: EXTRA_PHOTOS[r.id] } : r))
  .map(r => festivalNamesDeep({ ...r, fields: refreshCalendarFields(r.category, r.id, r.title, r.fields) }))
const baseIds = new Set(BASE_RESOURCES.map(r => r.id))
/** Guild expansion entries from the 1,519-entry Codex batch, each on its guild shelf. */
const GUILD_RESOURCES: Resource[] = PD_ENTRIES.filter(p => p.standalone && p.category && !baseIds.has(p.id)).map(p => ({
  id: p.id, category: p.category!, title: p.name, summary: p.summary,
  fields: [...(p.subtype ? [{ label: 'Kind', value: p.subtype }] : []), ...(p.fields ?? []), ...(p.aliases.length ? [{ label: 'Also called', value: p.aliases.join(', ') }] : [])],
  ...(p.body ? { body: p.body } : {}),
  ...(p.details ? { details: p.details } : {}),
  ...(p.crossLinks?.length ? { crossLinks: p.crossLinks } : {}),
  ...(p.sourceUrl ? { sourceUrl: p.sourceUrl } : {}),
  ...(p.plate ? { plate: p.plate } : {}),
  ...(p.imageUrl ? { photo: p.imageUrl } : {}),
  // Standalone mantra entries show their quote the same way the Word Mantras shelf does.
  ...(p.category === 'mantras' && p.summary ? { quotes: [p.summary] } : {}),
  ...(p.toxic ? { toxic: true, warning: p.warning } : {}),
  ...(p.culturalCareNotice ? { cultureNotice: p.culturalCareNotice } : p.deityNotice ? { cultureNotice: DEITY_NOTICE } : {}),
  pdId: p.id,
}))
const ALL_RESOURCES = [...BASE_RESOURCES, ...GUILD_RESOURCES]
// The sheet column "Public name" holds the botanical / scientific name (e.g. Marrubium vulgare).
for (const r of ALL_RESOURCES) {
  if (r.fields.some(f => f.label === 'Public name')) {
    r.fields = r.fields.map(f => (f.label === 'Public name' ? { ...f, label: 'Botanical/Scientific name' } : f))
  }
}
export const RESOURCES = ALL_RESOURCES
export const RESOURCE_CATEGORIES: RCategory[] = [
  // Counts follow what the shelf actually lists (stored sheet counts plus standalone batch entries on that shelf).
  ...data.categories.map(c => ({ ...c, name: currentCalendarName(c.name), tab: currentCalendarName(c.tab), count: ALL_RESOURCES.filter(r => r.category === c.id).length })),
  ...GUILD_SHELVES.map(g => ({ id: g.id, name: g.name + ' shelf', group: 'guild', tab: g.tab, codex: null, count: GUILD_RESOURCES.filter(r => r.category === g.id).length })),
]
export const RESOURCE_CONFLICTS = conflictsJson as unknown as {
  categories: { category: string; name: string; drive: number; codex: number; matched: number; onlyDrive: string[]; onlyCodex: string[] }[]
  mantraOverlap: { tab: number; sheet: number; union: number; onlyTab: string[]; onlySheet: string[] }
  wortsCheck: { listNames: number; tabsWithContent: number; emptyTabs: string[]; listNotInPlants: string[] }
}
export const PLATES = platesJson as unknown as { plates: { entryId: string; title: string; category: string; driveFileId: string }[]; crystalsFolder?: { name: string; driveFileId: string; entryId?: string }[]; codexArtFolder?: { name: string; driveFileId: string; entryId?: string }[] }

export const RGROUP_LABELS: Record<string, string> = { green: 'The green world', work: 'Workings', sacred: 'Sacred calendar', year: 'Through the year', guild: 'Guild shelves' }

const byId = new Map(RESOURCES.map(r => [r.id, r]))
export const resource = (id: string) => byId.get(id)
export const rcategory = (id: string) => RESOURCE_CATEGORIES.find(c => c.id === id)
export const inCategory = (id: string) => RESOURCES.filter(r => r.category === id)

/** Reverse index: which intentions name this resource. */
const reverse = new Map<string, { id: string; title: string; why: string }[]>()
for (const r of RESOURCES) if (r.category === 'intentions') for (const l of r.links ?? []) if (l.resourceId) {
  const a = reverse.get(l.resourceId) ?? []; a.push({ id: r.id, title: r.title, why: l.why }); reverse.set(l.resourceId, a)
}
export const intentionsFor = (resourceId: string) => reverse.get(resourceId) ?? []

export const hasPhoto = (r: Resource) => !!(r.photo || r.plate)
export const PHOTO_STATS = {
  withPhoto: RESOURCES.filter(r => r.photo).length,
  withPlate: RESOURCES.filter(r => r.plate).length,
  platesReferenced: PLATES.plates.length,
}

export function searchResources(q: string, category?: string, limit = 80): Resource[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean)
  const pool = category ? inCategory(category) : RESOURCES
  if (!terms.length) return pool.slice(0, limit)
  const scored: { r: Resource; s: number }[] = []
  for (const r of pool) {
    const title = r.title.toLowerCase(); const sum = r.summary.toLowerCase()
    let s = 0; let ok = true
    for (const t of terms) {
      let ts = 0
      if (title === t) ts = 100; else if (title.startsWith(t)) ts = 60; else if (title.includes(t)) ts = 40
      else if (sum.includes(t)) ts = 15
      else if (r.fields.some(f => f.value.toLowerCase().includes(t))) ts = 6
      else if (r.links?.some(l => l.name.toLowerCase().includes(t))) ts = 4
      if (!ts) { ok = false; break }
      s += ts
    }
    if (ok) scored.push({ r, s })
  }
  return scored.sort((a, b) => b.s - a.s || a.r.title.localeCompare(b.r.title)).slice(0, limit).map(x => x.r)
}

export const exploreYourPath = () => RESOURCES.filter(r => r.explore_your_path === true)
export const teenExploreYourPath = () => exploreYourPath().filter(r => r.teen_safe === true && !r.toxic)
