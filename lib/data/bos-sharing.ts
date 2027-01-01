import 'server-only'
import { randomUUID } from 'node:crypto'
import { dataSource } from './source'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { getViewer, canUseCodex } from './community'
import { getMemberUploadBytes, listMemberUploads } from './bos'
import { sanitizeFilename } from '@/lib/community/uploads'

export type ShareTier = 'guild_submission' | 'community_showcase' | 'ezine_pitch'

export interface UploadShareItem {
  id: string
  uploadId: string
  tier: ShareTier
  guildId: string | null
  contributionId: string | null
  ezineSubmissionId: string | null
  creditName: string | null
  caption: string | null
  hidden: boolean
  reportCount: number
  createdAt: string
  revokedAt: string | null
}

export interface ShowcaseItem {
  shareId: string
  uploadId: string
  guildId: string | null
  creditName: string | null
  caption: string | null
  createdAt: string
  kind: 'image' | 'pdf' | 'audio' | 'video_link' | 'bos_cover' | 'bos_banner'
  title: string | null
  description: string | null
  altText: string | null
  mimeType: string | null
  hidden?: boolean
  reportCount?: number
  hiddenReason?: string | null
}

const EZINE_GUILD_NAMES = [
  'Alchemist', 'Ancestor', 'Animal', 'Artisan', 'Astrology', 'Divination', 'Eco', 'Elder',
  'Forager', 'Healers', 'Herbalist', 'Lore', 'Music', 'Oracle', 'Warrior', 'Witchling',
  'Special Features',
] as const

const GUILD_ID_TO_EZINE: Record<string, (typeof EZINE_GUILD_NAMES)[number]> = {
  'guild--alchemist': 'Alchemist',
  'guild--ancestor': 'Ancestor',
  'guild--animal': 'Animal',
  'guild--artisan': 'Artisan',
  'guild--astrology': 'Astrology',
  'guild--divination': 'Divination',
  'guild--eco': 'Eco',
  'guild--elder': 'Elder',
  'guild--forager': 'Forager',
  'guild--healer': 'Healers',
  'guild--healers': 'Healers',
  'guild--herbalist': 'Herbalist',
  'guild--lore': 'Lore',
  'guild--musicians': 'Music',
  'guild--music': 'Music',
  'guild--oracle': 'Oracle',
  'guild--warrior': 'Warrior',
  'guild--witchling': 'Witchling',
}

interface DemoShareState {
  shares: UploadShareItem[]
  showcaseSeed: ShowcaseItem[]
  reports: { shareId: string; reason: string; createdAt: string }[]
}

const g = globalThis as unknown as { __pdBosSharesStage3B?: DemoShareState }

function demoShares(): DemoShareState {
  if (!g.__pdBosSharesStage3B) {
    const now = new Date().toISOString()
    g.__pdBosSharesStage3B = {
      shares: [],
      showcaseSeed: [
        {
          shareId: 'demo-showcase-1',
          uploadId: 'demo-upload-1',
          guildId: 'guild--herbalist',
          creditName: 'Rowan (Herbalist Guild)',
          caption: 'Pressed mugwort and winter cedar study sheet from Solstice preparations.',
          createdAt: now,
          kind: 'image',
          title: 'Solstice Mugwort & Cedar Study Sheet',
          description: 'Hand-labeled botanical sketch shared to the Community Showcase.',
          altText: 'Botanical study sketch of mugwort and cedar sprigs',
          mimeType: 'image/png',
          hidden: false,
          reportCount: 0,
        },
        {
          shareId: 'demo-showcase-2',
          uploadId: 'demo-upload-2',
          guildId: 'guild--musicians',
          creditName: 'Maren (Musicians Guild)',
          caption: 'Short acoustic hearth hum recorded after Soul Care Sunday.',
          createdAt: now,
          kind: 'audio',
          title: 'Hearth Hum & Frame Drum Sketch',
          description: 'Human-recorded 2-minute chant sketch.',
          altText: null,
          mimeType: 'audio/mpeg',
          hidden: false,
          reportCount: 0,
        },
      ],
      reports: [],
    }
  }
  return g.__pdBosSharesStage3B
}

