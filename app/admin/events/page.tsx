import './office-events.css'
import { checkAdmin } from '@/lib/data/admin'
import { AdminDenied, DemoBanner } from '../AdminGate'
import { listOfficeDashboardData } from '@/lib/data/office-events'
import OfficeEventsClient from '@/components/admin/OfficeEventsClient'

export const dynamic = 'force-dynamic'

export default async function AdminEventsPage() {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const data = await listOfficeDashboardData()

  return (
    <main>
      <DemoBanner show={admin.demo} />
      <OfficeEventsClient
        events={data.events}
        venueBusyDates={data.venueBusyDates}
        lastSync={data.lastSync}
        migrationPending={data.migrationPending}
        today={data.today}
      />
    </main>
  )
}
