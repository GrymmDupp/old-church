import '../office-events.css'
import { notFound } from 'next/navigation'
import { checkAdmin } from '@/lib/data/admin'
import { AdminDenied, DemoBanner } from '../../AdminGate'
import { getOfficeEventDetail } from '@/lib/data/office-events'
import OfficeEventDetailClient from '@/components/admin/OfficeEventDetailClient'

export const dynamic = 'force-dynamic'

export default async function AdminEventDetailPage({ params }: { params: { id: string } }) {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const detail = await getOfficeEventDetail(params.id)
  if (!detail.event) notFound()

  return (
    <main>
      <DemoBanner show={admin.demo} />
      <OfficeEventDetailClient
        event={detail.event}
        initialNotes={detail.notes}
        initialAttendees={detail.attendees}
        venueBusyForDate={detail.venueBusyForDate}
        guildPosts={detail.guildPosts}
        migrationPending={detail.migrationPending}
      />
    </main>
  )
}