export function isValidGuildId(guildId: string): boolean {
  return /^guild--[a-z0-9-]{1,60}$/.test(guildId)
}

export function normalizeGuildId(raw: string | undefined | null): string | null {
  if (!raw) return null
  const s = raw.trim().toLowerCase()
  if (isValidGuildId(s)) return s
  if (s.startsWith('guilds-')) {
    const candidate = 'guild--' + s.slice('guilds-'.length)
    return isValidGuildId(candidate) ? candidate : null
  }
  return null
}

export async function listMyUploadShares(): Promise<UploadShareItem[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  if (dataSource() === 'mock') {
    return demoShares().shares.filter(s => !s.revokedAt)
  }

  const sb = await createServerSupabase()
  if (!sb) return []
  const { data: authData } = await sb.auth.getUser()
  const userId = authData.user?.id
  if (!userId) return []

  const { data } = await sb
    .from('upload_shares')
    .select('id, upload_id, tier, guild_id, contribution_id, ezine_submission_id, credit_name, caption, hidden, report_count, created_at, revoked_at')
    .eq('user_id', userId)
    .is('revoked_at', null)
    .order('created_at', { ascending: false })
    .limit(100)

  return (data ?? []).map(r => ({
    id: r.id,
    uploadId: r.upload_id,
    tier: r.tier as ShareTier,
    guildId: r.guild_id ?? null,
    contributionId: r.contribution_id ?? null,
    ezineSubmissionId: r.ezine_submission_id ?? null,
    creditName: r.credit_name ?? null,
    caption: r.caption ?? null,
    hidden: !!r.hidden,
    reportCount: Number(r.report_count ?? 0),
    createdAt: r.created_at,
    revokedAt: r.revoked_at ?? null,
  }))
}

