import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const VALID_STATUSES = ['new', 'reserved', 'pending_payment', 'paid', 'ready', 'picked_up', 'shipped', 'canceled']

export async function PATCH(req: NextRequest, ctx: { params: { id: string } }) {
  const office = await checkOfficeAccess()
  if (!office.ok) return NextResponse.json({ ok: false, message: 'Office access required.' }, { status: 403 })
  const b = await req.json().catch(() => null)
  if (!b || !b.orderId || !VALID_STATUSES.includes(String(b.status))) {
    return NextResponse.json({ ok: false, message: 'Invalid order update.' }, { status: 400 })
  }
  const sb = createServerSupabase()!
  const { error } = await sb
    .from('fundraiser_orders')
    .update({ status: String(b.status), updated_at: new Date().toISOString() })
    .eq('id', String(b.orderId))
    .eq('fundraiser_id', ctx.params.id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
