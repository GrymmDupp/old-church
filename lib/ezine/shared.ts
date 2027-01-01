// Purple Door eZine contributor dashboard: shared constants and pure helpers.
// Safe for client and server (no imports). Community side only.

export const EZINE_BUCKET = 'ezine-submissions'
export const EZINE_MAX_FILE_BYTES = 25 * 1024 * 1024

export const EZINE_GUILDS = [
  'Alchemist', 'Ancestor', 'Animal', 'Artisan', 'Astrology', 'Divination', 'Eco', 'Elder',
  'Forager', 'Healers', 'Herbalist', 'Lore', 'Music', 'Oracle', 'Warrior', 'Witchling',
  'Special Features',
] as const
export type EzineGuild = (typeof EZINE_GUILDS)[number]

/** Guild sigil art in public/community/guilds (Special Features has none). */
export function guildSigil(guild: string): string | null {
  const map: Record<string, string> = { Healers: 'healer', Music: 'musician' }
  if (guild === 'Special Features') return null
  const slug = map[guild] ?? guild.toLowerCase()
  return '/community/guilds/guilds-' + slug + '-guild.webp'
}

export const EZINE_STAGES = ['draft', 'submitted', 'in_review', 'final_approved', 'published', 'held_future', 'archived'] as const
export type EzineStage = (typeof EZINE_STAGES)[number]

/** Drive folder names contributors and editors already know. */
export const STAGE_LABEL: Record<EzineStage, string> = {
  draft: 'Draft',
  submitted: '01_Submissions & Pitches',
  in_review: '02_In Review & Editing',
  final_approved: '03_Final Approved Content',
  published: 'Published',
  held_future: 'Held for Future Issue',
  archived: '04_Archive',
}
/** Short pill text for contributors. */
export const STAGE_PILL: Record<EzineStage, string> = {
  draft: 'Draft',
  submitted: 'Submitted / Pitch',
  in_review: 'In Review & Editing',
  final_approved: 'Final Approved',
  published: 'Published',
  held_future: 'Held for Future Issue',
  archived: 'Archived',
}
export const EDITOR_STAGES: EzineStage[] = ['submitted', 'in_review', 'final_approved', 'published', 'held_future', 'archived']

export const PIECE_TYPES = ['pitch', 'article', 'artwork', 'photo', 'puzzle', 'other'] as const
export type PieceType = (typeof PIECE_TYPES)[number]
export const PIECE_TYPE_LABEL: Record<PieceType, string> = {
  pitch: 'Pitch / Idea',
  article: 'Article draft',
  artwork: 'Artwork / Illustration',
  photo: 'Photo',
  puzzle: 'Puzzle / Key',
  other: 'Other',
}

export const ARTICLE_TYPES = ['quick_tip', 'department', 'feature', 'long_form'] as const
export type ArticleType = (typeof ARTICLE_TYPES)[number]
export const WORD_TIERS: Record<ArticleType, { label: string; min: number; max: number | null; range: string }> = {
  quick_tip: { label: 'Quick Tips / News Briefs', min: 300, max: 600, range: '300–600' },
  department: { label: 'Department Articles (columns, short reviews, basic how-tos)', min: 700, max: 1100, range: '700–1,100' },
  feature: { label: 'Standard Feature Articles', min: 1200, max: 1800, range: '1,200–1,800' },
  long_form: { label: 'Long-Form Features', min: 2000, max: null, range: '2,000–3,500+' },
}

export const FILE_KINDS = ['manuscript', 'image', 'other', 'layout_pdf', 'editor_revision'] as const
export type FileKind = (typeof FILE_KINDS)[number]

export const ALLOWED_EXTENSIONS = ['docx', 'doc', 'rtf', 'pdf', 'txt', 'png', 'jpg', 'jpeg', 'jfif', 'heic', 'heif', 'webp', 'zip']
export const ALLOWED_MIME = [
  'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/rtf', 'text/rtf', 'text/plain', 'application/zip', 'application/x-zip-compressed',
  'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
]
export const ACCEPT_ATTR = ALLOWED_EXTENSIONS.map(e => '.' + e).join(',')

export const isStage = (v: unknown): v is EzineStage => typeof v === 'string' && (EZINE_STAGES as readonly string[]).includes(v)
export const isGuild = (v: unknown): v is EzineGuild => typeof v === 'string' && (EZINE_GUILDS as readonly string[]).includes(v)
export const isPieceType = (v: unknown): v is PieceType => typeof v === 'string' && (PIECE_TYPES as readonly string[]).includes(v)
export const isArticleType = (v: unknown): v is ArticleType => typeof v === 'string' && (ARTICLE_TYPES as readonly string[]).includes(v)

export function countWords(text: string | null | undefined): number {
  const t = (text ?? '').trim()
  return t ? t.split(/\s+/).length : 0
}

export function tierStatus(words: number, type: ArticleType | null): { tone: 'muted' | 'ok' | 'warn'; text: string } {
  if (!type) return { tone: 'muted', text: words + ' words' }
  const t = WORD_TIERS[type]
  if (words === 0) return { tone: 'muted', text: 'Target ' + t.range + ' words' }
  if (words < t.min) return { tone: 'warn', text: words + ' words · below the ' + t.range + ' guide' }
  if (t.max !== null && words > t.max) return { tone: 'warn', text: words + ' words · above the ' + t.range + ' guide' }
  if (t.max === null && words > 3500) return { tone: 'warn', text: words + ' words · long even for ' + t.range }
  return { tone: 'ok', text: words + ' words · within ' + t.range }
}

/** Mirrors public.ezine_name_part(): initcap, then letters/digits only. */
export function namePart(p: string | null | undefined): string {
  const capped = (p ?? '').toLowerCase().replace(/(^|[^a-z0-9])([a-z])/g, (_m, pre: string, ch: string) => pre + ch.toUpperCase())
  return capped.replace(/[^A-Za-z0-9]/g, '')
}

export function detroitDate(d: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Detroit', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d)
  const get = (t: string) => parts.find(p => p.type === t)?.value ?? ''
  return get('year') + '-' + get('month') + '-' + get('day')
}

/** Drive convention: YYYY-MM-DD_RealName[PenName]_TitleOfPiece (same as public.ezine_drive_name). */
export function driveName(date: string, name: string | null | undefined, pen: string | null | undefined, title: string | null | undefined): string {
  const n = namePart(name) || 'Contributor'
  const p = namePart(pen)
  const t = (namePart(title) || 'Untitled').slice(0, 60)
  return date + '_' + n + (p && p !== n ? p : '') + '_' + t
}

export function fileExtension(filename: string): string {
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(filename)
  return m ? m[1].toLowerCase() : ''
}

export function safeSegment(s: string): string {
  return s.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) || 'file'
}
