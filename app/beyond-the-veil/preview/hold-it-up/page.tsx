import PreviewScenes from '@/components/beyond-the-veil/PreviewScenes'
import { loadPreview, previewMetadata } from '@/lib/data/btv-preview'

export const dynamic = 'force-dynamic'
export const metadata = previewMetadata('Hold it up to the light')

export default async function PreviewPage() {
  const data = await loadPreview('/beyond-the-veil/preview/hold-it-up')
  return <PreviewScenes mode="hold-it-up" products={data.samples} />
}
