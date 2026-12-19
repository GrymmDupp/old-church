import { page, H1, muted, link } from '@/components/community/ui'
import { listAncestorRemembrances } from '@/lib/data/ancestors'
import { getAncestorCodexGroups } from '@/lib/community/ancestors'
import { getMemberLocale } from '@/lib/data/bos'
import AncestorsClient from '@/components/community/AncestorsClient'

export const dynamic = 'force-dynamic'

export default async function AncestorsPage() {
  const [remembrances, locale] = await Promise.all([
    listAncestorRemembrances(),
    getMemberLocale().catch(() => null),
  ])
  const groups = getAncestorCodexGroups()

  const mapItem = (e: { id: string; name: string; summary: string; category?: string }) => ({
    id: e.id,
    name: e.name,
    summary: e.summary,
    href: '/community/resources/' + encodeURIComponent(e.category || 'ancestor') + '/' + encodeURIComponent(e.id),
  })

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community/guilds/guilds-ancestor-guild" style={link}>Ancestor Guild</a>
        {' · '}
        <a href="/community/guilds/guilds-ancestor-guild/learn" style={link}>Ancestor Learning Track →</a>
      </p>
      <H1>Ancestors &amp; Place-History Research</H1>
      <AncestorsClient
        initialRemembrances={remembrances}
        defaultRegionHint={locale?.stateCode || ''}
        historicalContextEntries={groups.historicalContext.map(mapItem)}
        ancestralPracticeEntries={groups.ancestralPractice.map(mapItem)}
      />
    </main>
  )
}
