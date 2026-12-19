import { notFound } from 'next/navigation'
import { WEDDINGS_ENABLED } from '@/lib/features'
import { getVendorShare } from '@/lib/data/shares'
import PlaceholderNote from '@/components/venue/Placeholder'
import { VENUE, PLACEHOLDERS } from '@/lib/venue'

export const dynamic = 'force-dynamic'

export default async function VendorView({ params }: { params: { token: string } }) {
  if (!WEDDINGS_ENABLED) notFound()
  const share = await getVendorShare(params.token)
  if (!share) {
    return (
      <main style={{ maxWidth: 600, margin: '60px auto', padding: 20, color: 'var(--fg)', textAlign: 'center' }}>
        <h1>This link isn’t available</h1>
        <p>The vendor link may have expired or been turned off. Please check with the couple or the venue.</p>
      </main>
    )
  }
  const notes = share.vendor ? [share.vendor] : share.vendors

  return (
    <main style={{ maxWidth: 800, margin: '0 auto', padding: '40px 20px', color: 'var(--fg)', background: 'var(--bg)', minHeight: '100vh' }}>
      <header style={{ textAlign: 'center', marginBottom: 40 }}>
        <h1 style={{ margin: 0 }}>Vendor Expectations</h1>
        <p>The Old Church with the Purple Door</p>
        {share.vendor && <p style={{ fontSize: 18 }}>{share.vendor.name}{share.vendor.role ? ' · ' + share.vendor.role : ''}</p>}
      </header>

      <section style={{ background: 'var(--surface)', padding: 24, borderRadius: 'var(--radius)', marginBottom: 24, border: '1px solid var(--line)' }}>
        <h2 style={{ color: 'var(--accent)', marginTop: 0 }}>Event</h2>
        <ul style={{ lineHeight: 1.8 }}>
          <li><strong>Couple:</strong> {share.coupleNames}</li>
          <li><strong>Date:</strong> {share.eventDate || 'To be confirmed'}</li>
          <li><strong>Ceremony:</strong> {share.ceremonyTime || 'To be confirmed'}</li>
        </ul>
      </section>

      <section style={{ background: 'var(--surface)', padding: 24, borderRadius: 'var(--radius)', marginBottom: 24, border: '1px solid var(--line)' }}>
        <h2 style={{ color: 'var(--accent)', marginTop: 0 }}>What to Expect</h2>
        <ul style={{ lineHeight: 1.8 }}>
          <li><strong>Address:</strong> {VENUE.address} · <a href={VENUE.mapUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>Open in Maps</a></li>
          <li><strong>Venue size:</strong> weddings here are {VENUE.capacity}.</li>
          <li><strong>Timeline:</strong> Ceremony details and any reception block will be confirmed closer to the date.</li>
          <li><strong>Contact:</strong> the couple, or {VENUE.contactEmail}</li>
        </ul>
        <PlaceholderNote p={PLACEHOLDERS.loadIn} />
        <PlaceholderNote p={PLACEHOLDERS.parking} />
        <PlaceholderNote p={PLACEHOLDERS.vendorRules} />
      </section>

      <section style={{ background: 'var(--surface)', padding: 24, borderRadius: 'var(--radius)', border: '1px solid var(--line)' }}>
        <h2 style={{ color: 'var(--accent)', marginTop: 0 }}>Notes for This Event</h2>
        {notes.some(v => v.notes || v.loadInAt) ? (
          <ul style={{ lineHeight: 1.8 }}>
            {notes.map(v => <li key={v.id}><strong>{v.name}:</strong> {v.loadInAt ? 'Load-in ' + new Date(v.loadInAt).toLocaleString('en-US', { timeZone: 'America/Detroit' }) + '. ' : ''}{v.notes}</li>)}
          </ul>
        ) : (
          <p>Specific load-in times, setup notes, and any custom requests will appear here once finalized by the couple and venue.</p>
        )}
      </section>

      <p style={{ textAlign: 'center', marginTop: 32, fontSize: 14, color: 'var(--muted)' }}>
        Limited view for vendors. Full couple details stay private.
      </p>
    </main>
  )
}
