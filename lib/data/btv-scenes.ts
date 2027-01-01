import 'server-only'
import { cache } from 'react'
import { getSession } from '@/lib/auth/session'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getPublicProductBySlug, getPublicShopCatalog } from '@/lib/data/beyond-the-veil'
import { hasRealPhoto } from '@/lib/beyond-the-veil/photo-src'
import { BTV_SCENES_PUBLIC, hidePendingPrices, type BtvProduct } from '@/lib/beyond-the-veil/types'
import type { BtvSceneProduct } from '@/components/community/scenes/BeyondTheVeil/types'

export const AMULET_SLUG = 'btv-harvest-11-the-veil-casters-amulet-by-siege-dupp'
export const DOLL_SLUG = 'btv-harvest-04-certified-haunted-doll'

export function toSceneProduct(p: BtvProduct): BtvSceneProduct {
  const pending = Boolean(p.pricePending) || p.priceCents === null
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    category: p.category,
    story: pending ? hidePendingPrices(p.story) : p.story,
    makerName: p.maker?.studioName || 'Beyond the Veil',
    priceCents: pending ? null : p.priceCents,
    pricePending: pending,
    photos: p.photos.filter(photo => typeof photo === 'string' && photo.trim().length > 0),
  }
}

export async function loadPublicScenes() {
  const { products } = await getPublicShopCatalog()
  const priority = (slug: string) => (slug === AMULET_SLUG ? 0 : slug === DOLL_SLUG ? 1 : 2)
  const ordered = [...products].sort((a, b) => {
    const photoOrder = Number(hasRealPhoto(b)) - Number(hasRealPhoto(a))
    return photoOrder || priority(a.slug) - priority(b.slug)
  })
  const sceneProducts = ordered.map(toSceneProduct)

  const amulet = sceneProducts.find(p => p.slug === AMULET_SLUG)
  let doll = sceneProducts.find(p => p.slug === DOLL_SLUG)
  if (!doll) {
    const houseIds = new Set(products.filter(p => !p.makerId && hasRealPhoto(p)).map(p => p.id))
    doll = sceneProducts.find(p => houseIds.has(p.id))
  }
  return { products: sceneProducts, samples: [amulet, doll].filter((p): p is BtvSceneProduct => Boolean(p)) }
}

export const loadSceneProduct = cache(async (slug: string) => {
  const data = await getPublicProductBySlug(slug)
  return data ? toSceneProduct(data.product) : null
});

export const showSceneEntries = cache(async (): Promise<boolean> => {
  if (!BTV_SCENES_PUBLIC) return false
  const session = await getSession()
  if (!session) return true
  const sb = createServiceSupabase()
  if (!sb) return false
  const { data, error } = await sb
    .from('member_privacy_settings')
    .select('neutral_in_app')
    .eq('user_id', session.userId)
    .maybeSingle()
  if (error) return false
  return !data?.neutral_in_app
});
