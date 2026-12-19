import { WEDDINGS_ENABLED } from '@/lib/features'
import { notFound } from 'next/navigation'
import { checkAdmin } from '@/lib/data/admin'
import { getBookingAdmin, getPayment } from '@/lib/data/bookings'
import { buildReceiptEmail } from '@/lib/email/receipt'
import { AdminDenied } from '../../AdminGate'

export const dynamic = 'force-dynamic'

// Preview of the deposit receipt email (HTML + plain text). Nothing is sent:
// sending goes through the Gmail adapter stub in lib/email/gmail.ts.
export default async function ReceiptPreview({ params, searchParams }: { params: { paymentId: string }; searchParams: { view?: string } }) {
  if (!WEDDINGS_ENABLED) notFound()
  const admin = await checkAdmin()
  if (!admin.ok) return <AdminDenied check={admin} />
  const payment = await getPayment(params.paymentId)
  if (!payment) notFound()
  const booking = await getBookingAdmin(payment.bookingId)
  if (!booking) notFound()
  const receipt = buildReceiptEmail(payment, booking)
  const textView = searchParams.view === 'text'

  return (
    <main style={{ maxWidth: 760, margin: '32px auto', padding: 20, color: 'var(--fg)' }}>
      <a href={'/admin/bookings/' + booking.id} style={{ color: 'var(--accent)' }}>← {booking.coupleNames}</a>
      <h1>Receipt preview</h1>
      <p style={{ fontSize: 14, background: 'var(--raised)', padding: '8px 12px', borderRadius: 'var(--radius)' }}>
        Preview only. Sending is stubbed (Gmail not connected), so no email goes out.
      </p>
      <p><strong>To:</strong> {booking.primaryEmail}<br /><strong>Subject:</strong> {receipt.subject}</p>
      <p>
        <a href={'?view=html'} style={{ color: 'var(--accent)', marginRight: 16, fontWeight: textView ? 400 : 700 }}>HTML</a>
        <a href={'?view=text'} style={{ color: 'var(--accent)', fontWeight: textView ? 700 : 400 }}>Plain text</a>
        {' · '}
        <a href={'/admin/receipts/' + payment.id + '/html'} target="_blank" style={{ color: 'var(--accent)' }}>Open HTML in new tab</a>
      </p>
      {textView ? (
        <pre style={{ whiteSpace: 'pre-wrap', background: 'var(--surface)', border: '1px solid var(--line)', padding: 16, borderRadius: 'var(--radius)' }}>{receipt.text}</pre>
      ) : (
        <iframe title="Receipt HTML preview" srcDoc={receipt.html} style={{ width: '100%', height: 760, border: '1px solid var(--line)', borderRadius: 'var(--radius)', background: 'var(--surface)' }} />
      )}
    </main>
  )
}
