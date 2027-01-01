import 'server-only'
import { randomUUID } from 'node:crypto'
import { dataSource } from './source'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex } from './community'
import {
  type AudioPracticeItem,
  type AudioPracticeKind,
  type NarratorRole,
  type SabbatKey,
} from '@/lib/community/audio-practices'
import {
  MAX_PRACTICE_AUDIO_BYTES,
  processUploadedBytes,
  sanitizeFilename,
} from '@/lib/community/uploads'

interface DemoAudioState {
  items: AudioPracticeItem[]
  progress: Record<string, { positionSec: number; completed: boolean; downloaded: boolean }>
  files: Record<string, { bytes: Uint8Array; mime: string; name: string }>
}

const g = globalThis as unknown as { __pdAudioPracticesStage3B?: DemoAudioState }

function demoAudio(): DemoAudioState {
  if (!g.__pdAudioPracticesStage3B) {
    const now = new Date().toISOString()
    g.__pdAudioPracticesStage3B = {
      items: [
        {
          id: 'demo-audio-1',
          slug: 'solstice-hearth-grounding',
          title: 'Solstice Hearth Grounding Breath',
          kind: 'breath',
          narratorName: 'Gussy',
          narratorRole: 'gussy_grymm',
          recordedByHuman: true,
          voicePrimary: true,
          guildId: 'guild--healer',
          sabbat: 'yule',
          description: 'A calm five-minute grounding breath recorded in the sanctuary for Soul Care Sunday and winter solstice evenings.',
          transcript: 'Find a comfortable seat. Let your shoulders drop away from your ears. Breathe in slowly for four counts, hold gently for two, and exhale for six. Notice the stillness of the longest night around you — nothing is asked of you right now except to rest.',
          culturalCareNotice: null,
          musicCredit: 'Unaccompanied voice',
          storagePath: 'demo/solstice-hearth-grounding.mp3',
          durationSec: 315,
          tags: ['soul-care', 'grounding', 'yule', 'breath'],
          published: true,
          publishedAt: now,
          createdAt: now,
        },
        {
          id: 'demo-audio-2',
          slug: 'purple-door-evening-blessing',
          title: 'Threshold Blessing for Quiet Evenings',
          kind: 'blessing',
          narratorName: 'Grymm',
          narratorRole: 'gussy_grymm',
          recordedByHuman: true,
          voicePrimary: true,
          guildId: 'guild--lore',
          sabbat: null,
          description: 'A brief spoken threshold blessing to close a study session or settle your hearth before sleep.',
          transcript: 'May the threshold hold peace behind it and kindness before it. May your study serve the living world, and may your rest be deep and unbroken.',
          culturalCareNotice: null,
          musicCredit: 'Unaccompanied voice',
          storagePath: 'demo/purple-door-evening-blessing.mp3',
          durationSec: 180,
          tags: ['blessing', 'hearth', 'evening'],
          published: true,
          publishedAt: now,
          createdAt: now,
        },
        {
          id: 'demo-audio-3',
          slug: 'frame-drum-steady-pulse',
          title: 'Steady Hearth Frame Drum (60 BPM)',
          kind: 'music',
          narratorName: 'Musicians Guild Circle',
          narratorRole: 'guild_member',
          recordedByHuman: true,
          voicePrimary: false,
          guildId: 'guild--musicians',
          sabbat: null,
          description: 'Hand-played frame drum pulse recorded live for meditation, journaling, or gentle rhythmic focus.',
          transcript: null,
          culturalCareNotice: null,
          musicCredit: 'Original acoustic frame drum by Purple Door Musicians Guild',
          storagePath: 'demo/frame-drum-steady-pulse.mp3',
          durationSec: 600,
          tags: ['drum', 'musicians', 'focus'],
          published: true,
          publishedAt: now,
          createdAt: now,
        },
      ],
      progress: {},
      files: {},
    }
  }
  return g.__pdAudioPracticesStage3B
}

