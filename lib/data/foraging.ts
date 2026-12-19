import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import {
  getForageCodexEntry,
  seasonFromDate,
  type ForagingKind,
  type ForagingHabitat,
  type ForagingSeason,
  type ForagingConfidence,
  type ForagingLogEntry,
} from '@/lib/community/foraging'
import { localDateIso } from './divination'

const demoEntries: ForagingLogEntry[] = []

const USDA_RE = /^(1[0-3]|[1-9])[ab]?$/
const VALID_HABITATS = new Set(['woodland','meadow','wetland','waterside','urban','garden','roadside','coastal','other'])
const VALID_SEASONS = new Set(['spring','summer','autumn','winter'])
const VALID_CONFIDENCE = new Set(['certain','likely','unsure'])

export async function listForagingEntries(limit = 100): Promise<ForagingLogEntry[]> {
  if (dataSource() === 'mock') return demoEntries.slice(0, limit)
  const sb = createServerSupabase()
  if (!sb) throw new Error('Supabase not configured')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return []
  const { data } = await sb
    .from('foraging_log_entries')
    .select('id, observed_on, kind, codex_entry_id, unidentified_name, photo_upload_id, habitat, location_note, usda_zone, season, weather_note, confidence, verified_checks, notes, tags, journal_entry_id, created_at')
    .eq('user_id', user.id)
    .order('observed_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  return (data ?? []).map(r => ({
    id: r.id,
    observedOn: r.observed_on,
    kind: r.kind === 'harvested' ? 'harvested' : 'observed',
    codexEntryId: r.codex_entry_id ?? null,
    unidentifiedName: r.unidentified_name ?? null,
    photoUploadId: r.photo_upload_id ?? null,
    habitat: (r.habitat as ForagingHabitat) ?? null,
    locationNote: r.location_note ?? null,
    usdaZone: r.usda_zone ?? null,
    season: (r.season as ForagingSeason) ?? null,
    weatherNote: r.weather_note ?? null,
    confidence: (r.confidence as ForagingConfidence) ?? null,
    verifiedChecks: Array.isArray(r.verified_checks) ? r.verified_checks : [],
    notes: r.notes ?? null,
    tags: Array.isArray(r.tags) ? r.tags : [],
    journalEntryId: r.journal_entry_id ?? null,
    createdAt: r.created_at,
  }))
}

export interface CreateForagingInput {
  observedOn?: string
  kind?: ForagingKind
  codexEntryId?: string | null
  unidentifiedName?: string | null
  photoUploadId?: string | null
  habitat?: ForagingHabitat | null
  locationNote?: string | null
  usdaZone?: string | null
  season?: ForagingSeason | null
  weatherNote?: string | null
  confidence?: ForagingConfidence | null
  verifiedChecks?: string[]
  notes?: string | null
  tags?: string[]
}

