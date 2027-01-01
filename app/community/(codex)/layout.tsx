import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'

export const dynamic = 'force-dynamic'

// Everything under this group is community-member content. Vendor-only accounts get their gigs page instead.
export default async function CodexGroupLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer()
  if (!canUseCodex(v)) redirect('/community')
  return <>{children}</>
}