function slugify(raw: string): string {
  const s = (raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
  return s.length >= 2 ? s : 'practice-' + randomUUID().slice(0, 6)
}

export async function listAudioPractices(opts?: {
  kind?: string | null
  guildId?: string | null
  sabbat?: string | null
  includeDraftsForAdmin?: boolean
}): Promise<AudioPracticeItem[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  const isAdmin = v.kind === 'demo' || (v.kind === 'member' && v.role === 'admin')
  const includeDrafts = Boolean(opts?.includeDraftsForAdmin && isAdmin)

  if (dataSource() === 'mock') {
    const state = demoAudio()
    return state.items
      .filter(i => {
        if (!includeDrafts && !i.published) return false
        if (opts?.kind && i.kind !== opts.kind) return false
        if (opts?.guildId && i.guildId !== opts.guildId) return false
        if (opts?.sabbat && i.sabbat !== opts.sabbat) return false
        return true
      })
      .map(i => ({
        ...i,
        progressSec: state.progress[i.id]?.positionSec ?? 0,
        completed: state.progress[i.id]?.completed ?? false,
      }))
  }

  const sb = await createServerSupabase()
  if (!sb) return []

  // Never select consent_note unless admin view
  const cols = includeDrafts
    ? 'id, slug, title, kind, narrator_name, narrator_role, recorded_by_human, voice_primary, guild_id, sabbat, description, transcript, cultural_care_notice, music_credit, consent_note, storage_path, duration_sec, tags, published, published_at, created_at'
    : 'id, slug, title, kind, narrator_name, narrator_role, recorded_by_human, voice_primary, guild_id, sabbat, description, transcript, cultural_care_notice, music_credit, storage_path, duration_sec, tags, published, published_at, created_at'

  let q = sb.from('audio_practices').select(cols).order('published_at', { ascending: false, nullsFirst: false }).order('created_at', { ascending: false }).limit(100)
  if (!includeDrafts) q = q.eq('published', true)
  if (opts?.kind) q = q.eq('kind', opts.kind)
  if (opts?.guildId) q = q.eq('guild_id', opts.guildId)
  if (opts?.sabbat) q = q.eq('sabbat', opts.sabbat)

  const [{ data: rows }, { data: progRows }] = await Promise.all([
    q,
    sb.from('audio_practice_progress').select('practice_id, position_sec, completed'),
  ])

  const progMap = new Map<string, { positionSec: number; completed: boolean }>()
  for (const p of progRows ?? []) {
    progMap.set(p.practice_id, { positionSec: Number(p.position_sec ?? 0), completed: !!p.completed })
  }

  return ((rows ?? []) as unknown as Record<string, unknown>[]).map(r => {
    const id = String(r.id)
    const prog = progMap.get(id)
    return {
      id,
      slug: String(r.slug),
      title: String(r.title),
      kind: r.kind as AudioPracticeKind,
      narratorName: String(r.narrator_name),
      narratorRole: (r.narrator_role as NarratorRole | null) ?? null,
      recordedByHuman: Boolean(r.recorded_by_human),
      voicePrimary: r.voice_primary !== false,
      guildId: (r.guild_id as string | null) ?? null,
      sabbat: (r.sabbat as SabbatKey | null) ?? null,
      description: (r.description as string | null) ?? null,
      transcript: (r.transcript as string | null) ?? null,
      culturalCareNotice: (r.cultural_care_notice as string | null) ?? null,
      musicCredit: (r.music_credit as string | null) ?? null,
      storagePath: String(r.storage_path),
      durationSec: r.duration_sec !== null && r.duration_sec !== undefined ? Number(r.duration_sec) : null,
      tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
      published: Boolean(r.published),
      publishedAt: (r.published_at as string | null) ?? null,
      createdAt: String(r.created_at),
      progressSec: prog?.positionSec ?? 0,
      completed: prog?.completed ?? false,
      ...(includeDrafts ? { consentNote: (r.consent_note as string | null) ?? null } : {}),
    }
  })
}

export async function saveAudioProgress(
  practiceId: string,
  input: { positionSec?: number; completed?: boolean; downloaded?: boolean }
): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, message: 'Unauthorized' }

  const positionSec = Math.max(0, Math.round(Number(input.positionSec ?? 0)))
  const completed = Boolean(input.completed)
  const downloaded = Boolean(input.downloaded)

  if (dataSource() === 'mock') {
    demoAudio().progress[practiceId] = { positionSec, completed, downloaded }
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('audio_practice_progress').upsert(
    {
      practice_id: practiceId,
      position_sec: positionSec,
      completed,
      downloaded,
    },
    { onConflict: 'user_id,practice_id' }
  )
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function getAudioPracticeFileForServing(practiceId: string): Promise<
  | { ok: true; signedUrl?: string; bytes?: Uint8Array; mime?: string }
  | { ok: false; status: number; message: string }
> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, status: 401, message: 'Sign in as a community member to listen.' }

  if (dataSource() === 'mock') {
    const f = demoAudio().files[practiceId]
    if (f) return { ok: true, bytes: f.bytes, mime: f.mime }
    return { ok: false, status: 404, message: 'This recording isn’t ready to play yet. Please check back later or choose another practice.' }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  // Caller RLS verifies either published + community member, or admin
  const { data: row } = await sb
    .from('audio_practices')
    .select('id, storage_path')
    .eq('id', practiceId)
    .maybeSingle()

  if (!row || !row.storage_path) return { ok: false, status: 404, message: 'We couldn’t find that audio practice. Please go back and try again.' }

  const svc = createServiceSupabase()
  const client = svc ?? sb
  const { data: signed, error } = await client.storage
    .from('audio-practices')
    .createSignedUrl(row.storage_path, 300) // <= 5 minutes
  if (error || !signed?.signedUrl) {
    return { ok: false, status: 500, message: error?.message || 'Could not generate audio URL.' }
  }
  return { ok: true, signedUrl: signed.signedUrl }
}

