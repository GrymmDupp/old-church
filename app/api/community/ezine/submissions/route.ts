import { NextResponse, type NextRequest } from 'next/server'
import { saveMySubmission } from '@/lib/data/ezine'

export const dynamic = 'force-dynamic'

// Contributor saves a draft or submits a piece (new or existing). Ownership is enforced by RLS and triggers.
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>
  try { body = (await request.json()) as Record<string, unknown> } catch { return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 }) }
  if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, message: 'Invalid request.' }, { status: 400 })
  const r = await saveMySubmission(body)
  if (!r.ok) return NextResponse.json({ ok: false, message: r.message }, { status: r.status })
  return NextResponse.json({ ok: true, submission: r.submission, demo: r.demo })
}
