import 'server-only'
import { randomUUID } from 'node:crypto'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { getViewer, canUseCodex } from './community'
import {
  REACTION_EMOJIS,
  MAX_HEARTH_PHOTO_BYTES,
  extractMentions,
  memberLabel,
  type MemberProfile,
  type HearthPost,
  type HearthSourceKind,
  type SocialComment,
  type CommentTargetType,
  type ReactionTargetType,
  type ReactionSummary,
  type CommunityNotification,
  type NotificationKind,
  type ModerationFlag,
  type FlagTargetType,
  type FlagReasonCode,
  type DmThreadSummary,
  type DmMessage,
} from '@/lib/community/social'
import { sniffFileMagic, stripJpegExif, stripPngMetadata, stripWebpMetadata } from '@/lib/community/uploads'

export const HEARTH_PHOTO_BUCKET = 'hearth-photos'
const HEARTH_PHOTO_SIGNED_TTL = 60 * 60
const HEARTH_PHOTO_PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|heic|heif)$/i
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Row = Record<string, unknown>

function mapProfile(r: Row): MemberProfile {
  return {
    userId: String(r.user_id),
    displayName: (r.display_name as string) ?? null,
    craftName: (r.craft_name as string) ?? null,
    bio: (r.bio as string) ?? null,
    avatarSigil: (r.avatar_sigil as string) ?? null,
    usdaZone: (r.usda_zone as string) ?? null,
    allowDms: Boolean(r.allow_dms),
    isMuted: Boolean(r.is_muted),
    createdAt: String(r.created_at ?? new Date().toISOString()),
  }
}

function emptyReaction(): ReactionSummary {
  return { counts: {}, mine: [] }
}

// =====================================================================
// Profiles
// =====================================================================
export async function getMyProfile(): Promise<MemberProfile | null> {
  const v = await getViewer()
  if (v.kind !== 'member' || dataSource() === 'mock') return null
  const sb = createServerSupabase()!
  const { data } = await sb.rpc('get_community_member_profiles', { p_user_ids: [v.userId] })
  const rows = (data as Row[] | null) ?? []
  return rows[0] ? mapProfile(rows[0]) : null
}

export async function listMemberProfiles(userIds?: string[]): Promise<MemberProfile[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  const uniqueIds = userIds ? Array.from(new Set(userIds.filter(id => UUID_RE.test(id)))) : null
  if (userIds && (!uniqueIds || uniqueIds.length === 0)) return []
  const { data } = await sb.rpc('get_community_member_profiles', { p_user_ids: uniqueIds })
  return ((data as Row[] | null) ?? []).map(mapProfile)
}

export async function getProfileMap(userIds: string[]): Promise<Map<string, MemberProfile>> {
  const list = await listMemberProfiles(userIds)
  return new Map(list.map(p => [p.userId, p]))
}

export async function getMemberProfileByHandle(handle: string): Promise<MemberProfile | null> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return null
  const sb = createServerSupabase()!
  const { data } = await sb.rpc('get_community_profile_by_handle', { p_handle: handle })
  const rows = (data as Row[] | null) ?? []
  return rows[0] ? mapProfile(rows[0]) : null
}

