// Live rotating Wortcunning Wednesday cross-guild spotlight.
// Deterministic weekly rotation over the 30 Wortcunning Wednesday plates, anchored to the
// America/Detroit calendar and to Wednesday (a new wort rotates in every Wednesday at
// Detroit midnight and stays featured through the following Tuesday). No card dates.
import { CANVA_WORT_CARDS, CANVA_PLANT_PLATES } from '@/lib/community/canva-assets'
import { PD_ENTRIES } from '@/lib/community/purple-door'

export const WORTCUNNING_TZ = 'America/Detroit'

export type WortGuildSlug =
  | 'guilds-herbalist-guild'
  | 'guilds-forager-guild'
  | 'guilds-healer-guild'
  | 'guilds-eco-guild'
  | 'guilds-artisan-guild'
  | 'guilds-alchemist-guild'
  | 'guilds-divination-guild'

export const WORT_GUILD_NAMES: Record<WortGuildSlug, string> = {
  'guilds-herbalist-guild': 'Herbalist Guild',
  'guilds-forager-guild': 'Forager Guild',
  'guilds-healer-guild': 'Healer Guild',
  'guilds-eco-guild': 'Eco Guild',
  'guilds-artisan-guild': 'Artisan Guild',
  'guilds-alchemist-guild': 'Alchemist Guild',
  'guilds-divination-guild': 'Divination Guild',
}

const HERBALIST: WortGuildSlug = 'guilds-herbalist-guild'
const FORAGER: WortGuildSlug = 'guilds-forager-guild'
const HEALER: WortGuildSlug = 'guilds-healer-guild'
const ECO: WortGuildSlug = 'guilds-eco-guild'
const ARTISAN: WortGuildSlug = 'guilds-artisan-guild'
const ALCHEMIST: WortGuildSlug = 'guilds-alchemist-guild'
const DIVINATION: WortGuildSlug = 'guilds-divination-guild'

/** General worts are shared by the five plant-and-craft guilds. */
const GENERAL: WortGuildSlug[] = [HERBALIST, FORAGER, HEALER, ECO, ARTISAN]

type WortMeta = {
  guilds?: WortGuildSlug[]
  /** Compendium plant entry id, when the wort's Compendium name differs from the plate name. */
  compendiumId?: string
  summary?: string
  safety?: string
}

const META: Record<string, WortMeta> = {
  oregano: { guilds: [HERBALIST, ARTISAN, HEALER, FORAGER] },
  'bay-leaf': { guilds: [HERBALIST, ARTISAN, DIVINATION, ALCHEMIST], compendiumId: 'plants-bay-laurel' },
  horehound: { guilds: [HERBALIST, HEALER, ARTISAN, DIVINATION] },
  garlic: { guilds: [HERBALIST, ARTISAN, HEALER, ALCHEMIST] },
  echinacea: { guilds: [HERBALIST, HEALER, ECO, FORAGER, DIVINATION] },
  calendula: { guilds: [HERBALIST, HEALER, ARTISAN, ECO] },
  catnip: { guilds: [HERBALIST, HEALER, ARTISAN, 'guilds-animal-guild' as WortGuildSlug] },
  basil: { guilds: [HERBALIST, ARTISAN, HEALER] },
  arnica: {
    guilds: [HERBALIST, HEALER, FORAGER],
    summary: 'Arnica, sometimes called leopard\u2019s bane, is a mountain daisy long known in folk herbalism. Traditional herbalists prepared it as an external rub for bruises, and its lore ties it to psychic strength and protection.',
    safety: 'Caution: toxic if swallowed. Traditional use is external only, on unbroken skin. Never ingest, and keep away from children and pets.',
  },
  goldenrod: { guilds: [FORAGER, ECO, HERBALIST, HEALER, ARTISAN] },
  heather: { guilds: [ECO, FORAGER, HERBALIST, DIVINATION] },
  nettle: {
    guilds: [FORAGER, HERBALIST, HEALER, ECO, ARTISAN],
    safety: 'Handle fresh nettle with gloves; the leaves sting until cooked, dried, or steeped.',
  },
  dandelion: { guilds: [FORAGER, ECO, HERBALIST, HEALER, ARTISAN] },
  clover: { guilds: [FORAGER, ECO, HERBALIST] },
  hibiscus: { guilds: [HERBALIST, ARTISAN, HEALER] },
  lavender: { guilds: [HERBALIST, ARTISAN, HEALER, ALCHEMIST] },
  sage: { guilds: [HERBALIST, ALCHEMIST, HEALER, ARTISAN] },
  'lemon-balm': { guilds: [HERBALIST, HEALER, ARTISAN] },
  blackberry: { guilds: [FORAGER, ECO, HERBALIST, ARTISAN] },
  fennel: { guilds: [HERBALIST, ARTISAN, FORAGER, HEALER] },
  onion: { guilds: [ARTISAN, HERBALIST, HEALER] },
  'sweet-marjoram': { guilds: [HERBALIST, ARTISAN, HEALER], compendiumId: 'plants-marjoram' },
  rose: { guilds: [HERBALIST, ARTISAN, HEALER, ALCHEMIST] },
  chamomile: { guilds: [HERBALIST, HEALER, ARTISAN] },
  thyme: { guilds: [HERBALIST, ARTISAN, HEALER] },
  willow: { guilds: [ECO, FORAGER, HEALER, HERBALIST, ARTISAN] },
  yarrow: { guilds: [HERBALIST, HEALER, FORAGER, DIVINATION] },
  peppermint: { guilds: [HERBALIST, HEALER, ARTISAN] },
  ginger: { guilds: [ARTISAN, HERBALIST, HEALER] },
  chestnut: {
    guilds: [FORAGER, ECO, ARTISAN, HERBALIST],
    summary: 'Chestnut trees were planted for their sweet autumn nuts, and chestnut wood and leaves carry old lore of courage, wisdom, and love. Gather only from trees you have identified with certainty.',
    safety: 'Caution: identify carefully. Sweet chestnuts are edible when cooked, but horse chestnut (conker) nuts are toxic and must never be eaten.',
  },
}

