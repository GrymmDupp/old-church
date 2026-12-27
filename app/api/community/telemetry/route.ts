import { NextResponse, type NextRequest } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from '@/lib/data/source'
import { getViewer } from '@/lib/data/community'
import { isBetaEventType, sanitizeLabel, sanitizeRoute } from '@/lib/community/beta-telemetry'

export const dynamic = 'force-dynamic'

// Privacy-safe Beta Interaction Tracking intake.
// Accepts only the four product-level event types, strips query strings / PII,
// and inserts with the caller's own session so RLS applies.
// Always answers 204 (even on bad input or before the migration is applied) so
// telemetry can never surface an error or slow the app down.
const noContent = () => new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: NextRequest) {
  try {
    // Same-origin only (sendBeacon / keepalive fetch send cookies; reject cross-site posts).
    const origin = request.headers.get('origin')
    if (origin) {
      try { if (new URL(origin).host !== request.headers.get('host')) return noContent() } catch { return noContent() }
    }

    const text = await request.text()
    if (!text || text.length > 2000) return noContent()
    let body: Record<string, unknown>
    try { body = JSON.parse(text) as Record<string, unknown> } catch { return noContent() }
    if (!body || typeof body !== 'object') return noContent()

    const type = body.event_type
    if (!isBetaEventType(type)) return noContent()
    const route = sanitizeRoute(body.route)
    if (!route) return noContent()
    const label = sanitizeLabel(type, body.label)
    if (type !== 'page_view' && !label) return noContent()

    if (dataSource() === 'mock') return noContent()
    const v = await getViewer()
    if (v.kind !== 'member' || v.role === 'couple') return noContent()
    const sb = createServerSupabase()
    if (!sb) return noContent()
    const { data: { user } } = await sb.auth.getUser()
    if (!user) return noContent()

    // Errors (e.g. table not created yet) are deliberately ignored.
    await sb.from('community_usage_events').insert({ user_id: user.id, event_type: type, route, label })
  } catch {
    // Never let telemetry throw.
  }
  return noContent()
}
