import { page, muted, link } from '@/components/community/ui'
import { INTENTION_INDEX, hrefForIntentionMatch } from '@/lib/community/intentions'
import IntentionExplorer, { type ResolvedIntention } from '@/components/community/IntentionExplorer'
import { visualForIntentionMatch } from '@/lib/community/intention-visuals'
import { reasonForIntentionMatch } from '@/lib/community/intention-reasons'
import '@/components/community/intentions.css'
import { publishedCompendiumEntries } from '@/lib/data/compendium-generated'
import { generatedFields, generatedSummary, generatedTags, safePlate } from '@/lib/community/glossarium'
import { normalizeGloss } from '@/lib/community/glossarium-shared'
import { glossCategoryArt } from '@/lib/community/glossarium-art'

const CATEGORY: Record<string, string> = {
  plants: 'plants', baneful: 'plants', worts: 'plants', minerals: 'crystals', crystals: 'crystals',
  colors: 'colors', deities: 'deities', moons: 'moons', 'full-moons': 'moons', 'new-moons': 'moons',
  tools: 'tools', wheel: 'sabbats', sabbats: 'sabbats', trees: 'tree_calendar', zodiac: 'zodiac',
}

function words(text: string): string {
  return ' ' + normalizeGloss(text).replace(/[^a-z0-9]+/g, ' ').trim() + ' '
}

export const dynamic = 'force-dynamic'

export default async function IntentionsPage({ searchParams }: { searchParams: { intention?: string } }) {
  const generated = await publishedCompendiumEntries()
  const resolved: ResolvedIntention[] = INTENTION_INDEX.intentions.map(group => {
    const matches: ResolvedIntention['matches'] = {}
    for (const [catKey, arr] of Object.entries(group.matches)) {
      matches[catKey] = arr.map(m => {
        const visual = visualForIntentionMatch(catKey, m)
        return {
        entry_id: m.entry_id,
        name: m.name,
        href: hrefForIntentionMatch(m),
        evidence: m.evidence,
        matched_field: m.matched_field,
        toxic: !!m.toxic,
        cultural_care_notice: m.cultural_care_notice ?? null,
        verified: Boolean(m.app_codex_ids?.length),
        ...visual,
        reason: reasonForIntentionMatch(group, m, visual.summary),
        }
      })
    }
    let total = group.total
    const counts = { ...group.counts_by_category }
    const intentionWords = [group.label, group.key.replace(/-/g, ' '), ...group.synonyms].map(words).filter(w => w.trim())
    for (const e of generated) {
      const associations = words(generatedTags(e).join(' | '))
      if (!intentionWords.some(w => associations.includes(w))) continue
      const candidate = CATEGORY[e.category.toLowerCase()] ?? e.category.toLowerCase()
      const cat = INTENTION_INDEX.categories.some(c => c.key === candidate) ? candidate : 'terms'
      const id = 'generated-' + e.slug
      const plate = safePlate(e.plate_image_url)
      const safety = generatedFields(e).find(f => /safety|warning|health risks/i.test(f.label))?.value
      const toxic = generatedFields(e).some(f => f.label.toLowerCase() === 'toxic' && /^(true|yes)$/i.test(f.value))
      const culture = generatedFields(e).find(f => /culture notice|cultural care/i.test(f.label))?.value
      matches[cat] = [...(matches[cat] ?? []), {
        entry_id: id,
        name: e.name,
        href: '/community/codex/term/' + e.slug,
        evidence: generatedTags(e).join(' · '),
        matched_field: 'Associations',
        toxic,
        cultural_care_notice: culture ?? null,
        image: plate ?? null,
        fallbackImage: glossCategoryArt(e.category).src,
        swatch: null,
        summary: generatedSummary(e),
        warning: toxic ? safety ?? 'Toxic / baneful. Lore and identification only; never ingest, burn or prepare.' : null,
      }]
      total += 1
      counts[cat] = (counts[cat] ?? 0) + 1
    }
    return {
      key: group.key,
      label: group.label,
      synonyms: group.synonyms,
      total,
      counts_by_category: counts,
      matches,
    }
  })

  return (
    <main style={page} className="intentions-page">
      <p style={muted}><a href="/community" style={link}>Community Home</a> / <a href="/community/codex" style={link}>Compendium</a> / Intentions</p>
      <IntentionExplorer
        intentions={resolved}
        categories={INTENTION_INDEX.categories}
        initialIntention={searchParams.intention}
      />
    </main>
  )
}
