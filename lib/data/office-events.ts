import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { checkOfficeAccess } from './admin'
import { dataSource } from './source'
import { todayDate } from '@/lib/community/events'
import {
  getOfficeFallbackEvents, mapDbEventRow, type CommunityEventDbRow, type CommunityEventRecord, type EventStatus, type EventVisibility,
} from '@/lib/community/events-db'
import { kindOf, type GatheringKind } from '@/lib/community/gatherings'
import { VENUE_BUSY_LABEL } from '@/lib/admin/calendar-classifier'

// Strictly ADMIN-ONLY data layer for /admin/events*.
// Never reads wedding tables (bookings, couples, payments, calendar_milestones).
// Venue busy dates hold ONLY anonymous date/time slots ('Venue busy — private booking').

export type ChecklistItem = { text: string; done: boolean; assignee?: string }
export type SupplyItem = { item: string; qty: number; have: boolean }

export interface OfficeEventNotes {
  eventId: string
  officeNotes: string
  weatherPlan: string | null
  setupChecklist: ChecklistItem[]
  suppliesNeeded: SupplyItem[]
  updatedAt: string | null
}

export interface VenueBusyDate {
  id: string
  busyDate: string
  busyEndDate: string | null
  startAt: string
  endAt: string | null
  allDay: boolean
  source: 'google_calendar' | 'manual'
  label: string
  syncedAt: string
}

export interface CalendarSyncLog {
  id: string
  syncedAt: string
  source: 'manual' | 'routine' | 'google_api'
  communityUpserted: number
  busyUpserted: number
  ignoredCount: number
  status: 'ok' | 'partial' | 'error'
  summary: string | null
}

export interface OfficeEventSummary extends CommunityEventRecord {
  going: number
  guests: number
  maybe: number
  waitlist: number
  checkedIn: number
  checkedInHeadcount: number
  headcount: number
  checklistDone: number
  checklistTotal: number
  suppliesRemaining: number
  hasNotes: boolean
  venueBusy: boolean
}

export interface OfficeAttendee {
  eventId: string
  userId: string
  displayName: string
  email: string | null
  status: 'going' | 'interested' | 'maybe' | 'waitlist' | 'not_going'
  guestCount: number
  note: string | null
  dietaryNote: string | null
  accessibilityNote: string | null
  shareName: boolean
  checkedInAt: string | null
  checkedInGuests: number
  updatedAt: string
}

export interface GuildPostOption {
  id: string
  title: string
  guildSlug: string
  postDate: string
}

