import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { canUseCodex, type Viewer } from './community'
import {
  PLANNER_2027_ADDON_KEY,
  PLANNER_2027_YEAR,
  type AddonStatus,
  type ChecklistItem,
  type PlannerDailyEntry,
  type PlannerEntitlement,
  type PlannerLetter,
  type PlannerMonthRecord,
} from '@/lib/planner-2027/types'
import { isValidPlannerDate } from '@/lib/planner-2027/data'

const demoState = {
  unlocked: true,
  letter: null as PlannerLetter | null,
  months: new Map<number, PlannerMonthRecord>(),
  entries: new Map<string, PlannerDailyEntry>(),
}

export function lockedEntitlement(): PlannerEntitlement {
  return {
    addonKey: PLANNER_2027_ADDON_KEY,
    unlocked: false,
    status: null,
    source: null,
    grantedAt: null,
    notes: null,
  }
}

export function emptyLetter(): PlannerLetter {
  return {
    plannerYear: PLANNER_2027_YEAR,
    title: '',
    body: '',
    sealedAt: null,
    unlockDate: '2028-01-01',
    reflectionBody: '',
    reopenedAt: null,
    updatedAt: null,
  }
}

export function emptyMonth(month: number): PlannerMonthRecord {
  return {
    plannerYear: PLANNER_2027_YEAR,
    month,
    appointments: [],
    goals: [],
    importantDates: [],
    notes: '',
    updatedAt: null,
  }
}

export function emptyEntry(entryDate: string): PlannerDailyEntry {
  return {
    entryDate,
    checkIn: '',
    notes: '',
    soulCareNote: '',
    tarotCard: '',
    tarotReflection: '',
    wortOfWeekNote: '',
    deepDiveNote: '',
    reminders: [],
    wishlist: [],
    mood: '',
    updatedAt: null,
  }
}

export function sanitizeChecklist(raw: unknown, maxItems = 60): ChecklistItem[] {
  if (!Array.isArray(raw)) return []
  const out: ChecklistItem[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 300) : ''
    if (!text) continue
    const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim().slice(0, 80) : crypto.randomUUID()
    out.push({
      id,
      text,
      done: typeof rec.done === 'boolean' ? rec.done : false,
      date: typeof rec.date === 'string' ? rec.date.trim().slice(0, 40) : undefined,
      note: typeof rec.note === 'string' ? rec.note.trim().slice(0, 300) : undefined,
    })
    if (out.length >= maxItems) break
  }
  return out
}

function clampText(raw: unknown, max = 12000): string {
  return typeof raw === 'string' ? raw.slice(0, max) : ''
}

export async function getPlanner2027Entitlement(viewer: Viewer): Promise<PlannerEntitlement> {
  if (!canUseCodex(viewer)) return lockedEntitlement()
  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    return {
      addonKey: PLANNER_2027_ADDON_KEY,
      unlocked: demoState.unlocked,
      status: demoState.unlocked ? 'active' : null,
      source: demoState.unlocked ? 'demo' : null,
      grantedAt: demoState.unlocked ? new Date().toISOString() : null,
      notes: 'Demo mode preview',
    }
  }
  const sb = createServerSupabase()
  if (!sb) return lockedEntitlement()
  const { data, error } = await sb
    .from('community_addon_entitlements')
    .select('addon_key, status, source, granted_at, notes')
    .eq('user_id', viewer.userId)
    .eq('addon_key', PLANNER_2027_ADDON_KEY)
    .maybeSingle()

  if (error || !data) return lockedEntitlement()
  const status = data.status as AddonStatus
  const unlocked = status === 'active' || status === 'gifted'
  return {
    addonKey: data.addon_key,
    unlocked,
    status,
    source: data.source ?? null,
    grantedAt: data.granted_at ?? null,
    notes: data.notes ?? null,
  }
}

export async function getPlannerLetter(viewer: Viewer): Promise<PlannerLetter> {
  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    return demoState.letter ?? emptyLetter()
  }
  if (viewer.kind !== 'member') return emptyLetter()
  const sb = createServerSupabase()
  if (!sb) return emptyLetter()
  const { data } = await sb
    .from('planner_2027_letters')
    .select('planner_year, title, body, sealed_at, unlock_date, reflection_body, reopened_at, updated_at')
    .eq('user_id', viewer.userId)
    .eq('planner_year', PLANNER_2027_YEAR)
    .maybeSingle()
  if (!data) return emptyLetter()
  return {
    plannerYear: data.planner_year,
    title: data.title ?? '',
    body: data.body ?? '',
    sealedAt: data.sealed_at ?? null,
    unlockDate: data.unlock_date ?? '2028-01-01',
    reflectionBody: data.reflection_body ?? '',
    reopenedAt: data.reopened_at ?? null,
    updatedAt: data.updated_at ?? null,
  }
}