export async function createForagingEntry(input: CreateForagingInput): Promise<{ ok: boolean; entry?: ForagingLogEntry; message?: string }> {
  const codexId = input.codexEntryId?.trim() || null
  if (codexId && !getForageCodexEntry(codexId)) {
    return { ok: false, message: 'Selected Compendium entry was not found in the plant/forager catalog.' }
  }
  const unidentifiedName = input.unidentifiedName?.trim().slice(0, 120) || null
  if (!codexId && !unidentifiedName) {
    return { ok: false, message: 'Choose a Compendium plant/fungi entry or enter a name / description.' }
  }

  const observedOn = (input.observedOn && /^\d{4}-\d{2}-\d{2}$/.test(input.observedOn))
    ? input.observedOn
    : localDateIso()
  const kind: ForagingKind = input.kind === 'harvested' ? 'harvested' : 'observed'
  const habitat = input.habitat && VALID_HABITATS.has(input.habitat) ? input.habitat : null
  const season = input.season && VALID_SEASONS.has(input.season) ? input.season : seasonFromDate(observedOn)
  const confidence = input.confidence && VALID_CONFIDENCE.has(input.confidence) ? input.confidence : null
  const usdaRaw = input.usdaZone?.trim().toLowerCase() || null
  const usdaZone = usdaRaw && USDA_RE.test(usdaRaw) ? usdaRaw : null
  const locationNote = input.locationNote?.trim().slice(0, 500) || null
  const weatherNote = input.weatherNote?.trim().slice(0, 200) || null
  const notes = input.notes?.trim().slice(0, 20000) || null
  const verifiedChecks = (input.verifiedChecks ?? []).map(s => String(s).trim()).filter(Boolean).slice(0, 10)
  const tags = (input.tags ?? []).map(s => String(s).trim().toLowerCase()).filter(Boolean).slice(0, 20)
  const photoUploadId = input.photoUploadId?.trim() || null

  if (dataSource() === 'mock') {
    const entry: ForagingLogEntry = {
      id: crypto.randomUUID(),
      observedOn,
      kind,
      codexEntryId: codexId,
      unidentifiedName,
      photoUploadId,
      habitat,
      locationNote,
      usdaZone,
      season,
      weatherNote,
      confidence,
      verifiedChecks,
      notes,
      tags,
      journalEntryId: null,
      createdAt: new Date().toISOString(),
    }
    demoEntries.unshift(entry)
    return { ok: true, entry }
  }

  const sb = createServerSupabase()
  if (!sb) throw new Error('Supabase not configured')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, message: 'Sign in to save foraging sightings.' }

  const { data, error } = await sb
    .from('foraging_log_entries')
    .insert({
      user_id: user.id,
      observed_on: observedOn,
      kind,
      codex_entry_id: codexId,
      unidentified_name: unidentifiedName,
      photo_upload_id: photoUploadId,
      habitat,
      location_note: locationNote,
      usda_zone: usdaZone,
      season,
      weather_note: weatherNote,
      confidence,
      verified_checks: verifiedChecks,
      notes,
      tags,
    })
    .select('id, observed_on, kind, codex_entry_id, unidentified_name, photo_upload_id, habitat, location_note, usda_zone, season, weather_note, confidence, verified_checks, notes, tags, journal_entry_id, created_at')
    .single()

  if (error || !data) return { ok: false, message: error?.message ?? 'Could not save sighting.' }

  return {
    ok: true,
    entry: {
      id: data.id,
      observedOn: data.observed_on,
      kind: data.kind === 'harvested' ? 'harvested' : 'observed',
      codexEntryId: data.codex_entry_id ?? null,
      unidentifiedName: data.unidentified_name ?? null,
      photoUploadId: data.photo_upload_id ?? null,
      habitat: (data.habitat as ForagingHabitat) ?? null,
      locationNote: data.location_note ?? null,
      usdaZone: data.usda_zone ?? null,
      season: (data.season as ForagingSeason) ?? null,
      weatherNote: data.weather_note ?? null,
      confidence: (data.confidence as ForagingConfidence) ?? null,
      verifiedChecks: Array.isArray(data.verified_checks) ? data.verified_checks : [],
      notes: data.notes ?? null,
      tags: Array.isArray(data.tags) ? data.tags : [],
      journalEntryId: data.journal_entry_id ?? null,
      createdAt: data.created_at,
    },
  }
}

export async function deleteForagingEntry(id: string): Promise<{ ok: boolean; message?: string }> {
  if (dataSource() === 'mock') {
    const idx = demoEntries.findIndex(e => e.id === id)
    if (idx >= 0) demoEntries.splice(idx, 1)
    return { ok: true }
  }
  const sb = createServerSupabase()
  if (!sb) throw new Error('Supabase not configured')
  const { error } = await sb.from('foraging_log_entries').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function saveForagingToBookOfShadows(entryId: string): Promise<{ ok: boolean; journalEntryId?: string; message?: string }> {
  const entries = await listForagingEntries(100)
  const item = entries.find(e => e.id === entryId)
  if (!item) return { ok: false, message: 'Sighting not found.' }
  if (item.journalEntryId) return { ok: true, journalEntryId: item.journalEntryId }

  const codex = getForageCodexEntry(item.codexEntryId)
  const label = codex?.name ?? item.unidentifiedName ?? 'Field observation'
  const title = `Foraging log — ${label} — ${item.observedOn}`
  const body = [
    `Type: ${item.kind === 'harvested' ? 'Harvested (small, ethical amount)' : 'Observed only'}`,
    item.habitat ? `Habitat: ${item.habitat}` : null,
    item.season ? `Season: ${item.season}` : null,
    item.usdaZone ? `USDA Zone: ${item.usdaZone}` : null,
    item.locationNote ? `Private place note: ${item.locationNote}` : null,
    item.weatherNote ? `Weather: ${item.weatherNote}` : null,
    item.notes ? `\n${item.notes}` : null,
  ].filter(Boolean).join('\n')

  if (dataSource() === 'mock') {
    const fakeId = crypto.randomUUID()
    const target = demoEntries.find(e => e.id === entryId)
    if (target) target.journalEntryId = fakeId
    return { ok: true, journalEntryId: fakeId }
  }

  const sb = createServerSupabase()
  if (!sb) throw new Error('Supabase not configured')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, message: 'Sign in required.' }

  const { data: jRow, error: jErr } = await sb
    .from('journal_entries')
    .insert({
      user_id: user.id,
      entry_type: 'study',
      title: title.slice(0, 200),
      body: body.slice(0, 20000),
      tags: ['foraging', ...item.tags].slice(0, 10),
    })
    .select('id')
    .single()

  if (jErr || !jRow) return { ok: false, message: jErr?.message ?? 'Could not save to Book of Shadows.' }

  if (item.codexEntryId) {
    await sb.from('journal_entry_links').insert({
      journal_entry_id: jRow.id,
      codex_entry_id: item.codexEntryId,
    })
  }
  await sb.from('foraging_log_entries').update({ journal_entry_id: jRow.id }).eq('id', entryId)
  return { ok: true, journalEntryId: jRow.id }
}
