import { redirect } from 'next/navigation'
import PreviewScenes from '@/components/beyond-the-veil/PreviewScenes'
import { loadPreview, previewMetadata } from '@/lib/data/btv-preview'
import { BTV_SCENES_PUBLIC } from '@/lib/beyond-the-veil/types'

export const dynamic = 'force-dynamic'
export const metadata = previewMetadata('Step inside')

export default async function PreviewPage() {
  if (BTV_SCENES_PUBLIC) redirect('/beyond-the-veil/step-inside')
  const data = await loadPreview('/beyond-the-veil/preview/step-inside')
  return <PreviewScenes mode="step-inside" products={data.products} />
}
