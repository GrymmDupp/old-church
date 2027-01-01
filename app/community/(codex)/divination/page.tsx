import { page, H1, muted, link } from '@/components/community/ui'
import { getDivinationPrefs, listDivinationDraws, localDateIso } from '@/lib/data/divination'
import { getMemberPreferences } from '@/lib/data/bos'
import { getSkySnapshot } from '@/lib/community/sky'
import DivinationTable from '@/components/community/DivinationTable'
import OracleDeckStudio from '@/components/community/OracleDeckStudio'
import { GUSSY_TAROT, GRYMM_ORACLE } from '@/lib/community/canva-assets'

export const dynamic = 'force-dynamic'

export default async function DivinationPage() {
  const [prefs, draws, memberPrefs] = await Promise.all([
    getDivinationPrefs(),
    listDivinationDraws(100),
    getMemberPreferences(),
  ])
  const sky = getSkySnapshot()
  const moonSummary = `Tonight: ${sky.moon.glyph} ${sky.moon.phase} (${sky.moon.illuminationPct}% illuminated) · ${sky.wheel.theme}.`

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community</a> · <a href="/community/guilds/guilds-divination-guild" style={link}>Divination Guild</a>
      </p>
      <H1>Tarot &amp; Rune Draw</H1>
      <p style={muted}>
        Draw from the 78-card Rider–Waite–Smith Tarot or 24 Elder Futhark Runes using our Compendium reference. Your draws, reflections, and gentle patterns stay strictly private — neither other members nor admins can see them.
      </p>

      <DivinationTable
        initialPrefs={prefs}
        initialDraws={draws}
        experienceMode={memberPrefs.experienceMode}
        todayIso={localDateIso()}
        moonSummary={moonSummary}
      />

      <OracleDeckStudio gussy={GUSSY_TAROT} grymm={GRYMM_ORACLE} />
    </main>
  )
}
