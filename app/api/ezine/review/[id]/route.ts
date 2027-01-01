import { NextResponse, type NextRequest } from 'next/server'
import { reviewSubmission } from '@/lib/data/ezine'

export const dynamic = 'force-dynamic'

// Editor / owner actions: claim, stage move, notes, revision request, sign-offs, issue, ready flag.
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  let body: Record<string, unknown>
  try { body = (await request.json()) as Record<string, unknown> } catch { return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
  const r = await reviewSubmission(params.id, body)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, submission: r.submission, notes: r.notes })
}
