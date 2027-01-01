import crypto from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { checkAdmin } from '@/lib/data/admin'
import { createServerSupabase } from '@/lib/supabase/server'
import { fetchFromGoogleCalendarApi, runCalendarSync } from '@/lib/admin/google-calendar-sync'
import type { RawGoogleCalendarEvent } from '@/lib/admin/calendar-classifier'

export const dynamic = 'force-dynamic'

function timingSafeBearerMatch(authHeader: string | null, secret: string | undefined): boolean {
  if (!authHeader || !secret) return false
  const m = authHeader.match(/^Bearer\s+(.+)$/i)
  if (!m) return false
  const a = Buffer.from(m[1], 'utf8')
  const b = Buffer.from(secret, 'utf8')
  if (a.length !== b.length) return false
  return crypto.timingSafeEqual(a, b)
}

/**
 * POST /api/admin/events/sync-calendar
 *
 * Two supported auth modes:
 * 1. Signed-in admin session (clicking "Sync from Google Calendar" in /admin/events)
 * 2. Bearer token matching process.env.CALENDAR_SYNC_SECRET (used by an automated Grok Bot routine
 *    that reads the connected primary Google Calendar and posts raw events here — zero extra OAuth needed!).
 *
 * Every incoming event ALWAYS passes through classifyCalendarBatch(), which strips ALL couple names,
 * wedding titles, descriptions, and attendees before storing private holds as 'Venue busy — private booking'.
 */
export async function POST(request: NextRequest) {
  const isRoutine = timingSafeBearerMatch(request.headers.get('authorization'), process.env.CALENDAR_SYNC_SECRET)
  let syncedBy: string | null = null

  if (!isRoutine) {
    const admin = await checkAdmin()
    if (!admin.ok) {
      return NextResponse.json(
        { ok: false, message: 'Admin session or valid CALENDAR_SYNC_SECRET bearer token required.' },
        { status: admin.reason === 'signed_out' ? 401 : 403 }
      )
    }
    const sb = createServerSupabase()
    if (sb) {
      const { data: { user } } = await sb.auth.getUser()
      syncedBy = user?.id ?? null
    }
  }

  let body: { events?: RawGoogleCalendarEvent[]; calendarId?: string } = {}
  try {
    const text = await request.text()
    if (text.trim()) body = JSON.parse(text)
  } catch {
    return NextResponse.json({ ok: false, message: 'Invalid JSON body.' }, { status: 400 })
  }

  let events: RawGoogleCalendarEvent[] | null = Array.isArray(body.events) ? body.events : null
  let source: 'manual' | 'routine' | 'google_api' = isRoutine ? 'routine' : 'manual'

  if (!events) {
    try {
      events = await fetchFromGoogleCalendarApi()
      if (events) source = 'google_api'
    } catch (err) {
      return NextResponse.json(
        { ok: false, message: err instanceof Error ? err.message : 'Google Calendar API fetch failed.' },
        { status: 502 }
      )
    }
  }

  if (!events) {
    return NextResponse.json({
      ok: false,
      needsSource: true,
      message: 'Direct Google Calendar OAuth env vars are not set on Vercel yet. After go-live, enable the scheduled Grok Bot sync routine pointing at POST /api/admin/events/sync-calendar with CALENDAR_SYNC_SECRET (feeding events from the connected primary calendar), or add GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN.',
    }, { status: 200 })
  }

  const result = await runCalendarSync({
    events,
    calendarId: body.calendarId || 'primary',
    source,
    syncedBy,
    useServiceRole: isRoutine,
  })
  return NextResponse.json(result, { status: result.ok ? 200 : 400 })
}
