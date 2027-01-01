import { notFound, redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getSanctuaryContext } from '@/lib/data/sanctuary'
import {
  getWorkingTable,
  listSanctuaryProjects,
  listWorkingTables,
} from '@/lib/data/sanctuary-projects'
import {
  getIntentionCorrespondences,
  listIntentionSummaries,
} from '@/lib/community/sanctuary/compendium-picker'
import WorkingTableClient from '@/components/community/sanctuary/WorkingTableClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Working Table · The Sanctuary · The Purple Door Compendium',
}

export default async function WorkingTableDetailPage({
  params,
}: {
  params: { tableId: string }
}) {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  const [table, ctx, tables, projData] = await Promise.all([
    getWorkingTable(params.tableId),
    getSanctuaryContext(),
    listWorkingTables(),
    listSanctuaryProjects(),
  ])

  if (!table) notFound()

  const intentions = listIntentionSummaries()
  const initialByZone = table.intentionKey ? getIntentionCorrespondences(table.intentionKey).byZone : null

  return (
    <WorkingTableClient
      initialTable={table}
      initialTables={tables}
      projects={projData.projects}
      intentions={intentions}
      initialIntentionKey={table.intentionKey}
      initialPreloadItem={null}
      initialByZone={initialByZone}
      sky={ctx.sky}
      experienceMode={ctx.experienceMode}
      bosTitle={ctx.bosTitle}
      altarAccent={ctx.settings.altarAccent}
    />
  )
}
