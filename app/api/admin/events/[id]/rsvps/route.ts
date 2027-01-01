import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const sb = createServerSupabase()
  if (!sb) return NextResponse.json({ ok: false, message: 'Supabase not configured.' }, { status: 503 })

  let body: { userId?: string; checkedIn?: boolean; checkedInGuests?: number; status?: string }
  try { body = await request.json() } catch { return NextResponse.json({ ok: false, message: 'Invalid JSON.' }, { status: 400 }) }
  if (!body.userId) return NextResponse.json({ ok: false, message: 'userId is required.' }, { status: 400 })

  const { data: { user } } = await sb.auth.getUser()
  const patch: Record<string, unknown> = {}

  if (typeof body.checkedIn === 'boolean') {
    patch.checked_in_at = body.checkedIn ? new Date().toISOString() : null
    patch.checked_in_by = body.checkedIn ? (user?.id ?? null) : null
    patch.checked_in_guests = body.checkedIn
      ? Math.max(0, Math.min(10, Math.floor(Number(body.checkedInGuests ?? 0) || 0)))
      : 0
  }
  if (body.status && ['going', 'interested', 'maybe', 'waitlist', 'not_going'].includes(body.status)) {
    patch.status = body.status
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: false, message: 'No update fields provided.' }, { status: 400 })
  }

  const { error } = await sb
    .from('community_event_rsvps')
    .update(patch)
    .eq('event_id', params.id)
    .eq('user_id', body.userId)

  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true, checkedInAt: (patch.checked_in_at as string | null) ?? undefined })
}
