import { checkAdmin } from '@/lib/data/admin'
import { listBookingsAdmin } from '@/lib/data/bookings'
import Tracker from './Tracker'
import IntakeForm from './IntakeForm'
import { AdminDenied, DemoBanner } from './AdminGate'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const { bookings, source } = await listBookingsAdmin()

  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 1200, margin: '32px auto', padding: 20, color: '#2c1810' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ color: '#4a1942', margin: 0 }}>Client Tracker</h1>
        <a href="/admin/calendar" style={{ color: '#4a1942' }}>Calendar milestones →</a>
        {' · '}
        <a href="/admin/community-sources" style={{ color: '#4a1942' }}>Community sources →</a>
        {' · '}
        <a href="/admin/chat" style={{ color: '#4a1942' }}>Chat moderation →</a>
      </div>
      <DemoBanner show={source === 'mock'} />
      <p style={{ fontSize: 14, color: '#666' }}>
        Moving a booking to <strong>Booked</strong> requires a recorded deposit. It creates the couple’s account invite and their guest/vendor share links.
      </p>
      <Tracker bookings={bookings} />
      <IntakeForm />
    </main>
  )
}
