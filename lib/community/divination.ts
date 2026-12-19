// Tarot (78 RWS) & Elder Futhark (24 Runes) deck metadata + gentle stats from the deployed Codex.
// Safe to import in both server and client components.
import { PD_ENTRIES, type PdEntry } from './purple-door'

export type DivinationDeck = 'tarot_rws' | 'elder_futhark'
export type DivinationSpread = 'daily_one' | 'three_card' | 'celtic_cross' | 'rune_cast'
export type DivinationSuit = 'major' | 'wands' | 'cups' | 'swords' | 'pentacles' | 'rune'
export type DivinationElement = 'fire' | 'water' | 'air' | 'earth' | 'spirit'

export interface DivinationCard {
  id: string
  deck: DivinationDeck
  name: string
  summary: string
  body: string
  suit: DivinationSuit
  element: DivinationElement | null
  glyph: string
  numberLabel: string
  upright: string
  reversed: string
  prompt: string
  canReverse: boolean
  codexHref: string
}

export interface SpreadPosition {
  index: number
  label: string
  hint: string
}

export interface SpreadDefinition {
  id: DivinationSpread
  variant: string | null
  label: string
  shortLabel: string
  deck: DivinationDeck | 'any'
  description: string
  positions: SpreadPosition[]
  beginnerFriendly: boolean
}

// Historically symmetric Elder Futhark runes (no merkstave / inverted orientation)
const SYMMETRIC_RUNES = new Set([
  'divination--dagaz',
  'divination--eihwaz',
  'divination--gebo',
  'divination--hagalaz',
  'divination--ingwaz',
  'divination--isa',
  'divination--jera',
  'divination--sowilo',
])

const SUIT_GLYPH: Record<DivinationSuit, string> = {
  major: '✦',
  wands: '🜂',
  cups: '🜄',
  swords: '🜁',
  pentacles: '🜃',
  rune: 'ᛟ',
}

function extractDetail(details: string | undefined, prefix: string): string {
  if (!details) return ''
  const parts = details.split('|').map(s => s.trim())
  const lower = prefix.toLowerCase()
  for (const p of parts) {
    if (p.toLowerCase().startsWith(lower)) {
      return p.slice(prefix.length).replace(/^:s*/, '').trim()
    }
  }
  return ''
}

function parseElement(e: PdEntry): DivinationElement | null {
  const fieldEl = e.fields?.find(f => f.label.toLowerCase() === 'element')?.value?.toLowerCase() ?? ''
  const raw = fieldEl || extractDetail(e.details, 'Element').toLowerCase() || extractDetail(e.details, 'Modern elemental association').toLowerCase()
  if (raw.includes('fire')) return 'fire'
  if (raw.includes('water')) return 'water'
  if (raw.includes('air')) return 'air'
  if (raw.includes('earth')) return 'earth'
  if (raw.includes('spirit')) return 'spirit'
  return null
}

function parseSuit(e: PdEntry): DivinationSuit {
  if (e.subtype === 'Elder Futhark Rune') return 'rune'
  if (e.subtype === 'Tarot - Major Arcana') return 'major'
  const suitRaw = extractDetail(e.details, 'Suit').toLowerCase()
  if (suitRaw.includes('wand')) return 'wands'
  if (suitRaw.includes('cup')) return 'cups'
  if (suitRaw.includes('sword')) return 'swords'
  if (suitRaw.includes('pentacle') || suitRaw.includes('coin')) return 'pentacles'
  if (e.name.toLowerCase().includes('wands')) return 'wands'
  if (e.name.toLowerCase().includes('cups')) return 'cups'
  if (e.name.toLowerCase().includes('swords')) return 'swords'
  return 'pentacles'
}

function toCard(e: PdEntry): DivinationCard {
  const isRune = e.subtype === 'Elder Futhark Rune'
  const suit = parseSuit(e)
  const glyph = isRune ? (extractDetail(e.details, 'Glyph') || 'ᛟ') : SUIT_GLYPH[suit]
  const cardNum = extractDetail(e.details, 'Card number')
  const rank = extractDetail(e.details, 'Rank')
  const numberLabel = isRune
    ? (extractDetail(e.details, 'Aett') || 'Elder Futhark')
    : suit === 'major'
      ? (cardNum ? 'Major Arcana · ' + cardNum : 'Major Arcana')
      : (rank ? rank + ' · ' + suit.charAt(0).toUpperCase() + suit.slice(1) : 'Minor Arcana')
  const upright = extractDetail(e.details, 'Upright') || e.summary
  const reversed = isRune
    ? extractDetail(e.details, 'Merkstave / reversed')
    : extractDetail(e.details, 'Reversed')
  const canReverse = isRune ? (!SYMMETRIC_RUNES.has(e.id) && Boolean(reversed)) : true
  return {
    id: e.id,
    deck: isRune ? 'elder_futhark' : 'tarot_rws',
    name: e.name,
    summary: e.summary,
    body: e.body ?? e.summary,
    suit,
    element: parseElement(e),
    glyph,
    numberLabel,
    upright,
    reversed: reversed || 'No reversed orientation (symmetric rune — read in context with surrounding runes).',
    prompt: extractDetail(e.details, 'Journaling prompt'),
    canReverse,
    codexHref: '/community/resources/divination/' + e.id,
  }
}

