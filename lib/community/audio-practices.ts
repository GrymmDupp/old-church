// Human-Recorded Audio Practices Library types & helpers (client + server safe).

export type AudioPracticeKind =
  | 'meditation'
  | 'chant'
  | 'breath'
  | 'spoken_sabbat'
  | 'story'
  | 'blessing'
  | 'music'

export type NarratorRole = 'gussy_grymm' | 'guild_member' | 'ezine_contributor' | 'guest'

export type SabbatKey =
  | 'samhain'
  | 'yule'
  | 'imbolc'
  | 'ostara'
  | 'beltane'
  | 'litha'
  | 'lammas'
  | 'mabon'

export interface AudioPracticeItem {
  id: string
  slug: string
  title: string
  kind: AudioPracticeKind
  narratorName: string
  narratorRole: NarratorRole | null
  recordedByHuman: boolean
  voicePrimary: boolean
  guildId: string | null
  sabbat: SabbatKey | null
  description: string | null
  transcript: string | null
  culturalCareNotice: string | null
  musicCredit: string | null
  storagePath: string
  durationSec: number | null
  tags: string[]
  published: boolean
  publishedAt: string | null
  createdAt: string
  // Merged member progress (optional)
  progressSec?: number
  completed?: boolean
  // Admin-only field (never populated for non-admins)
  consentNote?: string | null
}

export const AUDIO_KIND_LABELS: Record<AudioPracticeKind, string> = {
  meditation: 'Guided Meditation',
  chant: 'Chant & Vocal',
  breath: 'Grounding & Breath',
  spoken_sabbat: 'Spoken Sabbat Piece',
  story: 'Lore & Story',
  blessing: 'Blessing & Soul Care',
  music: 'Acoustic / Drum',
}

export const NARRATOR_ROLE_LABELS: Record<NarratorRole, string> = {
  gussy_grymm: 'Gussy & Grymm',
  guild_member: 'Guild Member',
  ezine_contributor: 'eZine Contributor',
  guest: 'Community Guest',
}

export const SABBAT_LABELS: Record<SabbatKey, string> = {
  samhain: 'Samhain',
  yule: 'Yule',
  imbolc: 'Imbolc',
  ostara: 'Ostara',
  beltane: 'Beltane',
  litha: 'Litha',
  lammas: 'Lughnasadh (Lammas)',
  mabon: 'Mabon',
}

export function formatDuration(sec: number | null | undefined): string {
  if (!sec || sec <= 0) return '—'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}
