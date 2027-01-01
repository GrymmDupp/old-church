import 'server-only'
import { randomUUID } from 'node:crypto'
import { createServerSupabase, createServiceSupabase } from '@/lib/supabase/server'
import { dataSource } from './source'
import { getViewer, canUseCodex, getMyGuilds, type GuildRank } from './community'
import {
  getGuildCurriculum,
  normalizeGuildId,
  GUILD_CURRICULUM,
  TIER_TO_RANK,
  RANK_TO_TIER,
  type GuildCurriculumDef,
} from '@/lib/community/guild-curriculum'
import { mockStore } from '@/lib/mock/store'

export type LessonProgressItem = {
  lessonId: string
  completedAt: string | null
  quizScore: number | null
  reflectionText: string | null
}

export type ContributionKind = 'weekly_focus' | 'ezine' | 'event_help' | 'philanthropy' | 'mentoring'
export type ContributionStatus = 'submitted' | 'approved' | 'needs_changes'

export type GuildContributionItem = {
  id: string
  userId: string
  memberLabel?: string
  guildId: string
  tierLevel: number | null
  kind: ContributionKind | null
  title: string | null
  description: string | null
  link: string | null
  status: ContributionStatus
  reviewedBy: string | null
  reviewedAt: string | null
  reviewerNote: string | null
  createdAt: string
}

export type AdvancementStatus = 'pending' | 'approved' | 'declined'

export type GuildAdvancementItem = {
  id: string
  userId: string
  memberLabel?: string
  guildId: string
  fromTier: number | null
  toTier: number | null
  status: AdvancementStatus
  leaderApprovedBy: string | null
  elderApprovedBy: string | null
  decidedAt: string | null
  note: string | null
  createdAt: string
}

export type GuildLeaderItem = {
  userId: string
  memberLabel?: string
  guildId: string
  role: 'leader' | 'elder' | 'admin'
}

export type GuildLearningSnapshot = {
  curriculum: GuildCurriculumDef
  membership: { guildId: string; rank: GuildRank; joinedAt: string } | null
  progress: Record<string, LessonProgressItem>
  contributions: GuildContributionItem[]
  advancementRequests: GuildAdvancementItem[]
  canReviewThisGuild: boolean
  isAdmin: boolean
  source: 'supabase' | 'mock'
}

// Demo-mode in-memory state (never persisted; resets on server restart)
const demoProgress = new Map<string, LessonProgressItem>()
const demoContributions: GuildContributionItem[] = [
  {
    id: 'demo-contrib-1',
    userId: 'demo-member',
    memberLabel: 'Demo Member',
    guildId: 'guilds-herbalist-guild',
    tierLevel: 2,
    kind: 'ezine',
    title: 'Spring Nettle & Dandelion Safety Notes',
    description: 'Submitted a beginner-friendly seasonal herb note with look-alike safety reminders.',
    link: null,
    status: 'submitted',
    reviewedBy: null,
    reviewedAt: null,
    reviewerNote: null,
    createdAt: new Date(Date.now() - 86_400_000 * 2).toISOString(),
  },
]
const demoAdvancements: GuildAdvancementItem[] = [
  {
    id: 'demo-adv-1',
    userId: 'demo-member',
    memberLabel: 'Demo Member',
    guildId: 'guilds-herbalist-guild',
    fromTier: 0,
    toTier: 1,
    status: 'pending',
    leaderApprovedBy: null,
    elderApprovedBy: null,
    decidedAt: null,
    note: 'Completed 28-day observation cycle and passed the Toxic-Plant Safety Check.',
    createdAt: new Date(Date.now() - 86_400_000).toISOString(),
  },
]
const demoLeaders: GuildLeaderItem[] = [
  { userId: 'demo-leader', memberLabel: 'Demo Guild Leader', guildId: 'guilds-herbalist-guild', role: 'leader' },
]