export async function createUploadShare(input: {
  uploadId: string
  tier: ShareTier
  guildId?: string | null
  creditName?: string | null
  caption?: string | null
  ezineGuild?: string | null
  ezineTitle?: string | null
}): Promise<{ ok: true; share: UploadShareItem; note: string } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, status: 401, message: 'Sign in as a community member to share work.' }

  const tier = input.tier
  if (!['guild_submission', 'community_showcase', 'ezine_pitch'].includes(tier)) {
    return { ok: false, status: 400, message: 'Invalid share tier.' }
  }

  const guildId = normalizeGuildId(input.guildId)
  if ((tier === 'guild_submission' || tier === 'community_showcase') && !guildId) {
    return { ok: false, status: 400, message: 'Please choose a guild for this share.' }
  }

  const creditName = input.creditName?.trim() ? input.creditName.trim().slice(0, 80) : null
  const caption = input.caption?.trim() ? input.caption.trim().slice(0, 500) : null

  if (dataSource() === 'mock') {
    const { uploads } = await listMemberUploads()
    const upload = uploads.find(u => u.id === input.uploadId)
    if (!upload) return { ok: false, status: 404, message: 'Upload not found in your Book of Shadows.' }
    const share: UploadShareItem = {
      id: randomUUID(),
      uploadId: upload.id,
      tier,
      guildId,
      contributionId: tier === 'guild_submission' ? randomUUID() : null,
      ezineSubmissionId: tier === 'ezine_pitch' ? randomUUID() : null,
      creditName: creditName || 'Community Member',
      caption,
      hidden: false,
      reportCount: 0,
      createdAt: new Date().toISOString(),
      revokedAt: null,
    }
    demoShares().shares.unshift(share)
    if (tier === 'community_showcase') {
      demoShares().showcaseSeed.unshift({
        shareId: share.id,
        uploadId: upload.id,
        guildId,
        creditName: share.creditName,
        caption,
        createdAt: share.createdAt,
        kind: upload.kind,
        title: upload.title,
        description: upload.description,
        altText: upload.altText,
        mimeType: upload.mimeType,
        hidden: false,
        reportCount: 0,
      })
    }
    const note =
      tier === 'ezine_pitch'
        ? 'Pitched to the eZine (copied into eZine submissions — your private Book of Shadows remains private).'
        : tier === 'guild_submission'
          ? 'Submitted to your guild leaders for review.'
          : 'Shared to the Community Showcase.'
    return { ok: true, share, note }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { data: authData } = await sb.auth.getUser()
  const userId = authData.user?.id
  const userEmail = authData.user?.email ?? null
  if (!userId) return { ok: false, status: 401, message: 'Session expired.' }

  // Verify the member owns this ready upload via caller RLS
  const { data: uploadRow } = await sb
    .from('member_uploads')
    .select('id, kind, title, original_name, mime_type, byte_size, storage_path, status')
    .eq('id', input.uploadId)
    .eq('user_id', userId)
    .eq('status', 'ready')
    .maybeSingle()

  if (!uploadRow) {
    return { ok: false, status: 404, message: 'Upload not found or not ready.' }
  }

  let contributionId: string | null = null
  let ezineSubmissionId: string | null = null

  if (tier === 'guild_submission') {
    const { data: contrib, error: contribErr } = await sb
      .from('guild_contributions')
      .insert({
        guild_id: guildId!,
        kind: 'weekly_focus',
        title: (uploadRow.title || uploadRow.original_name || 'Shared Book of Shadows work').slice(0, 160),
        description: caption || 'Shared from Book of Shadows for guild leader review.',
        status: 'submitted',
      })
      .select('id')
      .single()
    if (contribErr || !contrib) {
      return { ok: false, status: 400, message: contribErr?.message || 'Could not create guild submission.' }
    }
    contributionId = contrib.id
  }

  if (tier === 'ezine_pitch') {
    // Copy bytes from private member-work into ezine-submissions so eZine editors NEVER read member-work directly!
    const bytesRes = await getMemberUploadBytes(uploadRow.id)
    if (!bytesRes.ok) {
      return { ok: false, status: bytesRes.status, message: bytesRes.message }
    }
    const ezineGuild =
      (input.ezineGuild && (EZINE_GUILD_NAMES as readonly string[]).includes(input.ezineGuild)
        ? input.ezineGuild
        : (guildId && GUILD_ID_TO_EZINE[guildId]) || 'Special Features')
    const subTitle = (input.ezineTitle?.trim() || uploadRow.title || uploadRow.original_name || 'eZine Pitch').slice(0, 160)
    const subType = uploadRow.kind === 'image' ? 'artwork' : 'pitch'

    const { data: sub, error: subErr } = await sb
      .from('ezine_submissions')
      .insert({
        contributor_id: userId,
        contributor_email: userEmail,
        author_name: creditName || undefined,
        guild: ezineGuild,
        type: subType,
        title: subTitle,
        pitch_summary: caption || 'Pitched from Book of Shadows.',
        stage: 'submitted',
        submitted_at: new Date().toISOString(),
        originality_confirmed: true,
      })
      .select('id')
      .single()

    if (subErr || !sub) {
      return { ok: false, status: 400, message: subErr?.message || 'Could not create eZine pitch.' }
    }
    ezineSubmissionId = sub.id

    const safeName = sanitizeFilename(uploadRow.original_name || 'pitch', 'bin')
    const destPath = sub.id + '/v1/' + randomUUID().slice(0, 8) + '_' + safeName
    const svc = createServiceSupabase()
    const storageClient = svc ?? sb
    const { error: copyErr } = await storageClient.storage
      .from('ezine-submissions')
      .upload(destPath, bytesRes.bytes, {
        contentType: uploadRow.mime_type || 'application/octet-stream',
        upsert: false,
      })
    if (copyErr) {
      return { ok: false, status: 500, message: 'Created pitch but failed to copy file to eZine storage: ' + copyErr.message }
    }

    const fileKind = uploadRow.kind === 'image' ? 'image' : uploadRow.kind === 'pdf' ? 'manuscript' : 'other'
    await sb.from('ezine_submission_files').insert({
      submission_id: sub.id,
      version: 1,
      kind: fileKind,
      storage_path: destPath,
      original_filename: uploadRow.original_name,
      stored_filename: safeName,
      mime_type: uploadRow.mime_type,
      size_bytes: bytesRes.bytes.length,
      caption,
      credit: creditName,
      uploaded_by: userId,
    })
  }

  const { data: shareRow, error: shareErr } = await sb
    .from('upload_shares')
    .insert({
      upload_id: uploadRow.id,
      tier,
      guild_id: guildId,
      contribution_id: contributionId,
      ezine_submission_id: ezineSubmissionId,
      credit_name: creditName,
      caption,
    })
    .select('id, upload_id, tier, guild_id, contribution_id, ezine_submission_id, credit_name, caption, hidden, report_count, created_at, revoked_at')
    .single()

  if (shareErr || !shareRow) {
    return { ok: false, status: 400, message: shareErr?.message || 'Could not save share.' }
  }

  const share: UploadShareItem = {
    id: shareRow.id,
    uploadId: shareRow.upload_id,
    tier: shareRow.tier as ShareTier,
    guildId: shareRow.guild_id ?? null,
    contributionId: shareRow.contribution_id ?? null,
    ezineSubmissionId: shareRow.ezine_submission_id ?? null,
    creditName: shareRow.credit_name ?? null,
    caption: shareRow.caption ?? null,
    hidden: !!shareRow.hidden,
    reportCount: Number(shareRow.report_count ?? 0),
    createdAt: shareRow.created_at,
    revokedAt: shareRow.revoked_at ?? null,
  }

  const note =
    tier === 'ezine_pitch'
      ? 'Pitched to the eZine (file copied into eZine submissions; your private Book of Shadows stays private).'
      : tier === 'guild_submission'
        ? 'Submitted to your guild leaders for review.'
        : 'Shared to the Community Showcase.'

  return { ok: true, share, note }
}