let _tarotDeck: DivinationCard[] | null = null
let _runeDeck: DivinationCard[] | null = null
let _byId: Map<string, DivinationCard> | null = null

function ensureDecks() {
  if (_tarotDeck && _runeDeck && _byId) return
  const tarot: DivinationCard[] = []
  const runes: DivinationCard[] = []
  const map = new Map<string, DivinationCard>()
  for (const e of PD_ENTRIES) {
    if (e.subtype === 'Tarot - Major Arcana' || e.subtype === 'Tarot - Minor Arcana') {
      const c = toCard(e)
      tarot.push(c)
      map.set(c.id, c)
    } else if (e.subtype === 'Elder Futhark Rune') {
      const c = toCard(e)
      runes.push(c)
      map.set(c.id, c)
    }
  }
  _tarotDeck = tarot
  _runeDeck = runes
  _byId = map
}

export function getDeck(deck: DivinationDeck): DivinationCard[] {
  ensureDecks()
  return deck === 'elder_futhark' ? _runeDeck! : _tarotDeck!
}

export function getCardById(id: string): DivinationCard | null {
  ensureDecks()
  return _byId!.get(id) ?? null
}

export const SPREAD_DEFINITIONS: SpreadDefinition[] = [
  {
    id: 'daily_one',
    variant: null,
    label: 'Daily 1-Card / 1-Rune Pull',
    shortLabel: 'Daily Pull',
    deck: 'any',
    description: 'One calm draw for today’s focus and reflection. Only your first pull per deck each day counts as today’s daily pull.',
    beginnerFriendly: true,
    positions: [
      { index: 0, label: 'Today', hint: 'An energy, lens, or question to walk with today.' },
    ],
  },
  {
    id: 'three_card',
    variant: 'past_present_future',
    label: 'Three-Card: Past / Present / Future',
    shortLabel: '3-Card (Time)',
    deck: 'any',
    description: 'The classic three-card arc: what led here, where you stand, and what is unfolding.',
    beginnerFriendly: true,
    positions: [
      { index: 0, label: 'Past', hint: 'Roots, context, or what brought you here.' },
      { index: 1, label: 'Present', hint: 'What is active right now.' },
      { index: 2, label: 'Future', hint: 'Where the current trajectory is tending.' },
    ],
  },
  {
    id: 'three_card',
    variant: 'mind_body_spirit',
    label: 'Three-Card: Mind / Body / Spirit',
    shortLabel: '3-Card (Self)',
    deck: 'any',
    description: 'A grounding check-in across thought, physical care, and inner spirit.',
    beginnerFriendly: true,
    positions: [
      { index: 0, label: 'Mind', hint: 'Thoughts, perspective, or mental clarity.' },
      { index: 1, label: 'Body', hint: 'Physical energy, rest, and practical grounding.' },
      { index: 2, label: 'Spirit', hint: 'Intuition, meaning, and quiet connection.' },
    ],
  },
  {
    id: 'rune_cast',
    variant: '3',
    label: 'Three-Rune Norns Cast',
    shortLabel: '3-Rune Cast',
    deck: 'elder_futhark',
    description: 'Three Elder Futhark runes drawn for Urd (what was), Verdandi (what is), and Skuld (what is becoming).',
    beginnerFriendly: true,
    positions: [
      { index: 0, label: 'Urd (What Was)', hint: 'The thread behind you.' },
      { index: 1, label: 'Verdandi (What Is)', hint: 'What is being woven now.' },
      { index: 2, label: 'Skuld (What Is Becoming)', hint: 'What asks for care ahead.' },
    ],
  },
  {
    id: 'celtic_cross',
    variant: null,
    label: 'Celtic Cross (10 Cards)',
    shortLabel: 'Celtic Cross',
    deck: 'tarot_rws',
    description: 'A deeper ten-card reading for complex questions, seasons, and crossroads.',
    beginnerFriendly: false,
    positions: [
      { index: 0, label: 'Present', hint: 'The heart of the matter.' },
      { index: 1, label: 'Challenge', hint: 'What crosses or tests the situation.' },
      { index: 2, label: 'Past', hint: 'Recent influences receding behind you.' },
      { index: 3, label: 'Future', hint: 'What is approaching next.' },
      { index: 4, label: 'Above (Goal)', hint: 'Highest aim or conscious aspiration.' },
      { index: 5, label: 'Below (Root)', hint: 'Underlying foundation or subconscious drive.' },
      { index: 6, label: 'Advice', hint: 'A grounded stance to take.' },
      { index: 7, label: 'External', hint: 'People, environment, or outside factors.' },
      { index: 8, label: 'Hopes & Fears', hint: 'What you long for or hesitate around.' },
      { index: 9, label: 'Outcome', hint: 'Where this path naturally settles.' },
    ],
  },
]

