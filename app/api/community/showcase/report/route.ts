import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { reportShowcaseShare, moderateShowcaseShare } from '@/lib/data/bos-sharing'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const shareId = String(body?.shareId ?? '').trim()
  const reason = String(body?.reason ?? '').trim()
  if (!shareId) return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  const r = await reportShowcaseShare(shareId, reason)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true })
}

export async function PATCH(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const body = await req.json().catch(() => null)
  const shareId = String(body?.shareId ?? '').trim()
  const hidden = Boolean(body?.hidden)
  const reason = typeof body?.reason === 'string' ? body.reason : undefined
  if (!shareId) return NextResponse.json({ ok: false, message: 'We couldn’t process that request. Please refresh the page and try again.' }, { status: 400 })
  const r = await moderateShowcaseShare(shareId, hidden, reason)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true })
}
