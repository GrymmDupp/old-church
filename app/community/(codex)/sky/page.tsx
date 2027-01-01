import { getSkySnapshot, DEFAULT_TZ } from '@/lib/community/sky'
import { canvaSkySet } from '@/lib/community/canva-assets'
import { getReminderPrefs } from '@/lib/data/reminders'
import SkyExperience from '@/components/community/sky/SkyExperience'
import { buildSkyPageModel, safeTimeZone } from '@/components/community/sky/model'
import { loadLivingSky } from '@/lib/community/living-sky'

export const dynamic = 'force-dynamic'

export default async function SkyPage({ searchParams }: { searchParams?: { sky?: string } }) {
  const prefs = await getReminderPrefs()
  const timeZone = safeTimeZone(prefs.timezone || DEFAULT_TZ)
  const hemisphere = prefs.hemisphere === 'south' ? 'south' : 'north'
  const model = buildSkyPageModel(new Date(), timeZone, hemisphere)
  const sky = getSkySnapshot(new Date(), timeZone)
  const living = await loadLivingSky({ timeZone, mock: typeof searchParams?.sky === 'string' ? searchParams.sky : null })

  // The Solstice Gathering was Sunday, December 20, 2026. Do not show it after that day.
  const showSolstice =
    sky.nextSabbat?.slug === 'yule' &&
    sky.localDate <= '2026-12-20'

  const grimoireSets = [
    canvaSkySet('Phases of Moon'),
    canvaSkySet('Ostara'),
    canvaSkySet('Samhain'),
    canvaSkySet('Yule'),
  ]
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .map(s => ({
      id: s.id,
      title: s.title,
      items: s.items.map(it => ({ src: it.src, description: it.description, page: it.page })),
    }))

  return (
    <SkyExperience
      initial={model}
      timeZone={timeZone}
      hemisphere={hemisphere}
      grimoireSets={grimoireSets}
      showSolstice={showSolstice}
      living={living}
    />
  )
}
