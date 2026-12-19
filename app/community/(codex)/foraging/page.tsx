import { page, H1, muted, link } from '@/components/community/ui'
import { listForagingEntries } from '@/lib/data/foraging'
import { getMemberLocale } from '@/lib/data/bos'
import { getForageCodexOptions, getToxicCodexPlants } from '@/lib/community/foraging'
import { localDateIso } from '@/lib/data/divination'
import ForagingLogClient from '@/components/community/ForagingLogClient'

export const dynamic = 'force-dynamic'

export default async function ForagingPage() {
  const [entries, locale] = await Promise.all([
    listForagingEntries(100),
    getMemberLocale(),
  ])
  const codexOptions = getForageCodexOptions()
  const toxicPlants = getToxicCodexPlants()

  return (
    <main style={page}>
      <p style={muted}>
        <a href="/community" style={link}>Community</a> · <a href="/community/guilds/guilds-forager-guild" style={link}>Forager Guild</a>
      </p>
      <H1>Personal Foraging Log</H1>
      <p style={muted}>
        Your private field journal for plant, fungi, and nature observations. Location notes stay strictly private (never GPS, never shared on the map, never readable by admins), and uploaded photos have EXIF/GPS metadata stripped automatically.
      </p>

      <ForagingLogClient
        initialEntries={entries}
        codexOptions={codexOptions}
        toxicPlants={toxicPlants}
        defaultUsdaZone={locale.usdaZone}
        hemisphere="north"
        todayIso={localDateIso()}
      />
    </main>
  )
}
