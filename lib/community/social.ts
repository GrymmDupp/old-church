// Shared pure helpers & constants for the Purple Door social layer (client + server safe).

export const REACTION_EMOJIS = ['🕯️', '🌿', '✨', '💜', '🔥'] as const
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number]

export type ReactionTargetType = 'hearth_post' | 'guild_post' | 'showcase' | 'event' | 'altar_candle' | 'comment'
export type CommentTargetType = 'hearth_post' | 'guild_post' | 'showcase' | 'event' | 'altar_candle'
export type HearthSourceKind = 'manual' | 'divination' | 'foraging' | 'showcase' | 'altar'
export type FlagTargetType = 'hearth_post' | 'comment' | 'dm_message' | 'member' | 'teen_seekers_post'
export type FlagReasonCode = 'verbal_abuse' | 'harassment_threats' | 'spam_scam' | 'other_safety'
export type NotificationKind = 'reply' | 'reaction' | 'mention' | 'dm' | 'candle' | 'moderation'

export const FLAG_INTRO_COPY =
  'Let people be people — only report verbal abuse, bullying, harassment, threats, spam, or safety concerns.'

export const FLAG_REASONS: { code: FlagReasonCode; label: string }[] = [
  { code: 'verbal_abuse', label: 'Verbal abuse / bullying' },
  { code: 'harassment_threats', label: 'Harassment or threats' },
  { code: 'spam_scam', label: 'Spam / scam' },
  { code: 'other_safety', label: 'Other safety concern' },
]

export const AVATAR_SIGILS = [
  '🕯️', '🌙', '🌿', '✨', '🔮', '🍄', '🦉', '🕷️',
  '🌸', '🔥', '⭐', '💜', '🫖', '📜', '🪨', '🦋',
  '🜃', '🜁', '🜂', '🜄',
]

export const WHEEL_TAGS = [
  'Imbolc',
  'Ostara',
  'Beltane',
  'Litha',
  'Lughnasadh (Lammas)',
  'Mabon',
  'Samhain',
  'Yule',
  'New Moon',
  'Full Moon',
  'Waxing Moon',
  'Waning Moon',
  'Wortcunning Wednesday',
  'Soul Care Sunday',
  'Hearth & Home',
  'Garden',
  'Altar',
  'Kitchen Witchery',
]

export const CRAFT_NAME_RE = /^[a-zA-Z0-9._-]{3,30}$/
export const USDA_ZONE_RE = /^([3-9]|10)[ab]?$/i
export const MAX_HEARTH_PHOTO_BYTES = 10 * 1024 * 1024
export const HEARTH_PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif'

export type MemberProfile = {
  userId: string
  displayName: string | null
  craftName: string | null
  bio: string | null
  avatarSigil: string | null
  usdaZone: string | null
  allowDms: boolean
  isMuted: boolean
  createdAt: string
}

export type ReactionSummary = {
  counts: Record<string, number>
  mine: string[]
}

export type SocialComment = {
  id: string
  userId: string
  targetType: CommentTargetType
  targetId: string
  parentId: string | null
  body: string
  status: 'published' | 'hidden'
  createdAt: string
  author: MemberProfile | null
  reactions?: ReactionSummary
}

export type HearthPost = {
  id: string
  userId: string
  body: string
  guildSlug: string | null
  wheelTag: string | null
  imagePath: string | null
  imageUrl: string | null
  sourceKind: HearthSourceKind
  sourceMeta: Record<string, unknown> | null
  status: 'published' | 'hidden'
  createdAt: string
  updatedAt: string
  author: MemberProfile | null
  reactions: ReactionSummary
  commentCount: number
}

export type CommunityNotification = {
  id: string
  userId: string
  actorId: string | null
  kind: NotificationKind
  title: string
  body: string | null
  href: string | null
  readAt: string | null
  createdAt: string
  actor: MemberProfile | null
}

export type ModerationFlag = {
  id: string
  reporterId: string | null
  targetType: FlagTargetType
  targetId: string
  reasonCode: FlagReasonCode
  reason: string | null
  status: 'open' | 'resolved' | 'dismissed'
  adminNotes: string | null
  createdAt: string
  resolvedAt: string | null
  reporter: MemberProfile | null
  targetPreview?: string | null
  targetAuthorId?: string | null
  targetAuthor?: MemberProfile | null
  targetStatus?: string | null
}

export type DmThreadSummary = {
  id: string
  otherUserId: string
  otherProfile: MemberProfile | null
  lastMessage: { body: string; senderId: string; createdAt: string } | null
  unreadCount: number
  updatedAt: string
  blockedByMe: boolean
  blockedEitherWay: boolean
}

export type DmMessage = {
  id: string
  threadId: string
  senderId: string
  body: string
  readAt: string | null
  createdAt: string
}

export function cleanCraftName(raw: string | null | undefined): string {
  return (raw ?? '').trim().replace(/^@+/, '')
}

export function validateCraftName(raw: string): string | null {
  const clean = cleanCraftName(raw)
  if (!clean) return null
  if (!CRAFT_NAME_RE.test(clean)) {
    return 'Craft name must be 3–30 characters using letters, numbers, dots, underscores, or dashes.'
  }
  return null
}

export function memberLabel(p: Pick<MemberProfile, 'craftName' | 'displayName'> | null | undefined): string {
  if (!p) return 'Purple Door Member'
  if (p.displayName?.trim()) return p.displayName.trim()
  if (p.craftName?.trim()) return '@' + p.craftName.trim()
  return 'Purple Door Member'
}

export function memberHandle(p: Pick<MemberProfile, 'craftName'> | null | undefined): string | null {
  return p?.craftName?.trim() ? '@' + p.craftName.trim() : null
}

export function memberProfileHref(p: Pick<MemberProfile, 'craftName' | 'userId'> | null | undefined): string {
  if (!p) return '/community/members'
  return '/community/members/' + encodeURIComponent(p.craftName?.trim() || p.userId)
}

export function extractMentions(text: string): string[] {
  const out = new Set<string>()
  const re = /(?:^|[\s(])@([a-zA-Z0-9._-]{3,30})/g
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    out.add(m[1].toLowerCase())
  }
  return Array.from(out)
}

export function relativeTime(iso: string): string {
  const t = new Date(iso).getTime()
  if (!Number.isFinite(t)) return ''
  const diff = Math.max(0, Date.now() - t)
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return mins + 'm ago'
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return hrs + 'h ago'
  const days = Math.floor(hrs / 24)
  if (days < 7) return days + 'd ago'
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'America/Detroit',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

export function flagReasonLabel(code: string): string {
  return FLAG_REASONS.find(r => r.code === code)?.label ?? code
}
