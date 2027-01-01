import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

function csvCell(v: unknown): string {
  const s = String(v ?? '')
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}

export async function GET(_req: NextRequest, ctx: { params: { id: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  const sb = createServerSupabase()!

  const [fRes, oRes] = await Promise.all([
    sb.from('fundraisers').select('slug, name').eq('id', ctx.params.id).maybeSingle(),
    sb.from('fundraiser_orders').select('*').eq('fundraiser_id', ctx.params.id).order('created_at', { ascending: false }),
  ])
  if (!fRes.data) return NextResponse.json({ ok: false, message: 'Fundraiser not found.' }, { status: 404 })

  const orders = (oRes.data ?? []) as Record<string, unknown>[]
  const orderIds = orders.map(o => String(o.id))
  const linesMap = new Map<string, string[]>()
  if (orderIds.length > 0) {
    const { data: lines } = await sb.from('fundraiser_order_items').select('*').in('order_id', orderIds)
    for (const l of (lines ?? []) as Record<string, unknown>[]) {
      const oid = String(l.order_id)
      const arr = linesMap.get(oid) ?? []
      arr.push(`${l.quantity}x ${l.item_name} ($${(Number(l.unit_price_cents) / 100).toFixed(2)})`)
      linesMap.set(oid, arr)
    }
  }

  const header = [
    'Order ID', 'Date (ET)', 'Status', 'Member Name', 'Email', 'Phone',
    'Fulfillment', 'Shipping Address', 'Items', 'Subtotal', 'Shipping', 'Total',
    'Donor Recognition Opt-In', 'Donor Display Name', 'Notes',
  ]
  const rows = [header.map(csvCell).join(',')]
  for (const o of orders) {
    const dt = new Date(String(o.created_at)).toLocaleString('en-US', { timeZone: 'America/Detroit' })
    rows.push([
      o.id,
      dt,
      o.status,
      o.member_name,
      o.member_email,
      o.member_phone ?? '',
      o.fulfillment_method,
      o.shipping_address ?? '',
      (linesMap.get(String(o.id)) ?? []).join('; '),
      (Number(o.subtotal_cents) / 100).toFixed(2),
      (Number(o.shipping_cents) / 100).toFixed(2),
      (Number(o.total_cents) / 100).toFixed(2),
      o.donor_recognition_opt_in ? 'Yes' : 'No',
      o.donor_display_name ?? '',
      o.notes ?? '',
    ].map(csvCell).join(','))
  }

  const filename = String((fRes.data as { slug: string }).slug || 'fundraiser') + '-orders.csv'
  return new NextResponse(rows.join('\r\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