export async function revokeUploadShare(shareId: string): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, status: 401, message: 'Unauthorized' }

  if (dataSource() === 'mock') {
    const s = demoShares().shares.find(x => x.id === shareId)
    if (s) s.revokedAt = new Date().toISOString()
    demoShares().showcaseSeed = demoShares().showcaseSeed.filter(x => x.shareId !== shareId)
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb
    .from('upload_shares')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', shareId)
  if (error) return { ok: false, status: 400, message: error.message }
  return { ok: true }
}

export async function listCommunityShowcase(opts?: {
  guildId?: string | null
  includeHiddenForAdmin?: boolean
}): Promise<ShowcaseItem[]> {
  const v = await getViewer()
  if (!canUseCodex(v)) return []
  const guildId = normalizeGuildId(opts?.guildId)

  if (dataSource() === 'mock') {
    return demoShares().showcaseSeed.filter(item => {
      if (!opts?.includeHiddenForAdmin && item.hidden) return false
      if (guildId && item.guildId !== guildId) return false
      return true
    })
  }

  const sb = await createServerSupabase()
  if (!sb) return []

  if (opts?.includeHiddenForAdmin && v.kind === 'member' && v.role === 'admin') {
    let q = sb
      .from('upload_shares')
      .select('id, upload_id, guild_id, credit_name, caption, created_at, hidden, hidden_reason, report_count, member_uploads(kind, title, description, alt_text, mime_type, status)')
      .eq('tier', 'community_showcase')
      .is('revoked_at', null)
      .order('created_at', { ascending: false })
      .limit(80)
    if (guildId) q = q.eq('guild_id', guildId)
    const { data } = await q
    return (data ?? [])
      .filter((r: Record<string, unknown>) => {
        const u = Array.isArray(r.member_uploads) ? r.member_uploads[0] : r.member_uploads
        return u && (u as { status?: string }).status === 'ready'
      })
      .map((r: Record<string, unknown>) => {
        const u = (Array.isArray(r.member_uploads) ? r.member_uploads[0] : r.member_uploads) as Record<string, unknown>
        return {
          shareId: String(r.id),
          uploadId: String(r.upload_id),
          guildId: (r.guild_id as string | null) ?? null,
          creditName: (r.credit_name as string | null) ?? null,
          caption: (r.caption as string | null) ?? null,
          createdAt: String(r.created_at),
          kind: (u.kind as ShowcaseItem['kind']) ?? 'image',
          title: (u.title as string | null) ?? null,
          description: (u.description as string | null) ?? null,
          altText: (u.alt_text as string | null) ?? null,
          mimeType: (u.mime_type as string | null) ?? null,
          hidden: !!r.hidden,
          reportCount: Number(r.report_count ?? 0),
          hiddenReason: (r.hidden_reason as string | null) ?? null,
        }
      })
  }

  let q = sb
    .from('community_showcase_items')
    .select('share_id, upload_id, guild_id, credit_name, caption, created_at, kind, title, description, alt_text, mime_type')
    .order('created_at', { ascending: false })
    .limit(80)
  if (guildId) q = q.eq('guild_id', guildId)
  const { data } = await q

  return (data ?? []).map(r => ({
    shareId: r.share_id,
    uploadId: r.upload_id,
    guildId: r.guild_id ?? null,
    creditName: r.credit_name ?? null,
    caption: r.caption ?? null,
    createdAt: r.created_at,
    kind: r.kind as ShowcaseItem['kind'],
    title: r.title ?? null,
    description: r.description ?? null,
    altText: r.alt_text ?? null,
    mimeType: r.mime_type ?? null,
  }))
}

