import { NextResponse, type NextRequest } from 'next/server'
import { checkOfficeAccess } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import { buildEventPayload, getOfficeEventDetail, type UpsertOfficeEventInput } from '@/lib/data/office-events'

export const dynamic = 'force-dynamic'

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const detail = await getOfficeEventDetail(params.id)
  if (!detail.event) return NextResponse.json({ ok: false, message: 'Event not found.' }, { status: 404 })
  return NextResponse.json({ ok: true, ...detail })
}

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const sb = createServerSupabase()
  if (!sb) return NextResponse.json({ ok: false, message: 'Supabase not configured.' }, { status: 503 })

  let body: Partial<UpsertOfficeEventInput>
  try {
    body = (await request.json()) as Partial<UpsertOfficeEventInput>
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }

  const { data: { user } } = await sb.auth.getUser()
  const patch: Record<string, unknown> = { updated_by: user?.id ?? null }

  if (body.title && body.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(body.dateStr)) {
    const built = buildEventPayload({ ...body, id: params.id, title: body.title, dateStr: body.dateStr })
    const { id: _ignore, ...rest } = built
    Object.assign(patch, rest)
  } else {
    if (typeof body.rsvpOpen === 'boolean') patch.rsvp_open = body.rsvpOpen
    if (typeof body.waitlistEnabled === 'boolean') patch.waitlist_enabled = body.waitlistEnabled
    if (body.status && ['draft', 'published', 'canceled'].includes(body.status)) patch.status = body.status
    if (body.visibility && ['community', 'office_only'].includes(body.visibility)) patch.visibility = body.visibility
    if (body.capacity !== undefined) {
      patch.capacity = body.capacity === null || String(body.capacity) === '' ? null : Math.max(1, Math.min(5000, Math.floor(Number(body.capacity))))
    }
    if (body.guildPostId !== undefined) patch.guild_post_id = body.guildPostId || null
    if (body.guildSlug !== undefined) patch.guild_slug = body.guildSlug || null
  }

  const { error } = await sb.from('community_events').update(patch).eq('id', params.id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true, id: params.id })
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const admin = await checkOfficeAccess()
  if (!admin.ok) return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: admin.reason === 'signed_out' ? 401 : 403 })
  const sb = createServerSupabase()
  if (!sb) return NextResponse.json({ ok: false, message: 'Supabase not configured.' }, { status: 503 })
  const { error } = await sb.from('community_events').delete().eq('id', params.id)
  if (error) return NextResponse.json({ ok: false, message: error.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