export async function updateMyProfile(input: {
  displayName: string
  craftName: string
  bio: string
  avatarSigil: string
  usdaZone: string
  allowDms: boolean
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') {
    return { ok: false, message: 'Sign in to update your profile.' }
  }
  const sb = createServerSupabase()!
  const { error } = await sb.rpc('update_my_community_profile', {
    p_display_name: input.displayName,
    p_craft_name: input.craftName,
    p_bio: input.bio,
    p_avatar_sigil: input.avatarSigil,
    p_usda_zone: input.usdaZone,
    p_allow_dms: input.allowDms,
  })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function getMemberPublicGuilds(userId: string): Promise<{ guildId: string; rank: string; joinedAt: string }[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(userId) || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  const { data } = await sb.rpc('get_member_public_guilds', { p_user_id: userId })
  return ((data as Row[] | null) ?? []).map(r => ({
    guildId: String(r.guild_id),
    rank: String(r.rank),
    joinedAt: String(r.joined_at),
  }))
}

export async function getMemberPublicBadges(userId: string): Promise<{ badgeId: string; guildSlug: string | null; tier: string | null; earnedAt: string }[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(userId) || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  const { data } = await sb.rpc('get_member_public_badges', { p_user_id: userId })
  return ((data as Row[] | null) ?? []).map(r => ({
    badgeId: String(r.badge_id),
    guildSlug: (r.guild_slug as string) ?? null,
    tier: (r.tier as string) ?? null,
    earnedAt: String(r.earned_at),
  }))
}

// =====================================================================
// EXIF-stripped Hearth photo storage
// =====================================================================
export async function uploadHearthPhoto(bytes: Uint8Array): Promise<{ ok: true; path: string; url: string | null } | { ok: false; message: string; status: number }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') {
    return { ok: false, message: 'Unauthorized', status: 401 }
  }
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_HEARTH_PHOTO_BYTES) {
    return { ok: false, message: 'Photo must be under 10 MB.', status: 400 }
  }
  const sniff = sniffFileMagic(bytes)
  const allowed: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
  }
  if (!sniff || !allowed[sniff.mime]) {
    return { ok: false, message: 'Please upload a JPEG, PNG, WebP, or HEIC image.', status: 400 }
  }
  let cleaned = bytes
  if (sniff.mime === 'image/jpeg') cleaned = stripJpegExif(bytes)
  else if (sniff.mime === 'image/png') cleaned = stripPngMetadata(bytes)
  else if (sniff.mime === 'image/webp') cleaned = stripWebpMetadata(bytes)

  const ext = allowed[sniff.mime]
  const path = v.userId + '/' + randomUUID() + '.' + ext
  const sb = createServerSupabase()!
  const { error } = await sb.storage.from(HEARTH_PHOTO_BUCKET).upload(path, cleaned, {
    contentType: sniff.mime,
    upsert: false,
  })
  if (error) return { ok: false, message: error.message, status: 500 }
  const url = await getHearthPhotoSignedUrl(path)
  return { ok: true, path, url }
}

export async function getHearthPhotoSignedUrl(path: string | null | undefined): Promise<string | null> {
  if (!path || !HEARTH_PHOTO_PATH_RE.test(path) || dataSource() === 'mock') return null
  const sb = createServerSupabase()!
  const { data } = await sb.storage.from(HEARTH_PHOTO_BUCKET).createSignedUrl(path, HEARTH_PHOTO_SIGNED_TTL)
  return data?.signedUrl ?? null
}

// =====================================================================
// Reactions
// =====================================================================
export async function getReactionsBatch(targetType: ReactionTargetType, targetIds: string[]): Promise<Record<string, ReactionSummary>> {
  const out: Record<string, ReactionSummary> = {}
  const uniqueIds = Array.from(new Set(targetIds.filter(Boolean)))
  for (const id of uniqueIds) out[id] = emptyReaction()
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || uniqueIds.length === 0 || dataSource() === 'mock') return out
  const sb = createServerSupabase()!
  const { data } = await sb
    .from('social_reactions')
    .select('target_id, emoji, user_id')
    .eq('target_type', targetType)
    .in('target_id', uniqueIds)
  for (const r of ((data as Row[] | null) ?? [])) {
    const tid = String(r.target_id)
    const emoji = String(r.emoji)
    if (!out[tid]) out[tid] = emptyReaction()
    out[tid].counts[emoji] = (out[tid].counts[emoji] ?? 0) + 1
    if (String(r.user_id) === v.userId && !out[tid].mine.includes(emoji)) {
      out[tid].mine.push(emoji)
    }
  }
  return out
}

export async function toggleReaction(input: {
  targetType: ReactionTargetType
  targetId: string
  emoji: string
  targetOwnerId?: string | null
  href?: string | null
}): Promise<{ ok: true; active: boolean; summary: ReactionSummary } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') {
    return { ok: false, message: 'Sign in to react.' }
  }
  if (!(REACTION_EMOJIS as readonly string[]).includes(input.emoji)) {
    return { ok: false, message: 'Invalid reaction.' }
  }
  const sb = createServerSupabase()!
  const { data: existing } = await sb
    .from('social_reactions')
    .select('id')
    .eq('user_id', v.userId)
    .eq('target_type', input.targetType)
    .eq('target_id', input.targetId)
    .eq('emoji', input.emoji)
    .maybeSingle()

  let active = false
  if (existing?.id) {
    const { error } = await sb.from('social_reactions').delete().eq('id', String(existing.id))
    if (error) return { ok: false, message: error.message }
  } else {
    const { error } = await sb.from('social_reactions').insert({
      user_id: v.userId,
      target_type: input.targetType,
      target_id: input.targetId,
      emoji: input.emoji,
    })
    if (error) return { ok: false, message: error.message }
    active = true

    if (input.targetOwnerId && UUID_RE.test(input.targetOwnerId) && input.targetOwnerId !== v.userId) {
      const me = await getMyProfile()
      const who = memberLabel(me)
      const isCandle = input.targetType === 'altar_candle'
      await createNotification({
        userId: input.targetOwnerId,
        actorId: v.userId,
        kind: isCandle ? 'candle' : 'reaction',
        title: isCandle ? who + ' lit a spark for your altar candle ' + input.emoji : who + ' reacted ' + input.emoji + ' to your post',
        href: input.href ?? (isCandle ? '/community/altar' : '/community/hearth'),
      })
    }
  }

  const batch = await getReactionsBatch(input.targetType, [input.targetId])
  return { ok: true, active, summary: batch[input.targetId] ?? emptyReaction() }
}

