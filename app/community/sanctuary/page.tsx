import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getSanctuaryContext } from '@/lib/data/sanctuary'
import { getPrivacyLockSettings } from '@/lib/data/bos'
import { getReminderPrefs } from '@/lib/data/reminders'
import { listAudioPractices } from '@/lib/data/audio-practices'
import type { ShelfItem } from '@/lib/community/sanctuary/room'
import { resolveCompendiumBookmark } from '@/lib/community/sanctuary/shelf-links'
import SanctuaryClient from '@/components/community/sanctuary/SanctuaryClient'
import { loadLivingSky } from '@/lib/community/living-sky'
import { DEFAULT_TZ } from '@/lib/community/sky'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'The Sanctuary · The Purple Door Compendium',
}

export default async function SanctuaryPage({ searchParams }: { searchParams?: { sky?: string } }) {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  const [ctx, lock, reminderPrefs, practices] = await Promise.all([
    getSanctuaryContext(),
    getPrivacyLockSettings(),
    getReminderPrefs(),
    listAudioPractices(),
  ])

  // Book of Shadows titles and bodies are never put in the Sanctuary page payload. The client loads them
  // from /api/community/bos/entries only after this device confirms no PIN lock applies or the session is unlocked.
  // (The Book of Shadows page itself sends its entries and hides them client-side behind BosLockGate.)
  const bosItems: ShelfItem[] = []
  const world = await loadLivingSky({ timeZone: reminderPrefs.timezone || DEFAULT_TZ, mock: typeof searchParams?.sky === 'string' ? searchParams.sky : null })

  const compendiumItems: ShelfItem[] = ctx.bookmarks
    .filter(b => b.targetKind === 'codex')
    .slice(0, 16)
    .map(resolveCompendiumBookmark)

  return (
    <SanctuaryClient
      world={world}
      initialSettings={ctx.settings}
      bosTitle={ctx.bosTitle}
      bosTheme={ctx.bosTheme}
      experienceMode={ctx.experienceMode}
      neutralInApp={ctx.neutralInApp}
      guilds={ctx.guilds}
      bookmarks={ctx.bookmarks}
      sky={ctx.sky}
      hemisphere={reminderPrefs.hemisphere}
      shelfItems={[...bosItems, ...compendiumItems]}
      serverLock={{ lockEnabled: lock.lockEnabled, lockScope: lock.lockScope, lockAfterMinutes: lock.lockAfterMinutes }}
      practices={practices.filter(p => p.published)}
    />
  )
}
