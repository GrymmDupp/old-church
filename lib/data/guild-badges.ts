import 'server-only'
import { createServerSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { getViewer, canUseCodex, getMyGuilds, type GuildRank } from './community'
import {
  PROGRESSION_GUILDS,
  CROSS_GUILD_BADGES,
  getProgressionGuild,
  findProgressionTask,
  normalizeProgressionSlug,
  isSafetyCheckTask,
  type RankKey,
  type BadgeTier,
  type TaskSubmissionType,
} from '@/lib/community/guild-progression'
import { getGuildCurriculum, resolveCodexLink } from '@/lib/community/guild-curriculum'

export type TaskCompletionStatus = 'completed' | 'pending_review' | 'needs_changes'

export type GuildTaskCompletionRecord = {
  taskId: string
  guildSlug: string
  rankKey: RankKey
  taskType: TaskSubmissionType
  status: TaskCompletionStatus
  note: string | null
  evidenceUrl: string | null
  bosEntryId: string | null
  safetyAcknowledged: boolean
  completedAt: string
  updatedAt: string
}

export type GuildMemberBadgeRecord = {
  badgeId: string
  guildSlug: string | null
  tier: BadgeTier
  awardedBy: string | null
  earnedAt: string
}

export type BosEntryOption = {
  id: string
  title: string
  createdAt: string
}

export type GuildProgressionSnapshot = {
  guildSlug: string
  membership: { guildId: string; rank: GuildRank; joinedAt: string } | null
  completedLessonSlugs: string[]
  curriculumLessonIdsBySlug: Record<string, string>
  topicHrefs: Record<string, string>
  taskCompletions: Record<string, GuildTaskCompletionRecord>
  earnedBadges: Record<string, GuildMemberBadgeRecord>
  bosEntries: BosEntryOption[]
  migrationPending: boolean
  source: 'supabase' | 'mock'
  isAdmin: boolean
}

export type AllBadgesSnapshot = {
  earnedBadges: Record<string, GuildMemberBadgeRecord>
  taskCountsByGuild: Record<string, number>
  memberGuildIds: string[]
  migrationPending: boolean
  source: 'supabase' | 'mock'
}

// Demo-mode in-memory state (never persisted; resets on server restart)
const demoTaskCompletions = new Map<string, GuildTaskCompletionRecord>()
const demoBadges = new Map<string, GuildMemberBadgeRecord>()

function isMissingRelationError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  const code = error.code ?? ''
  const msg = error.message ?? ''
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /does not exist|schema cache|could not find the table/i.test(msg)
  )
}

function isSafeEvidenceUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.length > 2000) return null
  if (/^https?:\/\//i.test(trimmed) || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed
  }
  return null
}

function mapTaskRow(r: Record<string, unknown>): GuildTaskCompletionRecord {
  return {
    taskId: String(r.task_id),
    guildSlug: String(r.guild_slug),
    rankKey: r.rank_key as RankKey,
    taskType: r.task_type as TaskSubmissionType,
    status: r.status as TaskCompletionStatus,
    note: typeof r.note === 'string' ? r.note : null,
    evidenceUrl: typeof r.evidence_url === 'string' ? r.evidence_url : null,
    bosEntryId: typeof r.bos_entry_id === 'string' ? r.bos_entry_id : null,
    safetyAcknowledged: Boolean(r.safety_acknowledged),
    completedAt: String(r.completed_at ?? new Date().toISOString()),
    updatedAt: String(r.updated_at ?? r.completed_at ?? new Date().toISOString()),
  }
}

function mapBadgeRow(r: Record<string, unknown>): GuildMemberBadgeRecord {
  return {
    badgeId: String(r.badge_id),
    guildSlug: typeof r.guild_slug === 'string' ? r.guild_slug : null,
    tier: r.tier as BadgeTier,
    awardedBy: typeof r.awarded_by === 'string' ? r.awarded_by : null,
    earnedAt: String(r.earned_at ?? new Date().toISOString()),
  }
}