// =====================================================================
// Notifications
// =====================================================================
export async function createNotification(input: {
  userId: string
  actorId: string | null
  kind: NotificationKind
  title: string
  body?: string | null
  href?: string | null
}): Promise<void> {
  if (!UUID_RE.test(input.userId) || input.userId === input.actorId || dataSource() === 'mock') return
  const sb = createServerSupabase()!
  const href = input.href && input.href.startsWith('/') ? input.href.slice(0, 300) : null
  await sb.from('community_notifications').insert({
    user_id: input.userId,
    actor_id: input.actorId,
    kind: input.kind,
    title: input.title.trim().slice(0, 180),
    body: input.body ? input.body.trim().slice(0, 400) : null,
    href,
  })
}

async function notifyMentions(text: string, actorId: string, actorLabel: string, href: string, skipUserIds: string[] = []): Promise<void> {
  const handles = extractMentions(text)
  if (!handles.length) return
  const profiles = await listMemberProfiles()
  const skip = new Set([actorId, ...skipUserIds])
  for (const h of handles) {
    const target = profiles.find(p => p.craftName?.toLowerCase() === h)
    if (target && !skip.has(target.userId)) {
      skip.add(target.userId)
      await createNotification({
        userId: target.userId,
        actorId,
        kind: 'mention',
        title: actorLabel + ' mentioned you',
        body: text.slice(0, 180),
        href,
      })
    }
  }
}

export async function listMyNotifications(limit = 40): Promise<CommunityNotification[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  const { data } = await sb
    .from('community_notifications')
    .select('id, user_id, actor_id, kind, title, body, href, read_at, created_at')
    .eq('user_id', v.userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  const rows = (data as Row[] | null) ?? []
  const actorIds = rows.map(r => String(r.actor_id ?? '')).filter(id => UUID_RE.test(id))
  const pmap = await getProfileMap(actorIds)
  return rows.map(r => ({
    id: String(r.id),
    userId: String(r.user_id),
    actorId: (r.actor_id as string) ?? null,
    kind: r.kind as NotificationKind,
    title: String(r.title),
    body: (r.body as string) ?? null,
    href: (r.href as string) ?? null,
    readAt: (r.read_at as string) ?? null,
    createdAt: String(r.created_at),
    actor: r.actor_id ? (pmap.get(String(r.actor_id)) ?? null) : null,
  }))
}

export async function getUnreadNotificationCount(): Promise<number> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return 0
  const sb = createServerSupabase()!
  const { count } = await sb
    .from('community_notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', v.userId)
    .is('read_at', null)
  return count ?? 0
}

export async function markNotificationsRead(ids?: string[]): Promise<{ ok: true }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return { ok: true }
  const sb = createServerSupabase()!
  let q = sb.from('community_notifications').update({ read_at: new Date().toISOString() }).eq('user_id', v.userId).is('read_at', null)
  if (ids && ids.length) q = q.in('id', ids.filter(id => UUID_RE.test(id)))
  await q
  return { ok: true }
}

// =====================================================================
// Comments
// =====================================================================
export async function listComments(targetType: CommentTargetType, targetId: string): Promise<SocialComment[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  const { data } = await sb
    .from('social_comments')
    .select('id, user_id, target_type, target_id, parent_id, body, status, created_at')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .order('created_at', { ascending: true })
  const rows = (data as Row[] | null) ?? []
  const pmap = await getProfileMap(rows.map(r => String(r.user_id)))
  const reactMap = await getReactionsBatch('comment', rows.map(r => String(r.id)))
  return rows.map(r => ({
    id: String(r.id),
    userId: String(r.user_id),
    targetType: r.target_type as CommentTargetType,
    targetId: String(r.target_id),
    parentId: (r.parent_id as string) ?? null,
    body: String(r.body),
    status: r.status === 'hidden' ? 'hidden' : 'published',
    createdAt: String(r.created_at),
    author: pmap.get(String(r.user_id)) ?? null,
    reactions: reactMap[String(r.id)] ?? emptyReaction(),
  }))
}

