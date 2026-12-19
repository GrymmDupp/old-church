import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getSanctuaryContext } from '@/lib/data/sanctuary'
import SanctuaryClient from '@/components/community/sanctuary/SanctuaryClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'The Sanctuary · The Purple Door Compendium',
}

export default async function SanctuaryPage() {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  const ctx = await getSanctuaryContext()

  return (
    <SanctuaryClient
      initialSettings={ctx.settings}
      bosTitle={ctx.bosTitle}
      bosTheme={ctx.bosTheme}
      experienceMode={ctx.experienceMode}
      neutralInApp={ctx.neutralInApp}
      guilds={ctx.guilds}
      bookmarks={ctx.bookmarks}
      sky={ctx.sky}
    />
  )
}
