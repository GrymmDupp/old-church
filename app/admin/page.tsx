import { checkOfficeAccess } from '@/lib/data/admin'
import { listBookingsAdmin } from '@/lib/data/bookings'
import Tracker from './Tracker'
import IntakeForm from './IntakeForm'
import { AdminDenied, DemoBanner } from './AdminGate'
import { WEDDINGS_ENABLED } from '@/lib/features'
import CommunityAdminHome from './CommunityAdminHome'
import BetaPulseCard from '@/components/admin/BetaPulseCard'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const office = await checkOfficeAccess()
  if (!office.ok) return <AdminDenied check={office} />
  // Stewards NEVER see the wedding client tracker, even if WEDDINGS_ENABLED were ever toggled on.
  if (office.role === 'steward' || !WEDDINGS_ENABLED) {
    return <CommunityAdminHome role={office.role} />
  }
  const { bookings, source } = await listBookingsAdmin()

  return (
    <main style={{ maxWidth: 1200, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ margin: 0 }}>Client Tracker</h1>
        <a href="/admin/calendar" style={{ color: 'var(--accent)' }}>Calendar milestones →</a>
        {' · '}
        <a href="/admin/community-sources" style={{ color: 'var(--accent)' }}>Community sources →</a>
        {' · '}
        <a href="/admin/chat" style={{ color: 'var(--accent)' }}>Chat moderation →</a>
        {' · '}
        <a href="/admin/feedback" style={{ color: 'var(--accent)' }}>Community feedback →</a>
        {' · '}
        <a href="/admin/guilds" style={{ color: 'var(--accent)' }}>Guild progression →</a>
        {' · '}
        <a href="/admin/ezine" style={{ color: 'var(--accent)' }}>eZine editor →</a>
      </div>
      <DemoBanner show={source === 'mock'} />
      <p style={{ fontSize: 14, color: 'var(--muted)' }}>
        Moving a booking to <strong>Booked</strong> requires a recorded deposit. It creates the couple’s account invite and their guest/vendor share links.
      </p>
      <BetaPulseCard />
      <Tracker bookings={bookings} />
      <IntakeForm />
    </main>
  )
}