export async function upsertPlannerLetter(
  viewer: Viewer,
  input: {
    title?: unknown
    body?: unknown
    action?: 'save' | 'seal' | 'unseal'
    reflectionBody?: unknown
  },
): Promise<{ ok: true; letter: PlannerLetter } | { ok: false; message: string }> {
  const existing = await getPlannerLetter(viewer)
  const nowIso = new Date().toISOString()

  let nextSealedAt = existing.sealedAt
  let nextReopenedAt = existing.reopenedAt
  let nextTitle = input.title !== undefined ? clampText(input.title, 200) : existing.title
  let nextBody = input.body !== undefined ? clampText(input.body, 25000) : existing.body
  const nextReflection =
    input.reflectionBody !== undefined ? clampText(input.reflectionBody, 20000) : existing.reflectionBody

  if (input.action === 'seal') {
    if (!nextBody.trim()) return { ok: false, message: 'Write at least a few words before sealing your letter.' }
    nextSealedAt = nowIso
    nextReopenedAt = null
  } else if (input.action === 'unseal') {
    nextReopenedAt = nowIso
  } else if (existing.sealedAt && !existing.reopenedAt) {
    // While sealed, preserve original title/body so it stays tucked away intact.
    nextTitle = existing.title
    nextBody = existing.body
  }

  const saved: PlannerLetter = {
    plannerYear: PLANNER_2027_YEAR,
    title: nextTitle,
    body: nextBody,
    sealedAt: nextSealedAt,
    unlockDate: '2028-01-01',
    reflectionBody: nextReflection,
    reopenedAt: nextReopenedAt,
    updatedAt: nowIso,
  }

  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    demoState.letter = saved
    return { ok: true, letter: saved }
  }
  if (viewer.kind !== 'member') return { ok: false, message: 'Sign in required.' }
  const sb = createServerSupabase()
  if (!sb) return { ok: false, message: 'This feature isn’t available right now. Please try again in a little while.' }
  const { data, error } = await sb
    .from('planner_2027_letters')
    .upsert(
      {
        user_id: viewer.userId,
        planner_year: PLANNER_2027_YEAR,
        title: saved.title,
        body: saved.body,
        sealed_at: saved.sealedAt,
        unlock_date: saved.unlockDate,
        reflection_body: saved.reflectionBody,
        reopened_at: saved.reopenedAt,
      },
      { onConflict: 'user_id,planner_year' },
    )
    .select('planner_year, title, body, sealed_at, unlock_date, reflection_body, reopened_at, updated_at')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message ?? 'Could not save your letter.' }
  }
  return {
    ok: true,
    letter: {
      plannerYear: data.planner_year,
      title: data.title ?? '',
      body: data.body ?? '',
      sealedAt: data.sealed_at ?? null,
      unlockDate: data.unlock_date ?? '2028-01-01',
      reflectionBody: data.reflection_body ?? '',
      reopenedAt: data.reopened_at ?? null,
      updatedAt: data.updated_at ?? null,
    },
  }
}

export async function listPlannerMonths(viewer: Viewer): Promise<PlannerMonthRecord[]> {
  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    return Array.from({ length: 12 }, (_, idx) => demoState.months.get(idx + 1) ?? emptyMonth(idx + 1))
  }
  if (viewer.kind !== 'member') return Array.from({ length: 12 }, (_, idx) => emptyMonth(idx + 1))
  const sb = createServerSupabase()
  if (!sb) return Array.from({ length: 12 }, (_, idx) => emptyMonth(idx + 1))
  const { data } = await sb
    .from('planner_2027_months')
    .select('planner_year, month, appointments, goals, important_dates, notes, updated_at')
    .eq('user_id', viewer.userId)
    .eq('planner_year', PLANNER_2027_YEAR)
    .order('month', { ascending: true })

  const byMonth = new Map<number, PlannerMonthRecord>()
  for (const row of data ?? []) {
    byMonth.set(row.month, {
      plannerYear: row.planner_year,
      month: row.month,
      appointments: sanitizeChecklist(row.appointments),
      goals: sanitizeChecklist(row.goals),
      importantDates: sanitizeChecklist(row.important_dates),
      notes: row.notes ?? '',
      updatedAt: row.updated_at ?? null,
    })
  }
  return Array.from({ length: 12 }, (_, idx) => byMonth.get(idx + 1) ?? emptyMonth(idx + 1))
}

