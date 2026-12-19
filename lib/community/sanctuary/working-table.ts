// Client-safe types, formats, zones, guild list, and live safety badge helpers for
// The Sanctuary Working Table, Craft a Working, and Projects & Research Storage.
// User-facing copy always uses "Compendium" / "The Purple Door Compendium" (never "Codex").

import type { StorageStyle } from './archetypes'

export type WorkingFormat =
  | 'candle_working'
  | 'spell_jar_charm'
  | 'herbal_tea_bath'
  | 'altar_ritual'
  | 'sigil_affirmation'
  | 'divination_spread'
  | 'freeform'

export type WorkingTableStatus = 'draft' | 'saved' | 'completed' | 'archived'

export type WorkingZoneId =
  | 'herbs'
  | 'crystals'
  | 'candles'
  | 'deities'
  | 'divination'
  | 'timing'
  | 'words'
  | 'tools'
  | 'guides'

export interface WorkingFormatMeta {
  id: WorkingFormat
  name: string
  icon: string
  emphasis: string
  safetyNote: string
  starterSteps: string[]
}

export const WORKING_FORMATS: WorkingFormatMeta[] = [
  {
    id: 'candle_working',
    name: 'Candle Working',
    icon: '🕯',
    emphasis: 'Candle color swatches, dressing herbs & oils, timing, and focused intention.',
    safetyNote: 'Candle & fire safety: never leave a lit candle unattended, clear flammable materials, and keep away from pets and children.',
    starterSteps: [
      'Cleanse your space and choose a heat-safe candle holder.',
      'Set your intention and dress or carve the candle if desired (keep dried herbs minimal near the wick).',
      'Light the candle, speak your words or sit quietly, and snuff safely when finished.',
    ],
  },
  {
    id: 'spell_jar_charm',
    name: 'Spell Jar / Charm',
    icon: '🫙',
    emphasis: 'Layered herbs, crystals, small charms, written intention, and wax seal color.',
    safetyNote: 'Keep sealed jars, small stones, and dried herbs out of reach of children and pets.',
    starterSteps: [
      'Cleanse the jar or charm pouch with smoke, sound, or moonlight.',
      'Layer each chosen correspondence while naming its role in your working.',
      'Seal the jar or tie the charm and place it where it belongs.',
    ],
  },
  {
    id: 'herbal_tea_bath',
    name: 'Herbal Tea / Bath',
    icon: '🍵',
    emphasis: 'Herbs, bath salts, infusions, and moon or seasonal timing.',
    safetyNote: 'Herbal tea / bath caution: never drink a tea or use a bath without verifying every plant is safe for internal or skin use, and check allergies, pregnancy, medication, and pet safety.',
    starterSteps: [
      'Verify every plant is non-toxic and safe for your intended use (tea vs. bath vs. steam).',
      'Prepare the infusion or bath blend mindfully while holding your intention.',
      'Sip slowly or soak quietly, then ground yourself with water.',
    ],
  },
  {
    id: 'altar_ritual',
    name: 'Altar Ritual',
    icon: '✦',
    emphasis: 'Altar layout, deities or allies, tools, offerings, candles, and ritual steps.',
    safetyNote: 'Practice fire safety with candles/incense and honor cultural-care notices on any deity or tradition entry.',
    starterSteps: [
      'Prepare your altar cloth, tools, and offerings.',
      'Open sacred space in your own way and welcome any allies or guardians.',
      'Carry out the heart of the working, give thanks, and close the space.',
    ],
  },
  {
    id: 'sigil_affirmation',
    name: 'Sigil / Affirmation',
    icon: '❖',
    emphasis: 'Written statement, spoken affirmation or mantra, colors, and sigil design.',
    safetyNote: 'Respect cultural-care notices when working with tradition-specific symbols.',
    starterSteps: [
      'Write your intention clearly in present, grounded language.',
      'Distill the statement into a sigil, mantra, or spoken affirmation.',
      'Charge or reflect on it and note where you will keep or release it.',
    ],
  },
  {
    id: 'divination_spread',
    name: 'Divination Spread',
    icon: '☽',
    emphasis: 'Spread positions, tarot/oracle/rune/ogham tools, question, and interpretation notes.',
    safetyNote: 'Honor cultural-care notices on flagged divination traditions.',
    starterSteps: [
      'Center yourself and write down the core question for this reading.',
      'Choose your spread positions and draw your cards, runes, or omens.',
      'Record your initial impressions and revisit later for reflection.',
    ],
  },
  {
    id: 'freeform',
    name: 'Freeform',
    icon: '✧',
    emphasis: 'Open working surface — all correspondence zones available, none required.',
    safetyNote: 'Review any live safety badges shown for plants, crystals, candles, or cultural care.',
    starterSteps: [],
  },
]