export async function createComment(input: {
  targetType: CommentTargetType
  targetId: string
  parentId?: string | null
  body: string
  targetOwnerId?: string | null
  href?: string | null
}): Promise<{ ok: true; comment: SocialComment } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') {
    return { ok: false, message: 'Sign in to comment.' }
  }
  const clean = input.body.trim()
  if (!clean || clean.length > 1500) {
    return { ok: false, message: 'Comment must be between 1 and 1,500 characters.' }
  }
  const me = await getMyProfile()
  if (me?.isMuted) {
    return { ok: false, message: 'Your posting access is currently paused. Reach out to Gussy & Grymm with any questions.' }
  }
  const sb = createServerSupabase()!
  const parentId = input.parentId && UUID_RE.test(input.parentId) ? input.parentId : null
  const { data, error } = await sb
    .from('social_comments')
    .insert({
      user_id: v.userId,
      target_type: input.targetType,
      target_id: input.targetId,
      parent_id: parentId,
      body: clean,
      status: 'published',
    })
    .select('id, user_id, target_type, target_id, parent_id, body, status, created_at')
    .single()
  if (error || !data) return { ok: false, message: error?.message ?? 'Could not save comment.' }

  const r = data as Row
  const who = memberLabel(me)
  const href = input.href ?? (input.targetType === 'hearth_post' ? '/community/hearth#' + input.targetId : input.targetType === 'event' ? '/community/events/' + input.targetId : '/community/hearth')
  const notified: string[] = []

  if (parentId) {
    const { data: parentRow } = await sb.from('social_comments').select('user_id').eq('id', parentId).maybeSingle()
    const parentOwner = parentRow?.user_id ? String(parentRow.user_id) : null
    if (parentOwner && parentOwner !== v.userId) {
      notified.push(parentOwner)
      await createNotification({
        userId: parentOwner,
        actorId: v.userId,
        kind: 'reply',
        title: who + ' replied to your comment',
        body: clean.slice(0, 180),
        href,
      })
    }
  }
  if (input.targetOwnerId && UUID_RE.test(input.targetOwnerId) && input.targetOwnerId !== v.userId && !notified.includes(input.targetOwnerId)) {
    notified.push(input.targetOwnerId)
    await createNotification({
      userId: input.targetOwnerId,
      actorId: v.userId,
      kind: 'reply',
      title: who + ' commented on your post',
      body: clean.slice(0, 180),
      href,
    })
  }
  await notifyMentions(clean, v.userId, who, href, notified)

  return {
    ok: true,
    comment: {
      id: String(r.id),
      userId: String(r.user_id),
      targetType: r.target_type as CommentTargetType,
      targetId: String(r.target_id),
      parentId: (r.parent_id as string) ?? null,
      body: String(r.body),
      status: 'published',
      createdAt: String(r.created_at),
      author: me,
      reactions: emptyReaction(),
    },
  }
}

export async function deleteComment(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(id) || dataSource() === 'mock') {
    return { ok: false, message: 'Unauthorized' }
  }
  const sb = createServerSupabase()!
  const { error } = await sb.from('social_comments').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

// =====================================================================
// Hearth Posts
// =====================================================================
export async function countRecentHearthPosts(now = new Date()): Promise<number | null> {
  const v = await getViewer()
  if (v.kind === 'demo') return 0
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return null
  const sb = createServerSupabase()
  if (!sb) return null
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const { count, error } = await sb
    .from('hearth_posts')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'published')
    .gte('created_at', since)
  return error ? null : (count ?? 0)
}