function buildCurriculumMap(guildSlug: string): {
  lessonIdBySlug: Record<string, string>
  slugByLessonId: Map<string, string>
} {
  const curr = getGuildCurriculum(guildSlug)
  const lessonIdBySlug: Record<string, string> = {}
  const slugByLessonId = new Map<string, string>()
  if (curr) {
    for (const tr of curr.tracks) {
      for (const l of tr.lessons) {
        lessonIdBySlug[l.slug] = l.id
        slugByLessonId.set(l.id, l.slug)
      }
    }
  }
  return { lessonIdBySlug, slugByLessonId }
}

function buildTopicHrefs(guildSlug: string): Record<string, string> {
  const g = getProgressionGuild(guildSlug)
  const out: Record<string, string> = {}
  if (!g) return out
  for (const r of g.ranks) {
    for (const l of r.lessons) {
      for (const ct of l.compendium_topics) {
        if (!out[ct.entry_id]) {
          out[ct.entry_id] = resolveCodexLink(ct.entry_id).href
        }
      }
    }
  }
  return out
}

export async function getGuildProgressionSnapshot(rawSlug: string): Promise<GuildProgressionSnapshot | null> {
  const guildSlug = normalizeProgressionSlug(rawSlug)
  const g = getProgressionGuild(guildSlug)
  if (!g) return null

  const { lessonIdBySlug, slugByLessonId } = buildCurriculumMap(guildSlug)
  const topicHrefs = buildTopicHrefs(guildSlug)

  const v = await getViewer()
  if (!canUseCodex(v)) {
    return {
      guildSlug,
      membership: null,
      completedLessonSlugs: [],
      curriculumLessonIdsBySlug: lessonIdBySlug,
      topicHrefs,
      taskCompletions: {},
      earnedBadges: {},
      bosEntries: [],
      migrationPending: false,
      source: dataSource() === 'mock' ? 'mock' : 'supabase',
      isAdmin: false,
    }
  }

  const mine = await getMyGuilds()
  const membershipRow = mine.find(m => normalizeProgressionSlug(m.guildId) === guildSlug) ?? null
  const membership = membershipRow
    ? { guildId: membershipRow.guildId, rank: membershipRow.rank, joinedAt: membershipRow.joinedAt }
    : null

  if (dataSource() === 'mock' || v.kind === 'demo') {
    const taskCompletions: Record<string, GuildTaskCompletionRecord> = {}
    for (const rec of Array.from(demoTaskCompletions.values())) {
      if (rec.guildSlug === guildSlug) taskCompletions[rec.taskId] = rec
    }
    const earnedBadges: Record<string, GuildMemberBadgeRecord> = {}
    for (const b of Array.from(demoBadges.values())) {
      if (b.guildSlug === guildSlug || b.guildSlug === null) earnedBadges[b.badgeId] = b
    }
    return {
      guildSlug,
      membership,
      completedLessonSlugs: [],
      curriculumLessonIdsBySlug: lessonIdBySlug,
      topicHrefs,
      taskCompletions,
      earnedBadges,
      bosEntries: [],
      migrationPending: false,
      source: 'mock',
      isAdmin: true,
    }
  }

  const sb = createServerSupabase()
  if (!sb) {
    return {
      guildSlug,
      membership,
      completedLessonSlugs: [],
      curriculumLessonIdsBySlug: lessonIdBySlug,
      topicHrefs,
      taskCompletions: {},
      earnedBadges: {},
      bosEntries: [],
      migrationPending: true,
      source: 'supabase',
      isAdmin: v.role === 'admin',
    }
  }

  const currLessonIds = Object.values(lessonIdBySlug)
  const [lessonRes, taskRes, badgeRes, bosRes] = await Promise.all([
    currLessonIds.length
      ? sb
          .from('guild_lesson_progress')
          .select('lesson_id, completed_at')
          .eq('user_id', v.userId)
          .in('lesson_id', currLessonIds)
      : Promise.resolve({ data: [], error: null }),
    sb
      .from('guild_task_completions')
      .select('task_id, guild_slug, rank_key, task_type, status, note, evidence_url, bos_entry_id, safety_acknowledged, completed_at, updated_at')
      .eq('user_id', v.userId)
      .eq('guild_slug', guildSlug),
    sb
      .from('guild_member_badges')
      .select('badge_id, guild_slug, tier, awarded_by, earned_at')
      .eq('user_id', v.userId),
    sb
      .from('journal_entries')
      .select('id, title, created_at')
      .eq('user_id', v.userId)
      .order('created_at', { ascending: false })
      .limit(25),
  ])

  const migrationPending = isMissingRelationError(taskRes.error) || isMissingRelationError(badgeRes.error)

  const completedLessonSlugs: string[] = []
  if (!lessonRes.error && lessonRes.data) {
    for (const r of lessonRes.data as { lesson_id: string; completed_at: string | null }[]) {
      if (r.completed_at) {
        const slug = slugByLessonId.get(r.lesson_id)
        if (slug) completedLessonSlugs.push(slug)
      }
    }
  }

  const taskCompletions: Record<string, GuildTaskCompletionRecord> = {}
  if (!taskRes.error && taskRes.data) {
    for (const r of taskRes.data as Record<string, unknown>[]) {
      const mapped = mapTaskRow(r)
      taskCompletions[mapped.taskId] = mapped
    }
  }

  const earnedBadges: Record<string, GuildMemberBadgeRecord> = {}
  if (!badgeRes.error && badgeRes.data) {
    for (const r of badgeRes.data as Record<string, unknown>[]) {
      const mapped = mapBadgeRow(r)
      if (mapped.guildSlug === guildSlug || mapped.guildSlug === null) {
        earnedBadges[mapped.badgeId] = mapped
      }
    }
  }

  const bosEntries: BosEntryOption[] = []
  if (!bosRes.error && bosRes.data) {
    for (const r of bosRes.data as { id: string; title: string | null; created_at: string }[]) {
      bosEntries.push({
        id: r.id,
        title: (r.title && r.title.trim()) || 'Untitled Book of Shadows entry',
        createdAt: r.created_at,
      })
    }
  }

  return {
    guildSlug,
    membership,
    completedLessonSlugs,
    curriculumLessonIdsBySlug: lessonIdBySlug,
    topicHrefs,
    taskCompletions,
    earnedBadges,
    bosEntries,
    migrationPending,
    source: 'supabase',
    isAdmin: v.role === 'admin',
  }
}

