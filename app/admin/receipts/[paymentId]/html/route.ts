import { WEDDINGS_ENABLED } from '@/lib/features'
import { checkAdmin } from '@/lib/data/admin'
import { getBookingAdmin, getPayment } from '@/lib/data/bookings'
import { buildReceiptEmail } from '@/lib/email/receipt'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: { paymentId: string } }) {
  if (!WEDDINGS_ENABLED) return new Response('Not found', { status: 404 })
  const admin = await checkAdmin()
  if (!admin.ok) return new Response('Not authorized', { status: 403 })
  const payment = await getPayment(params.paymentId)
  const booking = payment ? await getBookingAdmin(payment.bookingId) : null
  if (!payment || !booking) return new Response('Not found', { status: 404 })
  const receipt = buildReceiptEmail(payment, booking)
  return new Response(receipt.html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })
}