export async function listHearthPosts(opts?: {
  guildSlug?: string | null
  wheelTag?: string | null
  authorId?: string | null
  limit?: number
}): Promise<HearthPost[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  let q = sb
    .from('hearth_posts')
    .select('id, user_id, body, guild_slug, wheel_tag, image_path, source_kind, source_meta, status, created_at, updated_at')
    .order('created_at', { ascending: false })
    .limit(opts?.limit ?? 40)
  if (opts?.guildSlug) q = q.eq('guild_slug', opts.guildSlug)
  if (opts?.wheelTag) q = q.eq('wheel_tag', opts.wheelTag)
  if (opts?.authorId && UUID_RE.test(opts.authorId)) q = q.eq('user_id', opts.authorId)
  if (v.role !== 'admin') q = q.eq('status', 'published')
  const { data } = await q
  const rows = (data as Row[] | null) ?? []
  if (!rows.length) return []

  const postIds = rows.map(r => String(r.id))
  const authorIds = rows.map(r => String(r.user_id))
  const [pmap, reactMap, commentRows, signedUrls] = await Promise.all([
    getProfileMap(authorIds),
    getReactionsBatch('hearth_post', postIds),
    sb.from('social_comments').select('target_id').eq('target_type', 'hearth_post').eq('status', 'published').in('target_id', postIds),
    Promise.all(rows.map(r => getHearthPhotoSignedUrl((r.image_path as string) ?? null))),
  ])

  const counts = new Map<string, number>()
  for (const cr of ((commentRows.data as Row[] | null) ?? [])) {
    const tid = String(cr.target_id)
    counts.set(tid, (counts.get(tid) ?? 0) + 1)
  }

  return rows.map((r, i) => ({
    id: String(r.id),
    userId: String(r.user_id),
    body: String(r.body),
    guildSlug: (r.guild_slug as string) ?? null,
    wheelTag: (r.wheel_tag as string) ?? null,
    imagePath: (r.image_path as string) ?? null,
    imageUrl: signedUrls[i] ?? null,
    sourceKind: (r.source_kind as HearthSourceKind) ?? 'manual',
    sourceMeta: (r.source_meta as Record<string, unknown>) ?? null,
    status: r.status === 'hidden' ? 'hidden' : 'published',
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    author: pmap.get(String(r.user_id)) ?? null,
    reactions: reactMap[String(r.id)] ?? emptyReaction(),
    commentCount: counts.get(String(r.id)) ?? 0,
  }))
}

export async function createHearthPost(input: {
  body: string
  guildSlug?: string | null
  wheelTag?: string | null
  imagePath?: string | null
  sourceKind?: HearthSourceKind
  sourceMeta?: Record<string, unknown> | null
}): Promise<{ ok: true; post: HearthPost } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') {
    return { ok: false, message: 'Sign in to post at the Hearth.' }
  }
  const clean = input.body.trim()
  if (!clean || clean.length > 3000) {
    return { ok: false, message: 'Post must be between 1 and 3,000 characters.' }
  }
  const me = await getMyProfile()
  if (me?.isMuted) {
    return { ok: false, message: 'Your posting access is currently paused. Reach out to Gussy & Grymm with any questions.' }
  }
  const imagePath = input.imagePath && HEARTH_PHOTO_PATH_RE.test(input.imagePath) && input.imagePath.startsWith(v.userId + '/')
    ? input.imagePath
    : null
  const sb = createServerSupabase()!
  const { data, error } = await sb
    .from('hearth_posts')
    .insert({
      user_id: v.userId,
      body: clean,
      guild_slug: input.guildSlug?.trim() || null,
      wheel_tag: input.wheelTag?.trim() || null,
      image_path: imagePath,
      source_kind: input.sourceKind ?? 'manual',
      source_meta: input.sourceMeta ?? null,
      status: 'published',
    })
    .select('id, user_id, body, guild_slug, wheel_tag, image_path, source_kind, source_meta, status, created_at, updated_at')
    .single()
  if (error || !data) return { ok: false, message: error?.message ?? 'Could not share post.' }
  const r = data as Row
  const imageUrl = await getHearthPhotoSignedUrl(imagePath)
  await notifyMentions(clean, v.userId, memberLabel(me), '/community/hearth#' + String(r.id))
  return {
    ok: true,
    post: {
      id: String(r.id),
      userId: String(r.user_id),
      body: String(r.body),
      guildSlug: (r.guild_slug as string) ?? null,
      wheelTag: (r.wheel_tag as string) ?? null,
      imagePath: (r.image_path as string) ?? null,
      imageUrl,
      sourceKind: (r.source_kind as HearthSourceKind) ?? 'manual',
      sourceMeta: (r.source_meta as Record<string, unknown>) ?? null,
      status: 'published',
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      author: me,
      reactions: emptyReaction(),
      commentCount: 0,
    },
  }
}

export async function deleteHearthPost(id: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(id) || dataSource() === 'mock') {
    return { ok: false, message: 'Unauthorized' }
  }
  const sb = createServerSupabase()!
  const { error } = await sb.from('hearth_posts').delete().eq('id', id)
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

// =====================================================================
// Flags & Light-Touch Admin Moderation
// =====================================================================
export async function createModerationFlag(input: {
  targetType: FlagTargetType
  targetId: string
  reasonCode: FlagReasonCode
  reason?: string
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') {
    return { ok: false, message: 'Sign in to submit a flag.' }
  }
  const sb = createServerSupabase()!
  const { error } = await sb.from('community_moderation_flags').insert({
    reporter_id: v.userId,
    target_type: input.targetType,
    target_id: input.targetId.slice(0, 200),
    reason_code: input.reasonCode,
    reason: input.reason?.trim().slice(0, 1000) || null,
  })
  if (error) return { ok: false, message: error.message }
  return { ok: true }
}