export async function getReviewerScope(): Promise<{
  ok: boolean
  isAdmin: boolean
  leaderGuildIds: string[]
  userId: string | null
}> {
  const v = await getViewer()
  if (v.kind === 'demo') {
    return {
      ok: true,
      isAdmin: true,
      leaderGuildIds: GUILD_CURRICULUM.map(g => g.guildId),
      userId: 'demo-admin',
    }
  }
  if (v.kind !== 'member') return { ok: false, isAdmin: false, leaderGuildIds: [], userId: null }
  const isAdmin = v.role === 'admin'
  if (isAdmin) {
    return {
      ok: true,
      isAdmin: true,
      leaderGuildIds: GUILD_CURRICULUM.map(g => g.guildId),
      userId: v.userId,
    }
  }
  if (v.role !== 'community') return { ok: false, isAdmin: false, leaderGuildIds: [], userId: v.userId }
  const sb = createServerSupabase()
  if (!sb) return { ok: false, isAdmin: false, leaderGuildIds: [], userId: v.userId }
  const [membershipsRes, leadersRes] = await Promise.all([
    sb.from('guild_memberships').select('guild_id, rank').eq('user_id', v.userId).in('rank', ['journeyman', 'master']),
    sb.from('guild_leaders').select('guild_id').eq('user_id', v.userId),
  ])
  const ids = new Set<string>()
  for (const r of membershipsRes.data ?? []) ids.add(normalizeGuildId(r.guild_id))
  for (const r of leadersRes.data ?? []) ids.add(normalizeGuildId(r.guild_id))
  const list = Array.from(ids)
  return { ok: list.length > 0, isAdmin: false, leaderGuildIds: list, userId: v.userId }
}

export async function getGuildLearningSnapshot(rawGuildId: string): Promise<GuildLearningSnapshot | null> {
  const guildId = normalizeGuildId(rawGuildId)
  const curriculum = getGuildCurriculum(guildId)
  if (!curriculum) return null

  const v = await getViewer()
  if (!canUseCodex(v)) return null
  const [mine, scope] = await Promise.all([getMyGuilds(), getReviewerScope()])
  const membership = mine.find(m => normalizeGuildId(m.guildId) === guildId) ?? null
  const canReviewThisGuild = scope.isAdmin || scope.leaderGuildIds.includes(guildId)

  if (dataSource() === 'mock' || v.kind === 'demo') {
    const progress: Record<string, LessonProgressItem> = {}
    for (const tr of curriculum.tracks) {
      for (const l of tr.lessons) {
        const p = demoProgress.get(l.id)
        if (p) progress[l.id] = p
      }
    }
    return {
      curriculum,
      membership: membership ? { guildId: membership.guildId, rank: membership.rank, joinedAt: membership.joinedAt } : null,
      progress,
      contributions: demoContributions.filter(c => normalizeGuildId(c.guildId) === guildId),
      advancementRequests: demoAdvancements.filter(a => normalizeGuildId(a.guildId) === guildId),
      canReviewThisGuild,
      isAdmin: scope.isAdmin,
      source: 'mock',
    }
  }

  const sb = createServerSupabase()
  if (!sb) return null

  const lessonIds = curriculum.tracks.flatMap(t => t.lessons.map(l => l.id))
  const [progRes, contribRes, advRes] = await Promise.all([
    lessonIds.length
      ? sb.from('guild_lesson_progress')
          .select('lesson_id, completed_at, quiz_score, reflection_text')
          .eq('user_id', v.userId)
          .in('lesson_id', lessonIds)
      : Promise.resolve({ data: [] }),
    sb.from('guild_contributions')
      .select('id, user_id, guild_id, tier_level, kind, title, description, link, status, reviewed_by, reviewed_at, reviewer_note, created_at')
      .eq('user_id', v.userId)
      .eq('guild_id', guildId)
      .order('created_at', { ascending: false }),
    sb.from('guild_advancement_requests')
      .select('id, user_id, guild_id, from_tier, to_tier, status, leader_approved_by, elder_approved_by, decided_at, note, created_at')
      .eq('user_id', v.userId)
      .eq('guild_id', guildId)
      .order('created_at', { ascending: false }),
  ])

  const progress: Record<string, LessonProgressItem> = {}
  for (const r of (progRes.data ?? []) as any[]) {
    progress[r.lesson_id] = {
      lessonId: r.lesson_id,
      completedAt: r.completed_at ?? null,
      quizScore: r.quiz_score !== null && r.quiz_score !== undefined ? Number(r.quiz_score) : null,
      reflectionText: r.reflection_text ?? null,
    }
  }

  const contributions: GuildContributionItem[] = ((contribRes.data ?? []) as any[]).map(r => ({
    id: r.id,
    userId: r.user_id,
    guildId: r.guild_id,
    tierLevel: r.tier_level ?? null,
    kind: r.kind ?? null,
    title: r.title ?? null,
    description: r.description ?? null,
    link: r.link ?? null,
    status: r.status,
    reviewedBy: r.reviewed_by ?? null,
    reviewedAt: r.reviewed_at ?? null,
    reviewerNote: r.reviewer_note ?? null,
    createdAt: r.created_at,
  }))

  const advancementRequests: GuildAdvancementItem[] = ((advRes.data ?? []) as any[]).map(r => ({
    id: r.id,
    userId: r.user_id,
    guildId: r.guild_id,
    fromTier: r.from_tier ?? null,
    toTier: r.to_tier ?? null,
    status: r.status,
    leaderApprovedBy: r.leader_approved_by ?? null,
    elderApprovedBy: r.elder_approved_by ?? null,
    decidedAt: r.decided_at ?? null,
    note: r.note ?? null,
    createdAt: r.created_at,
  }))

  return {
    curriculum,
    membership: membership ? { guildId: membership.guildId, rank: membership.rank, joinedAt: membership.joinedAt } : null,
    progress,
    contributions,
    advancementRequests,
    canReviewThisGuild,
    isAdmin: scope.isAdmin,
    source: 'supabase',
  }
}

