import 'server-only'
import { INTENTION_INDEX } from '@/lib/community/intentions'
import { INTENTION_TILES, type IntentionTile } from '@/lib/community/intention-tiles'
import type { BtvProduct } from '@/lib/beyond-the-veil/types'

function idsFor(key: string): Set<string> {
  const group = INTENTION_INDEX.intentions.find(g => g.key === key)
  const ids = new Set<string>()
  if (!group) return ids
  for (const arr of Object.values(group.matches)) {
    for (const m of arr) {
      ids.add(m.entry_id)
      for (const c of m.app_codex_ids ?? []) ids.add(c)
    }
  }
  return ids
}

function wordsFor(key: string): string[] {
  const tile = INTENTION_TILES.find(t => t.key === key)
  const group = INTENTION_INDEX.intentions.find(g => g.key === key)
  const raw = [tile?.title ?? '', group?.label ?? '', ...(group?.synonyms ?? [])]
  return raw
    .flatMap(s => s.toLowerCase().split(/[^a-z0-9]+/))
    .filter(w => w.length > 3 && !['relationships', 'abundance', 'remembrance'].includes(w))
}

function textOf(p: BtvProduct): string {
  return [p.title, p.subtitle ?? '', p.story ?? '', p.category, ...p.botanicalTags, ...p.moonTags].join(' ').toLowerCase()
}

export function productMatchesIntention(p: BtvProduct, key: string): boolean {
  const ids = idsFor(key)
  if ((p.relatedCompendiumIds ?? []).some(id => ids.has(id))) return true
  const text = ' ' + textOf(p).replace(/[^a-z0-9]+/g, ' ') + ' '
  return wordsFor(key).some(w => text.includes(' ' + w + ' '))
}

export function intentionsWithProducts(products: BtvProduct[]): (IntentionTile & { count: number })[] {
  return INTENTION_TILES
    .map(tile => ({ ...tile, count: products.filter(p => productMatchesIntention(p, tile.key)).length }))
    .filter(tile => tile.count > 0)
}

export function intentionTitle(key: string): string | null {
  return INTENTION_TILES.find(t => t.key === key)?.title ?? null
}