export async function adminOpenFlagCount(): Promise<number> {
  const v = await getViewer()
  if (v.kind !== 'member' || v.role !== 'admin' || dataSource() === 'mock') return 0
  const sb = createServerSupabase()!
  const { count } = await sb
    .from('community_moderation_flags')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'open')
  return count ?? 0
}

export async function adminListFlags(status?: 'open' | 'resolved' | 'dismissed' | 'all'): Promise<ModerationFlag[]> {
  const v = await getViewer()
  if (v.kind !== 'member' || v.role !== 'admin' || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  let q = sb
    .from('community_moderation_flags')
    .select('id, reporter_id, target_type, target_id, reason_code, reason, status, admin_notes, created_at, resolved_at')
    .order('created_at', { ascending: false })
    .limit(100)
  if (status && status !== 'all') q = q.eq('status', status)
  const { data } = await q
  const rows = (data as Row[] | null) ?? []
  if (!rows.length) return []

  const reporterIds = rows.map(r => String(r.reporter_id ?? '')).filter(id => UUID_RE.test(id))
  const postIds = rows.filter(r => r.target_type === 'hearth_post').map(r => String(r.target_id)).filter(id => UUID_RE.test(id))
  const commentIds = rows.filter(r => r.target_type === 'comment').map(r => String(r.target_id)).filter(id => UUID_RE.test(id))
  const memberIds = rows.filter(r => r.target_type === 'member').map(r => String(r.target_id)).filter(id => UUID_RE.test(id))

  const [postsRes, commentsRes] = await Promise.all([
    postIds.length ? sb.from('hearth_posts').select('id, user_id, body, status').in('id', postIds) : Promise.resolve({ data: [] }),
    commentIds.length ? sb.from('social_comments').select('id, user_id, body, status').in('id', commentIds) : Promise.resolve({ data: [] }),
  ])
  const postMap = new Map<string, Row>(((postsRes.data as Row[] | null) ?? []).map(p => [String(p.id), p]))
  const commentMap = new Map<string, Row>(((commentsRes.data as Row[] | null) ?? []).map(c => [String(c.id), c]))

  const allUserIds = [
    ...reporterIds,
    ...memberIds,
    ...Array.from(postMap.values()).map(p => String(p.user_id)),
    ...Array.from(commentMap.values()).map(c => String(c.user_id)),
  ]
  const pmap = await getProfileMap(allUserIds)

  return rows.map(r => {
    const tType = r.target_type as FlagTargetType
    const tId = String(r.target_id)
    let targetPreview: string | null = null
    let targetAuthorId: string | null = null
    let targetStatus: string | null = null
    if (tType === 'hearth_post') {
      const p = postMap.get(tId)
      if (p) {
        targetPreview = String(p.body)
        targetAuthorId = String(p.user_id)
        targetStatus = String(p.status)
      }
    } else if (tType === 'comment') {
      const c = commentMap.get(tId)
      if (c) {
        targetPreview = String(c.body)
        targetAuthorId = String(c.user_id)
        targetStatus = String(c.status)
      }
    } else if (tType === 'member') {
      targetAuthorId = UUID_RE.test(tId) ? tId : null
      const mp = targetAuthorId ? pmap.get(targetAuthorId) : null
      targetPreview = mp ? memberLabel(mp) + (mp.bio ? ' — ' + mp.bio : '') : null
      targetStatus = mp?.isMuted ? 'muted' : 'active'
    } else if (tType === 'dm_message') {
      targetPreview = '(Direct message reported — ID ' + tId.slice(0, 8) + '…)'
    }

    return {
      id: String(r.id),
      reporterId: (r.reporter_id as string) ?? null,
      targetType: tType,
      targetId: tId,
      reasonCode: (r.reason_code as FlagReasonCode) ?? 'verbal_abuse',
      reason: (r.reason as string) ?? null,
      status: (r.status as 'open' | 'resolved' | 'dismissed') ?? 'open',
      adminNotes: (r.admin_notes as string) ?? null,
      createdAt: String(r.created_at),
      resolvedAt: (r.resolved_at as string) ?? null,
      reporter: r.reporter_id ? (pmap.get(String(r.reporter_id)) ?? null) : null,
      targetPreview,
      targetAuthorId,
      targetAuthor: targetAuthorId ? (pmap.get(targetAuthorId) ?? null) : null,
      targetStatus,
    }
  })
}

export async function adminModerateAction(input: {
  flagId?: string
  action: 'hide_post' | 'restore_post' | 'hide_comment' | 'restore_comment' | 'mute_member' | 'unmute_member' | 'resolve_flag' | 'dismiss_flag'
  targetId?: string
  notes?: string
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (v.kind !== 'member' || v.role !== 'admin' || dataSource() === 'mock') {
    return { ok: false, message: 'Only the church’s administrators can do this.' }
  }
  const sb = createServerSupabase()!
  if (input.action === 'hide_post' && input.targetId) {
    const { error } = await sb.from('hearth_posts').update({ status: 'hidden' }).eq('id', input.targetId)
    if (error) return { ok: false, message: error.message }
  } else if (input.action === 'restore_post' && input.targetId) {
    const { error } = await sb.from('hearth_posts').update({ status: 'published' }).eq('id', input.targetId)
    if (error) return { ok: false, message: error.message }
  } else if (input.action === 'hide_comment' && input.targetId) {
    const { error } = await sb.from('social_comments').update({ status: 'hidden' }).eq('id', input.targetId)
    if (error) return { ok: false, message: error.message }
  } else if (input.action === 'restore_comment' && input.targetId) {
    const { error } = await sb.from('social_comments').update({ status: 'published' }).eq('id', input.targetId)
    if (error) return { ok: false, message: error.message }
  } else if (input.action === 'mute_member' && input.targetId) {
    const { error } = await sb.rpc('admin_set_member_mute', { p_user_id: input.targetId, p_is_muted: true, p_reason: input.notes ?? null })
    if (error) return { ok: false, message: error.message }
  } else if (input.action === 'unmute_member' && input.targetId) {
    const { error } = await sb.rpc('admin_set_member_mute', { p_user_id: input.targetId, p_is_muted: false, p_reason: null })
    if (error) return { ok: false, message: error.message }
  } else if ((input.action === 'resolve_flag' || input.action === 'dismiss_flag') && input.flagId) {
    const { error } = await sb
      .from('community_moderation_flags')
      .update({
        status: input.action === 'resolve_flag' ? 'resolved' : 'dismissed',
        admin_notes: input.notes?.trim().slice(0, 1000) || null,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', input.flagId)
    if (error) return { ok: false, message: error.message }
  }
  return { ok: true }
}

// =====================================================================
// Opt-in 1-to-1 DMs & Member Blocks
// =====================================================================
export async function listMyDmThreads(): Promise<DmThreadSummary[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  const { data: threads } = await sb
    .from('community_dm_threads')
    .select('id, user_a, user_b, updated_at')
    .or('user_a.eq.' + v.userId + ',user_b.eq.' + v.userId)
    .order('updated_at', { ascending: false })
  const rows = (threads as Row[] | null) ?? []
  if (!rows.length) return []

  const threadIds = rows.map(r => String(r.id))
  const otherIds = rows.map(r => String(r.user_a) === v.userId ? String(r.user_b) : String(r.user_a))
  const [pmap, msgsRes, blocksRes] = await Promise.all([
    getProfileMap(otherIds),
    sb.from('community_dm_messages').select('thread_id, body, sender_id, read_at, created_at').in('thread_id', threadIds).order('created_at', { ascending: false }),
    sb.from('community_member_blocks').select('blocker_id, blocked_id').eq('blocker_id', v.userId),
  ])

  const lastMsgMap = new Map<string, { body: string; senderId: string; createdAt: string }>()
  const unreadMap = new Map<string, number>()
  for (const m of ((msgsRes.data as Row[] | null) ?? [])) {
    const tid = String(m.thread_id)
    if (!lastMsgMap.has(tid)) {
      lastMsgMap.set(tid, { body: String(m.body), senderId: String(m.sender_id), createdAt: String(m.created_at) })
    }
    if (String(m.sender_id) !== v.userId && !m.read_at) {
      unreadMap.set(tid, (unreadMap.get(tid) ?? 0) + 1)
    }
  }
  const blockedByMeSet = new Set(((blocksRes.data as Row[] | null) ?? []).map(b => String(b.blocked_id)))

  return rows.map((r, i) => {
    const otherUserId = otherIds[i]
    const blockedByMe = blockedByMeSet.has(otherUserId)
    return {
      id: String(r.id),
      otherUserId,
      otherProfile: pmap.get(otherUserId) ?? null,
      lastMessage: lastMsgMap.get(String(r.id)) ?? null,
      unreadCount: unreadMap.get(String(r.id)) ?? 0,
      updatedAt: String(r.updated_at),
      blockedByMe,
      blockedEitherWay: blockedByMe,
    }
  })
}

export async function getDmThreadMessages(threadId: string): Promise<DmMessage[]> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(threadId) || dataSource() === 'mock') return []
  const sb = createServerSupabase()!
  const { data } = await sb
    .from('community_dm_messages')
    .select('id, thread_id, sender_id, body, read_at, created_at')
    .eq('thread_id', threadId)
    .order('created_at', { ascending: true })
  return ((data as Row[] | null) ?? []).map(r => ({
    id: String(r.id),
    threadId: String(r.thread_id),
    senderId: String(r.sender_id),
    body: String(r.body),
    readAt: (r.read_at as string) ?? null,
    createdAt: String(r.created_at),
  }))
}

export async function openOrCreateDmThread(otherUserId: string): Promise<{ ok: true; threadId: string } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(otherUserId) || dataSource() === 'mock') {
    return { ok: false, message: 'Sign in to send a direct message.' }
  }
  const sb = createServerSupabase()!
  const { data, error } = await sb.rpc('get_or_create_dm_thread', { p_other_user_id: otherUserId })
  if (error || !data) return { ok: false, message: error?.message ?? 'Could not open message thread.' }
  return { ok: true, threadId: String(data) }
}