export async function upsertPlannerMonth(
  viewer: Viewer,
  input: {
    month: unknown
    appointments?: unknown
    goals?: unknown
    importantDates?: unknown
    notes?: unknown
  },
): Promise<{ ok: true; record: PlannerMonthRecord } | { ok: false; message: string }> {
  const month = Number(input.month)
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    return { ok: false, message: 'Month must be between 1 and 12.' }
  }
  const record: PlannerMonthRecord = {
    plannerYear: PLANNER_2027_YEAR,
    month,
    appointments: sanitizeChecklist(input.appointments),
    goals: sanitizeChecklist(input.goals),
    importantDates: sanitizeChecklist(input.importantDates),
    notes: clampText(input.notes, 15000),
    updatedAt: new Date().toISOString(),
  }

  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    demoState.months.set(month, record)
    return { ok: true, record }
  }
  if (viewer.kind !== 'member') return { ok: false, message: 'Sign in required.' }
  const sb = createServerSupabase()
  if (!sb) return { ok: false, message: 'This feature isn’t available right now. Please try again in a little while.' }
  const { data, error } = await sb
    .from('planner_2027_months')
    .upsert(
      {
        user_id: viewer.userId,
        planner_year: PLANNER_2027_YEAR,
        month: record.month,
        appointments: record.appointments,
        goals: record.goals,
        important_dates: record.importantDates,
        notes: record.notes,
      },
      { onConflict: 'user_id,planner_year,month' },
    )
    .select('planner_year, month, appointments, goals, important_dates, notes, updated_at')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message ?? 'Could not save month spread.' }
  }
  return {
    ok: true,
    record: {
      plannerYear: data.planner_year,
      month: data.month,
      appointments: sanitizeChecklist(data.appointments),
      goals: sanitizeChecklist(data.goals),
      importantDates: sanitizeChecklist(data.important_dates),
      notes: data.notes ?? '',
      updatedAt: data.updated_at ?? null,
    },
  }
}

export async function getPlannerEntry(viewer: Viewer, entryDate: string): Promise<PlannerDailyEntry> {
  if (!isValidPlannerDate(entryDate)) return emptyEntry(entryDate)
  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    return demoState.entries.get(entryDate) ?? emptyEntry(entryDate)
  }
  if (viewer.kind !== 'member') return emptyEntry(entryDate)
  const sb = createServerSupabase()
  if (!sb) return emptyEntry(entryDate)
  const { data } = await sb
    .from('planner_2027_entries')
    .select('entry_date, check_in, notes, soul_care_note, tarot_card, tarot_reflection, wort_of_week_note, deep_dive_note, reminders, wishlist, mood, updated_at')
    .eq('user_id', viewer.userId)
    .eq('entry_date', entryDate)
    .maybeSingle()
  if (!data) return emptyEntry(entryDate)
  return {
    entryDate: data.entry_date,
    checkIn: data.check_in ?? '',
    notes: data.notes ?? '',
    soulCareNote: data.soul_care_note ?? '',
    tarotCard: data.tarot_card ?? '',
    tarotReflection: data.tarot_reflection ?? '',
    wortOfWeekNote: data.wort_of_week_note ?? '',
    deepDiveNote: data.deep_dive_note ?? '',
    reminders: sanitizeChecklist(data.reminders),
    wishlist: sanitizeChecklist(data.wishlist),
    mood: data.mood ?? '',
    updatedAt: data.updated_at ?? null,
  }
}

