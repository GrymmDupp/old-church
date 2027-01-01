import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getSanctuaryContext } from '@/lib/data/sanctuary'
import { listBosEntries, listMemberUploads } from '@/lib/data/bos'
import { listSanctuaryProjects, listWorkingTables } from '@/lib/data/sanctuary-projects'
import ProjectsStorageClient from '@/components/community/sanctuary/ProjectsStorageClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Projects & Research Storage · The Sanctuary · The Purple Door Compendium',
}

export default async function SanctuaryProjectsPage() {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  if (!canUseCodex(v)) redirect('/community')

  const [ctx, projData, workingTables, bosEntries, uploadRes] = await Promise.all([
    getSanctuaryContext(),
    listSanctuaryProjects(),
    listWorkingTables(),
    listBosEntries(),
    listMemberUploads(),
  ])

  return (
    <ProjectsStorageClient
      initialStorageStyle={ctx.settings.storageStyle}
      initialProjects={projData.projects}
      initialItemsByProject={projData.itemsByProject}
      initialSharesByProject={projData.sharesByProject}
      initialWorkingTables={workingTables}
      bosEntries={bosEntries.slice(0, 60).map(b => ({
        id: b.id,
        title: b.title || 'Untitled entry',
        entryDate: b.entryDate ?? '',
      }))}
      uploads={uploadRes.uploads.slice(0, 60).map(u => ({
        id: u.id,
        caption: u.title || u.originalName || u.altText || u.mimeType || 'Upload',
        kind: u.kind,
        mimeType: u.mimeType ?? '',
      }))}
      bosTitle={ctx.bosTitle}
    />
  )
}