export function findSpread(spread: DivinationSpread, variant: string | null): SpreadDefinition {
  return SPREAD_DEFINITIONS.find(s => s.id === spread && s.variant === variant)
    ?? SPREAD_DEFINITIONS.find(s => s.id === spread)
    ?? SPREAD_DEFINITIONS[0]
}

// Cryptographically fair Fisher-Yates draw (no repeats in a spread)
export function drawFromDeck(
  deck: DivinationDeck,
  positions: SpreadPosition[],
  reversalsEnabled: boolean,
): { positionIndex: number; positionLabel: string; card: DivinationCard; reversed: boolean }[] {
  const pool = [...getDeck(deck)]
  const rand = (max: number) => {
    const buf = new Uint32Array(1)
    crypto.getRandomValues(buf)
    return buf[0] % max
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    const tmp = pool[i]
    pool[i] = pool[j]
    pool[j] = tmp
  }
  return positions.map((pos, idx) => {
    const card = pool[idx]
    const reversed = reversalsEnabled && card.canReverse ? rand(2) === 1 : false
    return {
      positionIndex: pos.index,
      positionLabel: pos.label,
      card,
      reversed,
    }
  })
}

export interface SavedDrawCard {
  positionIndex: number
  positionLabel: string
  codexEntryId: string
  reversed: boolean
  suit: DivinationSuit | null
  element: DivinationElement | null
}

export interface SavedDraw {
  id: string
  deck: DivinationDeck
  spread: DivinationSpread
  spreadVariant: string | null
  reversalsEnabled: boolean
  isDaily: boolean
  drawnOn: string
  question: string | null
  firstImpression: string | null
  eveningReflection: string | null
  journalEntryId: string | null
  createdAt: string
  cards: SavedDrawCard[]
}

export interface DivinationStats {
  totalDraws: number
  totalCards: number
  dailyDraws: number
  readyForPatterns: boolean
  topCards: { id: string; name: string; glyph: string; count: number; codexHref: string }[]
  suits: { suit: string; label: string; count: number }[]
  elements: { element: string; label: string; count: number }[]
  reversedCount: number
  reversedPct: number
  byMonth: { month: string; count: number }[]
}

const SUIT_LABEL: Record<string, string> = {
  major: 'Major Arcana',
  wands: 'Wands',
  cups: 'Cups',
  swords: 'Swords',
  pentacles: 'Pentacles',
  rune: 'Elder Futhark',
}

const ELEMENT_LABEL: Record<string, string> = {
  fire: 'Fire',
  water: 'Water',
  air: 'Air',
  earth: 'Earth',
  spirit: 'Spirit',
}

export function computeDivinationStats(draws: SavedDraw[]): DivinationStats {
  const cardCounts = new Map<string, number>()
  const suitCounts = new Map<string, number>()
  const elCounts = new Map<string, number>()
  const monthCounts = new Map<string, number>()
  let totalCards = 0
  let reversedCount = 0
  let dailyDraws = 0

  for (const d of draws) {
    if (d.isDaily) dailyDraws++
    const ym = d.drawnOn.slice(0, 7)
    monthCounts.set(ym, (monthCounts.get(ym) ?? 0) + 1)
    for (const c of d.cards) {
      totalCards++
      if (c.reversed) reversedCount++
      cardCounts.set(c.codexEntryId, (cardCounts.get(c.codexEntryId) ?? 0) + 1)
      if (c.suit) suitCounts.set(c.suit, (suitCounts.get(c.suit) ?? 0) + 1)
      if (c.element) elCounts.set(c.element, (elCounts.get(c.element) ?? 0) + 1)
    }
  }

  const topCards = Array.from(cardCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, count]) => {
      const card = getCardById(id)
      return {
        id,
        name: card?.name ?? id,
        glyph: card?.glyph ?? '✦',
        count,
        codexHref: card?.codexHref ?? '/community/resources/divination/' + id,
      }
    })

  const suits = Array.from(suitCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([suit, count]) => ({ suit, label: SUIT_LABEL[suit] ?? suit, count }))

  const elements = Array.from(elCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([element, count]) => ({ element, label: ELEMENT_LABEL[element] ?? element, count }))

  const byMonth = Array.from(monthCounts.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, 6)
    .map(([month, count]) => ({ month, count }))

  return {
    totalDraws: draws.length,
    totalCards,
    dailyDraws,
    readyForPatterns: draws.length >= 7,
    topCards,
    suits,
    elements,
    reversedCount,
    reversedPct: totalCards ? Math.round((reversedCount / totalCards) * 100) : 0,
    byMonth,
  }
}
