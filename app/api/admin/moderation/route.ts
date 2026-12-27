import { NextResponse, type NextRequest } from 'next/server'
import { getViewer } from '@/lib/data/community'
import { adminListFlags, adminModerateAction } from '@/lib/data/social'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const v = await getViewer()
  if (v.kind !== 'member' || v.role !== 'admin') {
    return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: 403 })
  }
  const st = (req.nextUrl.searchParams.get('status') ?? 'open') as 'open' | 'resolved' | 'dismissed' | 'all'
  const flags = await adminListFlags(st)
  return NextResponse.json({ ok: true, flags }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (v.kind !== 'member' || v.role !== 'admin') {
    return NextResponse.json({ ok: false, message: 'Admin access required.' }, { status: 403 })
  }
  const b = await req.json().catch(() => null)
  if (!b || typeof b !== 'object') return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  const allowed = ['hide_post', 'restore_post', 'hide_comment', 'restore_comment', 'mute_member', 'unmute_member', 'resolve_flag', 'dismiss_flag']
  const action = String(b.action ?? '')
  if (!allowed.includes(action)) {
    return NextResponse.json({ ok: false, message: 'Invalid action.' }, { status: 400 })
  }
  const r = await adminModerateAction({
    flagId: b.flagId ? String(b.flagId) : undefined,
    action: action as Parameters<typeof adminModerateAction>[0]['action'],
    targetId: b.targetId ? String(b.targetId) : undefined,
    notes: b.notes ? String(b.notes) : undefined,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