export async function getAllBadgesSnapshot(): Promise<AllBadgesSnapshot> {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return { earnedBadges: {}, taskCountsByGuild: {}, memberGuildIds: [], migrationPending: false, source: 'supabase' }
  }

  const mine = await getMyGuilds()
  const memberGuildIds = mine.map(m => normalizeProgressionSlug(m.guildId))

  if (dataSource() === 'mock' || v.kind === 'demo') {
    const earnedBadges: Record<string, GuildMemberBadgeRecord> = {}
    for (const b of Array.from(demoBadges.values())) earnedBadges[b.badgeId] = b
    const taskCountsByGuild: Record<string, number> = {}
    for (const t of Array.from(demoTaskCompletions.values())) {
      taskCountsByGuild[t.guildSlug] = (taskCountsByGuild[t.guildSlug] ?? 0) + 1
    }
    return { earnedBadges, taskCountsByGuild, memberGuildIds, migrationPending: false, source: 'mock' }
  }

  const sb = createServerSupabase()
  if (!sb) {
    return { earnedBadges: {}, taskCountsByGuild: {}, memberGuildIds, migrationPending: true, source: 'supabase' }
  }

  const [badgeRes, taskRes] = await Promise.all([
    sb
      .from('guild_member_badges')
      .select('badge_id, guild_slug, tier, awarded_by, earned_at')
      .eq('user_id', v.userId),
    sb
      .from('guild_task_completions')
      .select('guild_slug, status')
      .eq('user_id', v.userId),
  ])

  const migrationPending = isMissingRelationError(badgeRes.error) || isMissingRelationError(taskRes.error)
  const earnedBadges: Record<string, GuildMemberBadgeRecord> = {}
  if (!badgeRes.error && badgeRes.data) {
    for (const r of badgeRes.data as Record<string, unknown>[]) {
      const m = mapBadgeRow(r)
      earnedBadges[m.badgeId] = m
    }
  }

  const taskCountsByGuild: Record<string, number> = {}
  if (!taskRes.error && taskRes.data) {
    for (const r of taskRes.data as { guild_slug: string; status: string }[]) {
      if (r.status === 'completed' || r.status === 'pending_review') {
        taskCountsByGuild[r.guild_slug] = (taskCountsByGuild[r.guild_slug] ?? 0) + 1
      }
    }
  }

  return { earnedBadges, taskCountsByGuild, memberGuildIds, migrationPending, source: 'supabase' }
}