export async function sendDmMessage(threadId: string, body: string): Promise<{ ok: true; message: DmMessage } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(threadId) || dataSource() === 'mock') {
    return { ok: false, message: 'Sign in to send a message.' }
  }
  const clean = body.trim()
  if (!clean || clean.length > 2000) {
    return { ok: false, message: 'Message must be between 1 and 2,000 characters.' }
  }
  const sb = createServerSupabase()!
  const { data: thread } = await sb
    .from('community_dm_threads')
    .select('id, user_a, user_b')
    .eq('id', threadId)
    .maybeSingle()
  if (!thread) return { ok: false, message: 'We couldn’t find that thread. Please go back and try again.' }
  const recipientId = String(thread.user_a) === v.userId ? String(thread.user_b) : String(thread.user_a)

  const { data, error } = await sb
    .from('community_dm_messages')
    .insert({ thread_id: threadId, sender_id: v.userId, body: clean })
    .select('id, thread_id, sender_id, body, read_at, created_at')
    .single()
  if (error || !data) return { ok: false, message: error?.message ?? 'Could not send message.' }

  const me = await getMyProfile()
  await createNotification({
    userId: recipientId,
    actorId: v.userId,
    kind: 'dm',
    title: 'New message from ' + memberLabel(me),
    body: clean.slice(0, 140),
    href: '/community/messages?thread=' + threadId,
  })

  const r = data as Row
  return {
    ok: true,
    message: {
      id: String(r.id),
      threadId: String(r.thread_id),
      senderId: String(r.sender_id),
      body: String(r.body),
      readAt: (r.read_at as string) ?? null,
      createdAt: String(r.created_at),
    },
  }
}

