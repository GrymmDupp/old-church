import { notFound, redirect } from 'next/navigation'
import { resource } from '@/lib/community/resources'
import { compendiumHrefForResource } from '@/lib/community/compendium-routes'

export const dynamic = 'force-dynamic'

export default function ResourcePage({ params }: { params: { category: string; id: string } }) {
  const r = resource(params.id)
  if (!r || r.category !== params.category) notFound()
  redirect(compendiumHrefForResource(r))
}