export async function saveLessonProgress(input: {
  guildId: string
  lessonId: string
  reflectionText?: string | null
  answers?: Record<string, number>
  markComplete?: boolean
}): Promise<{ ok: boolean; error?: string; item?: LessonProgressItem; quizResult?: { score: number; passed: boolean; total: number; correct: number } }> {
  const guildId = normalizeGuildId(input.guildId)
  const curriculum = getGuildCurriculum(guildId)
  if (!curriculum) return { ok: false, error: 'Unknown guild.' }
  const lesson = curriculum.tracks.flatMap(t => t.lessons).find(l => l.id === input.lessonId)
  if (!lesson) return { ok: false, error: 'Unknown lesson.' }

  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, error: 'Sign in as a community member to save progress.' }

  let quizScore: number | null = null
  let quizResult: { score: number; passed: boolean; total: number; correct: number } | undefined
  if (lesson.quiz.length && input.answers) {
    let correct = 0
    for (const q of lesson.quiz) {
      if (input.answers[q.id] === q.correctIndex) correct++
    }
    const score = Math.round((correct / lesson.quiz.length) * 100)
    const passed = lesson.isSafetyCheck ? score === 100 : score >= 70
    quizScore = score
    quizResult = { score, passed, total: lesson.quiz.length, correct }
    if (lesson.isSafetyCheck && !passed && input.markComplete) {
      return {
        ok: false,
        error: 'Safety Check requires 100% (' + correct + '/' + lesson.quiz.length + ' correct). Review the explanations and try again.',
        quizResult,
      }
    }
  }

  const reflectionText = typeof input.reflectionText === 'string' ? input.reflectionText.trim().slice(0, 20000) : null
  const completedAt = input.markComplete ? new Date().toISOString() : null

  if (dataSource() === 'mock' || v.kind === 'demo') {
    const prev = demoProgress.get(lesson.id)
    const item: LessonProgressItem = {
      lessonId: lesson.id,
      completedAt: completedAt ?? prev?.completedAt ?? null,
      quizScore: quizScore ?? prev?.quizScore ?? null,
      reflectionText: reflectionText !== null ? reflectionText : (prev?.reflectionText ?? null),
    }
    demoProgress.set(lesson.id, item)
    return { ok: true, item, quizResult }
  }

  const sb = createServerSupabase()!
  const { data: prev } = await sb
    .from('guild_lesson_progress')
    .select('completed_at, quiz_score, reflection_text')
    .eq('user_id', v.userId)
    .eq('lesson_id', lesson.id)
    .maybeSingle()

  const row = {
    user_id: v.userId,
    lesson_id: lesson.id,
    completed_at: completedAt ?? prev?.completed_at ?? null,
    quiz_score: quizScore ?? (prev?.quiz_score !== null && prev?.quiz_score !== undefined ? Number(prev.quiz_score) : null),
    reflection_text: reflectionText !== null ? reflectionText : (prev?.reflection_text ?? null),
  }

  const { error } = await sb.from('guild_lesson_progress').upsert(row, { onConflict: 'user_id,lesson_id' })
  if (error) return { ok: false, error: error.message }
  return {
    ok: true,
    item: {
      lessonId: lesson.id,
      completedAt: row.completed_at,
      quizScore: row.quiz_score,
      reflectionText: row.reflection_text,
    },
    quizResult,
  }
}

