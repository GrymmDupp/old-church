import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getDmThreadMessages, markDmThreadRead, sendDmMessage } from '@/lib/data/social'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: { threadId: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const messages = await getDmThreadMessages(params.threadId)
  await markDmThreadRead(params.threadId)
  return NextResponse.json({ ok: true, messages }, { headers: { 'Cache-Control': 'private, no-store' } })
}

export async function POST(req: NextRequest, { params }: { params: { threadId: string } }) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  const r = await sendDmMessage(params.threadId, String(b?.body ?? ''))
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, message: r.message }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } })
}
