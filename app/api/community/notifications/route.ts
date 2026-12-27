import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { listMyNotifications, getUnreadNotificationCount, markNotificationsRead } from '@/lib/data/social'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const [notifications, unreadCount] = await Promise.all([
    listMyNotifications(25),
    getUnreadNotificationCount(),
  ])
  return NextResponse.json({ ok: true, notifications, unreadCount }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function PATCH(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => ({}))
  const ids = Array.isArray(b?.ids) ? b.ids.map(String) : undefined
  await markNotificationsRead(ids)
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'private, no-store' } })
}
