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
  type ForagingPhoto,
  MAX_FORAGING_PHOTOS,
  MAX_FORAGING_PHOTO_BYTES,
} from '@/lib/community/foraging'
import { sniffFileMagic, stripJpegExif, stripPngMetadata, stripWebpMetadata } from '@/lib/community/uploads'
import { localDateIso } from './divination'

const demoEntries: ForagingLogEntry[] = []
const demoPhotoBytes = new Map<string, { bytes: Uint8Array; mime: string }>()

export const FORAGING_PHOTO_BUCKET = 'foraging-photos'
export const FORAGING_PHOTO_SIGNED_URL_TTL = 60 * 60 // 1 hour
const BASE_COLUMNS = 'id, observed_on, kind, codex_entry_id, unidentified_name, photo_upload_id, habitat, location_note, usda_zone, season, weather_note, confidence, verified_checks, notes, tags, journal_entry_id, created_at'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PHOTO_PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif)$/i

type Row = Record<string, unknown>

function mapRow(r: Row, photos: ForagingPhoto[] = []): ForagingLogEntry {
  return {
    id: String(r.id),
    observedOn: String(r.observed_on),
    kind: r.kind === 'harvested' ? 'harvested' : 'observed',
    codexEntryId: (r.codex_entry_id as string) ?? null,
    unidentifiedName: (r.unidentified_name as string) ?? null,
    photoUploadId: (r.photo_upload_id as string) ?? null,
    habitat: (r.habitat as ForagingHabitat) ?? null,
    locationNote: (r.location_note as string) ?? null,
    usdaZone: (r.usda_zone as string) ?? null,
    season: (r.season as ForagingSeason) ?? null,
    weatherNote: (r.weather_note as string) ?? null,
    confidence: (r.confidence as ForagingConfidence) ?? null,
    verifiedChecks: Array.isArray(r.verified_checks) ? (r.verified_checks as string[]) : [],
    notes: (r.notes as string) ?? null,
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
    journalEntryId: (r.journal_entry_id as string) ?? null,
    createdAt: String(r.created_at),
    photos,
  }
}

function rowPhotoPaths(r: Row, userId: string): string[] {
  if (!Array.isArray(r.photo_paths)) return []
  const prefix = userId + '/' + String(r.id) + '/'
  return (r.photo_paths as unknown[])
    .filter((p): p is string => typeof p === 'string' && PHOTO_PATH_RE.test(p) && p.startsWith(prefix))
    .slice(0, MAX_FORAGING_PHOTOS)
}

/** True when the photo_paths column or bucket has not been migrated yet. */
function isMissingPhotoSchema(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  const m = (err.message ?? '').toLowerCase()
  return err.code === '42703' || err.code === 'PGRST204' || m.includes('photo_paths') || m.includes('bucket not found')
}

type Sb = NonNullable<ReturnType<typeof createServerSupabase>>

/** Mint 1-hour signed URLs with the caller's own session (storage RLS = owner folder only). */
async function signPhotoPaths(sb: Sb, paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!paths.length) return out
  try {
    const { data, error } = await sb.storage.from(FORAGING_PHOTO_BUCKET).createSignedUrls(paths, FORAGING_PHOTO_SIGNED_URL_TTL)
    if (error || !data) return out
    for (const item of data) {
      if (item.signedUrl && item.path && !item.error) out.set(item.path, item.signedUrl)
    }
  } catch {
    // Bucket not migrated yet: render entries without photos.
  }
  return out
}

function photosFor(paths: string[], signed: Map<string, string>): ForagingPhoto[] {
  return paths.filter(p => signed.has(p)).map(p => ({ path: p, url: signed.get(p)! }))
}

const USDA_RE = /^(1[0-3]|[1-9])[ab]?$/
const VALID_HABITATS = new Set(['woodland','meadow','wetland','waterside','urban','garden','roadside','coastal','other'])
const VALID_SEASONS = new Set(['spring','summer','autumn','winter'])
const VALID_CONFIDENCE = new Set(['certain','likely','unsure'])

