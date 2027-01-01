import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { getViewer, canUseCodex, DEMO_COMMUNITY_USER } from './community'
import { newId } from '@/lib/mock/store'
import { getCommunityEventById } from '@/lib/community/events-db'
import { getSkySnapshot, type MoonPhaseName } from '@/lib/community/sky'

// Strictly COMMUNITY-side data layer for M01 & M02 tables.
// Never reads or references wedding tables (bookings, payments, couples, calendar_milestones).

export type JournalEntryType = 'ritual' | 'tarot' | 'dream' | 'sabbat' | 'study' | 'note'
export const JOURNAL_ENTRY_TYPES: { value: JournalEntryType; label: string }[] = [
  { value: 'note', label: 'Note' },
  { value: 'ritual', label: 'Ritual' },
  { value: 'tarot', label: 'Tarot / Divination' },
  { value: 'dream', label: 'Dream' },
  { value: 'sabbat', label: 'Sabbat' },
  { value: 'study', label: 'Study' },
]

export interface BosJournalEntry {
  id: string
  title: string | null
  body: string
  entryType: JournalEntryType
  moonPhase: MoonPhaseName | null
  moonIllumination: number | null
  entryDate: string | null
  tags: string[]
  linkedEntryIds: string[]
  createdAt: string
  updatedAt: string
}

export type BookmarkKind = 'codex' | 'guild' | 'zine'
export interface CommunityBookmark {
  id: string
  targetKind: BookmarkKind
  targetId: string
  note: string | null
  createdAt: string
}

export type CandleIntention = 'healing' | 'gratitude' | 'remembrance' | 'blessing' | 'solstice_sabbat'
export type CandleColor = 'white' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink' | 'black' | 'gold' | 'silver'

export const CANDLE_INTENTIONS: { value: CandleIntention; label: string }[] = [
  { value: 'healing', label: 'Healing' },
  { value: 'gratitude', label: 'Gratitude' },
  { value: 'remembrance', label: 'Remembrance' },
  { value: 'blessing', label: 'Blessing' },
  { value: 'solstice_sabbat', label: 'Solstice / Sabbat' },
]

export const CANDLE_COLORS: { value: CandleColor; label: string; hex: string }[] = [
  { value: 'white', label: 'White', hex: '#f4efe6' },
  { value: 'gold', label: 'Gold', hex: '#d4a64a' },
  { value: 'purple', label: 'Purple', hex: '#8b5cf6' },
  { value: 'blue', label: 'Blue', hex: '#4f86c6' },
  { value: 'green', label: 'Green', hex: '#3d8b5f' },
  { value: 'red', label: 'Red', hex: '#c84b4b' },
  { value: 'orange', label: 'Orange', hex: '#d97b38' },
  { value: 'yellow', label: 'Yellow', hex: '#e2c15a' },
  { value: 'pink', label: 'Pink', hex: '#d88ca8' },
  { value: 'silver', label: 'Silver', hex: '#b8c0cc' },
  { value: 'black', label: 'Black', hex: '#2e2a35' },
]

export interface AltarCandle {
  id: string
  isMine: boolean
  displayName: string | null
  isAnonymous: boolean
  intentionType: CandleIntention
  candleColor: CandleColor
  message: string | null
  hidden: boolean
  hiddenReason: string | null
  reportCount: number
  createdAt: string
  expiresAt: string
}

export type RsvpStatus = 'going' | 'interested' | 'maybe' | 'waitlist' | 'not_going'
export interface EventRsvp {
  eventId: string
  status: RsvpStatus
  guestCount: number
  note: string | null
  shareName: boolean
  updatedAt: string
}

export interface EventRsvpCount {
  eventId: string
  going: number
  interested: number
  maybe: number
  waitlist: number
  guests: number
}

