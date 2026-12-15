import { notFound } from 'next/navigation'
import { checkAdmin } from '@/lib/data/admin'
import { getBookingAdmin, listPayments, listStageHistory } from '@/lib/data/bookings'
import { STAGE_LABELS } from '@/lib/types/booking'
import { AdminDenied, DemoBanner } from '../../AdminGate'
import { dataSource } from '@/lib/data/source'

export const dynamic = 'force-dynamic'

export default async function BookingDetail({ params }: { params: { id: string } }) {
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const booking = await getBookingAdmin(params.id)
  if (!booking) notFound()
  const [payments, history] = await Promise.all([listPayments(booking.id), listStageHistory(booking.id)])

  return (
    <main style={{ fontFamily: 'Georgia, serif', maxWidth: 800, margin: '32px auto', padding: 20, color: '#2c1810' }}>
      <a href="/admin" style={{ color: '#4a1942' }}>← Tracker</a>
      <h1 style={{ color: '#4a1942' }}>{booking.coupleNames}</h1>
      <DemoBanner show={dataSource() === 'mock'} />
      <p><strong>Stage:</strong> {STAGE_LABELS[booking.stage]} · <strong>Date:</strong> {booking.eventDate || 'TBD'} {booking.ceremonyTime} · <strong>Email:</strong> {booking.primaryEmail}</p>
      <p><strong>Package:</strong> {booking.packageTier || '—'} (${booking.baseRate}) · <strong>Deposit:</strong> ${booking.depositPaid} · <strong>Balance:</strong> ${booking.balanceDue}</p>
      {booking.notes && <p><strong>Internal notes:</strong> {booking.notes}</p>}

      <h2 style={{ color: '#4a1942' }}>Payments & receipts</h2>
      {payments.length === 0 ? <p>No payments recorded.</p> : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
          <thead><tr>{['Receipt', 'Type', 'Amount', 'Method', 'Date', ''].map(h => <th key={h} style={{ textAlign: 'left', borderBottom: '1px solid #e8e0d8', padding: 6 }}>{h}</th>)}</tr></thead>
          <tbody>
            {payments.map(p => (
              <tr key={p.id}>
                <td style={{ padding: 6 }}>{p.receiptNumber}</td>
                <td style={{ padding: 6 }}>{p.kind}</td>
                <td style={{ padding: 6 }}>${p.amount}</td>
                <td style={{ padding: 6 }}>{p.method}</td>
                <td style={{ padding: 6 }}>{p.paidAt.slice(0, 10)}</td>
                <td style={{ padding: 6 }}><a href={'/admin/receipts/' + p.id} style={{ color: '#4a1942' }}>Preview receipt</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 style={{ color: '#4a1942' }}>Stage history</h2>
      <ul style={{ lineHeight: 1.8 }}>
        {history.map(h => (
          <li key={h.id}>{h.changedAt.slice(0, 10)}: {h.fromStage ? STAGE_LABELS[h.fromStage] + ' → ' : 'Created in '}{STAGE_LABELS[h.toStage]}{h.note ? ' — ' + h.note : ''}</li>
        ))}
      </ul>

      {(booking.shareToken || booking.vendorShareToken) && (
        <>
          <h2 style={{ color: '#4a1942' }}>Share links</h2>
          <ul>
            {booking.shareToken && <li><a href={'/guest/' + booking.shareToken} style={{ color: '#4a1942' }}>Guest page</a></li>}
            {booking.vendorShareToken && <li><a href={'/vendor/' + booking.vendorShareToken} style={{ color: '#4a1942' }}>Vendor view</a></li>}
          </ul>
        </>
      )}
    </main>
  )
}