export async function listPlannerEntriesInRange(
  viewer: Viewer,
  startDate: string,
  endDate: string,
): Promise<PlannerDailyEntry[]> {
  if (!isValidPlannerDate(startDate) || !isValidPlannerDate(endDate) || startDate > endDate) return []
  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    return Array.from(demoState.entries.values())
      .filter(e => e.entryDate >= startDate && e.entryDate <= endDate)
      .sort((a, b) => a.entryDate.localeCompare(b.entryDate))
  }
  if (viewer.kind !== 'member') return []
  const sb = createServerSupabase()
  if (!sb) return []
  const { data } = await sb
    .from('planner_2027_entries')
    .select('entry_date, check_in, notes, soul_care_note, tarot_card, tarot_reflection, wort_of_week_note, deep_dive_note, reminders, wishlist, mood, updated_at')
    .eq('user_id', viewer.userId)
    .gte('entry_date', startDate)
    .lte('entry_date', endDate)
    .order('entry_date', { ascending: true })
  return (data ?? []).map(row => ({
    entryDate: row.entry_date,
    checkIn: row.check_in ?? '',
    notes: row.notes ?? '',
    soulCareNote: row.soul_care_note ?? '',
    tarotCard: row.tarot_card ?? '',
    tarotReflection: row.tarot_reflection ?? '',
    wortOfWeekNote: row.wort_of_week_note ?? '',
    deepDiveNote: row.deep_dive_note ?? '',
    reminders: sanitizeChecklist(row.reminders),
    wishlist: sanitizeChecklist(row.wishlist),
    mood: row.mood ?? '',
    updatedAt: row.updated_at ?? null,
  }))
}

export async function upsertPlannerEntry(
  viewer: Viewer,
  input: Record<string, unknown>,
): Promise<{ ok: true; entry: PlannerDailyEntry } | { ok: false; message: string }> {
  const entryDate = typeof input.entryDate === 'string' ? input.entryDate : ''
  if (!isValidPlannerDate(entryDate)) {
    return { ok: false, message: 'Entry date must be between 2027-01-01 and 2028-01-01.' }
  }
  const entry: PlannerDailyEntry = {
    entryDate,
    checkIn: clampText(input.checkIn, 4000),
    notes: clampText(input.notes, 15000),
    soulCareNote: clampText(input.soulCareNote, 6000),
    tarotCard: clampText(input.tarotCard, 200),
    tarotReflection: clampText(input.tarotReflection, 6000),
    wortOfWeekNote: clampText(input.wortOfWeekNote, 6000),
    deepDiveNote: clampText(input.deepDiveNote, 6000),
    reminders: sanitizeChecklist(input.reminders),
    wishlist: sanitizeChecklist(input.wishlist),
    mood: clampText(input.mood, 80),
    updatedAt: new Date().toISOString(),
  }

  if (dataSource() === 'mock' || viewer.kind === 'demo') {
    demoState.entries.set(entryDate, entry)
    return { ok: true, entry }
  }
  if (viewer.kind !== 'member') return { ok: false, message: 'Sign in required.' }
  const sb = createServerSupabase()
  if (!sb) return { ok: false, message: 'This feature isn’t available right now. Please try again in a little while.' }
  const { data, error } = await sb
    .from('planner_2027_entries')
    .upsert(
      {
        user_id: viewer.userId,
        entry_date: entry.entryDate,
        check_in: entry.checkIn,
        notes: entry.notes,
        soul_care_note: entry.soulCareNote,
        tarot_card: entry.tarotCard,
        tarot_reflection: entry.tarotReflection,
        wort_of_week_note: entry.wortOfWeekNote,
        deep_dive_note: entry.deepDiveNote,
        reminders: entry.reminders,
        wishlist: entry.wishlist,
        mood: entry.mood,
      },
      { onConflict: 'user_id,entry_date' },
    )
    .select('entry_date, check_in, notes, soul_care_note, tarot_card, tarot_reflection, wort_of_week_note, deep_dive_note, reminders, wishlist, mood, updated_at')
    .single()

  if (error || !data) {
    return { ok: false, message: error?.message ?? 'Could not save daily entry.' }
  }
  return {
    ok: true,
    entry: {
      entryDate: data.entry_date,
      checkIn: data.check_in ?? '',
      notes: data.notes ?? '',
      soulCareNote: data.soul_care_note ?? '',
      tarotCard: data.tarot_card ?? '',
      tarotReflection: data.tarot_reflection ?? '',
      wortOfWeekNote: data.wort_of_week_note ?? '',
      deepDiveNote: data.deep_dive_note ?? '',
      reminders: sanitizeChecklist(data.reminders),
      wishlist: sanitizeChecklist(data.wishlist),
      mood: data.mood ?? '',
      updatedAt: data.updated_at ?? null,
    },
  }
}
