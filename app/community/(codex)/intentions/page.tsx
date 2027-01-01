import { page, H1, muted, link } from '@/components/community/ui'
import { INTENTION_INDEX, hrefForIntentionMatch, intentionStats } from '@/lib/community/intentions'
import IntentionExplorer, { type ResolvedIntention } from '@/components/community/IntentionExplorer'
import { visualForIntentionMatch } from '@/lib/community/intention-visuals'

export const dynamic = 'force-dynamic'

export default function IntentionsPage({ searchParams }: { searchParams: { intention?: string } }) {
  const stats = intentionStats()
  const resolved: ResolvedIntention[] = INTENTION_INDEX.intentions.map(group => {
    const matches: ResolvedIntention['matches'] = {}
    for (const [catKey, arr] of Object.entries(group.matches)) {
      matches[catKey] = arr.map(m => ({
        entry_id: m.entry_id,
        name: m.name,
        href: hrefForIntentionMatch(m),
        evidence: m.evidence,
        matched_field: m.matched_field,
        toxic: !!m.toxic,
        cultural_care_notice: m.cultural_care_notice ?? null,
        ...visualForIntentionMatch(catKey, m),
      }))
    }
    return {
      key: group.key,
      label: group.label,
      synonyms: group.synonyms,
      total: group.total,
      counts_by_category: group.counts_by_category,
      matches,
    }
  })

  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community Home</a> / <a href="/community/codex" style={link}>Compendium</a> / Search by Intention</p>
      <H1>Search by Intention</H1>
      <p style={muted}>
        Explore {stats.intentions} intentions and discover {stats.distinctEntries.toLocaleString()} related entries in The Purple Door Compendium.
        A red safety badge marks toxic plants, and cultural care notices mark practices that belong to specific communities.
      </p>
      <IntentionExplorer
        intentions={resolved}
        categories={INTENTION_INDEX.categories}
        initialIntention={searchParams.intention}
      />
    </main>
  )
}