export type HomeScreenStyle = 'purple_door' | 'field_notes' | 'botanical_journal' | 'quiet_notes'
export interface PrivacySettings {
  homeScreenStyle: HomeScreenStyle
  neutralInApp: boolean
  quickHideEnabled: boolean
  autoHideOnBackground: boolean
  discreetNotifications: boolean
  launchTarget: 'home' | 'today' | 'book_of_shadows' | 'sanctuary'
}

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  homeScreenStyle: 'purple_door',
  neutralInApp: false,
  quickHideEnabled: false,
  autoHideOnBackground: false,
  discreetNotifications: true,
  launchTarget: 'home',
}

// In-memory demo store for local demo mode (when Supabase env vars are not set)
type DemoPaganState = {
  journal: BosJournalEntry[]
  bookmarks: CommunityBookmark[]
  candles: (AltarCandle & { userId: string })[]
  rsvps: (EventRsvp & { userId: string })[]
  privacy: PrivacySettings
}

const g = globalThis as unknown as { __pdPaganDemo?: DemoPaganState }
function demoState(): DemoPaganState {
  if (!g.__pdPaganDemo) {
    const now = new Date()
    const exp = new Date(now.getTime() + 7 * 86400000).toISOString()
    g.__pdPaganDemo = {
      journal: [
        {
          id: 'demo-bos-1',
          title: 'Solstice reflection (demo)',
          body: 'Quiet evening by candlelight. Looking forward to the returning light.',
          entryType: 'sabbat',
          moonPhase: getSkySnapshot(now).moon.phase,
          moonIllumination: getSkySnapshot(now).moon.illuminationPct,
          entryDate: getSkySnapshot(now).localDate,
          tags: ['yule', 'reflection'],
          linkedEntryIds: ['plant--rosemary'],
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        },
      ],
      bookmarks: [
        { id: 'demo-bm-1', targetKind: 'codex', targetId: 'plants-rosemary', note: 'Remembrance & hearth', createdAt: now.toISOString() },
      ],
      candles: [
        {
          id: 'demo-candle-1',
          userId: 'other-demo-member',
          isMine: false,
          displayName: 'Willow',
          isAnonymous: false,
          intentionType: 'blessing',
          candleColor: 'gold',
          message: 'Warmth and peace for everyone gathering this solstice season.',
          hidden: false,
          hiddenReason: null,
          reportCount: 0,
          createdAt: now.toISOString(),
          expiresAt: exp,
        },
        {
          id: 'demo-candle-2',
          userId: 'other-demo-member-2',
          isMine: false,
          displayName: null,
          isAnonymous: true,
          intentionType: 'healing',
          candleColor: 'blue',
          message: 'Holding a quiet light for a friend in recovery.',
          hidden: false,
          hiddenReason: null,
          reportCount: 0,
          createdAt: now.toISOString(),
          expiresAt: exp,
        },
      ],
      rsvps: [],
      privacy: { ...DEFAULT_PRIVACY_SETTINGS },
    }
  }
  return g.__pdPaganDemo
}

// ---------- Book of Shadows Journal ----------

export interface BosFilters {
  q?: string
  type?: string
  moonPhase?: string
  tag?: string
}