export async function listForagingEntries(limit = 100): Promise<ForagingLogEntry[]> {
  if (dataSource() === 'mock') return demoEntries.slice(0, limit)
  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return []
  const query = (cols: string) => sb
    .from('foraging_log_entries')
    .select(cols)
    .eq('user_id', user.id)
    .order('observed_on', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit)
  let photosReady = true
  let res = await query(BASE_COLUMNS + ', photo_paths')
  if (res.error && isMissingPhotoSchema(res.error)) {
    photosReady = false
    res = await query(BASE_COLUMNS)
  }
  const rows = ((res.data ?? []) as unknown as Row[])
  if (!photosReady) return rows.map(r => mapRow(r, []))

  const pathsById = new Map<string, string[]>()
  const all: string[] = []
  for (const r of rows) {
    const paths = rowPhotoPaths(r, user.id)
    pathsById.set(String(r.id), paths)
    all.push(...paths)
  }
  const signed = await signPhotoPaths(sb, all)
  return rows.map(r => mapRow(r, photosFor(pathsById.get(String(r.id)) ?? [], signed)))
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
      photos: [],
    }
    demoEntries.unshift(entry)
    return { ok: true, entry }
  }

  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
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
    .select(BASE_COLUMNS)
    .single()

  if (error || !data) return { ok: false, message: error?.message ?? 'Could not save sighting.' }

  return { ok: true, entry: mapRow(data as unknown as Row, []) }
}

export async function deleteForagingEntry(id: string): Promise<{ ok: boolean; message?: string }> {
  if (dataSource() === 'mock') {
    const idx = demoEntries.findIndex(e => e.id === id)
    if (idx >= 0) {
      for (const p of demoEntries[idx].photos) demoPhotoBytes.delete(p.path)
      demoEntries.splice(idx, 1)
    }
    return { ok: true }
  }
  if (!UUID_RE.test(id)) return { ok: false, message: 'We couldn’t find that sighting. Please go back and try again.' }
  const sb = createServerSupabase()
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, message: 'Sign in required.' }

  // Collect this member's own photo paths before the row goes away (graceful if not migrated).
  let paths: string[] = []
  const pre = await sb.from('foraging_log_entries').select('id, photo_paths').eq('id', id).eq('user_id', user.id).maybeSingle()
  if (!pre.error && pre.data) paths = rowPhotoPaths(pre.data as unknown as Row, user.id)

  const { error } = await sb.from('foraging_log_entries').delete().eq('id', id).eq('user_id', user.id)
  if (error) return { ok: false, message: error.message }

  if (paths.length) {
    // Storage RLS restricts removal to the caller's own folder.
    await sb.storage.from(FORAGING_PHOTO_BUCKET).remove(paths).catch(() => null)
  }
  return { ok: true }
}

// ---------- Private per-user foraging photos ----------

type PhotoResult =
  | { ok: true; photos: ForagingPhoto[]; photosReady: boolean }
  | { ok: false; status: number; message: string }

async function loadOwnEntryPaths(sb: Sb, userId: string, entryId: string):
  Promise<{ ok: true; paths: string[] } | { ok: false; status: number; message: string }> {
  const res = await sb.from('foraging_log_entries').select('id, photo_paths').eq('id', entryId).eq('user_id', userId).maybeSingle()
  if (res.error) {
    if (isMissingPhotoSchema(res.error)) {
      return { ok: false, status: 503, message: 'Private foraging photos are not available yet.' }
    }
    return { ok: false, status: 400, message: res.error.message }
  }
  if (!res.data) return { ok: false, status: 404, message: 'We couldn’t find that sighting. Please go back and try again.' }
  return { ok: true, paths: rowPhotoPaths(res.data as unknown as Row, userId) }
}

async function signedList(sb: Sb, paths: string[]): Promise<ForagingPhoto[]> {
  return photosFor(paths, await signPhotoPaths(sb, paths))
}

