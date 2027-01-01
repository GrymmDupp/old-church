import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import PreviewScenes from '@/components/beyond-the-veil/PreviewScenes'
import { loadSceneProduct } from '@/lib/data/btv-scenes'
import { BTV_SCENES_PUBLIC } from '@/lib/beyond-the-veil/types'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  if (!BTV_SCENES_PUBLIC) return {}
  const product = await loadSceneProduct(params.slug)
  if (!product) return {}
  const title = product.title + ' · Hold it up to the light · Beyond the Veil'
  const description = 'Take a closer look at ' + product.title + ' from Beyond the Veil.'
  const path = '/beyond-the-veil/hold-it-up/' + encodeURIComponent(product.slug)
  return {
    title,
    description,
    alternates: { canonical: path },
    ...btvSocialMetadata(title, description, path),
  }
}

export default async function HoldItUpPage({ params }: { params: { slug: string } }) {
  if (!BTV_SCENES_PUBLIC) notFound()
  const product = await loadSceneProduct(params.slug)
  if (!product) notFound()
  return (
    <PreviewScenes
      key={product.id}
      mode="hold-it-up"
      products={[product]}
      exitPath={'/beyond-the-veil/p/' + encodeURIComponent(product.slug)}
    />
  )
}