export function getWorkingFormatMeta(id: WorkingFormat): WorkingFormatMeta {
  return WORKING_FORMATS.find(f => f.id === id) ?? WORKING_FORMATS[WORKING_FORMATS.length - 1]
}

export interface WorkingZoneMeta {
  id: WorkingZoneId
  label: string
  icon: string
  indexCategories: string[]
}

export const WORKING_ZONES: WorkingZoneMeta[] = [
  { id: 'herbs', label: 'Herbs & Plants', icon: '🌿', indexCategories: ['plants', 'forager'] },
  { id: 'crystals', label: 'Crystals & Minerals', icon: '💎', indexCategories: ['crystals'] },
  { id: 'candles', label: 'Candle & Color', icon: '🕯', indexCategories: ['colors'] },
  { id: 'deities', label: 'Deities & Allies', icon: '🦉', indexCategories: ['deities', 'animals'] },
  { id: 'divination', label: 'Divination', icon: '🔮', indexCategories: ['divination', 'oracle'] },
  { id: 'timing', label: 'Timing: Moon, Season & Sky', icon: '🌙', indexCategories: ['moons', 'sabbats', 'tree_calendar', 'zodiac', 'astrology'] },
  { id: 'words', label: 'Words & Feelings', icon: '📜', indexCategories: ['mantras', 'emotions'] },
  { id: 'tools', label: 'Tools & Craft', icon: '🗝', indexCategories: ['tools', 'artisan', 'musicians'] },
  { id: 'guides', label: 'Guild Guides & Notes', icon: '📖', indexCategories: ['eco', 'ancestor', 'healer', 'warrior', 'witchling', 'elder', 'terms'] },
]

export interface WorkingTableItem {
  id: string
  zone: WorkingZoneId
  kind: 'compendium' | 'custom'
  keeperId?: string
  name: string
  category?: string
  evidence?: string
  note?: string
  colorHex?: string
  toxic?: boolean
  warning?: string
  culturalCareNotice?: string | null
  href?: string
}

export interface WorkingTableStep {
  id: string
  text: string
  done: boolean
}

export interface WorkingTableLayout {
  v: 1
  zones_hidden: WorkingZoneId[]
  items: WorkingTableItem[]
}

