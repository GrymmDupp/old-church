// Typed loader and helpers for the 16-Guild Lesson, Task & Badge Progression dataset.
// Source: data/community/guild-progression.json + data/community/guild-badge-motifs.json.
// Community-side only; read-only reference data.
// Guardrail: Ranks never lock any content in The Purple Door Compendium.
import progressionJson from '@/data/community/guild-progression.json'
import badgeMotifsJson from '@/data/community/guild-badge-motifs.json'

export type RankKey = 'seeker' | 'apprentice' | 'journeyman' | 'master'
export type BadgeTier = RankKey | 'milestone'
export type TaskSubmissionType = 'checkbox' | 'bos_entry' | 'photo_or_note' | 'guild_post' | 'peer_review'

export type ProgressionRankMeta = {
  rank_slug: RankKey
  rank_title: string
  tier_level: 0 | 1 | 2 | 3
  tier_color: string
  role_note: string
}

export type CompendiumTopicRef = {
  name: string
  entry_id: string
  entry_slug: string
  type: string
}

export type ProgressionLesson = {
  slug: string
  title: string
  estimated_minutes: number
  summary: string
  key_takeaways: string[]
  compendium_topics: CompendiumTopicRef[]
  existing_curriculum_lesson_slug: string | null
  is_safety_check: boolean
  sort_order: number
}

export type ProgressionTask = {
  slug: string
  title: string
  description: string
  submission_type: TaskSubmissionType
  required: boolean
  sort_order: number
}

export type ProgressionBadge = {
  slug: string
  name: string
  description: string
  earn_rule: string
  motif_hint: string
  tier_color: string
}

export type ProgressionRank = {
  rank_slug: RankKey
  rank_title: string
  tier_level: 0 | 1 | 2 | 3
  role_note: string
  requires_leader_signoff: boolean
  summary: string
  lessons: ProgressionLesson[]
  tasks: ProgressionTask[]
  badge: ProgressionBadge
}

export type ProgressionGuild = {
  slug: string
  guild_id: string
  compendium_guild_id: string
  asset_slug: string
  name: string
  tagline: string
  description: string
  element: string
  focus: string
  weekly_wheel: string | null
  special_notes: string | null
  assets: {
    banner: string
    banner_wide: string
    square: string
    door: string
    sigil_icon: string
    sigil_card: string
    labels_on_art: string[]
  }
  ranks: ProgressionRank[]
}

export type CrossGuildBadge = ProgressionBadge

export type GuildProgressionDataset = {
  schema_version: string
  title: string
  scope: string
  terminology: { database: string; personal_book: string }
  rank_ladder: ProgressionRankMeta[]
  advancement_rules: {
    seeker: string
    apprentice: string
    journeyman: string
    master: string
    cycle_commitment: string
    open_access: string
  }
  palette: {
    name: string
    seeker: string
    apprentice: string
    journeyman: string
    master: string
  }
  submission_types: TaskSubmissionType[]
  guilds: ProgressionGuild[]
  cross_guild_badges: CrossGuildBadge[]
}

const dataset = progressionJson as unknown as GuildProgressionDataset
const motifMap = badgeMotifsJson as Record<string, string>

export const GUILD_PROGRESSION = dataset
export const PROGRESSION_GUILDS = dataset.guilds
export const RANK_LADDER = dataset.rank_ladder
export const CROSS_GUILD_BADGES = dataset.cross_guild_badges
export const ADVANCEMENT_RULES = dataset.advancement_rules

export const TIER_COLORS: Record<BadgeTier, string> = {
  seeker: '#cbbdd0',
  apprentice: '#d4a496',
  journeyman: '#8f5b52',
  master: '#746b8e',
  milestone: '#d4a496',
}

export const TIER_LABELS: Record<BadgeTier, string> = {
  seeker: 'Seeker',
  apprentice: 'Apprentice',
  journeyman: 'Journeyman (Guild Leader)',
  master: 'Master',
  milestone: 'Cross-Guild Milestone',
}

export const SUBMISSION_TYPE_LABELS: Record<TaskSubmissionType, string> = {
  checkbox: 'Self-Check',
  bos_entry: 'Book of Shadows Entry',
  photo_or_note: 'Photo or Note',
  guild_post: 'Guild Post',
  peer_review: 'Peer / Leader Review',
}

export const RANK_ORDER: RankKey[] = ['seeker', 'apprentice', 'journeyman', 'master']

export const SAFETY_CHECK_GUILD_SLUGS = new Set([
  'guilds-herbalist-guild',
  'guilds-forager-guild',
])

