import { createServerSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex } from '@/lib/data/community'

export const DAILY_PAGES_STARTER_KEY = 'daily-pages'
export const DAILY_PAGES_NAME = 'Daily Pages'
export const PLANNER_DAY_TAG_PREFIX = 'planner-day:'

export type DailyPageFields = {
  intention: string
  notes: string
  workings: string
  gratitude: string
}

export type DailyPageRecord = DailyPageFields & {
  id: string | null
  date: string
  updatedAt: string | null
}

const FIELD_LABELS: { key: keyof DailyPageFields; label: string }[] = [
  { key: 'intention', label: 'Intention' },
  { key: 'notes', label: 'Notes' },
  { key: 'workings', label: 'Workings' },
  { key: 'gratitude', label: 'Gratitude' },
]

export function plannerDayTag(date: string): string {
  return PLANNER_DAY_TAG_PREFIX + date
}

export function plannerDateFromTags(tags: string[] | null | undefined): string | null {
  const tag = (tags ?? []).find(t => t.startsWith(PLANNER_DAY_TAG_PREFIX))
  const date = tag?.slice(PLANNER_DAY_TAG_PREFIX.length) ?? ''
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null
}

export function composeDailyBody(fields: DailyPageFields): string {
  return FIELD_LABELS
    .filter(f => fields[f.key].trim())
    .map(f => f.label + ':\n' + fields[f.key].trim())
    .join('\n\n')
}

export function parseDailyBody(body: string): DailyPageFields {
  const out: DailyPageFields = { intention: '', notes: '', workings: '', gratitude: '' }
  const text = body ?? ''
  const matches = Array.from(text.matchAll(/^(Intention|Notes|Workings|Gratitude):\n/gm))
  if (matches.length === 0) {
    out.notes = text
    return out
  }
  matches.forEach((m, i) => {
    const start = (m.index ?? 0) + m[0].length
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? text.length) : text.length
    const key = m[1].toLowerCase() as keyof DailyPageFields
    out[key] = text.slice(start, end).trim()
  })
  return out
}

async function ensureDailyPagesSection(sb: NonNullable<Awaited<ReturnType<typeof createServerSupabase>>>): Promise<string | null> {
  const { data } = await sb
    .from('bos_sections')
    .select('id')
    .eq('starter_key', DAILY_PAGES_STARTER_KEY)
    .maybeSingle()
  if (data?.id) return data.id as string

  const { data: byName } = await sb
    .from('bos_sections')
    .select('id')
    .eq('name', DAILY_PAGES_NAME)
    .is('archived_at', null)
    .limit(1)
    .maybeSingle()
  if (byName?.id) return byName.id as string

  const { data: inserted, error } = await sb
    .from('bos_sections')
    .insert({
      starter_key: DAILY_PAGES_STARTER_KEY,
      name: DAILY_PAGES_NAME,
      icon: 'book',
      color_token: 'rose',
      sort_order: 90,
    })
    .select('id')
    .maybeSingle()
  if (error || !inserted) {
    const { data: again } = await sb
      .from('bos_sections')
      .select('id')
      .eq('starter_key', DAILY_PAGES_STARTER_KEY)
      .maybeSingle()
    return (again?.id as string) ?? null
  }
  return inserted.id as string
}

export async function getDailyPage(date: string): Promise<DailyPageRecord> {
  const empty: DailyPageRecord = { id: null, date, intention: '', notes: '', workings: '', gratitude: '', updatedAt: null }
  const v = await getViewer()
  if (!canUseCodex(v)) return empty
  const sb = await createServerSupabase()
  if (!sb) return empty
  const { data } = await sb
    .from('journal_entries')
    .select('id, body, updated_at, tags')
    .contains('tags', [plannerDayTag(date)])
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (!data) return empty
  return { id: data.id, date, updatedAt: data.updated_at ?? null, ...parseDailyBody(data.body ?? '') }
}

export async function saveDailyPage(date: string, fields: DailyPageFields): Promise<{ ok: true; id: string } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Sign in as a community member to save.' }
  const body = composeDailyBody(fields)
  if (!body) return { ok: false, message: 'Write an intention, note, working, or gratitude before saving.' }
  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const sectionId = await ensureDailyPagesSection(sb)
  if (!sectionId) return { ok: false, message: 'We couldn’t open your Daily Pages section. Please try again.' }

  const tag = plannerDayTag(date)
  const { data: existing } = await sb
    .from('journal_entries')
    .select('id, tags')
    .contains('tags', [tag])
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const title = 'Daily Page · ' + new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' })
  if (existing?.id) {
    const tags = Array.from(new Set([...(existing.tags ?? []), tag, 'daily-pages']))
    const { error } = await sb
      .from('journal_entries')
      .update({ body, title, section_id: sectionId, entry_date: date, tags, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
    if (error) return { ok: false, message: error.message }
    return { ok: true, id: existing.id }
  }

  const { data: inserted, error } = await sb
    .from('journal_entries')
    .insert({
      title,
      body,
      entry_type: 'note',
      section_id: sectionId,
      entry_date: date,
      tags: [tag, 'daily-pages'],
      body_format: 'plain',
    })
    .select('id')
    .maybeSingle()
  if (error || !inserted) return { ok: false, message: error?.message ?? 'Could not save to your Book of Shadows.' }
  return { ok: true, id: inserted.id }
}
