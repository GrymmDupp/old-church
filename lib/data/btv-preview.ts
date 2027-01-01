import 'server-only'
import { notFound, redirect } from 'next/navigation'
import { getSession } from '@/lib/auth/session'
import { createServiceSupabase } from '@/lib/supabase/server'
import { getPublicShopCatalog } from '@/lib/data/beyond-the-veil'
import { hasRealPhoto } from '@/lib/beyond-the-veil/photo-src'
import type { BtvSceneProduct } from '@/components/community/scenes/BeyondTheVeil/types'
import type { Metadata } from 'next'

export const AMULET_SLUG = 'btv-harvest-11-the-veil-casters-amulet-by-siege-dupp'
export const DOLL_SLUG = 'btv-harvest-04-certified-haunted-doll'

export function previewMetadata(title: string): Metadata {
  return {
    title: title + ' · Beyond the Veil preview',
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  }
}

export async function loadPreview(path: string) {
  const session = await getSession()
  if (!session) redirect('/login?next=' + encodeURIComponent(path))

  if (session.role !== 'admin') {
    const sb = createServiceSupabase()
    if (!sb) notFound()
    const { data, error } = await sb
      .from('btv_shop_admins')
      .select('id')
      .eq('user_id', session.userId)
      .eq('is_active', true)
      .maybeSingle()
    if (error || !data) notFound()
  }

  const { products } = await getPublicShopCatalog()
  const priority = (slug: string) => (slug === AMULET_SLUG ? 0 : slug === DOLL_SLUG ? 1 : 2)
  const ordered = [...products].sort((a, b) => {
    const photoOrder = Number(hasRealPhoto(b)) - Number(hasRealPhoto(a))
    return photoOrder || priority(a.slug) - priority(b.slug)
  })

  const sceneProducts: BtvSceneProduct[] = ordered
    .map(p => {
      const pending = Boolean(p.pricePending) || p.priceCents === null
      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        category: p.category,
        story: p.story,
        makerName: p.maker?.studioName || 'Beyond the Veil',
        priceCents: pending ? null : p.priceCents,
        pricePending: pending,
        photos: p.photos.filter(photo => typeof photo === 'string' && photo.trim().length > 0),
      }
    })

  let amulet = sceneProducts.find(p => p.slug === AMULET_SLUG)
  let doll = sceneProducts.find(p => p.slug === DOLL_SLUG)
  if (!doll) {
    const houseIds = new Set(products.filter(p => !p.makerId && hasRealPhoto(p)).map(p => p.id))
    doll = sceneProducts.find(p => houseIds.has(p.id))
  }
  return { products: sceneProducts, samples: [amulet, doll].filter((p): p is BtvSceneProduct => Boolean(p)) }
}
