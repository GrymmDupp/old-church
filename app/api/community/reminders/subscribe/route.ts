import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { listPushSubscriptions, savePushSubscription, deletePushSubscription } from '@/lib/data/reminders'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const subscriptions = await listPushSubscriptions()
  return NextResponse.json({ ok: true, subscriptions, vapidConfigured: Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const r = await savePushSubscription({
    endpoint: String(body?.endpoint ?? ''),
    p256dh: String(body?.p256dh ?? ''),
    authSecret: String(body?.authSecret ?? body?.auth ?? ''),
    deviceLabel: typeof body?.deviceLabel === 'string' ? body.deviceLabel : null,
  })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, subscription: r.subscription }, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const id = req.nextUrl.searchParams.get('id')?.trim() || ''
  if (!id) return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  const r = await deletePushSubscription(id)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true })
}
