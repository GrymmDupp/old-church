import { notFound, redirect } from 'next/navigation'
import { rcategory, resource } from '@/lib/community/resources'
import { compendiumHrefForResource, compendiumShelfHref } from '@/lib/community/compendium-routes'

export const dynamic = 'force-dynamic'

export default function Category({ params, searchParams }: { params: { category: string }; searchParams: { q?: string; p?: string; pick?: string } }) {
  const c = rcategory(params.category)
  if (!c) notFound()
  if (c.id === 'intentions' && searchParams.pick) {
    const picked = resource(searchParams.pick)
    if (picked?.category === 'intentions') redirect(compendiumHrefForResource(picked))
  }
  const dest = compendiumShelfHref(c.id, c.codex)
  const qs = new URLSearchParams()
  if (searchParams.q) qs.set('q', searchParams.q.slice(0, 100))
  if (searchParams.p) qs.set('p', searchParams.p)
  const suffix = qs.toString()
  redirect(suffix ? dest + '?' + suffix : dest)
}