export async function createAudioPracticeAdmin(input: {
  bytes: Uint8Array
  originalName: string
  title: string
  kind: AudioPracticeKind
  narratorName: string
  narratorRole?: NarratorRole | null
  recordedByHuman: boolean
  voicePrimary: boolean
  guildId?: string | null
  sabbat?: SabbatKey | null
  description?: string | null
  transcript?: string | null
  culturalCareNotice?: string | null
  musicCredit?: string | null
  consentNote?: string | null
  durationSec?: number | null
  tags?: string[]
  published: boolean
}): Promise<{ ok: true; item: AudioPracticeItem } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  const isAdmin = v.kind === 'demo' || (v.kind === 'member' && v.role === 'admin')
  if (!isAdmin) return { ok: false, status: 403, message: 'Only the church’s administrators can do this.' }

  if (input.published && !input.recordedByHuman) {
    return { ok: false, status: 400, message: 'Published tracks must be confirmed as recorded by a human voice (no AI voices).' }
  }

  const processed = processUploadedBytes(input.bytes, { allowAudio: true, maxAudioBytes: MAX_PRACTICE_AUDIO_BYTES })
  if (!processed.ok || processed.sniffed.kind !== 'audio') {
    return { ok: false, status: 400, message: 'Upload a valid MP3, M4A, WAV, WebM, or OGG audio file (up to 100 MB).' }
  }

  const title = input.title.trim().slice(0, 160)
  const narratorName = input.narratorName.trim().slice(0, 120)
  if (title.length < 2 || narratorName.length < 1) {
    return { ok: false, status: 400, message: 'Title and human narrator name are required.' }
  }

  const id = randomUUID()
  const slug = slugify(title) + '-' + id.slice(0, 6)
  const safeName = sanitizeFilename(input.originalName, processed.sniffed.ext)
  const storagePath = 'tracks/' + slug + '/' + safeName
  const tags = (input.tags ?? []).map(t => t.trim().toLowerCase()).filter(Boolean).slice(0, 12)

  if (dataSource() === 'mock') {
    const now = new Date().toISOString()
    const item: AudioPracticeItem = {
      id,
      slug,
      title,
      kind: input.kind,
      narratorName,
      narratorRole: input.narratorRole ?? null,
      recordedByHuman: input.recordedByHuman,
      voicePrimary: input.voicePrimary,
      guildId: input.guildId || null,
      sabbat: input.sabbat || null,
      description: input.description?.trim() || null,
      transcript: input.transcript?.trim() || null,
      culturalCareNotice: input.culturalCareNotice?.trim() || null,
      musicCredit: input.musicCredit?.trim() || null,
      consentNote: input.consentNote?.trim() || null,
      storagePath,
      durationSec: input.durationSec ?? null,
      tags,
      published: input.published,
      publishedAt: input.published ? now : null,
      createdAt: now,
    }
    demoAudio().items.unshift(item)
    demoAudio().files[id] = { bytes: processed.cleaned, mime: processed.sniffed.mime, name: safeName }
    return { ok: true, item }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const svc = createServiceSupabase()
  const storageClient = svc ?? sb
  const { error: upErr } = await storageClient.storage
    .from('audio-practices')
    .upload(storagePath, processed.cleaned, { contentType: processed.sniffed.mime, upsert: false })
  if (upErr) return { ok: false, status: 500, message: 'Audio upload failed: ' + upErr.message }

  const { data: row, error: insErr } = await sb
    .from('audio_practices')
    .insert({
      id,
      slug,
      title,
      kind: input.kind,
      narrator_name: narratorName,
      narrator_role: input.narratorRole || null,
      recorded_by_human: input.recordedByHuman,
      voice_primary: input.voicePrimary,
      guild_id: input.guildId || null,
      sabbat: input.sabbat || null,
      description: input.description?.trim() || null,
      transcript: input.transcript?.trim() || null,
      cultural_care_notice: input.culturalCareNotice?.trim() || null,
      music_credit: input.musicCredit?.trim() || null,
      consent_note: input.consentNote?.trim() || null,
      storage_path: storagePath,
      duration_sec: input.durationSec ?? null,
      tags,
      published: input.published,
    })
    .select('id, slug, title, kind, narrator_name, narrator_role, recorded_by_human, voice_primary, guild_id, sabbat, description, transcript, cultural_care_notice, music_credit, consent_note, storage_path, duration_sec, tags, published, published_at, created_at')
    .single()

  if (insErr || !row) {
    await storageClient.storage.from('audio-practices').remove([storagePath]).catch(() => {})
    return { ok: false, status: 400, message: insErr?.message || 'Could not save audio practice.' }
  }

  return {
    ok: true,
    item: {
      id: row.id,
      slug: row.slug,
      title: row.title,
      kind: row.kind as AudioPracticeKind,
      narratorName: row.narrator_name,
      narratorRole: (row.narrator_role as NarratorRole | null) ?? null,
      recordedByHuman: !!row.recorded_by_human,
      voicePrimary: row.voice_primary !== false,
      guildId: row.guild_id ?? null,
      sabbat: (row.sabbat as SabbatKey | null) ?? null,
      description: row.description ?? null,
      transcript: row.transcript ?? null,
      culturalCareNotice: row.cultural_care_notice ?? null,
      musicCredit: row.music_credit ?? null,
      consentNote: row.consent_note ?? null,
      storagePath: row.storage_path,
      durationSec: row.duration_sec ?? null,
      tags: Array.isArray(row.tags) ? row.tags : [],
      published: !!row.published,
      publishedAt: row.published_at ?? null,
      createdAt: row.created_at,
    },
  }
}