export async function submitGuildContribution(input: {
  guildId: string
  tierLevel?: number
  kind: ContributionKind
  title: string
  description: string
  link?: string | null
}): Promise<{ ok: boolean; error?: string; item?: GuildContributionItem }> {
  const guildId = normalizeGuildId(input.guildId)
  if (!getGuildCurriculum(guildId)) return { ok: false, error: 'Unknown guild.' }
  const title = input.title.trim().slice(0, 160)
  const description = input.description.trim().slice(0, 4000)
  if (!title || !description) return { ok: false, error: 'Title and description are required.' }
  const link = input.link?.trim() || null
  if (link && !/^https?:\/\//i.test(link)) return { ok: false, error: 'Optional link must start with https:// or http://.' }

  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, error: 'Not available for this account.' }

  const tierLevel = typeof input.tierLevel === 'number' && input.tierLevel >= 0 && input.tierLevel <= 3 ? input.tierLevel : 2

  if (dataSource() === 'mock' || v.kind === 'demo') {
    const item: GuildContributionItem = {
      id: randomUUID(),
      userId: 'demo-member',
      memberLabel: 'Demo Member',
      guildId,
      tierLevel,
      kind: input.kind,
      title,
      description,
      link,
      status: 'submitted',
      reviewedBy: null,
      reviewedAt: null,
      reviewerNote: null,
      createdAt: new Date().toISOString(),
    }
    demoContributions.unshift(item)
    return { ok: true, item }
  }

  const sb = createServerSupabase()!
  const { data, error } = await sb
    .from('guild_contributions')
    .insert({ user_id: v.userId, guild_id: guildId, tier_level: tierLevel, kind: input.kind, title, description, link })
    .select('id, user_id, guild_id, tier_level, kind, title, description, link, status, reviewed_by, reviewed_at, reviewer_note, created_at')
    .single()
  if (error || !data) return { ok: false, error: error?.message || 'Could not submit contribution.' }
  return {
    ok: true,
    item: {
      id: data.id,
      userId: data.user_id,
      guildId: data.guild_id,
      tierLevel: data.tier_level ?? null,
      kind: data.kind ?? null,
      title: data.title ?? null,
      description: data.description ?? null,
      link: data.link ?? null,
      status: data.status,
      reviewedBy: data.reviewed_by ?? null,
      reviewedAt: data.reviewed_at ?? null,
      reviewerNote: data.reviewer_note ?? null,
      createdAt: data.created_at,
    },
  }
}