// Animal Guild is referenced for Catnip; add its display name.
const EXTRA_GUILD_NAMES: Record<string, string> = { 'guilds-animal-guild': 'Animal Guild' }

export type WortcunningGuildLink = { slug: string; name: string; href: string }

export type WortcunningFeature = {
  /** Zero-based position in the 30-plate rotation. */
  index: number
  /** Weeks away from the current Wortcunning week (0 = this week, 1 = next Wednesday, -1 = last week). */
  offset: number
  slug: string
  name: string
  src: string
  keywords: string[]
  summary: string
  safety: string | null
  guilds: WortcunningGuildLink[]
  compendiumHref: string | null
  /** Wednesday that opens this Wortcunning week, as YYYY-MM-DD (Detroit). */
  weekStartIso: string
  /** Friendly label such as "Wednesday, December 23" (no year). */
  weekLabel: string
  /** "This week", "Next Wednesday", "Last week", or "In 3 weeks" / "3 weeks ago". */
  whenLabel: string
}

const DAY_MS = 86_400_000

function detroitYmd(date: Date): { y: number; m: number; d: number } {
  const iso = new Intl.DateTimeFormat('en-CA', {
    timeZone: WORTCUNNING_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m, d }
}

/** Days since 1970-01-01 for the Detroit calendar date (UTC day count of that Y-M-D). */
function detroitDayNumber(date: Date): number {
  const { y, m, d } = detroitYmd(date)
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS)
}

/** Day number of the Wednesday that opens the Wortcunning week containing this Detroit date. */
export function wortcunningWeekStartDay(date: Date = new Date()): number {
  const dayNum = detroitDayNumber(date)
  // 1970-01-01 was a Thursday, so weekday (Sunday = 0) is (dayNum + 4) mod 7. Wednesday = 3.
  const weekday = (((dayNum + 4) % 7) + 7) % 7
  const sinceWednesday = (weekday - 3 + 7) % 7
  return dayNum - sinceWednesday
}

function isoFromDay(dayNum: number): string {
  return new Date(dayNum * DAY_MS).toISOString().slice(0, 10)
}

function labelFromDay(dayNum: number): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(new Date(dayNum * DAY_MS))
}

function whenLabel(offset: number): string {
  if (offset === 0) return 'This week'
  if (offset === 1) return 'Next Wednesday'
  if (offset === -1) return 'Last week'
  return offset > 0 ? 'In ' + offset + ' weeks' : Math.abs(offset) + ' weeks ago'
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, c => c.toUpperCase())
}

