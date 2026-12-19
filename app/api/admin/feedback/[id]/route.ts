import { NextResponse, type NextRequest } from 'next/server'
import { adminUpdateFeedback } from '@/lib/data/feedback'

export const dynamic = 'force-dynamic'

// Owner review of a community report: status and/or admin note. Strictly admin-checked
// (checkAdmin inside adminUpdateFeedback; RLS policy community_feedback_admin_update enforces it again).
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  let body: Record<string, unknown>
  try { body = (await request.json()) as Record<string, unknown> } catch { return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
  const r = await adminUpdateFeedback(params.id, { status: body.status, adminNotes: body.adminNotes })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, item: r.item })
}
