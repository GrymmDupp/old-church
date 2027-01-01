'use server'

import { supplyListFromItems, type SupplyList } from '@/lib/shop/related-products'
import { getViewer, canUseCodex } from '@/lib/data/community'

export async function matchWorkingSuppliesAction(
  items: { name: string; keeperId?: string | null }[],
): Promise<SupplyList | null> {
  const viewer = await getViewer()
  if (viewer.kind === 'signed_out' || !canUseCodex(viewer)) return null
  const safe = items
    .slice(0, 40)
    .map(item => ({
      name: String(item.name ?? '').slice(0, 120),
      keeperId: item.keeperId ? String(item.keeperId).slice(0, 80) : null,
    }))
    .filter(item => item.name.trim())
  return supplyListFromItems(safe)
}
