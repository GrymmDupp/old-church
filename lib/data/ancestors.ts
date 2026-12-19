import 'server-only'
import { randomUUID } from 'node:crypto'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { getViewer, canUseCodex } from './community'
import { REMEMBRANCE_KINDS, type AncestorRemembrance, type RemembranceKind } from '@/lib/community/ancestors'
import { addJournal } from './community'

const VALID_KINDS = new Set<string>(REMEMBRANCE_KINDS.map(k => k.value))

const demoRemembrances: AncestorRemembrance[] = [
  {
    id: 'demo-rem-1',
    honoredName: 'Grandmother Clara',
    relationship: 'Maternal Grandmother',
    kind: 'beloved_dead',
    remembranceDate: '1994-10-31',
    annualRecurrence: true,
    placeNote: 'Jackson County, Michigan',
    eraNote: '1920s–1990s',
    offeringNote: 'Fresh water, rosemary sprig, and beeswax tea light',
    storyNote: 'Always kept a jar of dried mint on the kitchen windowsill and taught us the names of spring wildflowers.',
    createdAt: new Date(Date.now() - 86_400_000 * 3).toISOString(),
  },
]

export async function listAncestorRemembrances(): Promise<AncestorRemembrance[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  if (dataSource() === 'mock' || v.kind === 'demo') return demoRemembrances.slice()

  const sb = createServerSupabase()
  if (!sb) return []
  const { data } = await sb
    .from('ancestor_remembrances')
    .select('id, honored_name, relationship, kind, remembrance_date, annual_recurrence, place_note, era_note, offering_note, story_note, created_at')
    .eq('user_id', v.userId)
    .order('remembrance_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false })

  return ((data ?? []) as any[]).map(r => ({
    id: r.id,
    honoredName: r.honored_name,
    relationship: r.relationship ?? null,
    kind: VALID_KINDS.has(r.kind) ? (r.kind as RemembranceKind) : 'beloved_dead',
    remembranceDate: r.remembrance_date ?? null,
    annualRecurrence: Boolean(r.annual_recurrence),
    placeNote: r.place_note ?? null,
    eraNote: r.era_note ?? null,
    offeringNote: r.offering_note ?? null,
    storyNote: r.story_note ?? null,
    createdAt: r.created_at,
  }))
}

export async function createAncestorRemembrance(input: {
  honoredName: string
  relationship?: string | null
  kind?: string
  remembranceDate?: string | null
  annualRecurrence?: boolean
  placeNote?: string | null
  eraNote?: string | null
  offeringNote?: string | null
  storyNote?: string | null
}): Promise<{ ok: boolean; error?: string; item?: AncestorRemembrance }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, error: 'Sign in as a community member.' }
  const honoredName = input.honoredName.trim().slice(0, 140)
  if (!honoredName) return { ok: false, error: 'Name or title to honor is required.' }
  const kind: RemembranceKind = input.kind && VALID_KINDS.has(input.kind) ? (input.kind as RemembranceKind) : 'beloved_dead'
  const remembranceDate = input.remembranceDate && /^\d{4}-\d{2}-\d{2}$/.test(input.remembranceDate) ? input.remembranceDate : null

  const clean = {
    honoredName,
    relationship: input.relationship?.trim().slice(0, 120) || null,
    kind,
    remembranceDate,
    annualRecurrence: input.annualRecurrence !== false,
    placeNote: input.placeNote?.trim().slice(0, 200) || null,
    eraNote: input.eraNote?.trim().slice(0, 80) || null,
    offeringNote: input.offeringNote?.trim().slice(0, 400) || null,
    storyNote: input.storyNote?.trim().slice(0, 10000) || null,
  }

  if (dataSource() === 'mock' || v.kind === 'demo') {
    const item: AncestorRemembrance = { id: randomUUID(), ...clean, createdAt: new Date().toISOString() }
    demoRemembrances.unshift(item)
    return { ok: true, item }
  }

  const sb = createServerSupabase()!
  const { data, error } = await sb
    .from('ancestor_remembrances')
    .insert({
      user_id: v.userId,
      honored_name: clean.honoredName,
      relationship: clean.relationship,
      kind: clean.kind,
      remembrance_date: clean.remembranceDate,
      annual_recurrence: clean.annualRecurrence,
      place_note: clean.placeNote,
      era_note: clean.eraNote,
      offering_note: clean.offeringNote,
      story_note: clean.storyNote,
    })
    .select('id, honored_name, relationship, kind, remembrance_date, annual_recurrence, place_note, era_note, offering_note, story_note, created_at')
    .single()
  if (error || !data) return { ok: false, error: error?.message || 'Could not save remembrance.' }
  return {
    ok: true,
    item: {
      id: data.id,
      honoredName: data.honored_name,
      relationship: data.relationship ?? null,
      kind: data.kind as RemembranceKind,
      remembranceDate: data.remembrance_date ?? null,
      annualRecurrence: Boolean(data.annual_recurrence),
      placeNote: data.place_note ?? null,
      eraNote: data.era_note ?? null,
      offeringNote: data.offering_note ?? null,
      storyNote: data.story_note ?? null,
      createdAt: data.created_at,
    },
  }
}

export async function deleteAncestorRemembrance(id: string): Promise<{ ok: boolean; error?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, error: 'Not available.' }
  if (dataSource() === 'mock' || v.kind === 'demo') {
    const idx = demoRemembrances.findIndex(r => r.id === id)
    if (idx >= 0) demoRemembrances.splice(idx, 1)
    return { ok: true }
  }
  const sb = createServerSupabase()!
  const { error } = await sb.from('ancestor_remembrances').delete().eq('id', id).eq('user_id', v.userId)
  return error ? { ok: false, error: error.message } : { ok: true }
}

export async function saveAncestorPromptToBos(input: {
  title: string
  body: string
}): Promise<{ ok: boolean; message: string }> {
  return addJournal(input.title.trim().slice(0, 140), input.body.trim().slice(0, 15000))
}
