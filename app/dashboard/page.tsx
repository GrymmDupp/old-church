import { notFound } from 'next/navigation'
import { WEDDINGS_ENABLED } from '@/lib/features'
import { getCoupleDashboard } from '@/lib/data/couple'
import { STAGE_LABELS } from '@/lib/types/booking'
import SignOut from '@/components/SignOut'
import CopyLink from '@/components/CopyLink'
import PlaceholderNote from '@/components/venue/Placeholder'
import { VENUE, PLACEHOLDERS } from '@/lib/venue'

export const dynamic = 'force-dynamic'

const card: React.CSSProperties = { background: 'var(--bg)', padding: 24, borderRadius: 'var(--radius)', marginBottom: 24, border: '1px solid var(--line)' }
const h2: React.CSSProperties = { marginTop: 0, color: 'var(--accent)' }
const money = (n: number) => '$' + n.toFixed(2)
const KIND: Record<string, string> = { deposit: 'Deposit', balance: 'Balance', addon: 'Add-on', refund: 'Refund' }
const METHOD: Record<string, string> = { cash: 'Cash', check: 'Check', card: 'Card', venmo: 'Venmo', paypal: 'PayPal', zelle: 'Zelle', other: 'Other' }
const day = (iso: string) => iso ? new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Detroit', month: 'short', day: 'numeric', year: 'numeric' }) : ''