const PD_BY_ID = new Map(PD_ENTRIES.map(e => [e.id, e]))
const PLANT_PLATE_BY_NAME = new Map(CANVA_PLANT_PLATES.map(p => [p.name.toLowerCase(), p]))

function guildName(slug: string): string {
  return (WORT_GUILD_NAMES as Record<string, string>)[slug] ?? EXTRA_GUILD_NAMES[slug] ?? slug
}

function plateSummary(name: string): string | null {
  const plate = PLANT_PLATE_BY_NAME.get(name.toLowerCase())
  if (!plate) return null
  const body = plate.text.split('\n').slice(1).join(' ').replace(/\s+/g, ' ').trim()
  return body || null
}

export const WORTCUNNING_COUNT = CANVA_WORT_CARDS.length

/** Rotation index for a Wortcunning week. Advances by one every Wednesday and wraps after 30 weeks. */
export function wortcunningIndexForOffset(offset = 0, now: Date = new Date()): number {
  const weekStart = wortcunningWeekStartDay(now) + offset * 7
  const weeksSinceEpoch = Math.floor(weekStart / 7)
  const n = WORTCUNNING_COUNT
  return ((weeksSinceEpoch % n) + n) % n
}

export function wortcunningFeature(offset = 0, now: Date = new Date()): WortcunningFeature {
  const safeOffset = Number.isFinite(offset) ? Math.trunc(offset) : 0
  const index = wortcunningIndexForOffset(safeOffset, now)
  const card = CANVA_WORT_CARDS[index]
  const meta = META[card.slug] ?? {}
  const compendiumId = meta.compendiumId ?? 'plants-' + card.slug
  const pd = PD_BY_ID.get('plant--' + compendiumId.replace(/^plants-/, ''))
  const summary =
    meta.summary ??
    pd?.summary ??
    plateSummary(card.wort) ??
    (card.keywords ? card.wort + ' is kept in Wortcunning Wednesday lore for ' + card.keywords.toLowerCase() + '.' : card.wort + ' is one of the Wortcunning Wednesday worts.')
  const safety = meta.safety ?? (pd?.toxic ? 'Toxic · do not ingest. Lore and identification only.' : null)
  const guildSlugs = (meta.guilds ?? GENERAL) as string[]
  const weekStart = wortcunningWeekStartDay(now) + safeOffset * 7
  const hasCompendium = Boolean(pd) || Boolean(meta.compendiumId)
  return {
    index,
    offset: safeOffset,
    slug: card.slug,
    name: card.wort,
    src: card.src,
    keywords: card.keywords ? card.keywords.split(/\s+/).map(titleCase) : [],
    summary,
    safety,
    guilds: guildSlugs.map(slug => ({ slug, name: guildName(slug), href: '/community/guilds/' + slug })),
    compendiumHref: hasCompendium ? '/community/codex/plants/' + compendiumId : null,
    weekStartIso: isoFromDay(weekStart),
    weekLabel: labelFromDay(weekStart),
    whenLabel: whenLabel(safeOffset),
  }
}

/** This week's featured wort (the Wortcunning week that opened on the most recent Wednesday, Detroit time). */
export function thisWeeksWortcunning(now: Date = new Date()): WortcunningFeature {
  return wortcunningFeature(0, now)
}

export function nextWortcunningWednesday(now: Date = new Date()): WortcunningFeature {
  return wortcunningFeature(1, now)
}

/** The full 30-week cycle starting from this week, in rotation order, with no card dates. */
export function wortcunningCycle(now: Date = new Date()): WortcunningFeature[] {
  return Array.from({ length: WORTCUNNING_COUNT }, (_, i) => wortcunningFeature(i, now))
}

/** This week's feature when the given guild is one of its relevant guilds, otherwise null. */
export function wortcunningForGuild(guildSlug: string, now: Date = new Date()): WortcunningFeature | null {
  const feature = thisWeeksWortcunning(now)
  return feature.guilds.some(g => g.slug === guildSlug) ? feature : null
}

/** Parse a ?ww= archive offset, clamped to one full cycle either side. */
export function parseWortcunningOffset(raw: string | string[] | undefined): number {
  if (typeof raw !== 'string' || !/^-?\d{1,3}$/.test(raw)) return 0
  const n = Number(raw)
  return Math.max(-WORTCUNNING_COUNT, Math.min(WORTCUNNING_COUNT, n))
}
