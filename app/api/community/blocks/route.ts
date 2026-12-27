import { NextResponse, type NextRequest } from 'next/server'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { setMemberBlock } from '@/lib/data/social'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const v = await getViewer()
  if (!canUseCodex(v)) return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  const b = await req.json().catch(() => null)
  const otherUserId = String(b?.otherUserId ?? '').trim()
  const block = Boolean(b?.block)
  const r = await setMemberBlock(otherUserId, block)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: 400 })
  return NextResponse.json({ ok: true, blocked: block })
}
