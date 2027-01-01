import type { BtvProduct } from './types'

const MIN_FEATURED = 6
const MAX_FEATURED = 8
const MAX_PER_MAKER = 2

function makerKey(p: BtvProduct) {
  return p.makerId ?? 'shop:' + p.shopId
}

function hasPhoto(p: BtvProduct) {
  return p.photos.length > 0
}

/**
 * Picks the featured set for the shop landing.
 * Pinned items (featuredRank set by the shop team) come first, in pin order.
 * The rest is filled automatically: items with photos first, at most two per maker,
 * rotating across makers and categories. If there are too few makers to reach six
 * items under the two-per-maker limit, the limit is relaxed so the set can fill.
 */
export function pickFeaturedProducts(products: BtvProduct[]): BtvProduct[] {
  const published = products.filter(p => p.status === 'published')
  const pinned = published
    .filter(p => p.featuredRank !== null && p.featuredRank !== undefined)
    .sort((a, b) => (a.featuredRank ?? 0) - (b.featuredRank ?? 0) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_FEATURED)

  const chosen: BtvProduct[] = [...pinned]
  if (chosen.length >= MIN_FEATURED) return chosen

  const chosenIds = new Set(chosen.map(p => p.id))
  const perMaker = new Map<string, number>()
  const usedCategories = new Set<string>()
  for (const p of chosen) {
    perMaker.set(makerKey(p), (perMaker.get(makerKey(p)) ?? 0) + 1)
    usedCategories.add(p.category)
  }

  const pool = published
    .filter(p => !chosenIds.has(p.id))
    .sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)) || b.createdAt.localeCompare(a.createdAt))

  const fill = (respectCap: boolean, photosOnly: boolean, target: number) => {
    let progress = true
    while (chosen.length < target && progress) {
      progress = false
      // One pass takes at most one item per maker, which rotates across makers.
      const makersThisPass = new Set<string>()
      const candidates = pool.filter(p => !chosenIds.has(p.id) && (!photosOnly || hasPhoto(p)))
      const ordered = [
        ...candidates.filter(p => !usedCategories.has(p.category)),
        ...candidates.filter(p => usedCategories.has(p.category)),
      ]
      for (const p of ordered) {
        if (chosen.length >= target) break
        const key = makerKey(p)
        if (makersThisPass.has(key)) continue
        if (respectCap && (perMaker.get(key) ?? 0) >= MAX_PER_MAKER) continue
        // Prefer a category not yet shown, unless this maker has nothing new to offer.
        if (usedCategories.has(p.category) && ordered.some(o => !chosenIds.has(o.id) && makerKey(o) === key && !usedCategories.has(o.category) && !makersThisPass.has(makerKey(o)))) continue
        chosen.push(p)
        chosenIds.add(p.id)
        makersThisPass.add(key)
        perMaker.set(key, (perMaker.get(key) ?? 0) + 1)
        usedCategories.add(p.category)
        progress = true
      }
    }
  }

  // Photos first, capped per maker.
  fill(true, true, MAX_FEATURED)
  // Then items without photos, still capped, until we have at least six.
  if (chosen.length < MIN_FEATURED) fill(true, false, MIN_FEATURED)
  // Too few makers: relax the cap to reach six.
  if (chosen.length < MIN_FEATURED) fill(false, true, MIN_FEATURED)
  if (chosen.length < MIN_FEATURED) fill(false, false, MIN_FEATURED)

  // Show photographed items first within the set, keeping pins at the front.
  const pinnedIds = new Set(pinned.map(p => p.id))
  const rest = chosen.filter(p => !pinnedIds.has(p.id)).sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)))
  return [...pinned, ...rest]
}
