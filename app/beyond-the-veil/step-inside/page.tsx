import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PreviewScenes from '@/components/beyond-the-veil/PreviewScenes'
import { loadPublicScenes } from '@/lib/data/btv-scenes'
import { BTV_SCENES_PUBLIC } from '@/lib/beyond-the-veil/types'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'

export const dynamic = 'force-dynamic'

export function generateMetadata(): Metadata {
  if (!BTV_SCENES_PUBLIC) return {}
  const title = 'Step inside the shop · Beyond the Veil'
  const description = 'Come wander through the shelves at Beyond the Veil, 101 Main St, Horton, Michigan.'
  return {
    title,
    description,
    alternates: { canonical: '/beyond-the-veil/step-inside' },
    ...btvSocialMetadata(title, description, '/beyond-the-veil/step-inside'),
  }
}

export default async function StepInsidePage() {
  if (!BTV_SCENES_PUBLIC) notFound()
  const { products } = await loadPublicScenes()
  return <PreviewScenes mode="step-inside" products={products} />
}
