import '../office-events.css'
import { checkOfficeAccess } from '@/lib/data/admin'
import { AdminDenied, DemoBanner } from '../../AdminGate'
import { listGuildPostOptions, listOfficeDashboardData } from '@/lib/data/office-events'
import OfficeEventForm from '@/components/admin/OfficeEventForm'
import { todayDate } from '@/lib/community/events'

export const dynamic = 'force-dynamic'

export default async function AdminNewEventPage() {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return <AdminDenied check={admin} />
  const [guildPosts, dash] = await Promise.all([listGuildPostOptions(), listOfficeDashboardData()])

  return (
    <main className="oe-wrap">
      <DemoBanner show={admin.demo} />
      <p className="oe-crumb">
        <a href="/admin">← Owner area</a>
        <span>·</span>
        <a href="/admin/events">Office Event Dashboard</a>
      </p>
      <header className="oe-head">
        <div>
          <p className="oe-eyebrow">Office Event Dashboard</p>
          <h1 className="oe-title">New Community Gathering</h1>
          <p className="oe-sub">Add a public gathering for The Old Church with the Purple Door. Private wedding bookings stay in Celebrations Wedding Chapel.</p>
        </div>
      </header>
      <section className="oe-panel">
        <OfficeEventForm
          mode="create"
          guildPosts={guildPosts}
          migrationPending={dash.migrationPending}
          initial={{
            title: '',
            series: 'bond-fyre',
            dateStr: todayDate(),
            startTime: '17:30',
            endTime: '19:30',
            allDay: false,
            location: 'The Old Church with the Purple Door, 101 Main St, Horton, MI',
            virtualUrl: '',
            eventFormat: 'in_person',
            hostName: 'Gussy & Grymm',
            guildSlug: '',
            guildPostId: '',
            blurb: '',
            body: '',
            imageUrl: '/events/type-bond-fyre.jpg',
            capacity: '',
            rsvpOpen: true,
            waitlistEnabled: true,
            status: 'published',
            visibility: 'community',
          }}
        />
      </section>
    </main>
  )
}