// Couple dashboard: coordination tools for your time at the church. Not a general wedding planner.
export default async function CoupleDashboard() {
  if (!WEDDINGS_ENABLED) notFound()
  const result = await getCoupleDashboard()

  if (result.status !== 'ok') {
    return (
      <main style={{ maxWidth: 600, margin: '60px auto', padding: 20, color: 'var(--fg)' }}>
        <h1>Your Day at the Church</h1>
        {result.status === 'signed_out' ? (
          <p>Please <a href="/login" style={{ color: 'var(--accent)' }}>sign in</a> to see your booking.</p>
        ) : (
          <p>Your account opens once your deposit is secured. If you’ve paid your deposit and can’t get in, contact {VENUE.contactEmail}.</p>
        )}
      </main>
    )
  }
  const { booking, payments, documents, demo } = result
  const received = payments.filter(p => p.kind !== 'refund').reduce((n, p) => n + p.amount, 0) - payments.filter(p => p.kind === 'refund').reduce((n, p) => n + p.amount, 0)
  const paid = booking.baseRate - booking.balanceDue
  const pct = booking.baseRate > 0 ? Math.max(0, Math.min(100, Math.round((paid / booking.baseRate) * 100))) : 0
  const deposit = payments.filter(p => p.kind === 'deposit').sort((a, b) => a.paidAt.localeCompare(b.paidAt))[0]
  const timeline: { when: string; what: string; state: 'done' | 'set' | 'tbc' }[] = [
    ...(deposit ? [{ when: day(deposit.paidAt), what: 'Deposit received. Your date is held.', state: 'done' as const }] : []),
    { when: 'To be confirmed', what: 'Arrival and setup window', state: 'tbc' },
    { when: booking.ceremonyTime || 'To be confirmed', what: 'Ceremony', state: booking.ceremonyTime ? 'set' : 'tbc' },
    { when: 'To be confirmed', what: 'Signing and photos', state: 'tbc' },
    ...(booking.receptionHold ? [{ when: 'Held; confirm 10 days before', what: 'Optional reception block', state: 'tbc' as const }] : []),
  ]

  return (
    <main style={{ maxWidth: 900, margin: '0 auto', padding: '40px 20px', color: 'var(--fg)' }}>
      <header style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div>
          <h1 style={{ margin: 0 }}>Your Day at the Church</h1>
          <p style={{ margin: '8px 0 0', fontSize: 18 }}>{booking.coupleNames}</p>
          {demo && <p style={{ fontSize: 13, color: 'var(--muted)' }}>Demo mode: showing sample data.</p>}
        </div>
        {!demo && <SignOut />}
      </header>

      <section style={card}>
        <h2 style={h2}>Your day</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <div><strong>Date:</strong> {booking.eventDate || 'To be confirmed'}</div>
          <div><strong>Ceremony:</strong> {booking.ceremonyTime || 'To be confirmed'}</div>
          <div><strong>Type:</strong> {booking.eventType}</div>
          <div><strong>Package:</strong> {booking.packageTier || '—'}</div>
          <div><strong>Where:</strong> {VENUE.address} · <a href={VENUE.mapUrl} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>Maps</a></div>
          <div><strong>Venue size:</strong> {VENUE.capacity}</div>
          <div><strong>Status:</strong> {STAGE_LABELS[booking.stage]}</div>
        </div>
      </section>

      <section style={card}>
        <h2 style={h2}>Church-day timeline</h2>
        <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {timeline.map((t, i) => (
            <li key={i} style={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: 12, padding: '8px 0', borderTop: i ? '1px solid var(--line)' : undefined }}>
              <span style={{ color: t.state === 'tbc' ? 'var(--warn)' : 'var(--fg)', fontWeight: t.state === 'tbc' ? 400 : 600 }}>{t.when}</span>
              <span>{t.state === 'done' ? '✓ ' : ''}{t.what}</span>
            </li>
          ))}
        </ol>
        <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 0 }}>Times marked “To be confirmed” are not set yet. They will be filled in as we plan together.</p>
      </section>

      <section style={card}>
        <h2 style={h2}>Balance and payments</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16, textAlign: 'center' }}>
          <div><div style={{ fontSize: 13, color: 'var(--muted)' }}>Package total</div><div style={{ fontSize: 22 }}>{money(booking.baseRate)}</div></div>
          <div><div style={{ fontSize: 13, color: 'var(--muted)' }}>Paid so far</div><div style={{ fontSize: 22 }}>{money(paid)}</div></div>
          <div><div style={{ fontSize: 13, color: 'var(--muted)' }}>Balance due</div><div style={{ fontSize: 22, color: 'var(--accent)' }}><strong>{money(booking.balanceDue)}</strong></div></div>
        </div>
        <div aria-label={'Paid ' + pct + ' percent'} style={{ height: 8, background: 'var(--line)', borderRadius: 4, margin: '16px 0 4px' }}>
          <div style={{ width: pct + '%', height: 8, background: 'var(--btn-bg)', borderRadius: 4 }} />
        </div>
        <div style={{ fontSize: 13, color: 'var(--muted)', textAlign: 'right' }}>{pct}% paid. The balance due date is in your agreement.</div>
        {payments.length > 0 ? (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, marginTop: 12 }}>
            <thead><tr>{['Date', 'Receipt', 'Type', 'Method', 'Amount'].map((h, i) => <th key={h} style={{ textAlign: i === 4 ? 'right' : 'left', borderBottom: '1px solid var(--line)', padding: 6 }}>{h}</th>)}</tr></thead>
            <tbody>
              {payments.map(p => (
                <tr key={p.id}>
                  <td style={{ padding: 6 }}>{day(p.paidAt)}</td>
                  <td style={{ padding: 6 }}>{p.receiptNumber}</td>
                  <td style={{ padding: 6 }}>{KIND[p.kind] ?? p.kind}</td>
                  <td style={{ padding: 6 }}>{METHOD[p.method] ?? p.method}</td>
                  <td style={{ padding: 6, textAlign: 'right' }}>{p.kind === 'refund' ? '−' : ''}{money(p.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><td colSpan={4} style={{ padding: 6, borderTop: '1px solid var(--line)' }}><strong>Received</strong></td><td style={{ padding: 6, textAlign: 'right', borderTop: '1px solid var(--line)' }}><strong>{money(received)}</strong></td></tr></tfoot>
          </table>
        ) : <p style={{ color: 'var(--muted)' }}>No payments recorded yet.</p>}
        <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 0 }}>Receipts are emailed when a payment is recorded. Questions: {VENUE.contactEmail}.</p>
      </section>

      <section style={card}>
        <h2 style={h2}>Documents</h2>
        {documents.length === 0 ? (
          <p style={{ color: 'var(--muted)', margin: 0 }}>Documents from the church (agreements, receipts, day-of details) will appear here.</p>
        ) : (
          <ul style={{ lineHeight: 1.8, margin: 0 }}>
            {documents.map(d => (
              <li key={d.id}>
                {d.url ? <a href={d.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>{d.name}</a> : d.name}
                <span style={{ color: 'var(--muted)', fontSize: 13 }}> · {day(d.createdAt)}{!d.url ? ' (demo: no file)' : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section style={card}>
        <h2 style={h2}>Share links</h2>
        {booking.shareToken ? (
          <CopyLink path={'/guest/' + booking.shareToken} label="Guest link" helper="Send to your guests: venue address, parking and house rules (once confirmed), and a place to upload photos. No payments or contact details." />
        ) : <p style={{ color: 'var(--muted)' }}>Guest link not issued yet.</p>}
        {booking.vendorShareToken ? (
          <CopyLink path={'/vendor/' + booking.vendorShareToken} label="Vendor link" helper="Send to your photographer, florist and other vendors: date, ceremony time, address and load-in notes only. Nothing about your payments." />
        ) : <p style={{ color: 'var(--muted)' }}>Vendor link not issued yet.</p>}
        <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 0 }}>Anyone with a link can open it, so share it only with the people it is meant for. Ask the church to turn a link off if it goes astray.</p>
      </section>

      <section style={card}>
        <h2 style={h2}>Venue notes from the church</h2>
        <PlaceholderNote p={PLACEHOLDERS.parking} />
        <PlaceholderNote p={PLACEHOLDERS.rules} />
      </section>

      <p style={{ marginTop: 32, fontSize: 14, color: 'var(--muted)' }}>
        This is your private view for coordinating time at {VENUE.name}. Not a general wedding planner.
      </p>
    </main>
  )
}
