import type { Booking, Payment } from '@/lib/types/booking'

// Branded deposit receipt email. Colors follow the app's purple/cream palette
// (#4a1942 header, #faf8f5 background, #2c1810 text, #f0e6d3 accents).

export type ReceiptEmail = { subject: string; html: string; text: string }

const BRAND = {
  name: 'The Old Church with the Purple Door',
  address: '101 Main Street, Horton, MI 49246',
  contact: 'gussyandgrymm@gmail.com · 517-474-9611',
  purple: '#4a1942',
  cream: '#faf8f5',
  ink: '#2c1810',
  sand: '#f0e6d3',
}

const KIND_LABEL: Record<Payment['kind'], string> = {
  deposit: 'Deposit', balance: 'Balance payment', addon: 'Add-on', refund: 'Refund',
}

function money(n: number) {
  return '$' + n.toFixed(2)
}
function esc(s: string) {
  return s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}
function fmtDate(iso: string) {
  if (!iso) return ''
  const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso)
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Detroit' })
}

export function buildReceiptEmail(payment: Payment, booking: Booking): ReceiptEmail {
  const kind = KIND_LABEL[payment.kind]
  const subject = kind + ' receipt ' + payment.receiptNumber + ' · ' + BRAND.name
  const rows: [string, string][] = [
    ['Receipt number', payment.receiptNumber],
    ['Date received', fmtDate(payment.paidAt)],
    ['Received from', booking.coupleNames],
    ['For', kind],
    ['Payment method', payment.method + (payment.reference ? ' (' + payment.reference + ')' : '')],
    ['Amount received', money(payment.amount)],
    ['Event date', booking.eventDate ? fmtDate(booking.eventDate) + (booking.ceremonyTime ? ' · ' + booking.ceremonyTime : '') : 'To be confirmed'],
    ['Package', booking.packageTier || '—'],
    ['Package rate', money(booking.baseRate)],
    ['Balance remaining', money(booking.balanceDue)],
  ]

  const text = [
    BRAND.name,
    '',
    'Thank you, ' + booking.coupleNames + '. We have received your ' + kind.toLowerCase() + '.',
    '',
    ...rows.map(([k, v]) => k + ': ' + v),
    '',
    'With gratitude,',
    BRAND.name,
    BRAND.address,
    BRAND.contact,
  ].join('\n')

  const html = `<!doctype html>
<html><body style="margin:0;padding:0;background:${BRAND.cream};font-family:Georgia,'Times New Roman',serif;color:${BRAND.ink};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.cream};padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border:1px solid #e8e0d8;border-radius:8px;overflow:hidden;">
        <tr><td style="background:${BRAND.purple};color:${BRAND.sand};padding:24px;text-align:center;">
          <div style="font-size:22px;">${esc(BRAND.name)}</div>
          <div style="font-size:14px;margin-top:4px;">${esc(kind)} Receipt</div>
        </td></tr>
        <tr><td style="padding:28px 32px;">
          <p style="font-size:17px;margin:0 0 16px;">Thank you, ${esc(booking.coupleNames)}.</p>
          <p style="margin:0 0 20px;">We have received your ${esc(kind.toLowerCase())}. Here are the details for your records.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:15px;">
            ${rows.map(([k, v]) => `<tr>
              <td style="padding:8px 0;border-bottom:1px solid #eee6dc;color:#6b5a50;">${esc(k)}</td>
              <td style="padding:8px 0;border-bottom:1px solid #eee6dc;text-align:right;"><strong>${esc(v)}</strong></td>
            </tr>`).join('')}
          </table>
          <p style="margin:24px 0 0;">With gratitude,<br/>${esc(BRAND.name)}</p>
        </td></tr>
        <tr><td style="background:${BRAND.ink};color:${BRAND.sand};padding:16px;text-align:center;font-size:13px;">
          ${esc(BRAND.address)}<br/>${esc(BRAND.contact)}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`

  return { subject, html, text }
}
