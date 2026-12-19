import { WEDDINGS_ENABLED } from '@/lib/features'
import { notFound } from 'next/navigation'
import { checkAdmin } from '@/lib/data/admin'
import { getBookingAdmin, listPayments, listStageHistory } from '@/lib/data/bookings'
import { STAGE_LABELS } from '@/lib/types/booking'
import { AdminDenied, DemoBanner } from '../../AdminGate'
import { dataSource } from '@/lib/data/source'
import { listVendors } from '@/lib/data/vendors'
import { listBookingDocuments } from '@/lib/data/documents'
import { addVendorAction, uploadDocumentAction } from './actions'

export const dynamic = 'force-dynamic'

export default async function BookingDetail({ params, searchParams }: { params: { id: string }; searchParams: { msg?: string } }) {
  if (!WEDDINGS_ENABLED) notFound()
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const booking = await getBookingAdmin(params.id)
  if (!booking) notFound()
  const [payments, history, vendors, docs] = await Promise.all([listPayments(booking.id), listStageHistory(booking.id), listVendors(booking.id), listBookingDocuments(booking.id)])
  const field: React.CSSProperties = { padding: 8, border: '1px solid var(--line)', borderRadius: 'var(--radius)', fontFamily: 'inherit', fontSize: 15 }
  const btn: React.CSSProperties = { background: 'var(--btn-bg)', color: 'var(--btn-fg)', border: 'none', padding: '9px 16px', borderRadius: 'var(--radius)', cursor: 'pointer', fontFamily: 'inherit' }

  return (
    <main style={{ maxWidth: 800, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <a href="/admin" style={{ color: 'var(--accent)' }}>← Tracker</a>
      <h1>{booking.coupleNames}</h1>
      <DemoBanner show={dataSource() === 'mock'} />
      {searchParams.msg ? <p style={{ background: 'var(--raised)', padding: 10, borderRadius: 'var(--radius)' }}>{searchParams.msg}</p> : null}
      <p><strong>Stage:</strong> {STAGE_LABELS[booking.stage]} · <strong>Date:</strong> {booking.eventDate || 'TBD'} {booking.ceremonyTime} · <strong>Email:</strong> {booking.primaryEmail}</p>
      <p><strong>Package:</strong> {booking.packageTier || '—'} (${booking.baseRate}) · <strong>Deposit:</strong> ${booking.depositPaid} · <strong>Balance:</strong> ${booking.balanceDue}</p>
      {booking.notes && <p><strong>Internal notes:</strong> {booking.notes}</p>}

      <h2 style={{ color: 'var(--accent)' }}>Payments & receipts</h2>
      {payments.length === 0 ? <p>No payments recorded.</p> : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 15 }}>
          <thead><tr>{['Receipt', 'Type', 'Amount', 'Method', 'Date', ''].map(h => <th key={h} style={{ textAlign: 'left', borderBottom: '1px solid var(--line)', padding: 6 }}>{h}</th>)}</tr></thead>
          <tbody>
            {payments.map(p => (
              <tr key={p.id}>
                <td style={{ padding: 6 }}>{p.receiptNumber}</td>
                <td style={{ padding: 6 }}>{p.kind}</td>
                <td style={{ padding: 6 }}>${p.amount}</td>
                <td style={{ padding: 6 }}>{p.method}</td>
                <td style={{ padding: 6 }}>{p.paidAt.slice(0, 10)}</td>
                <td style={{ padding: 6 }}><a href={'/admin/receipts/' + p.id} style={{ color: 'var(--accent)' }}>Preview receipt</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 style={{ color: 'var(--accent)' }}>Vendors</h2>
      {vendors.length === 0 ? <p>No vendors yet.</p> : (
        <ul style={{ lineHeight: 1.8 }}>
          {vendors.map(v => (
            <li key={v.id}>
              <strong>{v.name}</strong>{v.role ? ' · ' + v.role : ''}
              {v.communityEmail ? <span> · linked to community account ({v.communityEmail}); they will see this gig under “My vendor gigs”</span> : null}
              {v.linkToken ? <span> · <a href={'/vendor/' + v.linkToken} style={{ color: 'var(--accent)' }}>their vendor link</a></span> : null}
            </li>
          ))}
        </ul>
      )}
      <form action={addVendorAction} style={{ display: 'grid', gap: 8, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 16, marginBottom: 24 }}>
        <input type="hidden" name="bookingId" value={booking.id} />
        <strong>Add a vendor</strong>
        <input name="name" placeholder="Name or business" required style={field} />
        <input name="role" placeholder="Role (e.g. Photographer)" style={field} />
        <input name="email" type="email" placeholder="Email" style={field} />
        <textarea name="notes" placeholder="Logistics notes shown on their vendor page (no payment details)" rows={2} style={field} />
        <label style={{ fontSize: 14 }}><input type="checkbox" name="link" /> This vendor is a community member: link their existing community account (matched by the email above). Their only access is this gig.</label>
        <div><button type="submit" style={btn}>Add vendor</button></div>
      </form>

      <h2 style={{ color: 'var(--accent)' }}>Documents</h2>
      {docs.length === 0 ? <p>No documents yet.</p> : (
        <ul style={{ lineHeight: 1.8 }}>
          {docs.map(d => <li key={d.id}>{d.url ? <a href={d.url} style={{ color: 'var(--accent)' }}>{d.name}</a> : d.name} · {d.visibleToCouple ? 'visible to couple' : 'hidden from couple'}</li>)}
        </ul>
      )}
      <form action={uploadDocumentAction} encType="multipart/form-data" style={{ display: 'grid', gap: 8, background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: 16, marginBottom: 24 }}>
        <input type="hidden" name="bookingId" value={booking.id} />
        <strong>Upload a document (PDF, JPG, PNG, TXT, DOCX · 25 MB max)</strong>
        <input type="file" name="file" required />
        <label style={{ fontSize: 14 }}><input type="checkbox" name="visible" defaultChecked /> Visible to the couple</label>
        <div><button type="submit" style={btn}>Upload</button></div>
      </form>

      <h2 style={{ color: 'var(--accent)' }}>Stage history</h2>
      <ul style={{ lineHeight: 1.8 }}>
        {history.map(h => (
          <li key={h.id}>{h.changedAt.slice(0, 10)}: {h.fromStage ? STAGE_LABELS[h.fromStage] + ' → ' : 'Created in '}{STAGE_LABELS[h.toStage]}{h.note ? ' — ' + h.note : ''}</li>
        ))}
      </ul>

      {(booking.shareToken || booking.vendorShareToken) && (
        <>
          <h2 style={{ color: 'var(--accent)' }}>Share links</h2>
          <ul>
            {booking.shareToken && <li><a href={'/guest/' + booking.shareToken} style={{ color: 'var(--accent)' }}>Guest page</a></li>}
            {booking.vendorShareToken && <li><a href={'/vendor/' + booking.vendorShareToken} style={{ color: 'var(--accent)' }}>Vendor view</a></li>}
          </ul>
        </>
      )}
    </main>
  )
}
