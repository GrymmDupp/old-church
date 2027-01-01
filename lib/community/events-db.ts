import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from '@/lib/data/source'
import { CEVENTS, todayDate, type CEvent } from './events'
import { MARCH_2027_GATHERINGS } from './events-march-2027'
import { artFor, kindOf, type GatheringKind } from './gatherings'

export type EventStatus = 'draft' | 'published' | 'canceled'
export type EventVisibility = 'community' | 'office_only'
export type EventFormat = 'in_person' | 'virtual' | 'both'

export const EVENT_FORMAT_LABEL: Record<EventFormat, string> = {
  in_person: 'In Person',
  virtual: 'Virtual',
  both: 'In Person & Virtual',
}

export function normalizeEventFormat(v: unknown): EventFormat {
  return v === 'virtual' || v === 'both' ? v : 'in_person'
}

/** Both shows under either the In Person or the Virtual filter. */
export function eventMatchesFormat(format: EventFormat | undefined, filter: 'all' | 'in_person' | 'virtual') {
  if (filter === 'all') return true
  const f = format ?? 'in_person'
  return f === filter || f === 'both'
}

export interface CommunityEventRecord extends CEvent {
  series: GatheringKind
  startAt: string
  endAt: string | null
  allDay: boolean
  virtualUrl: string | null
  eventFormat: EventFormat
  hostName: string | null
  guildSlug: string | null
  guildPostId: string | null
  body: string
  imageUrl: string | null
  capacity: number | null
  rsvpOpen: boolean
  rsvpClosesAt: string | null
  waitlistEnabled: boolean
  status: EventStatus
  visibility: EventVisibility
  googleEventId: string | null
  source: 'supabase' | 'fallback' | 'march_preview'
}

export interface CommunityEventDbRow {
  id: string
  title: string
  series: string
  start_at: string
  end_at: string | null
  all_day: boolean
  date_str: string
  time_label: string | null
  location: string
  virtual_url: string | null
  event_format?: string | null
  host_name: string | null
  guild_slug: string | null
  guild_post_id: string | null
  blurb: string
  body: string
  image_url: string | null
  capacity: number | null
  rsvp_open: boolean
  rsvp_closes_at: string | null
  waitlist_enabled: boolean
  status: EventStatus
  visibility: EventVisibility
  google_event_id: string | null
}

function splitTimeLabel(label: string | null): { startLabel: string | null; endLabel: string | null } {
  if (!label) return { startLabel: null, endLabel: null }
  const parts = label.split(/\s*[–—-]\s*/).map(s => s.trim()).filter(Boolean)
  return { startLabel: parts[0] ?? null, endLabel: parts[1] ?? null }
}

function guessStartIso(dateStr: string, startLabel: string | null): string {
  const m = startLabel?.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i)
  let hh = 17
  let mm = 0
  if (m) {
    hh = Number(m[1]) % 12
    if (/pm/i.test(m[3])) hh += 12
    mm = Number(m[2])
  }
  const hhStr = String(hh).padStart(2, '0')
  const mmStr = String(mm).padStart(2, '0')
  return `${dateStr}T${hhStr}:${mmStr}:00-05:00`
}

export function mapDbEventRow(r: CommunityEventDbRow): CommunityEventRecord {
  const { startLabel, endLabel } = splitTimeLabel(r.time_label)
  const staticMatch = CEVENTS.find(e => e.id === r.id)
  return {
    id: r.id,
    date: r.date_str,
    title: r.title,
    place: r.location,
    startLabel: r.all_day ? 'All day' : startLabel,
    endLabel: r.all_day ? null : endLabel,
    conflicts: staticMatch?.conflicts ?? [],
    summary: r.blurb || staticMatch?.summary || '',
    codex: staticMatch?.codex,
    pack: staticMatch?.pack,
    media: staticMatch?.media,
    series: (r.series || kindOf(r.title)) as GatheringKind,
    startAt: r.start_at,
    endAt: r.end_at,
    allDay: !!r.all_day,
    virtualUrl: r.virtual_url,
    eventFormat: normalizeEventFormat(r.event_format),
    hostName: r.host_name,
    guildSlug: r.guild_slug,
    guildPostId: r.guild_post_id,
    body: r.body || '',
    imageUrl: r.image_url || artFor({ date: r.date_str, title: r.title }).src,
    capacity: r.capacity ?? null,
    rsvpOpen: r.rsvp_open !== false,
    rsvpClosesAt: r.rsvp_closes_at,
    waitlistEnabled: r.waitlist_enabled !== false,
    status: r.status,
    visibility: r.visibility,
    googleEventId: r.google_event_id,
    source: 'supabase',
  }
}