export async function addForagingPhoto(entryId: string, bytes: Uint8Array): Promise<PhotoResult> {
  if (!UUID_RE.test(entryId)) return { ok: false, status: 404, message: 'We couldn’t find that sighting. Please go back and try again.' }
  if (!bytes.length) return { ok: false, status: 400, message: 'Choose a photo to upload.' }
  if (bytes.length > MAX_FORAGING_PHOTO_BYTES) {
    return { ok: false, status: 400, message: 'Photo exceeds the 10 MB limit.' }
  }
  const sniffed = sniffFileMagic(bytes)
  if (!sniffed || sniffed.kind !== 'image') {
    return { ok: false, status: 400, message: 'Unsupported photo type. Use a JPG, PNG, WebP, or HEIC/HEIF photo.' }
  }
  // Strip EXIF/GPS metadata where the format allows (same approach as the private member vault).
  let cleaned = bytes
  if (sniffed.mime === 'image/jpeg') cleaned = stripJpegExif(bytes)
  else if (sniffed.mime === 'image/png') cleaned = stripPngMetadata(bytes)
  else if (sniffed.mime === 'image/webp') cleaned = stripWebpMetadata(bytes)

  if (dataSource() === 'mock') {
    const entry = demoEntries.find(e => e.id === entryId)
    if (!entry) return { ok: false, status: 404, message: 'We couldn’t find that sighting. Please go back and try again.' }
    if (entry.photos.length >= MAX_FORAGING_PHOTOS) return { ok: false, status: 400, message: 'Each sighting can hold up to 6 private photos.' }
    const path = 'demo/' + entryId + '/' + crypto.randomUUID() + '.' + sniffed.ext
    demoPhotoBytes.set(path, { bytes: cleaned, mime: sniffed.mime })
    entry.photos = [...entry.photos, { path, url: '/api/community/foraging/photos/file?path=' + encodeURIComponent(path) }]
    return { ok: true, photos: entry.photos, photosReady: true }
  }

  const sb = createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, status: 401, message: 'Sign in to add photos.' }

  const own = await loadOwnEntryPaths(sb, user.id, entryId)
  if (!own.ok) return own
  if (own.paths.length >= MAX_FORAGING_PHOTOS) {
    return { ok: false, status: 400, message: 'Each sighting can hold up to 6 private photos.' }
  }

  const path = user.id + '/' + entryId + '/' + crypto.randomUUID() + '.' + sniffed.ext
  const { error: upErr } = await sb.storage.from(FORAGING_PHOTO_BUCKET).upload(path, cleaned, {
    contentType: sniffed.mime,
    upsert: false,
    cacheControl: '3600',
  })
  if (upErr) {
    const msg = (upErr.message ?? '').toLowerCase()
    if (msg.includes('bucket not found') || msg.includes('not found')) {
      return { ok: false, status: 503, message: 'Private foraging photos are not available yet.' }
    }
    return { ok: false, status: 400, message: 'Could not store photo: ' + upErr.message }
  }

  const next = [...own.paths, path]
  const { data: updated, error: updErr } = await sb
    .from('foraging_log_entries')
    .update({ photo_paths: next })
    .eq('id', entryId)
    .eq('user_id', user.id)
    .select('id')
  if (updErr || !updated || updated.length === 0) {
    await sb.storage.from(FORAGING_PHOTO_BUCKET).remove([path]).catch(() => null)
    return { ok: false, status: 400, message: updErr?.message ?? 'Could not attach photo to this sighting.' }
  }
  return { ok: true, photos: await signedList(sb, next), photosReady: true }
}

export async function removeForagingPhoto(entryId: string, path: string): Promise<PhotoResult> {
  if (!UUID_RE.test(entryId)) return { ok: false, status: 404, message: 'We couldn’t find that sighting. Please go back and try again.' }

  if (dataSource() === 'mock') {
    const entry = demoEntries.find(e => e.id === entryId)
    if (!entry) return { ok: false, status: 404, message: 'We couldn’t find that sighting. Please go back and try again.' }
    entry.photos = entry.photos.filter(p => p.path !== path)
    demoPhotoBytes.delete(path)
    return { ok: true, photos: entry.photos, photosReady: true }
  }

  const sb = createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: { user } } = await sb.auth.getUser()
  if (!user) return { ok: false, status: 401, message: 'Sign in required.' }
  if (!PHOTO_PATH_RE.test(path) || !path.startsWith(user.id + '/' + entryId + '/')) {
    return { ok: false, status: 404, message: 'Photo not found.' }
  }

  const own = await loadOwnEntryPaths(sb, user.id, entryId)
  if (!own.ok) return own
  if (!own.paths.includes(path)) return { ok: false, status: 404, message: 'Photo not found.' }

  const next = own.paths.filter(p => p !== path)
  const { error: updErr } = await sb
    .from('foraging_log_entries')
    .update({ photo_paths: next })
    .eq('id', entryId)
    .eq('user_id', user.id)
  if (updErr) return { ok: false, status: 400, message: updErr.message }

  await sb.storage.from(FORAGING_PHOTO_BUCKET).remove([path]).catch(() => null)
  return { ok: true, photos: await signedList(sb, next), photosReady: true }
}

/** Mock/demo only: serve demo photo bytes. Live photos are only served via signed URLs. */
export function getDemoForagingPhoto(path: string): { bytes: Uint8Array; mime: string } | null {
  if (dataSource() !== 'mock') return null
  return demoPhotoBytes.get(path) ?? null
}

export async function saveForagingToBookOfShadows(entryId: string): Promise<{ ok: boolean; journalEntryId?: string; message?: string }> {
  const entries = await listForagingEntries(100)
  const item = entries.find(e => e.id === entryId)
  if (!item) return { ok: false, message: 'We couldn’t find that sighting. Please go back and try again.' }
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
  if (!sb) throw new Error('This feature isn’t available right now. Please try again in a little while.')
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
