import 'server-only'
import raw from '@/data/community/purple-door/source/Intention_Index.json'
import { entry } from './codex'
import { PD_ENTRIES, GUILD_SHELVES } from './purple-door'

export interface IntentionCategory {
  key: string
  label: string
}

export interface IntentionMatch {
  entry_id: string
  name: string
  type?: string
  matched_field?: string
  evidence?: string
  app_codex_ids?: string[]
  app_resource_ids?: string[]
  toxic?: boolean
  cultural_care_notice?: string | null
}

export interface IntentionGroup {
  key: string
  label: string
  synonyms: string[]
  total: number
  counts_by_category: Record<string, number>
  matches: Record<string, IntentionMatch[]>
}

export interface IntentionIndex {
  title: string
  generated: string
  source: string
  method: string[]
  categories: IntentionCategory[]
  intentions: IntentionGroup[]
}

export const INTENTION_INDEX = raw as unknown as IntentionIndex

const pdById = new Map(PD_ENTRIES.map(p => [p.id, p]))
const shelfByTab = new Map(GUILD_SHELVES.map(s => [s.tab, s.id]))

export function hrefForIntentionMatch(m: IntentionMatch): string {
  if (m.app_codex_ids?.length) {
    for (const cid of m.app_codex_ids) {
      const found = entry(cid)
      if (found && found.collection !== 'guilds') {
        return '/community/codex/' + found.collection + '/' + found.id
      }
    }
  }
  const pd = pdById.get(m.entry_id)
  if (pd) {
    if (pd.codexIds.length) {
      const found = entry(pd.codexIds[0])
      if (found && found.collection !== 'guilds') {
        return '/community/codex/' + found.collection + '/' + found.id
      }
    }
    if (pd.standalone) {
      const shelf = pd.category && GUILD_SHELVES.some(s => s.id === pd.category) ? pd.category : (shelfByTab.get(pd.sourceTab) ?? pd.category)
      if (shelf) return '/community/resources/' + shelf + '/' + encodeURIComponent(pd.id)
    }
  }
  return '/community/search?q=' + encodeURIComponent(m.name)
}

export function intentionStats(): { intentions: number; totalLinks: number; distinctEntries: number } {
  let totalLinks = 0
  const distinct = new Set<string>()
  for (const g of INTENTION_INDEX.intentions) {
    for (const arr of Object.values(g.matches)) {
      totalLinks += arr.length
      for (const m of arr) distinct.add(m.entry_id)
    }
  }
  return { intentions: INTENTION_INDEX.intentions.length, totalLinks, distinctEntries: distinct.size }
}