export async function updateAudioPracticeAdmin(
  id: string,
  patch: { published?: boolean; title?: string; description?: string | null; transcript?: string | null }
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  const isAdmin = v.kind === 'demo' || (v.kind === 'member' && v.role === 'admin')
  if (!isAdmin) return { ok: false, status: 403, message: 'Only the church’s administrators can do this.' }

  if (dataSource() === 'mock') {
    const item = demoAudio().items.find(i => i.id === id)
    if (!item) return { ok: false, status: 404, message: 'Not found.' }
    if (patch.published !== undefined) item.published = patch.published
    if (patch.title !== undefined) item.title = patch.title.trim().slice(0, 160)
    if (patch.description !== undefined) item.description = patch.description
    if (patch.transcript !== undefined) item.transcript = patch.transcript
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const update: Record<string, unknown> = {}
  if (patch.published !== undefined) update.published = patch.published
  if (patch.title !== undefined) update.title = patch.title.trim().slice(0, 160)
  if (patch.description !== undefined) update.description = patch.description
  if (patch.transcript !== undefined) update.transcript = patch.transcript
  const { error } = await sb.from('audio_practices').update(update).eq('id', id)
  if (error) return { ok: false, status: 400, message: error.message }
  return { ok: true }
}

export async function deleteAudioPracticeAdmin(id: string): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  const isAdmin = v.kind === 'demo' || (v.kind === 'member' && v.role === 'admin')
  if (!isAdmin) return { ok: false, status: 403, message: 'Only the church’s administrators can do this.' }

  if (dataSource() === 'mock') {
    demoAudio().items = demoAudio().items.filter(i => i.id !== id)
    delete demoAudio().files[id]
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: row } = await sb.from('audio_practices').select('storage_path').eq('id', id).maybeSingle()
  const { error } = await sb.from('audio_practices').delete().eq('id', id)
  if (error) return { ok: false, status: 400, message: error.message }
  if (row?.storage_path) {
    const svc = createServiceSupabase()
    await (svc ?? sb).storage.from('audio-practices').remove([row.storage_path]).catch(() => {})
  }
  return { ok: true }
}
