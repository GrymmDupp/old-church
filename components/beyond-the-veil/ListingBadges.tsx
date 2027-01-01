import type { BtvProduct } from '@/lib/beyond-the-veil/types'

export function fundraiserLabel(product: Pick<BtvProduct, 'subtitle'>): string | null {
  const subtitle = product.subtitle ?? ''
  if (!subtitle.startsWith('Open the Threshold fundraiser')) return null
  return subtitle
}

export function isConsultFirst(product: Pick<BtvProduct, 'subtitle'>): boolean {
  return (product.subtitle ?? '').trim() === 'Consult first'
}

export default function ListingBadges({ product }: { product: Pick<BtvProduct, 'subtitle'> }) {
  const fundraiser = fundraiserLabel(product)
  const consult = isConsultFirst(product)
  if (!fundraiser && !consult) return null
  return (
    <div className="btv-badges">
      {fundraiser && <span className="btv-badge">{fundraiser}</span>}
      {consult && <span className="btv-badge">Consult first</span>}
    </div>
  )
}