export async function markDmThreadRead(threadId: string): Promise<void> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(threadId) || dataSource() === 'mock') return
  const sb = createServerSupabase()!
  await sb
    .from('community_dm_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('thread_id', threadId)
    .neq('sender_id', v.userId)
    .is('read_at', null)
}

export async function isBlockedByMe(otherUserId: string): Promise<boolean> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(otherUserId) || dataSource() === 'mock') return false
  const sb = createServerSupabase()!
  const { data } = await sb
    .from('community_member_blocks')
    .select('blocked_id')
    .eq('blocker_id', v.userId)
    .eq('blocked_id', otherUserId)
    .maybeSingle()
  return Boolean(data)
}

export async function setMemberBlock(otherUserId: string, block: boolean): Promise<{ ok: true } | { ok: false; message: string }> {
  const v = await getViewer()
  if (!canUseCodex(v) || v.kind !== 'member' || !UUID_RE.test(otherUserId) || dataSource() === 'mock') {
    return { ok: false, message: 'Unauthorized' }
  }
  const sb = createServerSupabase()!
  if (block) {
    const { error } = await sb.from('community_member_blocks').upsert({ blocker_id: v.userId, blocked_id: otherUserId })
    if (error) return { ok: false, message: error.message }
  } else {
    const { error } = await sb.from('community_member_blocks').delete().eq('blocker_id', v.userId).eq('blocked_id', otherUserId)
    if (error) return { ok: false, message: error.message }
  }
  return { ok: true }
}
