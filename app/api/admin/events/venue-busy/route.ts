import { NextResponse, type NextRequest } from 'next/server'
import { checkAdmin } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import { VENUE_BUSY_LABEL } from '@/lib/admin/calendar-classifier'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const admin = await checkAdmin()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const sb = createServerSupabase()
  if (!sb) return NextResponse.json({ ok: false, message: 'Supabase not configured.' }, { status: 503 })

  let body: { busyDate?: string; busyEndDate?: string | null }
  try { body = await request.json() } catch { return NextResponse.json({ ok: false, message: 'Invalid JSON.' }, { status: 400 }) }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.busyDate ?? '')) {
    return NextResponse.json({ ok: false, message: 'Valid YYYY-MM-DD busyDate is required.' }, { status: 400 })
  }
  const endDate = body.busyEndDate && /^\d{4}-\d{2}-\d{2}$/.test(body.busyEndDate) && body.busyEndDate >= body.busyDate!
    ? body.busyEndDate
    : body.busyDate!

  const { data, error } = await sb.from('office_venue_busy_dates').insert({
    start_at: body.busyDate + 'T12:00:00Z',
    end_at: endDate + 'T23:59:59Z',
    busy_date: body.busyDate,
    busy_end_date: endDate,
    all_day: true,
    source: 'manual',
    label: VENUE_BUSY_LABEL,
  }).select('id').single()

  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true, id: data.id }, { status: 201 })
}

export async function DELETE(request: NextRequest) {
  const admin = await checkAdmin()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const sb = createServerSupabase()
  if (!sb) return NextResponse.json({ ok: false, message: 'Supabase not configured.' }, { status: 503 })
  const id = request.nextUrl.searchParams.get('id')
  if (!id) return NextResponse.json({ ok: false, message: 'id is required.' }, { status: 400 })
  const { error } = await sb.from('office_venue_busy_dates').delete().eq('id', id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