function addDaysStr(dateStr: string, days: number): string {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function isMissingTable(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false
  return err.code === '42P01' || err.code === 'PGRST205' || /does not exist|schema cache/i.test(err.message ?? '')
}

function overlapsBusy(dateStr: string, b: VenueBusyDate): boolean {
  const end = b.busyEndDate || b.busyDate
  return dateStr >= b.busyDate && dateStr <= end
}

const EVENT_COLS =
  'id, title, series, start_at, end_at, all_day, date_str, time_label, location, virtual_url, event_format, host_name, guild_slug, guild_post_id, blurb, body, image_url, capacity, rsvp_open, rsvp_closes_at, waitlist_enabled, status, visibility, google_event_id'

export async function adminUpcomingEventCount7Days(): Promise<number> {
  try {
    const admin = await checkOfficeAccess()
    if (!admin.ok) return 0
    const today = todayDate()
    const in7 = addDaysStr(today, 7)
    if (dataSource() === 'mock') {
      return getOfficeFallbackEvents().filter(e => e.date >= today && e.date <= in7 && e.status !== 'canceled').length
    }
    const sb = createServerSupabase()
    if (!sb) return 0
    const { count, error } = await sb
      .from('community_events')
      .select('id', { count: 'exact', head: true })
      .gte('date_str', today)
      .lte('date_str', in7)
      .neq('status', 'canceled')
    if (error) {
      return getOfficeFallbackEvents().filter(e => e.date >= today && e.date <= in7 && e.status !== 'canceled').length
    }
    return count ?? 0
  } catch {
    return 0
  }
}

export async function listOfficeDashboardData(): Promise<{
  events: OfficeEventSummary[]
  venueBusyDates: VenueBusyDate[]
  lastSync: CalendarSyncLog | null
  source: 'supabase' | 'fallback'
  migrationPending: boolean
  today: string
}> {
  const today = todayDate()
  if (dataSource() === 'mock') {
    const events = getOfficeFallbackEvents().map(e => ({
      ...e,
      going: 0, guests: 0, maybe: 0, waitlist: 0, checkedIn: 0, checkedInHeadcount: 0, headcount: 0,
      checklistDone: 0, checklistTotal: 0, suppliesRemaining: 0, hasNotes: false, venueBusy: false,
    }))
    return { events, venueBusyDates: [], lastSync: null, source: 'fallback', migrationPending: true, today }
  }

  const sb = createServerSupabase()
  if (!sb) {
    return { events: [], venueBusyDates: [], lastSync: null, source: 'fallback', migrationPending: true, today }
  }

  let baseEvents: CommunityEventRecord[] = []
  let source: 'supabase' | 'fallback' = 'supabase'
  let migrationPending = false

  const { data: evRows, error: evErr } = await sb
    .from('community_events')
    .select(EVENT_COLS)
    .order('start_at', { ascending: true })

  if (evErr || !evRows) {
    source = 'fallback'
    migrationPending = isMissingTable(evErr) || !evErr
    baseEvents = getOfficeFallbackEvents()
  } else if (evRows.length === 0) {
    source = 'fallback'
    baseEvents = getOfficeFallbackEvents()
  } else {
    baseEvents = (evRows as CommunityEventDbRow[]).map(mapDbEventRow)
  }

  // Load live RSVP rows (admin read policy already exists even pre-migration!)
  const rsvpAgg = new Map<string, { going: number; guests: number; maybe: number; waitlist: number; checkedIn: number; checkedInHeadcount: number }>()
  const eventIds = baseEvents.map(e => e.id)
  if (eventIds.length > 0) {
    const { data: rsvps } = await sb
      .from('community_event_rsvps')
      .select('event_id, status, guest_count')
      .in('event_id', eventIds)
    for (const r of (rsvps ?? []) as { event_id: string; status: string; guest_count: number | null }[]) {
      const a = rsvpAgg.get(r.event_id) ?? { going: 0, guests: 0, maybe: 0, waitlist: 0, checkedIn: 0, checkedInHeadcount: 0 }
      const g = Number(r.guest_count ?? 0)
      if (r.status === 'going') { a.going += 1; a.guests += g }
      else if (r.status === 'interested' || r.status === 'maybe') { a.maybe += 1 }
      else if (r.status === 'waitlist') { a.waitlist += 1 }
      rsvpAgg.set(r.event_id, a)
    }
    // Check door check-in columns only if migration has been applied
    if (!migrationPending) {
      const { data: ciRows, error: ciErr } = await sb
        .from('community_event_rsvps')
        .select('event_id, checked_in_at, checked_in_guests')
        .in('event_id', eventIds)
        .not('checked_in_at', 'is', null)
      if (!ciErr && ciRows) {
        for (const r of ciRows as { event_id: string; checked_in_at: string; checked_in_guests: number | null }[]) {
          const a = rsvpAgg.get(r.event_id)
          if (a) { a.checkedIn += 1; a.checkedInHeadcount += 1 + Number(r.checked_in_guests ?? 0) }
        }
      }
    }
  }

  // Load admin-only notes/checklist progress & anonymous venue busy dates when migrated
  const notesMap = new Map<string, { checklistDone: number; checklistTotal: number; suppliesRemaining: number; hasNotes: boolean }>()
  let venueBusyDates: VenueBusyDate[] = []
  let lastSync: CalendarSyncLog | null = null

  if (!migrationPending) {
    const [notesRes, busyRes, syncRes] = await Promise.all([
      sb.from('office_event_notes').select('event_id, office_notes, setup_checklist, supplies_needed'),
      sb.from('office_venue_busy_dates').select('id, busy_date, busy_end_date, start_at, end_at, all_day, source, label, synced_at').order('busy_date', { ascending: true }),
      sb.from('office_calendar_sync_log').select('id, synced_at, source, community_upserted, busy_upserted, ignored_count, status, summary').order('synced_at', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (!notesRes.error && notesRes.data) {
      for (const n of notesRes.data as { event_id: string; office_notes: string; setup_checklist: ChecklistItem[]; supplies_needed: SupplyItem[] }[]) {
        const cl = Array.isArray(n.setup_checklist) ? n.setup_checklist : []
        const sp = Array.isArray(n.supplies_needed) ? n.supplies_needed : []
        notesMap.set(n.event_id, {
          checklistDone: cl.filter(i => i?.done).length,
          checklistTotal: cl.length,
          suppliesRemaining: sp.filter(i => !i?.have).length,
          hasNotes: Boolean(n.office_notes?.trim()),
        })
      }
    }
    if (!busyRes.error && busyRes.data) {
      venueBusyDates = (busyRes.data as Array<{
        id: string; busy_date: string; busy_end_date: string | null; start_at: string; end_at: string | null;
        all_day: boolean; source: 'google_calendar' | 'manual'; label: string; synced_at: string
      }>).map(b => ({
        id: b.id,
        busyDate: b.busy_date,
        busyEndDate: b.busy_end_date,
        startAt: b.start_at,
        endAt: b.end_at,
        allDay: !!b.all_day,
        source: b.source,
        label: VENUE_BUSY_LABEL,
        syncedAt: b.synced_at,
      }))
    }
    if (!syncRes.error && syncRes.data) {
      const s = syncRes.data as {
        id: string; synced_at: string; source: 'manual' | 'routine' | 'google_api';
        community_upserted: number; busy_upserted: number; ignored_count: number;
        status: 'ok' | 'partial' | 'error'; summary: string | null
      }
      lastSync = {
        id: s.id,
        syncedAt: s.synced_at,
        source: s.source,
        communityUpserted: s.community_upserted,
        busyUpserted: s.busy_upserted,
        ignoredCount: s.ignored_count,
        status: s.status,
        summary: s.summary,
      }
    }
  }

  const events: OfficeEventSummary[] = baseEvents.map(e => {
    const a = rsvpAgg.get(e.id) ?? { going: 0, guests: 0, maybe: 0, waitlist: 0, checkedIn: 0, checkedInHeadcount: 0 }
    const n = notesMap.get(e.id) ?? { checklistDone: 0, checklistTotal: 0, suppliesRemaining: 0, hasNotes: false }
    return {
      ...e,
      ...a,
      headcount: a.going + a.guests,
      ...n,
      venueBusy: venueBusyDates.some(b => overlapsBusy(e.date, b)),
    }
  })

  return { events, venueBusyDates, lastSync, source, migrationPending, today }
}

export async function getOfficeEventDetail(id: string): Promise<{
  event: CommunityEventRecord | null
  notes: OfficeEventNotes
  attendees: OfficeAttendee[]
  venueBusyForDate: VenueBusyDate[]
  guildPosts: GuildPostOption[]
  source: 'supabase' | 'fallback'
  migrationPending: boolean
}> {
  const emptyNotes: OfficeEventNotes = {
    eventId: id, officeNotes: '', weatherPlan: null, setupChecklist: [], suppliesNeeded: [], updatedAt: null,
  }
  if (dataSource() === 'mock') {
    const ev = getOfficeFallbackEvents().find(e => e.id === id) ?? null
    return { event: ev, notes: emptyNotes, attendees: [], venueBusyForDate: [], guildPosts: [], source: 'fallback', migrationPending: true }
  }

  const sb = createServerSupabase()
  if (!sb) {
    return { event: null, notes: emptyNotes, attendees: [], venueBusyForDate: [], guildPosts: [], source: 'fallback', migrationPending: true }
  }

  let event: CommunityEventRecord | null = null
  let source: 'supabase' | 'fallback' = 'supabase'
  let migrationPending = false

  const { data: evRow, error: evErr } = await sb.from('community_events').select(EVENT_COLS).eq('id', id).maybeSingle()
  if (evErr) {
    migrationPending = isMissingTable(evErr)
    source = 'fallback'
    event = getOfficeFallbackEvents().find(e => e.id === id) ?? null
  } else if (evRow) {
    event = mapDbEventRow(evRow as CommunityEventDbRow)
  } else {
    event = getOfficeFallbackEvents().find(e => e.id === id) ?? null
    source = event ? 'fallback' : 'supabase'
  }

  if (!event) {
    return { event: null, notes: emptyNotes, attendees: [], venueBusyForDate: [], guildPosts: [], source, migrationPending }
  }

  // Admin-only attendee roster (loads even pre-migration using existing rsvps_admin_read!)
  let attendees: OfficeAttendee[] = []
  const rsvpQuery = migrationPending
    ? sb.from('community_event_rsvps').select('event_id, user_id, status, guest_count, note, share_name, updated_at').eq('event_id', id).order('updated_at', { ascending: true })
    : sb.from('community_event_rsvps').select('event_id, user_id, status, guest_count, note, dietary_note, accessibility_note, share_name, checked_in_at, checked_in_guests, updated_at').eq('event_id', id).order('updated_at', { ascending: true })

  const { data: rsvpRows } = await rsvpQuery
  const rawRsvps = (rsvpRows ?? []) as Array<{
    event_id: string; user_id: string; status: string; guest_count: number | null; note: string | null;
    dietary_note?: string | null; accessibility_note?: string | null; share_name: boolean;
    checked_in_at?: string | null; checked_in_guests?: number | null; updated_at: string;
  }>

  if (rawRsvps.length > 0) {
    const userIds = Array.from(new Set(rawRsvps.map(r => r.user_id)))
    const { data: profiles } = await sb.from('profiles').select('user_id, display_name, email').in('user_id', userIds)
    const profMap = new Map<string, { displayName: string; email: string | null }>()
    for (const p of (profiles ?? []) as { user_id: string; display_name: string | null; email: string | null }[]) {
      profMap.set(p.user_id, {
        displayName: (p.display_name || p.email?.split('@')[0] || 'Community member').trim(),
        email: p.email,
      })
    }
    attendees = rawRsvps.map(r => {
      const p = profMap.get(r.user_id)
      return {
        eventId: r.event_id,
        userId: r.user_id,
        displayName: p?.displayName ?? 'Community member',
        email: p?.email ?? null,
        status: r.status as OfficeAttendee['status'],
        guestCount: Number(r.guest_count ?? 0),
        note: r.note,
        dietaryNote: r.dietary_note ?? null,
        accessibilityNote: r.accessibility_note ?? null,
        shareName: !!r.share_name,
        checkedInAt: r.checked_in_at ?? null,
        checkedInGuests: Number(r.checked_in_guests ?? 0),
        updatedAt: r.updated_at,
      }
    })
  }

  let notes = emptyNotes
  let venueBusyForDate: VenueBusyDate[] = []
  let guildPosts: GuildPostOption[] = []

  const [notesRes, busyRes, gpRes] = await Promise.all([
    migrationPending ? Promise.resolve({ data: null, error: null }) : sb.from('office_event_notes').select('event_id, office_notes, weather_plan, setup_checklist, supplies_needed, updated_at').eq('event_id', id).maybeSingle(),
    migrationPending ? Promise.resolve({ data: null, error: null }) : sb.from('office_venue_busy_dates').select('id, busy_date, busy_end_date, start_at, end_at, all_day, source, label, synced_at').lte('busy_date', event.date),
    sb.from('community_guild_posts').select('id, title, guild_slug, post_date').order('posted_at', { ascending: false }).limit(40),
  ])

  if (!notesRes.error && notesRes.data) {
    const n = notesRes.data as {
      event_id: string; office_notes: string; weather_plan: string | null;
      setup_checklist: ChecklistItem[]; supplies_needed: SupplyItem[]; updated_at: string;
    }
    notes = {
      eventId: n.event_id,
      officeNotes: n.office_notes || '',
      weatherPlan: n.weather_plan,
      setupChecklist: Array.isArray(n.setup_checklist) ? n.setup_checklist : [],
      suppliesNeeded: Array.isArray(n.supplies_needed) ? n.supplies_needed : [],
      updatedAt: n.updated_at,
    }
  }

  if (!busyRes.error && busyRes.data) {
    venueBusyForDate = (busyRes.data as Array<{
      id: string; busy_date: string; busy_end_date: string | null; start_at: string; end_at: string | null;
      all_day: boolean; source: 'google_calendar' | 'manual'; label: string; synced_at: string
    }>)
      .map(b => ({
        id: b.id, busyDate: b.busy_date, busyEndDate: b.busy_end_date, startAt: b.start_at, endAt: b.end_at,
        allDay: !!b.all_day, source: b.source, label: VENUE_BUSY_LABEL, syncedAt: b.synced_at,
      }))
      .filter(b => overlapsBusy(event!.date, b))
  }

  if (!gpRes.error && gpRes.data) {
    guildPosts = (gpRes.data as { id: string; title: string; guild_slug: string; post_date: string }[]).map(g => ({
      id: g.id, title: g.title, guildSlug: g.guild_slug, postDate: g.post_date,
    }))
  }

  return { event, notes, attendees, venueBusyForDate, guildPosts, source, migrationPending }
}

export async function listGuildPostOptions(): Promise<GuildPostOption[]> {
  try {
    const sb = createServerSupabase()
    if (!sb) return []
    const { data, error } = await sb
      .from('community_guild_posts')
      .select('id, title, guild_slug, post_date')
      .order('posted_at', { ascending: false })
      .limit(50)
    if (error || !data) return []
    return (data as { id: string; title: string; guild_slug: string; post_date: string }[]).map(g => ({
      id: g.id, title: g.title, guildSlug: g.guild_slug, postDate: g.post_date,
    }))
  } catch {
    return []
  }
}

export interface UpsertOfficeEventInput {
  id?: string
  title: string
  series?: GatheringKind
  dateStr: string
  startTime?: string
  endTime?: string
  allDay?: boolean
  location?: string
  virtualUrl?: string | null
  eventFormat?: string | null
  hostName?: string | null
  guildSlug?: string | null
  guildPostId?: string | null
  blurb?: string
  body?: string
  imageUrl?: string | null
  capacity?: number | null
  rsvpOpen?: boolean
  waitlistEnabled?: boolean
  status?: EventStatus
  visibility?: EventVisibility
}

function buildOffsetTimestamp(dateStr: string, timeHHMM: string | undefined, fallback: string): string {
  const t = (timeHHMM && /^\d{2}:\d{2}$/.test(timeHHMM)) ? timeHHMM : fallback
  // Use America/Detroit seasonal offset approximation (EDT Mar 14 - Nov 7, EST otherwise)
  const month = Number(dateStr.slice(5, 7))
  const day = Number(dateStr.slice(8, 10))
  const isEdt = (month > 3 && month < 11) || (month === 3 && day >= 14) || (month === 11 && day < 7)
  const offset = isEdt ? '-04:00' : '-05:00'
  return `${dateStr}T${t}:00${offset}`
}

function fmt24To12(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':')
  let h = Number(hStr)
  const m = Number(mStr)
  const ampm = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${h}:${String(m).padStart(2, '0')} ${ampm}`
}

export function buildEventPayload(input: UpsertOfficeEventInput) {
  const title = input.title.trim().slice(0, 240)
  const series = input.series || kindOf(title)
  const allDay = !!input.allDay
  const startAt = allDay ? `${input.dateStr}T12:00:00Z` : buildOffsetTimestamp(input.dateStr, input.startTime, '17:00')
  const endAt = allDay ? null : (input.endTime ? buildOffsetTimestamp(input.dateStr, input.endTime, '19:00') : null)
  const timeLabel = allDay
    ? 'All day'
    : input.startTime
      ? fmt24To12(input.startTime) + (input.endTime ? ' – ' + fmt24To12(input.endTime) : '')
      : null
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36) || series
  const id = (input.id?.trim() || `oce-${input.dateStr}-${slug}`).slice(0, 160)
  const safeVirtual = input.virtualUrl && /^https:\/\//i.test(input.virtualUrl.trim()) ? input.virtualUrl.trim() : null
  const safeImg = input.imageUrl && /^(\/|https:\/\/)/i.test(input.imageUrl.trim()) ? input.imageUrl.trim() : null
  const cap = input.capacity === null || input.capacity === undefined || String(input.capacity) === ''
    ? null
    : Math.max(1, Math.min(5000, Math.floor(Number(input.capacity))))

  return {
    id,
    title,
    series,
    start_at: startAt,
    end_at: endAt,
    all_day: allDay,
    date_str: input.dateStr,
    time_label: timeLabel,
    location: (input.location || '').trim() || 'The Old Church with the Purple Door, 101 Main St, Horton, MI',
    virtual_url: safeVirtual,
    event_format: input.eventFormat === 'virtual' || input.eventFormat === 'both' ? input.eventFormat : 'in_person',
    host_name: (input.hostName || '').trim() || null,
    guild_slug: (input.guildSlug || '').trim() || null,
    guild_post_id: (input.guildPostId || '').trim() || null,
    blurb: (input.blurb || '').trim().slice(0, 2000),
    body: (input.body || '').trim().slice(0, 20000),
    image_url: safeImg,
    capacity: cap,
    rsvp_open: input.rsvpOpen !== false,
    waitlist_enabled: input.waitlistEnabled !== false,
    status: input.status || 'published',
    visibility: input.visibility || 'community',
  }
}
