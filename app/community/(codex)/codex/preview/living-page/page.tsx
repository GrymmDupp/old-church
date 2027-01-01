import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { livingPreviewAccess, LIVING_PREVIEW_PATH } from '@/lib/auth/living-compendium-preview'
import './preview.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Living page preview · The Purple Door Compendium',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
}

export default async function LivingPagePreview() {
  const access = await livingPreviewAccess()
  if (access === 'signed_out') redirect('/login?next=' + encodeURIComponent(LIVING_PREVIEW_PATH))
  if (access !== 'allowed') notFound()

  return (
    <div className="living-preview-root">
      <iframe
        title="Living Compendium preview"
        src={LIVING_PREVIEW_PATH + '/content'}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
      />
    </div>
  )
}
