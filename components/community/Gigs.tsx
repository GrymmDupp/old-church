import type { VendorGig } from '@/lib/types/booking'
import { Card, H2, muted, link } from './ui'

// The only place a community account touches wedding data: logistics for bookings they were hired on.
export default function Gigs({ gigs, standalone = false }: { gigs: VendorGig[]; standalone?: boolean }) {
  if (!gigs.length && !standalone) return null
  return (
    <section>
      <H2>My vendor gigs</H2>
      {!gigs.length ? <p style={muted}>No gigs assigned to you.</p> : gigs.map(g => (
        <Card key={g.vendorId}>
          <strong>{g.coupleNames}</strong>{g.role ? ' · ' + g.role : ''}
          <div style={muted}>{g.eventDate || 'Date to be confirmed'}{g.ceremonyTime ? ' · ceremony ' + g.ceremonyTime : ''}</div>
          {g.token
            ? <p style={{ margin: '8px 0 0' }}><a href={'/vendor/' + g.token} style={link}>Open the logistics view for this booking</a></p>
            : <p style={{ ...muted, margin: '8px 0 0' }}>The owner has not issued your logistics link yet.</p>}
        </Card>
      ))}
      <p style={muted}>You were hired for these bookings as a vendor. You see load-in logistics only: no payments, guest lists or personal details.</p>
    </section>
  )
}