/**
 * Evaluates and awards eligible self-paced rank badges (Seeker & Apprentice) and
 * cross-guild milestone badges for the signed-in member.
 * Never self-awards Journeyman, Master, or invitation-only Elder Council recognition.
 */
async function evaluateEligibleBadges(opts: {
  userId: string
  guildSlug: string
  isDemo: boolean
  isAdmin: boolean
}): Promise<GuildMemberBadgeRecord[]> {
  const newlyAwarded: GuildMemberBadgeRecord[] = []
  const now = new Date().toISOString()

  if (opts.isDemo) {
    const g = getProgressionGuild(opts.guildSlug)
    if (g) {
      for (const r of g.ranks) {
        if (r.requires_leader_signoff) continue
        if (g.slug === 'guilds-elder-guild' && r.rank_slug === 'master') continue
        const allTasksDone = r.tasks.every(t => !t.required || demoTaskCompletions.get(t.slug)?.status === 'completed')
        if (allTasksDone && !demoBadges.has(r.badge.slug)) {
          const rec: GuildMemberBadgeRecord = {
            badgeId: r.badge.slug,
            guildSlug: g.slug,
            tier: r.rank_slug,
            awardedBy: null,
            earnedAt: now,
          }
          demoBadges.set(rec.badgeId, rec)
          newlyAwarded.push(rec)
        }
      }
    }
    return newlyAwarded
  }

  const sb = createServerSupabase()
  if (!sb) return newlyAwarded

  const [allTasksRes, existingBadgesRes, bosCountRes, myGuilds] = await Promise.all([
    sb
      .from('guild_task_completions')
      .select('task_id, guild_slug, rank_key, status')
      .eq('user_id', opts.userId),
    sb
      .from('guild_member_badges')
      .select('badge_id')
      .eq('user_id', opts.userId),
    sb
      .from('journal_entries')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', opts.userId),
    getMyGuilds(),
  ])

  if (isMissingRelationError(allTasksRes.error) || isMissingRelationError(existingBadgesRes.error)) {
    return newlyAwarded
  }

  const completedTasks = new Set<string>()
  for (const r of (allTasksRes.data ?? []) as { task_id: string; status: string }[]) {
    if (r.status === 'completed') completedTasks.add(r.task_id)
  }

  const existingBadges = new Set<string>()
  for (const r of (existingBadgesRes.data ?? []) as { badge_id: string }[]) {
    existingBadges.add(r.badge_id)
  }

  const toAward: { badge_id: string; guild_slug: string | null; tier: BadgeTier; awarded_by: string | null }[] = []

  // Check self-paced rank badges (Seeker & Apprentice) across the active guild
  const g = getProgressionGuild(opts.guildSlug)
  if (g) {
    const { lessonIdBySlug } = buildCurriculumMap(g.slug)
    const currIds = Object.values(lessonIdBySlug)
    const lessonDone = new Set<string>()
    if (currIds.length) {
      const lpRes = await sb
        .from('guild_lesson_progress')
        .select('lesson_id, completed_at')
        .eq('user_id', opts.userId)
        .in('lesson_id', currIds)
      if (!lpRes.error && lpRes.data) {
        const rev = new Map<string, string>()
        for (const [slug, id] of Object.entries(lessonIdBySlug)) rev.set(id, slug)
        for (const row of lpRes.data as { lesson_id: string; completed_at: string | null }[]) {
          if (row.completed_at) {
            const s = rev.get(row.lesson_id)
            if (s) lessonDone.add(s)
          }
        }
      }
    }

    for (const r of g.ranks) {
      if (r.requires_leader_signoff) continue
      if (existingBadges.has(r.badge.slug)) continue
      const tasksOk = r.tasks.every(t => !t.required || completedTasks.has(t.slug))
      const linkedLessons = r.lessons.filter(l => l.existing_curriculum_lesson_slug)
      const lessonsOk =
        linkedLessons.length === 0 ||
        linkedLessons.every(l => l.existing_curriculum_lesson_slug && lessonDone.has(l.existing_curriculum_lesson_slug))
      if (tasksOk && lessonsOk) {
        toAward.push({
          badge_id: r.badge.slug,
          guild_slug: g.slug,
          tier: r.rank_slug,
          awarded_by: null,
        })
        existingBadges.add(r.badge.slug)
      }
    }
  }

  // Evaluate cross-guild milestone badges that can be deterministically checked
  const hasBosEntry = (bosCountRes.count ?? 0) >= 1
  if (hasBosEntry && !existingBadges.has('badge-first-step-through-the-purple-door')) {
    const def = CROSS_GUILD_BADGES.find(b => b.slug === 'badge-first-step-through-the-purple-door')
    if (def) {
      toAward.push({ badge_id: def.slug, guild_slug: null, tier: 'milestone', awarded_by: null })
      existingBadges.add(def.slug)
    }
  }

  const seekerCompletedCount = PROGRESSION_GUILDS.filter(pg => {
    const sr = pg.ranks.find(rk => rk.rank_slug === 'seeker')
    return sr ? existingBadges.has(sr.badge.slug) : false
  }).length
  if (myGuilds.length >= 3 && seekerCompletedCount >= 2 && !existingBadges.has('badge-multi-guild-seeker')) {
    const def = CROSS_GUILD_BADGES.find(b => b.slug === 'badge-multi-guild-seeker')
    if (def) {
      toAward.push({ badge_id: def.slug, guild_slug: null, tier: 'milestone', awarded_by: null })
      existingBadges.add(def.slug)
    }
  }

  const has28Days = myGuilds.some(m => {
    const ms = Date.now() - new Date(m.joinedAt).getTime()
    return Number.isFinite(ms) && ms >= 28 * 86_400_000
  })
  if (has28Days && !existingBadges.has('badge-one-full-cycle')) {
    const def = CROSS_GUILD_BADGES.find(b => b.slug === 'badge-one-full-cycle')
    if (def) {
      toAward.push({ badge_id: def.slug, guild_slug: null, tier: 'milestone', awarded_by: null })
      existingBadges.add(def.slug)
    }
  }

  if (toAward.length) {
    const { data, error } = await sb
      .from('guild_member_badges')
      .upsert(
        toAward.map(b => ({ user_id: opts.userId, ...b })),
        { onConflict: 'user_id,badge_id', ignoreDuplicates: true },
      )
      .select('badge_id, guild_slug, tier, awarded_by, earned_at')
    if (!error && data) {
      for (const r of data as Record<string, unknown>[]) {
        newlyAwarded.push(mapBadgeRow(r))
      }
    }
  }

  return newlyAwarded
}

