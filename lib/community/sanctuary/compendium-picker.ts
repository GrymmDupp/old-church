import 'server-only'
import { INTENTION_INDEX, hrefForIntentionMatch, type IntentionMatch } from '@/lib/community/intentions'
import { PD_ENTRIES, GUILD_SHELVES, DEITY_NOTICE, type PdEntry } from '@/lib/community/purple-door'
import { entry as codexEntry } from '@/lib/community/codex'
import { WORKING_ZONES, type WorkingZoneId } from './working-table'

export interface CompendiumPickerItem {
  keeperId: string
  name: string
  type: string
  category: string
  zone: WorkingZoneId
  summary: string
  toxic: boolean
  warning?: string
  culturalCareNotice?: string | null
  href: string
  evidence?: string
  matchedField?: string
}

export interface IntentionSummary {
  key: string
  label: string
  synonyms: string[]
  total: number
}

const shelfByTab = new Map(GUILD_SHELVES.map(s => [s.tab, s.id]))
const pdById = new Map(PD_ENTRIES.map(e => [e.id, e]))

function zoneForCategory(category: string, type: string): WorkingZoneId {
  const c = category.toLowerCase()
  const t = type.toLowerCase()
  for (const z of WORKING_ZONES) {
    if (z.indexCategories.includes(c)) return z.id
  }
  if (t.includes('plant') || t.includes('herb') || t.includes('forag')) return 'herbs'
  if (t.includes('crystal') || t.includes('mineral') || t.includes('stone')) return 'crystals'
  if (t.includes('color') || t.includes('candle')) return 'candles'
  if (t.includes('deity') || t.includes('animal')) return 'deities'
  if (t.includes('tarot') || t.includes('rune') || t.includes('ogham') || t.includes('divin') || t.includes('oracle')) return 'divination'
  if (t.includes('moon') || t.includes('sabbat') || t.includes('zodiac') || t.includes('astro') || t.includes('tree')) return 'timing'
  if (t.includes('mantra') || t.includes('emotion') || t.includes('affirm')) return 'words'
  if (t.includes('tool') || t.includes('artisan') || t.includes('music')) return 'tools'
  return 'guides'
}

export function hrefForPdEntry(pd: PdEntry): string {
  if (pd.codexIds.length) {
    const found = codexEntry(pd.codexIds[0])
    if (found && found.collection !== 'guilds') {
      return '/community/codex/' + found.collection + '/' + found.id
    }
  }
  if (pd.standalone) {
    const shelf = pd.category && GUILD_SHELVES.some(s => s.id === pd.category) ? pd.category : (shelfByTab.get(pd.sourceTab) ?? pd.category)
    if (shelf) return '/community/resources/' + shelf + '/' + encodeURIComponent(pd.id)
  }
  if (pd.resourceIds.length) {
    const first = pd.resourceIds[0]
    const dash = first.indexOf('-')
    if (dash > 0) {
      return '/community/search?q=' + encodeURIComponent(pd.name)
    }
  }
  return '/community/search?q=' + encodeURIComponent(pd.name)
}

export function toPickerItem(pd: PdEntry): CompendiumPickerItem {
  const cat = pd.category || pd.type.toLowerCase()
  return {
    keeperId: pd.id,
    name: pd.name,
    type: pd.type,
    category: cat,
    zone: zoneForCategory(cat, pd.type),
    summary: pd.summary.slice(0, 180),
    toxic: Boolean(pd.toxic),
    warning: pd.warning,
    culturalCareNotice: pd.culturalCareNotice || (pd.deityNotice ? DEITY_NOTICE : null),
    href: hrefForPdEntry(pd),
  }
}

export function getCompendiumItemByKeeperId(keeperId: string): CompendiumPickerItem | null {
  const pd = pdById.get(keeperId)
  return pd ? toPickerItem(pd) : null
}

export function listIntentionSummaries(): IntentionSummary[] {
  return INTENTION_INDEX.intentions.map(g => ({
    key: g.key,
    label: g.label,
    synonyms: g.synonyms,
    total: g.total,
  }))
}

export function isValidIntentionKey(key: string): boolean {
  return INTENTION_INDEX.intentions.some(g => g.key === key)
}

export function getIntentionCorrespondences(intentionKey: string): {
  intention: IntentionSummary | null
  byZone: Record<WorkingZoneId, CompendiumPickerItem[]>
} {
  const byZone: Record<WorkingZoneId, CompendiumPickerItem[]> = {
    herbs: [],
    crystals: [],
    candles: [],
    deities: [],
    divination: [],
    timing: [],
    words: [],
    tools: [],
    guides: [],
  }

  const group = INTENTION_INDEX.intentions.find(g => g.key === intentionKey)
  if (!group) return { intention: null, byZone }

  const seen = new Set<string>()
  for (const [catKey, matches] of Object.entries(group.matches)) {
    const sorted = [...matches].sort((a: IntentionMatch, b: IntentionMatch) => {
      const aInt = a.matched_field === 'intentions' ? 0 : 1
      const bInt = b.matched_field === 'intentions' ? 0 : 1
      if (aInt !== bInt) return aInt - bInt
      return a.name.localeCompare(b.name)
    })

    for (const m of sorted) {
      if (seen.has(m.entry_id)) continue
      seen.add(m.entry_id)
      const pd = pdById.get(m.entry_id)
      const zone = zoneForCategory(catKey, m.type || pd?.type || '')
      byZone[zone].push({
        keeperId: m.entry_id,
        name: pd?.name ?? m.name,
        type: pd?.type ?? m.type ?? catKey,
        category: catKey,
        zone,
        summary: (pd?.summary ?? m.evidence ?? '').slice(0, 180),
        toxic: Boolean(pd?.toxic ?? m.toxic),
        warning: pd?.warning,
        culturalCareNotice:
          pd?.culturalCareNotice ||
          m.cultural_care_notice ||
          (pd?.deityNotice ? DEITY_NOTICE : null),
        href: hrefForIntentionMatch(m),
        evidence: m.evidence,
        matchedField: m.matched_field,
      })
    }
  }

  return {
    intention: {
      key: group.key,
      label: group.label,
      synonyms: group.synonyms,
      total: group.total,
    },
    byZone,
  }
}

export function searchCompendiumEntries(
  query: string,
  opts?: { zone?: WorkingZoneId; limit?: number }
): CompendiumPickerItem[] {
  const q = query.trim().toLowerCase()
  const limit = Math.min(Math.max(opts?.limit ?? 24, 1), 60)
  const results: { score: number; item: CompendiumPickerItem }[] = []

  for (const pd of PD_ENTRIES) {
    const item = toPickerItem(pd)
    if (opts?.zone && item.zone !== opts.zone) continue
    if (!q) {
      results.push({ score: 0, item })
      if (results.length >= limit) break
      continue
    }
    const nameL = pd.name.toLowerCase()
    const aliasHit = pd.aliases.some(a => a.toLowerCase().includes(q))
    const tagHit = pd.tags.some(t => t.toLowerCase().includes(q))
    const summaryHit = pd.summary.toLowerCase().includes(q)
    const idHit = pd.id.toLowerCase().includes(q)

    let score = 0
    if (nameL === q) score = 100
    else if (nameL.startsWith(q)) score = 80
    else if (nameL.includes(q)) score = 60
    else if (aliasHit) score = 55
    else if (tagHit || idHit) score = 35
    else if (summaryHit) score = 20

    if (score > 0) {
      results.push({ score, item })
    }
  }

  results.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name))
  return results.slice(0, limit).map(r => r.item)
}