export async function listBosJournal(filters: BosFilters = {}): Promise<BosJournalEntry[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []

  const filterList = (rows: BosJournalEntry[]) => {
    const q = (filters.q ?? '').trim().toLowerCase()
    const t = (filters.type ?? '').trim()
    const mp = (filters.moonPhase ?? '').trim()
    const tag = (filters.tag ?? '').trim().toLowerCase()
    return rows.filter(r => {
      if (t && r.entryType !== t) return false
      if (mp && r.moonPhase !== mp) return false
      if (tag && !r.tags.some(x => x.toLowerCase() === tag)) return false
      if (q && !(r.title ?? '').toLowerCase().includes(q) && !r.body.toLowerCase().includes(q) && !r.tags.some(x => x.toLowerCase().includes(q))) return false
      return true
    })
  }

  if (dataSource() === 'mock') {
    return filterList(demoState().journal.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  const sb = await createServerSupabase()
  if (!sb) return []
  const { data: rows } = await sb
    .from('journal_entries')
    .select('id, title, body, entry_type, moon_phase, moon_illumination, entry_date, tags, created_at, updated_at')
    .order('created_at', { ascending: false })
  if (!rows?.length) return []

  const ids = rows.map(r => r.id)
  const { data: links } = await sb
    .from('journal_entry_links')
    .select('journal_id, entry_id')
    .in('journal_id', ids)
  const linkMap = new Map<string, string[]>()
  for (const l of links ?? []) {
    const arr = linkMap.get(l.journal_id) ?? []
    arr.push(l.entry_id)
    linkMap.set(l.journal_id, arr)
  }

  const mapped: BosJournalEntry[] = rows.map(r => ({
    id: r.id,
    title: r.title,
    body: r.body,
    entryType: (r.entry_type ?? 'note') as JournalEntryType,
    moonPhase: (r.moon_phase ?? null) as MoonPhaseName | null,
    moonIllumination: typeof r.moon_illumination === 'number' ? r.moon_illumination : null,
    entryDate: r.entry_date ?? null,
    tags: Array.isArray(r.tags) ? r.tags : [],
    linkedEntryIds: linkMap.get(r.id) ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }))
  return filterList(mapped)
}

export async function addBosJournal(input: {
  title?: string
  body: string
  entryType?: string
  moonPhase?: string
  moonIllumination?: number | null
  entryDate?: string
  tagsRaw?: string
  linkedEntryIds?: string[]
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to save journal entries.' }
  const body = input.body.trim()
  if (!body) return { ok: false, message: 'Write something before saving.' }
  if (body.length > 20000) return { ok: false, message: 'Entry is too long (max 20,000 characters).' }
  const title = input.title?.trim() ? input.title.trim().slice(0, 200) : null
  const validTypes = new Set<JournalEntryType>(['ritual', 'tarot', 'dream', 'sabbat', 'study', 'note'])
  const entryType: JournalEntryType = validTypes.has(input.entryType as JournalEntryType) ? (input.entryType as JournalEntryType) : 'note'

  const sky = getSkySnapshot()
  const moonPhase = input.moonPhase === '' ? null : ((input.moonPhase as MoonPhaseName) || sky.moon.phase)
  const moonIllumination = input.moonPhase === '' ? null : (typeof input.moonIllumination === 'number' ? input.moonIllumination : sky.moon.illuminationPct)
  const entryDate = input.entryDate && /^\d{4}-\d{2}-\d{2}$/.test(input.entryDate) ? input.entryDate : sky.localDate
  const tags = (input.tagsRaw ?? '')
    .split(',')
    .map(t => t.trim().toLowerCase().slice(0, 40))
    .filter(Boolean)
    .slice(0, 12)
  const linkedEntryIds = (input.linkedEntryIds ?? [])
    .map(s => s.trim())
    .filter(s => /^[a-z-]+--[a-z0-9-]{1,120}$/.test(s))
    .slice(0, 10)

  if (dataSource() === 'mock') {
    const now = new Date().toISOString()
    demoState().journal.unshift({
      id: newId('pd'),
      title,
      body,
      entryType,
      moonPhase,
      moonIllumination,
      entryDate,
      tags,
      linkedEntryIds,
      createdAt: now,
      updatedAt: now,
    })
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: inserted, error } = await sb
    .from('journal_entries')
    .insert({
      title,
      body,
      entry_type: entryType,
      moon_phase: moonPhase,
      moon_illumination: moonIllumination,
      entry_date: entryDate,
      tags,
    })
    .select('id')
    .single()
  if (error || !inserted) return { ok: false, message: error?.message ?? 'Could not save entry.' }

  if (linkedEntryIds.length) {
    await sb.from('journal_entry_links').insert(
      linkedEntryIds.map(entry_id => ({ journal_id: inserted.id, entry_id }))
    )
  }
  return { ok: true }
}

// ---------- Bookmarks ----------

export async function listBookmarks(): Promise<CommunityBookmark[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  if (dataSource() === 'mock') return demoState().bookmarks.slice()
  const sb = await createServerSupabase()
  if (!sb) return []
  const { data } = await sb
    .from('community_bookmarks')
    .select('id, target_kind, target_id, note, created_at')
    .order('created_at', { ascending: false })
  return (data ?? []).map(r => ({
    id: r.id,
    targetKind: r.target_kind as BookmarkKind,
    targetId: r.target_id,
    note: r.note,
    createdAt: r.created_at,
  }))
}

export async function isBookmarked(targetKind: BookmarkKind, targetId: string): Promise<boolean> {
  const v = await getViewer()
  if (!canUseCodex(v)) return false
  if (dataSource() === 'mock') {
    return demoState().bookmarks.some(b => b.targetKind === targetKind && b.targetId === targetId)
  }
  const sb = await createServerSupabase()
  if (!sb) return false
  const { data } = await sb
    .from('community_bookmarks')
    .select('id')
    .eq('target_kind', targetKind)
    .eq('target_id', targetId)
    .maybeSingle()
  return !!data
}

export async function toggleBookmark(targetKind: BookmarkKind, targetId: string, note?: string): Promise<{ saved: boolean; error?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { saved: false, error: 'Sign in as a community member to save bookmarks.' }
  const id = targetId.trim()
  if (id.length < 3 || id.length > 160) return { saved: false, error: 'We couldn’t process that request. Please refresh the page and try again.' }

  if (dataSource() === 'mock') {
    const idx = demoState().bookmarks.findIndex(b => b.targetKind === targetKind && b.targetId === id)
    if (idx >= 0) {
      demoState().bookmarks.splice(idx, 1)
      return { saved: false }
    }
    demoState().bookmarks.unshift({
      id: newId('pd'),
      targetKind,
      targetId: id,
      note: note?.trim().slice(0, 500) || null,
      createdAt: new Date().toISOString(),
    })
    return { saved: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { saved: false, error: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: existing } = await sb
    .from('community_bookmarks')
    .select('id')
    .eq('target_kind', targetKind)
    .eq('target_id', id)
    .maybeSingle()
  if (existing) {
    await sb.from('community_bookmarks').delete().eq('id', existing.id)
    return { saved: false }
  }
  const { error } = await sb.from('community_bookmarks').insert({
    target_kind: targetKind,
    target_id: id,
    note: note?.trim().slice(0, 500) || null,
  })
  if (error) return { saved: false, error: error.message }
  return { saved: true }
}

// ---------- Community Altar Candles ----------

export async function listAltarCandles(): Promise<{ candles: AltarCandle[]; myActiveCount: number; isAdmin: boolean }> {
  const v = await getViewer()
  const isAdmin = v.kind === 'member' && v.role === 'admin'
  if (!canUseCodex(v) && !isAdmin) return { candles: [], myActiveCount: 0, isAdmin: false }

  if (dataSource() === 'mock') {
    const nowIso = new Date().toISOString()
    const candles = demoState().candles
      .filter(c => (!c.hidden && c.expiresAt > nowIso) || c.userId === DEMO_COMMUNITY_USER)
      .map(c => ({ ...c, isMine: c.userId === DEMO_COMMUNITY_USER }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    const myActiveCount = candles.filter(c => c.isMine && !c.hidden && c.expiresAt > nowIso).length
    return { candles, myActiveCount, isAdmin: false }
  }

  const sb = await createServerSupabase()
  if (!sb) return { candles: [], myActiveCount: 0, isAdmin }
  const myId = v.kind === 'member' ? v.userId : ''
  const { data } = await sb
    .from('community_candles')
    .select('id, user_id, display_name, is_anonymous, intention_type, candle_color, message, hidden, hidden_reason, report_count, created_at, expires_at')
    .order('created_at', { ascending: false })
    .limit(100)

  const nowMs = Date.now()
  const candles: AltarCandle[] = (data ?? []).map(r => ({
    id: r.id,
    isMine: r.user_id === myId,
    displayName: r.is_anonymous ? null : r.display_name,
    isAnonymous: !!r.is_anonymous,
    intentionType: r.intention_type as CandleIntention,
    candleColor: r.candle_color as CandleColor,
    message: r.message,
    hidden: !!r.hidden,
    hiddenReason: r.hidden_reason,
    reportCount: r.report_count ?? 0,
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  }))
  const myActiveCount = candles.filter(c => c.isMine && !c.hidden && new Date(c.expiresAt).getTime() > nowMs).length
  return { candles, myActiveCount, isAdmin }
}

export async function lightAltarCandle(input: {
  intentionType: string
  candleColor: string
  message?: string
  isAnonymous: boolean
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to light a candle.' }
  const intention = CANDLE_INTENTIONS.some(i => i.value === input.intentionType) ? (input.intentionType as CandleIntention) : 'blessing'
  const color = CANDLE_COLORS.some(c => c.value === input.candleColor) ? (input.candleColor as CandleColor) : 'white'
  const msg = (input.message ?? '').trim().slice(0, 280) || null

  if (dataSource() === 'mock') {
    const now = new Date()
    const myActive = demoState().candles.filter(c => c.userId === DEMO_COMMUNITY_USER && !c.hidden && c.expiresAt > now.toISOString()).length
    if (myActive >= 3) return { ok: false, message: 'You may have at most 3 active candles lit at a time.' }
    demoState().candles.unshift({
      id: newId('pd'),
      userId: DEMO_COMMUNITY_USER,
      isMine: true,
      displayName: input.isAnonymous ? null : 'Demo Member',
      isAnonymous: input.isAnonymous,
      intentionType: intention,
      candleColor: color,
      message: msg,
      hidden: false,
      hiddenReason: null,
      reportCount: 0,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 7 * 86400000).toISOString(),
    })
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('community_candles').insert({
    intention_type: intention,
    candle_color: color,
    message: msg,
    is_anonymous: input.isAnonymous,
  })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function extinguishAltarCandle(candleId: string): Promise<void> {
  const v = await getViewer()
  const isAdmin = v.kind === 'member' && v.role === 'admin'
  if (!canUseCodex(v) && !isAdmin) return
  if (dataSource() === 'mock') {
    demoState().candles = demoState().candles.filter(c => !(c.id === candleId && c.userId === DEMO_COMMUNITY_USER))
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  await sb.from('community_candles').delete().eq('id', candleId)
}

export async function reportAltarCandle(candleId: string, reason: string): Promise<{ ok: boolean; message?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member.' }
  if (dataSource() === 'mock') return { ok: true }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('community_candle_reports').insert({
    candle_id: candleId,
    reason: reason.trim().slice(0, 500) || null,
  })
  if (error) {
    if (error.code === '23505') return { ok: true, message: 'Already reported.' }
    return { ok: false, message: error.message }
  }
  return { ok: true }
}

// ---------- Community Event RSVPs ----------

export async function getEventRsvpSummary(eventIds: string[]): Promise<{
  counts: Record<string, EventRsvpCount>
  mine: Record<string, EventRsvp>
}> {
  const v = await getViewer()
  const counts: Record<string, EventRsvpCount> = {}
  const mine: Record<string, EventRsvp> = {}
  if (!eventIds.length || !canUseCodex(v)) return { counts, mine }

  if (dataSource() === 'mock') {
    for (const r of demoState().rsvps) {
      if (!eventIds.includes(r.eventId)) continue
      const c = counts[r.eventId] ?? { eventId: r.eventId, going: 0, interested: 0, maybe: 0, waitlist: 0, guests: 0 }
      if (r.status === 'going') { c.going += 1; c.guests += r.guestCount }
      else if (r.status === 'waitlist') { c.waitlist += 1 }
      else if (r.status === 'interested' || r.status === 'maybe') { c.interested += 1; c.maybe += 1 }
      counts[r.eventId] = c
      if (r.userId === DEMO_COMMUNITY_USER) mine[r.eventId] = r
    }
    return { counts, mine }
  }

  const sb = await createServerSupabase()
  if (!sb) return { counts, mine }
  const [{ data: countRows }, { data: myRows }] = await Promise.all([
    sb.rpc('community_event_rsvp_counts', { p_event_ids: eventIds }),
    sb.from('community_event_rsvps').select('event_id, status, guest_count, note, share_name, updated_at').in('event_id', eventIds),
  ])
  for (const r of (countRows ?? []) as { event_id: string; going: number; interested?: number; maybe?: number; waitlist?: number; guests: number }[]) {
    const maybeTotal = Number(r.maybe ?? r.interested ?? 0)
    counts[r.event_id] = {
      eventId: r.event_id,
      going: Number(r.going ?? 0),
      interested: maybeTotal,
      maybe: maybeTotal,
      waitlist: Number(r.waitlist ?? 0),
      guests: Number(r.guests ?? 0),
    }
  }
  for (const r of myRows ?? []) {
    mine[r.event_id] = {
      eventId: r.event_id,
      status: r.status as RsvpStatus,
      guestCount: r.guest_count ?? 0,
      note: r.note,
      shareName: !!r.share_name,
      updatedAt: r.updated_at,
    }
  }
  return { counts, mine }
}

export async function upsertEventRsvp(input: {
  eventId: string
  status: RsvpStatus
  guestCount?: number
  note?: string
  shareName?: boolean
}): Promise<{ ok: true; status: RsvpStatus } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to RSVP.' }
  const ev = await getCommunityEventById(input.eventId)
  if (!ev || ev.status === 'canceled') return { ok: false, message: 'Community event not found.' }
  const todayIso = getSkySnapshot().localDate
  if (ev.date < todayIso) return { ok: false, message: 'RSVP is closed for past events.' }
  if (!ev.rsvpOpen) return { ok: false, message: 'RSVPs are currently closed for this gathering.' }
  if (ev.rsvpClosesAt && new Date(ev.rsvpClosesAt).getTime() < Date.now()) {
    return { ok: false, message: 'The RSVP deadline for this gathering has passed.' }
  }

  const guestCount = Math.max(0, Math.min(10, Math.floor(Number(input.guestCount ?? 0) || 0)))
  const note = (input.note ?? '').trim().slice(0, 500) || null
  const shareName = !!input.shareName
  let targetStatus: RsvpStatus = input.status

  if (dataSource() === 'mock') {
    const idx = demoState().rsvps.findIndex(r => r.eventId === input.eventId && r.userId === DEMO_COMMUNITY_USER)
    const row = { eventId: input.eventId, userId: DEMO_COMMUNITY_USER, status: targetStatus, guestCount, note, shareName, updatedAt: new Date().toISOString() }
    if (idx >= 0) demoState().rsvps[idx] = row
    else demoState().rsvps.push(row)
    return { ok: true, status: targetStatus }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  // Enforce capacity & waitlist when member marks Going
  if (targetStatus === 'going' && ev.capacity !== null && ev.capacity > 0) {
    const [{ data: countRows }, { data: myRow }] = await Promise.all([
      sb.rpc('community_event_rsvp_counts', { p_event_ids: [input.eventId] }),
      sb.from('community_event_rsvps').select('status, guest_count').eq('event_id', input.eventId).maybeSingle(),
    ])
    const row = (countRows as { going?: number; guests?: number }[] | null)?.[0]
    const currentHeadcount = Number(row?.going ?? 0) + Number(row?.guests ?? 0)
    const myPrevHeadcount = myRow?.status === 'going' ? 1 + Number(myRow.guest_count ?? 0) : 0
    const nextHeadcount = currentHeadcount - myPrevHeadcount + 1 + guestCount
    if (nextHeadcount > ev.capacity) {
      if (ev.waitlistEnabled) targetStatus = 'waitlist'
      else return { ok: false, message: 'This gathering is currently at capacity.' }
    }
  }

  const { error } = await sb.from('community_event_rsvps').upsert({
    event_id: input.eventId,
    status: targetStatus,
    guest_count: guestCount,
    note,
    share_name: shareName,
  }, { onConflict: 'event_id,user_id' })
  if (error) return { ok: false, message: error.message }
  return { ok: true, status: targetStatus }
}

export async function withdrawEventRsvp(eventId: string): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v)) return
  if (dataSource() === 'mock') {
    demoState().rsvps = demoState().rsvps.filter(r => !(r.eventId === eventId && r.userId === DEMO_COMMUNITY_USER))
    return
  }
  const sb = await createServerSupabase()
  if (!sb) return
  await sb.from('community_event_rsvps').delete().eq('event_id', eventId)
}

// ---------- M02: Member Privacy Settings ----------

export async function getPrivacySettings(): Promise<PrivacySettings> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ...DEFAULT_PRIVACY_SETTINGS }
  if (dataSource() === 'mock') return { ...demoState().privacy }

  const sb = await createServerSupabase()
  if (!sb) return { ...DEFAULT_PRIVACY_SETTINGS }
  const { data } = await sb
    .from('member_privacy_settings')
    .select('home_screen_style, neutral_in_app, quick_hide_enabled, auto_hide_on_background, discreet_notifications, launch_target')
    .maybeSingle()
  if (!data) return { ...DEFAULT_PRIVACY_SETTINGS }
  return {
    homeScreenStyle: (data.home_screen_style ?? 'purple_door') as HomeScreenStyle,
    neutralInApp: !!data.neutral_in_app,
    quickHideEnabled: !!data.quick_hide_enabled,
    autoHideOnBackground: !!data.auto_hide_on_background,
    discreetNotifications: data.discreet_notifications !== false,
    launchTarget: (data.launch_target ?? 'home') as PrivacySettings['launchTarget'],
  }
}

export async function savePrivacySettings(patch: Partial<PrivacySettings>): Promise<{ ok: true; settings: PrivacySettings } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member.' }

  const validStyles = new Set<HomeScreenStyle>(['purple_door', 'field_notes', 'botanical_journal', 'quiet_notes'])
  const validTargets = new Set<PrivacySettings['launchTarget']>(['home', 'today', 'book_of_shadows', 'sanctuary'])

  const current = await getPrivacySettings()
  const next: PrivacySettings = {
    homeScreenStyle: patch.homeScreenStyle && validStyles.has(patch.homeScreenStyle) ? patch.homeScreenStyle : current.homeScreenStyle,
    neutralInApp: typeof patch.neutralInApp === 'boolean' ? patch.neutralInApp : current.neutralInApp,
    quickHideEnabled: typeof patch.quickHideEnabled === 'boolean' ? patch.quickHideEnabled : current.quickHideEnabled,
    autoHideOnBackground: typeof patch.autoHideOnBackground === 'boolean' ? patch.autoHideOnBackground : current.autoHideOnBackground,
    discreetNotifications: typeof patch.discreetNotifications === 'boolean' ? patch.discreetNotifications : current.discreetNotifications,
    launchTarget: patch.launchTarget && validTargets.has(patch.launchTarget) ? patch.launchTarget : current.launchTarget,
  }

  if (dataSource() === 'mock') {
    demoState().privacy = next
    return { ok: true, settings: next }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('member_privacy_settings').upsert({
    home_screen_style: next.homeScreenStyle,
    neutral_in_app: next.neutralInApp,
    quick_hide_enabled: next.quickHideEnabled,
    auto_hide_on_background: next.autoHideOnBackground,
    discreet_notifications: next.discreetNotifications,
    launch_target: next.launchTarget,
  }, { onConflict: 'user_id' })
  if (error) return { ok: false, message: error.message }
  return { ok: true, settings: next }
}
