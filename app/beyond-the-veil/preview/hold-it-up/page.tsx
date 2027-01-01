import { redirect } from 'next/navigation'
import PreviewScenes from '@/components/beyond-the-veil/PreviewScenes'
import { loadPreview, previewMetadata } from '@/lib/data/btv-preview'
import { BTV_SCENES_PUBLIC } from '@/lib/beyond-the-veil/types'
import { AMULET_SLUG } from '@/lib/data/btv-scenes'

export const dynamic = 'force-dynamic'
export const metadata = previewMetadata('Hold it up to the light')

export default async function PreviewPage() {
  if (BTV_SCENES_PUBLIC) redirect('/beyond-the-veil/hold-it-up/' + AMULET_SLUG)
  const data = await loadPreview('/beyond-the-veil/preview/hold-it-up')
  return <PreviewScenes mode="hold-it-up" products={data.samples} />
}
