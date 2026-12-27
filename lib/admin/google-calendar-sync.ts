import 'server-only'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { classifyCalendarBatch, VENUE_BUSY_LABEL, type RawGoogleCalendarEvent } from './calendar-classifier'

export type SyncResult =
  | {
      ok: true
      communityUpserted: number
      communityCreated: number
      communityUpdated: number
      busyUpserted: number
      ignoredCount: number
      syncedAt: string
      source: 'manual' | 'routine' | 'google_api'
    }
  | {
      ok: false
      needsSource?: boolean
      message: string
    }

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false
  return err.code === '42P01' || err.code === 'PGRST205' || /does not exist|schema cache/i.test(err.message ?? '')
}

/**
 * Runs the deterministic wedding-filtered calendar sync against Supabase.
 * - Uses createServiceSupabase() when called via cron/routine bearer token (useServiceRole=true).
 * - Uses createServerSupabase() (RLS-enforced admin session) when triggered interactively in /admin/events.
 */
export async function runCalendarSync(opts: {
  events: RawGoogleCalendarEvent[]
  calendarId?: string
  source: 'manual' | 'routine' | 'google_api'
  syncedBy?: string | null
  useServiceRole?: boolean
}): Promise<SyncResult> {
  const sb = opts.useServiceRole ? createServiceSupabase() : createServerSupabase()
  if (!sb) {
    return { ok: false, message: 'Supabase is not configured in this environment.' }
  }

  const { communityEvents, venueBusyDates, ignoredCount } = classifyCalendarBatch(opts.events)
  const calendarId = opts.calendarId || 'primary'
  const syncedAt = new Date().toISOString()

  // Load existing community_events to deduplicate by google_event_id OR (date_str + series + normalized title)
  const { data: existingRows, error: loadErr } = await sb
    .from('community_events')
    .select('id, date_str, series, title, google_event_id')

  if (loadErr) {
    if (isMissingTableError(loadErr)) {
      return {
        ok: false,
        message: 'Migration 20261227140000_office_event_dashboard.sql has not been applied to Supabase yet. Classified ' +
          communityEvents.length + ' community gatherings, ' + venueBusyDates.length +
          ' anonymous venue-busy holds, and ignored ' + ignoredCount + ' non-gathering items.',
      }
    }
    return { ok: false, message: 'Failed to load existing community events: ' + loadErr.message }
  }

  const byGid = new Map<string, { id: string }>()
  const byKey = new Map<string, { id: string }>()
  for (const r of (existingRows ?? []) as { id: string; date_str: string; series: string; title: string; google_event_id: string | null }[]) {
    if (r.google_event_id) byGid.set(r.google_event_id, { id: r.id })
    byKey.set(`${r.date_str}|${r.series}|${norm(r.title)}`, { id: r.id })
  }

  let communityCreated = 0
  let communityUpdated = 0

  for (const ev of communityEvents) {
    const match = byGid.get(ev.googleEventId) ?? byKey.get(`${ev.dateStr}|${ev.series}|${norm(ev.title)}`)
    if (match) {
      // Preserve office-managed fields (capacity, rsvp_open, waitlist_enabled, guild_post_id, visibility, custom status unless canceled on calendar)
      const patch: Record<string, unknown> = {
        title: ev.title,
        series: ev.series,
        start_at: ev.startAt,
        end_at: ev.endAt,
        all_day: ev.allDay,
        date_str: ev.dateStr,
        time_label: ev.timeLabel,
        location: ev.location,
        google_event_id: ev.googleEventId,
        google_calendar_id: calendarId,
        updated_by: opts.syncedBy ?? null,
      }
      if (ev.status === 'canceled') patch.status = 'canceled'
      const { error } = await sb.from('community_events').update(patch).eq('id', match.id)
      if (!error) communityUpdated++
    } else {
      const { error } = await sb.from('community_events').upsert({
        id: ev.id,
        title: ev.title,
        series: ev.series,
        start_at: ev.startAt,
        end_at: ev.endAt,
        all_day: ev.allDay,
        date_str: ev.dateStr,
        time_label: ev.timeLabel,
        location: ev.location,
        host_name: 'Gussy & Grymm',
        blurb: ev.blurb,
        body: ev.body,
        image_url: ev.imageUrl,
        rsvp_open: true,
        waitlist_enabled: true,
        status: ev.status,
        visibility: 'community',
        google_event_id: ev.googleEventId,
        google_calendar_id: calendarId,
        created_by: opts.syncedBy ?? null,
        updated_by: opts.syncedBy ?? null,
      }, { onConflict: 'id' })
      if (!error) {
        communityCreated++
        byGid.set(ev.googleEventId, { id: ev.id })
      }
    }
  }

  // Upsert strictly anonymous venue-busy holds (ZERO names/titles/descriptions/attendees).
  let busyUpserted = 0
  if (venueBusyDates.length > 0) {
    const busyRows = venueBusyDates.map(b => ({
      google_event_id: b.googleEventId,
      start_at: b.startAt,
      end_at: b.endAt,
      busy_date: b.busyDate,
      busy_end_date: b.busyEndDate,
      all_day: b.allDay,
      source: 'google_calendar' as const,
      label: VENUE_BUSY_LABEL,
      synced_at: syncedAt,
    }))
    const { error: busyErr } = await sb
      .from('office_venue_busy_dates')
      .upsert(busyRows, { onConflict: 'google_event_id' })
    if (!busyErr) busyUpserted = busyRows.length
  }

  const summary = `Synced ${communityCreated} new / ${communityUpdated} updated gatherings, ${busyUpserted} anonymous venue holds, ${ignoredCount} ignored.`
  await sb.from('office_calendar_sync_log').insert({
    synced_at: syncedAt,
    synced_by: opts.syncedBy ?? null,
    source: opts.source,
    community_upserted: communityCreated + communityUpdated,
    busy_upserted: busyUpserted,
    ignored_count: ignoredCount,
    status: 'ok',
    summary,
  })

  return {
    ok: true,
    communityUpserted: communityCreated + communityUpdated,
    communityCreated,
    communityUpdated,
    busyUpserted,
    ignoredCount,
    syncedAt,
    source: opts.source,
  }
}

/**
 * Optional direct Google Calendar REST API pull (if Google OAuth env vars are configured on Vercel).
 * Otherwise returns null so the caller can direct the owner to feed events via a scheduled Grok Bot routine
 * calling POST /api/admin/events/sync-calendar with CALENDAR_SYNC_SECRET.
 */
export async function fetchFromGoogleCalendarApi(): Promise<RawGoogleCalendarEvent[] | null> {
  let token = process.env.GOOGLE_CALENDAR_ACCESS_TOKEN || ''
  if (!token && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN) {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
        grant_type: 'refresh_token',
      }),
      cache: 'no-store',
    })
    if (!tokenRes.ok) throw new Error('Google OAuth token refresh failed (' + tokenRes.status + ').')
    const json = (await tokenRes.json()) as { access_token?: string }
    token = json.access_token || ''
  }
  if (!token) return null

  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID || 'primary')
  const now = new Date()
  const timeMin = new Date(now.getTime() - 2 * 86400000).toISOString()
  const timeMax = new Date(now.getTime() + 180 * 86400000).toISOString()
  const url = `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=${encodeURIComponent(timeMin)}&timeMax=${encodeURIComponent(timeMax)}`

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    cache: 'no-store',
  })
  if (!res.ok) throw new Error('Google Calendar API error (' + res.status + ').')
  const data = (await res.json()) as { items?: RawGoogleCalendarEvent[] }
  return data.items ?? []
}
