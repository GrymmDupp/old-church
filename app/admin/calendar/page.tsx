import { notFound } from 'next/navigation'
import { WEDDINGS_ENABLED } from '@/lib/features'
import { checkAdmin } from '@/lib/data/admin'
import { listBookingsAdmin } from '@/lib/data/bookings'
import { getCalendarAdapter, MILESTONE_LABELS } from '@/lib/calendar/google'
import type { MilestoneKind } from '@/lib/types/booking'
import { AdminDenied } from '../AdminGate'

export const dynamic = 'force-dynamic'

const KINDS: MilestoneKind[] = ['tour', 'deposit_due', 'final_payment', 'rehearsal', 'wedding_day']

// Calendar milestone stubs: shows what would be pushed to Google Calendar. The adapter
// is a no-op that logs; nothing is created in Google.
export default async function CalendarMilestones() {
  if (!WEDDINGS_ENABLED) notFound()
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const { bookings } = await listBookingsAdmin()
  const adapter = getCalendarAdapter()
  const booked = bookings.filter(b => ['booked', 'planning', 'complete'].includes(b.stage) && b.eventDate)
  const results = await Promise.all(booked.map(b => adapter.createMilestone({
    bookingId: b.id, coupleNames: b.coupleNames, kind: 'wedding_day', startsAt: b.eventDate + 'T12:00:00',
  })))

  return (
    <main style={{ maxWidth: 800, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <a href="/admin" style={{ color: 'var(--accent)' }}>← Tracker</a>
      <h1>Calendar milestones</h1>
      <p style={{ fontSize: 14, background: 'var(--raised)', padding: '8px 12px', borderRadius: 'var(--radius)' }}>
        Stub: Google Calendar isn’t connected. Milestones are logged on the server only.
      </p>
      <p>Milestone types: {KINDS.map(k => MILESTONE_LABELS[k]).join(', ')}.</p>
      <ul style={{ lineHeight: 1.8 }}>
        {booked.map((b, i) => (
          <li key={b.id}><strong>{b.coupleNames}</strong> — {MILESTONE_LABELS.wedding_day} {b.eventDate} {b.ceremonyTime} · {results[i].message}</li>
        ))}
      </ul>
    </main>
  )
}
