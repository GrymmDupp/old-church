import { getCoupleDashboard } from '@/lib/data/couple'
import { STAGE_LABELS } from '@/lib/types/booking'
import SignOut from '@/components/SignOut'

export const dynamic = 'force-dynamic'

const card: React.CSSProperties = { background: '#faf8f5', padding: 24, borderRadius: 8, marginBottom: 24, border: '1px solid #e8e0d8' }
const money = (n: number) => '$' + n.toFixed(2)

// Couple dashboard: coordination tools for your time at the church. Not a general wedding planner.
export default async function CoupleDashboard() {
  const result = await getCoupleDashboard()

  if (result.status !== 'ok') {
    return (
      <main style={{ fontFamily: 'Georgia, serif', maxWidth: 600, margin: '60px auto', padding: 20, color: '#2c1810' }}>
        <h1 style={{ color: '#4a1942' }}>Your Day at the Church</h1>
        {result.status === 'signed_out' ? (
          <p>Please <a href="/login" style={{ color: '#4a1942' }}>sign in</a> to see your booking.</p>
        ) : (
          <p>Your account opens once your deposit is secured. If you’ve paid your deposit and can’t get in, contact gussyandgrymm@gmail.com.</p>
        )}
      </main>
    )
  }
  const { booking, payments, documents, demo } = result
  const paid = booking.baseRate - booking.balanceDue

  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 900, margin: '0 auto', padding: '40px 20px', color: '#2c1810' }}>
      <header style={{ marginBottom: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
        <div>
          <h1 style={{ color: '#4a1942', margin: 0 }}>Your Day at the Church</h1>
          <p style={{ margin: '8px 0 0', fontSize: 18 }}>{booking.coupleNames}</p>
          {demo && <p style={{ fontSize: 13, color: '#666' }}>Demo mode: showing sample data.</p>}
        </div>
        {!demo && <SignOut />}
      </header>

      <section style={card}>
        <h2 style={{ marginTop: 0, color: '#4a1942' }}>Event Details</h2>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div><strong>Date:</strong> {booking.eventDate || 'To be confirmed'}</div>
          <div><strong>Ceremony:</strong> {booking.ceremonyTime || 'To be confirmed'}</div>
          <div><strong>Type:</strong> {booking.eventType}</div>
          <div><strong>Package:</strong> {booking.packageTier || '—'}</div>
          <div><strong>Stage:</strong> {STAGE_LABELS[booking.stage]}</div>
        </div>
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0, color: '#4a1942' }}>Balance</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, textAlign: 'center' }}>
          <div><div style={{ fontSize: 13, color: '#666' }}>Package total</div><div style={{ fontSize: 22 }}>{money(booking.baseRate)}</div></div>
          <div><div style={{ fontSize: 13, color: '#666' }}>Paid so far</div><div style={{ fontSize: 22 }}>{money(paid)}</div></div>
          <div><div style={{ fontSize: 13, color: '#666' }}>Balance due</div><div style={{ fontSize: 22, color: '#4a1942' }}><strong>{money(booking.balanceDue)}</strong></div></div>
        </div>
        {payments.length > 0 && (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, marginTop: 16 }}>
            <thead><tr>{['Receipt', 'Type', 'Amount', 'Date'].map(h => <th key={h} style={{ textAlign: 'left', borderBottom: '1px solid #e8e0d8', padding: 6 }}>{h}</th>)}</tr></thead>
            <tbody>
              {payments.map(p => (
                <tr key={p.id}>
                  <td style={{ padding: 6 }}>{p.receiptNumber}</td>
                  <td style={{ padding: 6 }}>{p.kind}</td>
                  <td style={{ padding: 6 }}>{money(p.amount)}</td>
                  <td style={{ padding: 6 }}>{p.paidAt.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0, color: '#4a1942' }}>Timeline at the Church</h2>
        <ul style={{ lineHeight: 1.8 }}>
          <li>Arrival & setup window</li>
          <li>Ceremony start: {booking.ceremonyTime || 'To be confirmed'}</li>
          <li>Signing & photos</li>
          {booking.receptionHold && <li>Optional reception block (confirm 10 days prior)</li>}
        </ul>
        <p style={{ fontSize: 14, color: '#666' }}>Full day-of schedule will be refined as we plan together.</p>
      </section>

      <section style={card}>
        <h2 style={{ marginTop: 0, color: '#4a1942' }}>Documents</h2>
        {documents.length === 0 ? (
          <p style={{ color: '#666' }}>Documents from the church (agreements, receipts, day-of details) will appear here.</p>
        ) : (
          <ul style={{ lineHeight: 1.8 }}>
            {documents.map(d => (
              <li key={d.id}>
                {d.url ? <a href={d.url} target="_blank" style={{ color: '#4a1942' }}>{d.name}</a> : d.name}
                <span style={{ color: '#888', fontSize: 13 }}> · {d.createdAt.slice(0, 10)}{!d.url ? ' (demo: no file)' : ''}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        {booking.shareToken ? (
          <a href={'/guest/' + booking.shareToken} style={{ background: '#4a1942', color: '#fff', padding: '12px 24px', borderRadius: 6, textDecoration: 'none' }}>
            Guest Share Link
          </a>
        ) : <span style={{ color: '#666' }}>Guest share link not issued yet.</span>}
        {booking.vendorShareToken && (
          <a href={'/vendor/' + booking.vendorShareToken} style={{ background: '#2c1810', color: '#f0e6d3', padding: '12px 24px', borderRadius: 6, textDecoration: 'none' }}>
            Vendor Share Link
          </a>
        )}
      </section>

      <p style={{ marginTop: 32, fontSize: 14, color: '#666' }}>
        This is your private view for coordinating time at The Old Church with the Purple Door. Not a general wedding planner.
      </p>
    </main>
  )
}
