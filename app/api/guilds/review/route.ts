import { NextRequest, NextResponse } from 'next/server'
import { reviewContribution, reviewAdvancementRequest } from '@/lib/data/guild-progression'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    if (body.kind === 'contribution') {
      const status = body.status === 'approved' ? 'approved' : 'needs_changes'
      const res = await reviewContribution({
        id: String(body.id || ''),
        status,
        reviewerNote: typeof body.note === 'string' ? body.note : null,
      })
      return NextResponse.json(res, { status: res.ok ? 200 : 403 })
    }
    if (body.kind === 'advancement') {
      const decision = body.decision === 'approved' ? 'approved' : 'declined'
      const res = await reviewAdvancementRequest({
        id: String(body.id || ''),
        decision,
        note: typeof body.note === 'string' ? body.note : null,
      })
      return NextResponse.json(res, { status: res.ok ? 200 : 403 })
    }
    return NextResponse.json({ ok: false, error: 'Unknown review kind.' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : 'Invalid request' }, { status: 400 })
  }
}