export async function saveGuildTaskCompletion(input: {
  guildSlug: string
  taskId: string
  action?: 'complete' | 'uncomplete'
  note?: string | null
  evidenceUrl?: string | null
  bosEntryId?: string | null
  safetyAcknowledged?: boolean
}): Promise<{
  ok: boolean
  migrationPending?: boolean
  error?: string
  completion?: GuildTaskCompletionRecord | null
  newBadges?: GuildMemberBadgeRecord[]
}> {
  const v = await getViewer()
  if (!canUseCodex(v)) {
    return { ok: false, error: 'Sign in with a community account to track guild tasks.' }
  }

  const found = findProgressionTask(input.taskId)
  if (!found) {
    return { ok: false, error: 'Unknown guild task.' }
  }
  const guildSlug = normalizeProgressionSlug(input.guildSlug)
  if (found.guild.slug !== guildSlug) {
    return { ok: false, error: 'Task does not belong to this guild.' }
  }

  const isDemo = dataSource() === 'mock' || v.kind === 'demo'

  if (input.action === 'uncomplete') {
    if (isDemo) {
      demoTaskCompletions.delete(input.taskId)
      return { ok: true, completion: null, newBadges: [] }
    }
    const sb = createServerSupabase()
    if (!sb) return { ok: false, migrationPending: true, error: 'We couldn’t reach our community records just now. Please try again in a moment.' }
    const { error } = await sb
      .from('guild_task_completions')
      .delete()
      .eq('user_id', v.userId)
      .eq('task_id', input.taskId)
    if (isMissingRelationError(error)) {
      return { ok: false, migrationPending: true, error: 'You can’t save your task progress just yet. Please try again later.' }
    }
    if (error) return { ok: false, error: error.message }
    return { ok: true, completion: null, newBadges: [] }
  }

  const requiresSafety = isSafetyCheckTask(guildSlug, found.rank.rank_slug, found.task.slug)
  if (requiresSafety && !input.safetyAcknowledged) {
    return {
      ok: false,
      error: 'Please review the toxic-plant warnings and check the safety acknowledgment box before completing this task.',
    }
  }

  const note = typeof input.note === 'string' ? input.note.trim().slice(0, 5000) || null : null
  const evidenceUrl = isSafeEvidenceUrl(input.evidenceUrl)
  if (input.evidenceUrl && input.evidenceUrl.trim() && !evidenceUrl) {
    return { ok: false, error: 'Evidence link must start with https://, http://, or /.' }
  }
  const bosEntryId =
    typeof input.bosEntryId === 'string' && /^[0-9a-f-]{36}$/i.test(input.bosEntryId.trim())
      ? input.bosEntryId.trim()
      : null

  const status: TaskCompletionStatus =
    found.task.submission_type === 'peer_review' && v.kind !== 'demo' && v.role !== 'admin'
      ? 'pending_review'
      : 'completed'

  const now = new Date().toISOString()

  if (isDemo) {
    const rec: GuildTaskCompletionRecord = {
      taskId: found.task.slug,
      guildSlug,
      rankKey: found.rank.rank_slug,
      taskType: found.task.submission_type,
      status,
      note,
      evidenceUrl,
      bosEntryId,
      safetyAcknowledged: Boolean(input.safetyAcknowledged),
      completedAt: now,
      updatedAt: now,
    }
    demoTaskCompletions.set(rec.taskId, rec)
    const newBadges = await evaluateEligibleBadges({ userId: 'demo', guildSlug, isDemo: true, isAdmin: true })
    return { ok: true, completion: rec, newBadges }
  }

  const sb = createServerSupabase()
  if (!sb) return { ok: false, migrationPending: true, error: 'We couldn’t reach our community records just now. Please try again in a moment.' }

  const { data, error } = await sb
    .from('guild_task_completions')
    .upsert(
      {
        user_id: v.userId,
        guild_slug: guildSlug,
        rank_key: found.rank.rank_slug,
        task_id: found.task.slug,
        task_type: found.task.submission_type,
        status,
        note,
        evidence_url: evidenceUrl,
        bos_entry_id: bosEntryId,
        safety_acknowledged: Boolean(input.safetyAcknowledged),
        completed_at: now,
      },
      { onConflict: 'user_id,task_id' },
    )
    .select('task_id, guild_slug, rank_key, task_type, status, note, evidence_url, bos_entry_id, safety_acknowledged, completed_at, updated_at')
    .single()

  if (isMissingRelationError(error)) {
    return {
      ok: false,
      migrationPending: true,
      error: 'You’re welcome to explore these tasks now. We’ll start saving your progress as soon as this feature is ready.',
    }
  }
  if (error || !data) {
    return { ok: false, error: error?.message ?? 'Could not save task completion.' }
  }

  const completion = mapTaskRow(data as Record<string, unknown>)
  const newBadges = await evaluateEligibleBadges({
    userId: v.userId,
    guildSlug,
    isDemo: false,
    isAdmin: v.role === 'admin',
  })

  return { ok: true, completion, newBadges }
}
