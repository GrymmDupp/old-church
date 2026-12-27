import 'server-only'
import { entry, photoFor, colorSwatch } from './codex'
import { PD_ENTRIES } from './purple-door'
import { resource } from './resources'
import {
  matchPlantPlate,
  matchStonePlate,
  categoryTileForCollection,
  CANVA_WORT_CARDS,
} from './canva-assets'
import type { IntentionMatch } from './intentions'

export type IntentionImageKind = 'plate' | 'photo' | 'category' | 'swatch' | 'emblem'

export interface IntentionVisual {
  /** Dedicated item image (plate or photograph), if one exists. */
  image: string | null
  imageKind: IntentionImageKind
  /** Compendium category tile used as a tasteful fallback when there is no item image. */
  fallbackImage: string | null
  swatch: string | null
  summary: string | null
  warning: string | null
}

const pdById = new Map(PD_ENTRIES.map(p => [p.id, p]))

/** Intention category key -> Compendium collection id (for category tiles and photo lookup). */
const CATEGORY_COLLECTION: Record<string, string> = {
  plants: 'plants',
  crystals: 'minerals',
  colors: 'colors',
  deities: 'deities',
  moons: 'full-moons',
  mantras: 'mantras',
  emotions: 'emotions',
  tools: 'tools',
  sabbats: 'wheel',
  tree_calendar: 'trees',
  zodiac: 'zodiac',
  terms: 'terms',
  astrology: 'zodiac',
  divination: 'terms',
  animals: 'terms',
  musicians: 'tools',
  artisan: 'tools',
  forager: 'plants',
  eco: 'trees',
  ancestor: 'deities',
  oracle: 'terms',
  healer: 'emotions',
  warrior: 'tools',
  witchling: 'plants',
  elder: 'guide',
}

const PLANT_LIKE = new Set(['plants', 'forager', 'tree_calendar', 'eco'])

function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}
const WORT_BY_KEY = new Map(CANVA_WORT_CARDS.map(w => [normalizeKey(w.wort), w]))

function cleanSummary(s: string | undefined | null): string | null {
  if (!s) return null
  const t = s.replace(/\s+/g, ' ').trim()
  if (!t) return null
  return t.length > 260 ? t.slice(0, 257).replace(/\s+\S*$/, '') + '…' : t
}

export function visualForIntentionMatch(categoryKey: string, m: IntentionMatch): IntentionVisual {
  const pd = pdById.get(m.entry_id)
  const collectionId = CATEGORY_COLLECTION[categoryKey] ?? categoryKey
  const codexIds = [...(m.app_codex_ids ?? []), ...(pd?.codexIds ?? [])]
  const codexEntry = codexIds.map(id => entry(id)).find(e => !!e)

  let image: string | null = null
  let imageKind: IntentionImageKind = 'emblem'

  if (PLANT_LIKE.has(categoryKey)) {
    const plate = matchPlantPlate(m.name)
    if (plate) { image = plate.src; imageKind = 'plate' }
    if (!image) {
      const wort = WORT_BY_KEY.get(normalizeKey(m.name))
      if (wort) { image = wort.src; imageKind = 'plate' }
    }
  } else if (categoryKey === 'crystals') {
    const plate = matchStonePlate(m.name)
    if (plate) { image = plate.src; imageKind = 'plate' }
  }

  if (!image && codexEntry) {
    const p = photoFor(codexEntry)
    if (p) { image = p; imageKind = 'photo' }
  }
  if (!image) {
    for (const rid of [m.entry_id, ...(m.app_resource_ids ?? []), ...(pd?.resourceIds ?? [])]) {
      const r = resource(rid)
      const p = r ? (r.plate ?? r.photo) : undefined
      if (p) { image = p; imageKind = 'photo'; break }
    }
  }
  if (!image && pd) {
    const p = pd.plate ?? pd.imageUrl
    if (p) { image = p; imageKind = 'photo' }
  }

  const swatch = categoryKey === 'colors' ? (colorSwatch(m.name) ?? null) : null
  if (!image && swatch) imageKind = 'swatch'

  const tile = categoryTileForCollection(collectionId)
  const fallbackImage = tile?.src ?? null
  if (!image && !swatch && fallbackImage) imageKind = 'category'

  const summary = cleanSummary(pd?.summary) ?? cleanSummary(codexEntry?.summary) ?? cleanSummary(m.evidence)
  const toxic = !!m.toxic || !!pd?.toxic
  const warning = toxic ? (pd?.warning ?? 'Toxic / baneful. Do not ingest. Lore and identification only.') : null

  return { image, imageKind, fallbackImage, swatch, summary, warning }
}