export async function reportShowcaseShare(shareId: string, reason: string): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, status: 401, message: 'Sign in as a community member to report.' }
  const cleanReason = reason.trim().slice(0, 500) || 'Flagged for review'

  if (dataSource() === 'mock') {
    demoShares().reports.push({ shareId, reason: cleanReason, createdAt: new Date().toISOString() })
    const item = demoShares().showcaseSeed.find(x => x.shareId === shareId)
    if (item) item.reportCount = (item.reportCount ?? 0) + 1
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb.from('upload_share_reports').insert({
    share_id: shareId,
    reason: cleanReason,
  })
  if (error) {
    if (error.code === '23505') return { ok: true } // already reported by this member
    return { ok: false, status: 400, message: error.message }
  }
  return { ok: true }
}

export async function moderateShowcaseShare(
  shareId: string,
  hidden: boolean,
  reason?: string
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const v = await getViewer()
  const isAdmin = v.kind === 'demo' || (v.kind === 'member' && v.role === 'admin')
  if (!isAdmin) return { ok: false, status: 403, message: 'Only the church’s administrators can do this.' }

  if (dataSource() === 'mock') {
    const item = demoShares().showcaseSeed.find(x => x.shareId === shareId)
    if (item) {
      item.hidden = hidden
      item.hiddenReason = hidden ? (reason?.trim().slice(0, 300) || 'Hidden by moderator') : null
    }
    return { ok: true }
  }

  const sb = await createServerSupabase()
  if (!sb) return { ok: false, status: 500, message: 'We couldn’t reach our community records just now. Please try again in a moment.' }
  const { error } = await sb
    .from('upload_shares')
    .update({
      hidden,
      hidden_reason: hidden ? (reason?.trim().slice(0, 300) || 'Hidden by moderator') : null,
    })
    .eq('id', shareId)
  if (error) return { ok: false, status: 400, message: error.message }
  return { ok: true }
}
