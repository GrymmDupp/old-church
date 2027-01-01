import { page, H1, muted, link } from '@/components/community/ui'
import { CANVA_PLANT_PLATES, CANVA_WORT_CARDS, CANVA_STONE_PLATES } from '@/lib/community/canva-assets'
import CompendiumPlateGallery from '@/components/community/CompendiumPlateGallery'
import WortcunningWednesdaySpotlight from '@/components/community/WortcunningWednesdaySpotlight'
import { parseWortcunningOffset, wortcunningFeature } from '@/lib/community/wortcunning-wednesday'

export const dynamic = 'force-dynamic'

export default function CodexPlatesPage({ searchParams }: { searchParams?: { tab?: string; ww?: string } }) {
  const initialTab = searchParams?.tab === 'worts' || searchParams?.tab === 'stones' ? searchParams.tab : 'plants'
  const offset = parseWortcunningOffset(searchParams?.ww)
  const feature = wortcunningFeature(offset)
  const upcoming = [1, 2, 3, 4].map(i => wortcunningFeature(offset + i))
  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community/codex" style={link}>Compendium</a> / Illustrated Plate Galleries
      </p>
      <H1>Illustrated Plate Galleries</H1>
      <p style={muted}>
        Original Herbalist &amp; Alchemist Guild plates from The Purple Door archives: {CANVA_PLANT_PLATES.length} Plants A–C plates, {CANVA_WORT_CARDS.length} Wortcunning Wednesday plates, and {CANVA_STONE_PLATES.length} Alchemist Stones plates. Always verify plant toxicity and never ingest wild herbs without expert guidance.
      </p>
      <WortcunningWednesdaySpotlight feature={feature} upcoming={upcoming} />
      <CompendiumPlateGallery
        plants={CANVA_PLANT_PLATES}
        worts={CANVA_WORT_CARDS}
        stones={CANVA_STONE_PLATES}
        initialTab={initialTab}
      />
    </main>
  )
}
