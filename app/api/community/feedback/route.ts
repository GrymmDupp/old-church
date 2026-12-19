import { NextResponse, type NextRequest } from 'next/server'
import { submitFeedback } from '@/lib/data/feedback'

export const dynamic = 'force-dynamic'

// Community members send an issue / feedback report. The reporter identity is taken from the
// session (and stamped by the database), never from the request body.
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>
  try { body = (await request.json()) as Record<string, unknown> } catch { return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
  const r = await submitFeedback({ pageUrl: body.pageUrl, category: body.category, message: body.message })
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, id: r.id, demo: r.demo })
}