const guildBySlug = new Map<string, ProgressionGuild>()
const taskLookup = new Map<string, { guild: ProgressionGuild; rank: ProgressionRank; task: ProgressionTask }>()
const badgeLookup = new Map<string, { badge: ProgressionBadge; guildSlug: string | null; guildName: string | null; tier: BadgeTier; requiresSignoff: boolean }>()

for (const g of dataset.guilds) {
  guildBySlug.set(g.slug, g)
  guildBySlug.set(g.compendium_guild_id, g)
  for (const r of g.ranks) {
    for (const t of r.tasks) {
      taskLookup.set(t.slug, { guild: g, rank: r, task: t })
    }
    badgeLookup.set(r.badge.slug, {
      badge: r.badge,
      guildSlug: g.slug,
      guildName: g.name,
      tier: r.rank_slug,
      requiresSignoff: r.requires_leader_signoff,
    })
  }
}

for (const cb of dataset.cross_guild_badges) {
  badgeLookup.set(cb.slug, {
    badge: cb,
    guildSlug: null,
    guildName: null,
    tier: 'milestone',
    requiresSignoff: false,
  })
}

export function normalizeProgressionSlug(slug: string): string {
  return slug.startsWith('guild--') ? slug.replace(/^guild--/, 'guilds-') : slug
}

export function getProgressionGuild(slug: string): ProgressionGuild | null {
  return guildBySlug.get(slug) ?? guildBySlug.get(normalizeProgressionSlug(slug)) ?? null
}

export function findProgressionTask(taskId: string) {
  return taskLookup.get(taskId) ?? null
}

export function findProgressionBadge(badgeId: string) {
  return badgeLookup.get(badgeId) ?? null
}

/** Resolves a dataset motif_hint path to an optimized public WebP URL with safe fallback. */
export function resolveBadgeMotifUrl(motifHint: string): string {
  return motifMap[motifHint] ?? '/community/guild-badges/skeleton-key.webp'
}

/** True when a task requires an explicit toxic-plant safety acknowledgment before completion. */
export function isSafetyCheckTask(guildSlug: string, rankKey: RankKey, taskSlug: string): boolean {
  const slug = normalizeProgressionSlug(guildSlug)
  if (!SAFETY_CHECK_GUILD_SLUGS.has(slug) || rankKey !== 'apprentice') return false
  return /safety|toxic|look-?alike/i.test(taskSlug)
}

/** Returns all 64 guild rank badges plus the 6 cross-guild milestone badges as a flat list. */
export type FlatBadgeDef = {
  slug: string
  name: string
  description: string
  earnRule: string
  motifUrl: string
  tierColor: string
  tier: BadgeTier
  guildSlug: string | null
  guildName: string | null
  requiresSignoff: boolean
  isElderCouncilNote: boolean
}

export function listAllBadgeDefs(): FlatBadgeDef[] {
  const out: FlatBadgeDef[] = []
  for (const g of dataset.guilds) {
    for (const r of g.ranks) {
      out.push({
        slug: r.badge.slug,
        name: r.badge.name,
        description: r.badge.description,
        earnRule: r.badge.earn_rule,
        motifUrl: resolveBadgeMotifUrl(r.badge.motif_hint),
        tierColor: r.badge.tier_color || TIER_COLORS[r.rank_slug],
        tier: r.rank_slug,
        guildSlug: g.slug,
        guildName: g.name,
        requiresSignoff: r.requires_leader_signoff,
        isElderCouncilNote: g.slug === 'guilds-elder-guild' && r.rank_slug === 'master',
      })
    }
  }
  for (const b of dataset.cross_guild_badges) {
    out.push({
      slug: b.slug,
      name: b.name,
      description: b.description,
      earnRule: b.earn_rule,
      motifUrl: resolveBadgeMotifUrl(b.motif_hint),
      tierColor: b.tier_color || TIER_COLORS.milestone,
      tier: 'milestone',
      guildSlug: null,
      guildName: null,
      requiresSignoff: false,
      isElderCouncilNote: false,
    })
  }
  return out
}

export const PROGRESSION_COUNTS = {
  guilds: dataset.guilds.length,
  ranksPerGuild: dataset.rank_ladder.length,
  lessons: dataset.guilds.reduce((s, g) => s + g.ranks.reduce((rs, r) => rs + r.lessons.length, 0), 0),
  tasks: dataset.guilds.reduce((s, g) => s + g.ranks.reduce((rs, r) => rs + r.tasks.length, 0), 0),
  rankBadges: dataset.guilds.reduce((s, g) => s + g.ranks.filter(r => Boolean(r.badge)).length, 0),
  crossGuildBadges: dataset.cross_guild_badges.length,
  totalBadges: dataset.guilds.reduce((s, g) => s + g.ranks.filter(r => Boolean(r.badge)).length, 0) + dataset.cross_guild_badges.length,
}
