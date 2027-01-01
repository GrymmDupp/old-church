import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import { buildEventPayload, listOfficeDashboardData, type UpsertOfficeEventInput } from '@/lib/data/office-events'

export const dynamic = 'force-dynamic'

export async function GET() {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const data = await listOfficeDashboardData()
  return NextResponse.json({ ok: true, ...data })
}

export async function POST(request: NextRequest) {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const sb = createServerSupabase()
  if (!sb) return NextResponse.json({ ok: false, message: 'Supabase not configured.' }, { status: 503 })

  let body: UpsertOfficeEventInput
  try {
    body = (await request.json()) as UpsertOfficeEventInput
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }
  if (!body?.title?.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(body?.dateStr ?? '')) {
    return NextResponse.json({ ok: false, message: 'Title and valid YYYY-MM-DD date are required.' }, { status: 400 })
  }

  const { data: { user } } = await sb.auth.getUser()
  const payload = { ...buildEventPayload(body), created_by: user?.id ?? null, updated_by: user?.id ?? null }
  const { data, error } = await sb.from('community_events').insert(payload).select('id').single()
  if (error) {
    const code = error.code === '23505' ? 409 : 400
    return NextResponse.json({ ok: false, message: error.message }, { status: code })
  }
  return NextResponse.json({ ok: true, id: data.id }, { status: 201 })
}
