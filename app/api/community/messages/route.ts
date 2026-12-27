import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { listMyDmThreads, openOrCreateDmThread } from '@/lib/data/social'

export const dynamic = 'force-dynamic'

export async function GET() {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const threads = await listMyDmThreads()
  return NextResponse.json({ ok: true, threads }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  const otherUserId = String(b?.otherUserId ?? '').trim()
  const r = await openOrCreateDmThread(otherUserId)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, threadId: r.threadId }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}
