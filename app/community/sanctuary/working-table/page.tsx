import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getSanctuaryContext } from '@/lib/data/sanctuary'
import {
  duplicateWorkingTable,
  listSanctuaryProjects,
  listWorkingTables,
} from '@/lib/data/sanctuary-projects'
import {
  getCompendiumItemByKeeperId,
  getIntentionCorrespondences,
  isValidIntentionKey,
  listIntentionSummaries,
} from '@/lib/community/sanctuary/compendium-picker'
import WorkingTableClient from '@/components/community/sanctuary/WorkingTableClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Working Table & Craft a Working · The Sanctuary · The Purple Door Compendium',
}

export default async function WorkingTablePage({
  searchParams,
}: {
  searchParams?: { intention?: string; add?: string; template?: string; new?: string }
}) {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  if (searchParams?.template) {
    const dup = await duplicateWorkingTable(searchParams.template, { fromTemplate: true })
    if (dup.ok) {
      redirect('/community/sanctuary/working-table/' + encodeURIComponent(dup.table.id))
    }
  }

  const [ctx, tables, projData] = await Promise.all([
    getSanctuaryContext(),
    listWorkingTables(),
    listSanctuaryProjects(),
  ])

  // A visit reopens the last saved table instead of starting a blank one.
  // A new table is created only when the person chooses "+ New Table" (?new=1),
  // or arrives with an intention, a Compendium item, or a template.
  const wantsNew = searchParams?.new === '1' || Boolean(searchParams?.intention) || Boolean(searchParams?.add)
  if (!wantsNew) {
    const resume = tables.find(t => !t.isTemplate) ?? tables[0]
    if (resume) {
      redirect('/community/sanctuary/working-table/' + encodeURIComponent(resume.id))
    }
  }

  const intentions = listIntentionSummaries()
  const rawIntention = searchParams?.intention?.trim() ?? ''
  const initialIntentionKey = rawIntention && isValidIntentionKey(rawIntention) ? rawIntention : null
  const initialByZone = initialIntentionKey ? getIntentionCorrespondences(initialIntentionKey).byZone : null
  const initialPreloadItem = searchParams?.add?.trim()
    ? getCompendiumItemByKeeperId(searchParams.add.trim())
    : null

  return (
    <WorkingTableClient
      initialTable={null}
      initialTables={tables}
      projects={projData.projects}
      intentions={intentions}
      initialIntentionKey={initialIntentionKey}
      initialPreloadItem={initialPreloadItem}
      initialByZone={initialByZone}
      sky={ctx.sky}
      experienceMode={ctx.experienceMode}
      bosTitle={ctx.bosTitle}
      altarAccent={ctx.settings.altarAccent}
    />
  )
}
