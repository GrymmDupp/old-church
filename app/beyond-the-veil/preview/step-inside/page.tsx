import PreviewScenes from '@/components/beyond-the-veil/PreviewScenes'
import { loadPreview, previewMetadata } from '@/lib/data/btv-preview'

export const dynamic = 'force-dynamic'
export const metadata = previewMetadata('Step inside')

export default async function PreviewPage() {
  const data = await loadPreview('/beyond-the-veil/preview/step-inside')
  return <PreviewScenes mode="step-inside" products={data.products} />
}