export function mapStaticEvent(e: CEvent): CommunityEventRecord {
  const series = kindOf(e.title)
  return {
    ...e,
    series,
    startAt: e.codex?.start ?? guessStartIso(e.date, e.startLabel),
    endAt: e.codex?.end ?? null,
    allDay: false,
    virtualUrl: null,
    eventFormat: 'in_person',
    hostName: 'Gussy & Grymm',
    guildSlug: null,
    guildPostId: null,
    body: e.pack?.body ?? '',
    imageUrl: artFor(e).src,
    capacity: null,
    rsvpOpen: true,
    rsvpClosesAt: null,
    waitlistEnabled: true,
    status: 'published',
    visibility: 'community',
    googleEventId: null,
    source: 'fallback',
  }
}

export function getOfficeFallbackEvents(): CommunityEventRecord[] {
  const base = CEVENTS.map(mapStaticEvent)
  const existingIds = new Set(base.map(e => e.id))
  for (const m of MARCH_2027_GATHERINGS) {
    if (existingIds.has(m.id)) continue
    base.push({
      id: m.id,
      date: m.date,
      title: m.title,
      place: m.place,
      startLabel: m.startLabel,
      endLabel: m.endLabel,
      conflicts: [],
      summary: m.summary,
      series: kindOf(m.title),
      startAt: m.startAt,
      endAt: m.endAt,
      allDay: false,
      virtualUrl: null,
    eventFormat: 'in_person',
      hostName: 'Gussy & Grymm',
      guildSlug: null,
      guildPostId: null,
      body: m.body,
      imageUrl: m.imageUrl,
      capacity: null,
      rsvpOpen: true,
      rsvpClosesAt: null,
      waitlistEnabled: true,
      status: 'published',
      visibility: 'community',
      googleEventId: m.googleEventId,
      source: 'march_preview',
    })
  }
  return base.sort((a, b) => a.startAt.localeCompare(b.startAt))
}

const SELECT_COLS =
  'id, title, series, start_at, end_at, all_day, date_str, time_label, location, virtual_url, event_format, host_name, guild_slug, guild_post_id, blurb, body, image_url, capacity, rsvp_open, rsvp_closes_at, waitlist_enabled, status, visibility, google_event_id'

/**
 * Loads published community events from public.community_events.
 * Gracefully falls back to static CEVENTS if the table isn't migrated yet or returns empty.
 */
export async function listPublishedCommunityEvents(): Promise<{ events: CommunityEventRecord[]; source: 'supabase' | 'fallback' }> {
  if (dataSource() === 'mock') {
    return { events: CEVENTS.map(mapStaticEvent), source: 'fallback' }
  }
  try {
    const sb = createServerSupabase()
    if (!sb) return { events: CEVENTS.map(mapStaticEvent), source: 'fallback' }
    const { data, error } = await sb
      .from('community_events')
      .select(SELECT_COLS)
      .eq('status', 'published')
      .eq('visibility', 'community')
      .order('start_at', { ascending: true })
    if (error || !data || data.length === 0) {
      return { events: CEVENTS.map(mapStaticEvent), source: 'fallback' }
    }
    return { events: (data as CommunityEventDbRow[]).map(mapDbEventRow), source: 'supabase' }
  } catch {
    return { events: CEVENTS.map(mapStaticEvent), source: 'fallback' }
  }
}

export async function getUpcomingCommunityEvents(from = new Date()): Promise<{ events: CommunityEventRecord[]; source: 'supabase' | 'fallback' }> {
  const today = todayDate(from)
  const { events, source } = await listPublishedCommunityEvents()
  return { events: events.filter(e => e.date >= today), source }
}

export async function getEarlierCommunityEvents(from = new Date()): Promise<CommunityEventRecord[]> {
  const today = todayDate(from)
  const { events } = await listPublishedCommunityEvents()
  return events.filter(e => e.date < today && (e.pack || e.body)).slice(-6)
}

export async function getCommunityEventById(id: string): Promise<CommunityEventRecord | null> {
  if (dataSource() !== 'mock') {
    try {
      const sb = createServerSupabase()
      if (sb) {
        const { data, error } = await sb
          .from('community_events')
          .select(SELECT_COLS)
          .eq('id', id)
          .maybeSingle()
        if (!error && data) return mapDbEventRow(data as CommunityEventDbRow)
      }
    } catch {
      // Fallback below
    }
  }
  const hit = CEVENTS.find(e => e.id === id)
  return hit ? mapStaticEvent(hit) : null
}