export async function submitAdvancementRequest(input: {
  guildId: string
  toTier: number
  note?: string | null
}): Promise<{ ok: boolean; error?: string; item?: GuildAdvancementItem }> {
  const guildId = normalizeGuildId(input.guildId)
  if (!getGuildCurriculum(guildId)) return { ok: false, error: 'Unknown guild.' }
  const toTier = Number(input.toTier)
  if (!Number.isInteger(toTier) || toTier < 1 || toTier > 3) return { ok: false, error: 'Choose a valid target tier (Apprentice, Journeyman, or Master).' }

  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, error: 'Not available for this account.' }
  const mine = await getMyGuilds()
  const here = mine.find(m => normalizeGuildId(m.guildId) === guildId)
  const fromTier = here ? RANK_TO_TIER[here.rank] : 0
  if (toTier <= fromTier) return { ok: false, error: 'Target tier must be higher than your current rank.' }
  const note = input.note?.trim().slice(0, 2000) || null

  if (dataSource() === 'mock' || v.kind === 'demo') {
    const item: GuildAdvancementItem = {
      id: randomUUID(),
      userId: 'demo-member',
      memberLabel: 'Demo Member',
      guildId,
      fromTier,
      toTier,
      status: 'pending',
      leaderApprovedBy: null,
      elderApprovedBy: null,
      decidedAt: null,
      note,
      createdAt: new Date().toISOString(),
    }
    demoAdvancements.unshift(item)
    return { ok: true, item }
  }

  const sb = createServerSupabase()!
  const { data, error } = await sb
    .from('guild_advancement_requests')
    .insert({ user_id: v.userId, guild_id: guildId, from_tier: fromTier, to_tier: toTier, status: 'pending', note })
    .select('id, user_id, guild_id, from_tier, to_tier, status, leader_approved_by, elder_approved_by, decided_at, note, created_at')
    .single()
  if (error || !data) return { ok: false, error: error?.message || 'Could not submit advancement request.' }
  return {
    ok: true,
    item: {
      id: data.id,
      userId: data.user_id,
      guildId: data.guild_id,
      fromTier: data.from_tier ?? null,
      toTier: data.to_tier ?? null,
      status: data.status,
      leaderApprovedBy: data.leader_approved_by ?? null,
      elderApprovedBy: data.elder_approved_by ?? null,
      decidedAt: data.decided_at ?? null,
      note: data.note ?? null,
      createdAt: data.created_at,
    },
  }
}

export async function withdrawAdvancementRequest(requestId: string): Promise<{ ok: boolean; error?: string }> {
  const v = await getViewer()
  if (!canUseCodex(v)) return { ok: false, error: 'Not available.' }
  if (dataSource() === 'mock' || v.kind === 'demo') {
    const i = demoAdvancements.findIndex(a => a.id === requestId && a.status === 'pending')
    if (i >= 0) demoAdvancements.splice(i, 1)
    return { ok: true }
  }
  const sb = createServerSupabase()!
  const { error } = await sb
    .from('guild_advancement_requests')
    .delete()
    .eq('id', requestId)
    .eq('user_id', v.userId)
    .eq('status', 'pending')
  return error ? { ok: false, error: error.message } : { ok: true }
}

// ------------------------------------------------------------ Leader / Admin Review Queue
export type GuildReviewQueueData = {
  isAdmin: boolean
  leaderGuildIds: string[]
  contributions: GuildContributionItem[]
  advancements: GuildAdvancementItem[]
  leaders: GuildLeaderItem[]
  source: 'supabase' | 'mock'
}