export interface WorkingTableRecord {
  id: string
  projectId: string | null
  title: string
  intentionKey: string | null
  customIntention: string | null
  workingFormat: WorkingFormat
  status: WorkingTableStatus
  layout: WorkingTableLayout
  notes: string
  steps: WorkingTableStep[]
  spokenWords: string | null
  spokenWordsUploadId: string | null
  timingNote: string | null
  plannedFor: string | null
  isTemplate: boolean
  templateSourceId: string | null
  performedAt: string | null
  reflectionNotes: string | null
  archivedEntryId: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export type SanctuaryProjectKind = 'folder' | 'project' | 'research' | 'wip'
export type SanctuaryProjectStatus = 'idea' | 'in_progress' | 'ready' | 'completed'

export interface ChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface SanctuaryProjectRecord {
  id: string
  parentId: string | null
  kind: SanctuaryProjectKind
  title: string
  status: SanctuaryProjectStatus
  guildId: string | null
  notes: string
  checklist: ChecklistItem[]
  bosEntryId: string | null
  archived: boolean
  sortOrder: number
  createdAt: string
  updatedAt: string
  itemCount?: number
}

export type ProjectItemKind =
  | 'working_table'
  | 'codex'
  | 'dossier'
  | 'upload'
  | 'bos_entry'
  | 'note'
  | 'link'

export interface SanctuaryProjectItemRecord {
  id: string
  projectId: string
  itemKind: ProjectItemKind
  workingTableId: string | null
  keeperId: string | null
  dossierId: string | null
  uploadId: string | null
  bosEntryId: string | null
  label: string | null
  url: string | null
  body: string | null
  sortOrder: number
  createdAt: string
}

export type ProjectShareTier = 'guild_submission' | 'community_showcase' | 'ezine_pitch'

export interface SanctuaryProjectShareRecord {
  id: string
  projectId: string | null
  tier: ProjectShareTier
  guildId: string | null
  snapshot: Record<string, unknown>
  contributionId: string | null
  ezineSubmissionId: string | null
  createdAt: string
  revokedAt: string | null
}

export const PROJECT_KIND_META: Record<SanctuaryProjectKind, { label: string; icon: string }> = {
  project: { label: 'Project', icon: '✦' },
  research: { label: 'Research', icon: '📚' },
  wip: { label: 'Work in Progress', icon: '🕯' },
  folder: { label: 'Folder', icon: '🗂' },
}

export const PROJECT_STATUS_META: Record<SanctuaryProjectStatus, { label: string; mark: string }> = {
  idea: { label: 'Idea', mark: '✎' },
  in_progress: { label: 'In Progress', mark: '🎗' },
  ready: { label: 'Ready', mark: '●' },
  completed: { label: 'Completed', mark: '❖' },
}

export const STORAGE_STYLE_DETAILS: Record<
  StorageStyle,
  { id: StorageStyle; label: string; icon: string; tagline: string; unitName: string }
> = {
  cluttered_desk: {
    id: 'cluttered_desk',
    label: 'Cluttered Desk',
    icon: '📜',
    tagline: 'Warm pinned parchment cards, open notebooks, and ribbons across your table.',
    unitName: 'Stack',
  },
  filing_cabinet: {
    id: 'filing_cabinet',
    label: 'Filing Cabinet',
    icon: '🗄',
    tagline: 'Structured vintage wooden drawers with brass pulls and clean index tabs.',
    unitName: 'Drawer',
  },
  apothecary_cubbies: {
    id: 'apothecary_cubbies',
    label: 'Apothecary Cubbies',
    icon: '🧪',
    tagline: 'Labeled wooden pigeonholes grouped neatly by category and guild.',
    unitName: 'Cubby',
  },
  folio_chest: {
    id: 'folio_chest',
    label: 'Folio Chest',
    icon: '📕',
    tagline: 'Ribbon-tied archival folios and leather-spined dossiers in a cedar chest.',
    unitName: 'Folio',
  },
}

export const KEEPER_GUILDS: { id: string; name: string }[] = [
  { id: 'guild--alchemist-guild', name: 'Alchemist Guild' },
  { id: 'guild--ancestor-guild', name: 'Ancestor Guild' },
  { id: 'guild--animal-guild', name: 'Animal Guild' },
  { id: 'guild--artisan-guild', name: 'Artisan Guild' },
  { id: 'guild--astrology-guild', name: 'Astrology Guild' },
  { id: 'guild--divination-guild', name: 'Divination Guild' },
  { id: 'guild--eco-guild', name: 'Eco Guild' },
  { id: 'guild--elder-guild', name: 'Elder Guild' },
  { id: 'guild--forager-guild', name: 'Forager Guild' },
  { id: 'guild--healer-guild', name: 'Healers Guild' },
  { id: 'guild--herbalist-guild', name: 'Herbalist Guild' },
  { id: 'guild--lore-guild', name: 'Lore Guild' },
  { id: 'guild--musician-guild', name: 'Musicians Guild' },
  { id: 'guild--oracle-guild', name: 'Oracle Guild' },
  { id: 'guild--warrior-guild', name: 'Warrior Guild' },
  { id: 'guild--witchling-guild', name: 'Witchling Guild' },
]

export function guildNameFor(keeperGuildId: string | null | undefined): string | null {
  if (!keeperGuildId) return null
  return KEEPER_GUILDS.find(g => g.id === keeperGuildId)?.name ?? null
}

export interface LiveSafetyBadge {
  id: string
  severity: 'danger' | 'warn' | 'info'
  label: string
  detail: string
  href?: string
  itemId?: string
}

export const CRYSTAL_SAFETY_HREF =
  '/community/resources/healer/healer--crystal-safety-water-safe-sun-safe-and-toxic-minerals'

/** Compute live safety badges from current items & format (never stored as truth). */
export function computeWorkingSafetyBadges(
  format: WorkingFormat,
  items: WorkingTableItem[],
  intentionKey: string | null
): LiveSafetyBadge[] {
  const badges: LiveSafetyBadge[] = []

  const toxicItems = items.filter(i => i.toxic)
  for (const item of toxicItems) {
    badges.push({
      id: 'toxic-' + item.id,
      severity: 'danger',
      label: `Toxic · do not ingest: ${item.name}`,
      detail:
        format === 'herbal_tea_bath'
          ? `Do not use ${item.name} in teas or baths. ${item.warning || 'Marked toxic in The Purple Door Compendium.'}`
          : item.warning || 'Marked toxic · do not ingest in The Purple Door Compendium.',
      itemId: item.id,
      href: item.href,
    })
  }

  const hasHerb = items.some(i => i.zone === 'herbs')
  if (format === 'herbal_tea_bath') {
    badges.push({
      id: 'herbal-tea-bath-caution',
      severity: 'warn',
      label: 'Herbal tea / bath caution',
      detail: hasHerb
        ? 'Never drink a tea or use a bath without verifying every plant is safe for that use (including allergies, pregnancy, medications, and pets).'
        : 'Herbal Tea / Bath format: verify every herb you add is safe for internal or skin use.',
    })
  }

  const culturalItems = items.filter(i => i.culturalCareNotice)
  for (const item of culturalItems) {
    badges.push({
      id: 'cultural-' + item.id,
      severity: 'info',
      label: `Cultural care: ${item.name}`,
      detail: item.culturalCareNotice || 'Learned, not taken — honor living traditions with care.',
      itemId: item.id,
      href: item.href,
    })
  }

  const crystalItems = items.filter(i => i.zone === 'crystals')
  if (crystalItems.length > 0) {
    badges.push({
      id: 'crystal-safety',
      severity: format === 'herbal_tea_bath' ? 'warn' : 'info',
      label: `Check crystal safety (${crystalItems.length})`,
      detail:
        format === 'herbal_tea_bath'
          ? 'Some crystals are water-sensitive or toxic in water. Never place unverified crystals directly in tea or bath water.'
          : 'Check water-safe, sun-safe, and toxic mineral guidance in the Compendium.',
      href: CRYSTAL_SAFETY_HREF,
    })
  }

  if (format === 'candle_working' || format === 'altar_ritual' || items.some(i => i.zone === 'candles')) {
    badges.push({
      id: 'candle-fire-safety',
      severity: 'warn',
      label: 'Candle & fire safety',
      detail: 'Never leave a lit candle unattended. Use a heat-safe holder, clear dry herbs or fabrics, and keep away from children and pets.',
    })
  }

  const hasHealerGuide = items.some(i => i.category === 'healer')
  if (hasHealerGuide || intentionKey === 'healing') {
    badges.push({
      id: 'healer-non-medical',
      severity: 'info',
      label: 'Spiritual support, not medical care',
      detail: 'Healing workings and herbal folklore in The Purple Door Compendium are for spiritual reflection and are never a substitute for licensed medical care.',
    })
  }

  return badges
}

const VALID_FORMATS = new Set<string>(WORKING_FORMATS.map(f => f.id))
const VALID_ZONES = new Set<string>(WORKING_ZONES.map(z => z.id))
const VALID_WT_STATUS = new Set<string>(['draft', 'saved', 'completed', 'archived'])
const VALID_PROJ_KINDS = new Set<string>(['folder', 'project', 'research', 'wip'])
const VALID_PROJ_STATUS = new Set<string>(['idea', 'in_progress', 'ready', 'completed'])
const VALID_GUILD_IDS = new Set<string>(KEEPER_GUILDS.map(g => g.id))

export function isValidWorkingFormat(v: unknown): v is WorkingFormat {
  return typeof v === 'string' && VALID_FORMATS.has(v)
}

export function isValidWorkingStatus(v: unknown): v is WorkingTableStatus {
  return typeof v === 'string' && VALID_WT_STATUS.has(v)
}

export function isValidProjectKind(v: unknown): v is SanctuaryProjectKind {
  return typeof v === 'string' && VALID_PROJ_KINDS.has(v)
}

export function isValidProjectStatus(v: unknown): v is SanctuaryProjectStatus {
  return typeof v === 'string' && VALID_PROJ_STATUS.has(v)
}

export function isValidKeeperGuildId(v: unknown): v is string {
  return typeof v === 'string' && VALID_GUILD_IDS.has(v)
}

export function sanitizeWorkingLayout(raw: unknown): WorkingTableLayout {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const zonesHidden = Array.isArray(obj.zones_hidden)
    ? obj.zones_hidden.filter((z): z is WorkingZoneId => typeof z === 'string' && VALID_ZONES.has(z))
    : []
  const items: WorkingTableItem[] = []
  if (Array.isArray(obj.items)) {
    for (const r of obj.items.slice(0, 120)) {
      if (!r || typeof r !== 'object') continue
      const it = r as Record<string, unknown>
      const id = typeof it.id === 'string' && it.id.trim() ? it.id.trim().slice(0, 64) : ''
      const name = typeof it.name === 'string' && it.name.trim() ? it.name.trim().slice(0, 140) : ''
      const zone = typeof it.zone === 'string' && VALID_ZONES.has(it.zone) ? (it.zone as WorkingZoneId) : 'tools'
      if (!id || !name) continue
      items.push({
        id,
        zone,
        kind: it.kind === 'custom' ? 'custom' : 'compendium',
        keeperId: typeof it.keeperId === 'string' ? it.keeperId.slice(0, 160) : undefined,
        name,
        category: typeof it.category === 'string' ? it.category.slice(0, 60) : undefined,
        evidence: typeof it.evidence === 'string' ? it.evidence.slice(0, 200) : undefined,
        note: typeof it.note === 'string' ? it.note.slice(0, 500) : undefined,
        colorHex: typeof it.colorHex === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(it.colorHex) ? it.colorHex : undefined,
        toxic: Boolean(it.toxic),
        warning: typeof it.warning === 'string' ? it.warning.slice(0, 400) : undefined,
        culturalCareNotice: typeof it.culturalCareNotice === 'string' ? it.culturalCareNotice.slice(0, 400) : null,
        href: typeof it.href === 'string' && it.href.startsWith('/') ? it.href.slice(0, 300) : undefined,
      })
    }
  }
  return { v: 1, zones_hidden: zonesHidden, items }
}

export function sanitizeSteps(raw: unknown): WorkingTableStep[] {
  if (!Array.isArray(raw)) return []
  const out: WorkingTableStep[] = []
  for (const r of raw.slice(0, 80)) {
    if (!r || typeof r !== 'object') continue
    const s = r as Record<string, unknown>
    const id = typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 64) : `step-${out.length + 1}`
    const text = typeof s.text === 'string' ? s.text.trim().slice(0, 400) : ''
    if (!text) continue
    out.push({ id, text, done: Boolean(s.done) })
  }
  return out
}

export function sanitizeChecklist(raw: unknown): ChecklistItem[] {
  if (!Array.isArray(raw)) return []
  const out: ChecklistItem[] = []
  for (const r of raw.slice(0, 100)) {
    if (!r || typeof r !== 'object') continue
    const c = r as Record<string, unknown>
    const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim().slice(0, 64) : `chk-${out.length + 1}`
    const text = typeof c.text === 'string' ? c.text.trim().slice(0, 300) : ''
    if (!text) continue
    out.push({ id, text, done: Boolean(c.done) })
  }
  return out
}