export async function getGuildReviewQueue(): Promise<GuildReviewQueueData | null> {
  const scope = await getReviewerScope()
  if (!scope.ok) return null

  if (dataSource() === 'mock') {
    return {
      isAdmin: true,
      leaderGuildIds: scope.leaderGuildIds,
      contributions: demoContributions.slice(),
      advancements: demoAdvancements.slice(),
      leaders: demoLeaders.slice(),
      source: 'mock',
    }
  }

  const sb = createServerSupabase()
  if (!sb) return null

  const [contribRes, advRes, leadersRes] = await Promise.all([
    sb.from('guild_contributions')
      .select('id, user_id, guild_id, tier_level, kind, title, description, link, status, reviewed_by, reviewed_at, reviewer_note, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    sb.from('guild_advancement_requests')
      .select('id, user_id, guild_id, from_tier, to_tier, status, leader_approved_by, elder_approved_by, decided_at, note, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    sb.from('guild_leaders').select('user_id, guild_id, role').order('guild_id'),
  ])

  const userIds = new Set<string>()
  for (const r of contribRes.data ?? []) userIds.add(r.user_id)
  for (const r of advRes.data ?? []) userIds.add(r.user_id)
  for (const r of leadersRes.data ?? []) userIds.add(r.user_id)

  const labels = new Map<string, string>()
  const svc = createServiceSupabase()
  if (svc && userIds.size) {
    const { data: profs } = await svc.from('profiles').select('user_id, display_name, email').in('user_id', Array.from(userIds))
    for (const p of profs ?? []) {
      labels.set(p.user_id, p.display_name || p.email || p.user_id.slice(0, 8))
    }
  }

  return {
    isAdmin: scope.isAdmin,
    leaderGuildIds: scope.leaderGuildIds,
    contributions: ((contribRes.data ?? []) as any[]).map(r => ({
      id: r.id,
      userId: r.user_id,
      memberLabel: labels.get(r.user_id) ?? r.user_id.slice(0, 8),
      guildId: r.guild_id,
      tierLevel: r.tier_level ?? null,
      kind: r.kind ?? null,
      title: r.title ?? null,
      description: r.description ?? null,
      link: r.link ?? null,
      status: r.status,
      reviewedBy: r.reviewed_by ?? null,
      reviewedAt: r.reviewed_at ?? null,
      reviewerNote: r.reviewer_note ?? null,
      createdAt: r.created_at,
    })),
    advancements: ((advRes.data ?? []) as any[]).map(r => ({
      id: r.id,
      userId: r.user_id,
      memberLabel: labels.get(r.user_id) ?? r.user_id.slice(0, 8),
      guildId: r.guild_id,
      fromTier: r.from_tier ?? null,
      toTier: r.to_tier ?? null,
      status: r.status,
      leaderApprovedBy: r.leader_approved_by ?? null,
      elderApprovedBy: r.elder_approved_by ?? null,
      decidedAt: r.decided_at ?? null,
      note: r.note ?? null,
      createdAt: r.created_at,
    })),
    leaders: ((leadersRes.data ?? []) as any[]).map(r => ({
      userId: r.user_id,
      memberLabel: labels.get(r.user_id) ?? r.user_id.slice(0, 8),
      guildId: r.guild_id,
      role: r.role,
    })),
    source: 'supabase',
  }
}

export async function reviewContribution(input: {
  id: string
  status: 'approved' | 'needs_changes'
  reviewerNote?: string | null
}): Promise<{ ok: boolean; error?: string }> {
  const scope = await getReviewerScope()
  if (!scope.ok || !scope.userId) return { ok: false, error: 'Not authorized to review guild contributions.' }

  if (dataSource() === 'mock') {
    const item = demoContributions.find(c => c.id === input.id)
    if (!item) return { ok: false, error: 'We couldn’t find that contribution. Please go back and try again.' }
    item.status = input.status
    item.reviewedBy = scope.userId
    item.reviewedAt = new Date().toISOString()
    item.reviewerNote = input.reviewerNote?.trim() || null
    return { ok: true }
  }

  const sb = createServerSupabase()!
  const { error } = await sb
    .from('guild_contributions')
    .update({
      status: input.status,
      reviewed_by: scope.userId,
      reviewed_at: new Date().toISOString(),
      reviewer_note: input.reviewerNote?.trim().slice(0, 2000) || null,
    })
    .eq('id', input.id)
  return error ? { ok: false, error: error.message } : { ok: true }
}

export async function reviewAdvancementRequest(input: {
  id: string
  decision: 'approved' | 'declined'
  note?: string | null
}): Promise<{ ok: boolean; error?: string }> {
  const scope = await getReviewerScope()
  if (!scope.ok || !scope.userId) return { ok: false, error: 'Not authorized to review guild advancement requests.' }

  if (dataSource() === 'mock') {
    const req = demoAdvancements.find(a => a.id === input.id)
    if (!req) return { ok: false, error: 'We couldn’t find that request. Please go back and try again.' }
    req.status = input.decision
    req.decidedAt = new Date().toISOString()
    if (input.note?.trim()) req.note = input.note.trim()
    if (input.decision === 'approved') {
      req.leaderApprovedBy = scope.userId
      if (scope.isAdmin) req.elderApprovedBy = scope.userId
      const targetRank = TIER_TO_RANK[(req.toTier ?? 1) as 0 | 1 | 2 | 3]
      const ms = mockStore().guilds
      const existing = ms.find(g => normalizeGuildId(g.guildId) === normalizeGuildId(req.guildId))
      if (existing) existing.rank = targetRank
      else ms.push({ guildId: req.guildId, rank: targetRank, joinedAt: new Date().toISOString() })
    }
    return { ok: true }
  }

  const sb = createServerSupabase()!
  const { data: req, error: fetchErr } = await sb
    .from('guild_advancement_requests')
    .select('id, user_id, guild_id, to_tier, status')
    .eq('id', input.id)
    .single()
  if (fetchErr || !req) return { ok: false, error: 'Advancement request not found or not in your guilds.' }

  const guildId = normalizeGuildId(req.guild_id)
  if (!scope.isAdmin && !scope.leaderGuildIds.includes(guildId)) {
    return { ok: false, error: 'You are not a designated leader for this guild.' }
  }
  const toTier = Number(req.to_tier ?? 1) as 0 | 1 | 2 | 3
  if (input.decision === 'approved' && toTier === 3 && !scope.isAdmin) {
    return { ok: false, error: 'Master advancement requires Elder Council or Gussy & Grymm (Admin) sign-off.' }
  }

  const patch: Record<string, unknown> = {
    status: input.decision,
    decided_at: new Date().toISOString(),
  }
  if (input.note?.trim()) patch.note = input.note.trim().slice(0, 2000)
  if (input.decision === 'approved') {
    patch.leader_approved_by = scope.userId
    if (scope.isAdmin) patch.elder_approved_by = scope.userId
  }

  const { error: updErr } = await sb.from('guild_advancement_requests').update(patch).eq('id', req.id)
  if (updErr) return { ok: false, error: updErr.message }

  if (input.decision === 'approved') {
    const newRank = TIER_TO_RANK[toTier]
    // Use authenticated client (which satisfies both guild_admin_all / guild_memberships_leader_promote & guard_guild_rank)
    const { data: updated, error: rankErr } = await sb
      .from('guild_memberships')
      .update({ rank: newRank })
      .eq('user_id', req.user_id)
      .eq('guild_id', guildId)
      .select('user_id')
    if (rankErr) return { ok: false, error: 'Request marked approved, but rank update failed: ' + rankErr.message }
    if (!updated?.length && scope.isAdmin) {
      // Member had not formally clicked Join yet; admin can upsert their membership safely
      await sb.from('guild_memberships').upsert({ user_id: req.user_id, guild_id: guildId, rank: newRank }, { onConflict: 'user_id,guild_id' })
    }
  }

  return { ok: true }
}

export async function adminPendingGuildReviewCount(): Promise<number> {
  if (dataSource() === 'mock') {
    return demoAdvancements.filter(a => a.status === 'pending').length + demoContributions.filter(c => c.status === 'submitted').length
  }
  const sb = createServerSupabase()
  if (!sb) return 0
  const [a, c] = await Promise.all([
    sb.from('guild_advancement_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    sb.from('guild_contributions').select('id', { count: 'exact', head: true }).eq('status', 'submitted'),
  ])
  return (a.count ?? 0) + (c.count ?? 0)
}
