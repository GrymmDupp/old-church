import ezinesData from '@/data/community/canva/ezines.json'
import guildsData from '@/data/community/canva/guilds.json'
import skyWheelData from '@/data/community/canva/sky-wheel.json'
import dailyData from '@/data/community/canva/daily.json'
import wotdData from '@/data/community/canva/word-of-the-day.json'
import categoriesData from '@/data/community/canva/compendium-categories.json'
import oraclesData from '@/data/community/canva/oracles.json'
import platesData from '@/data/community/canva/plates.json'
import { festivalName } from './festival-names'

export type CanvaGuildArt = {
  id: string
  slug: string
  label: string
  banner: string | null
  bannerWide: string | null
  square: string | null
  squareHeld: boolean
}

export type CanvaDoorArt = {
  page: number
  description: string
  src: string
}

export type CanvaMediaItem = {
  page: number
  description: string
  src: string
}

export type CanvaMediaSet = {
  id: string
  title: string
  appPlacement?: string
  items: CanvaMediaItem[]
}

export type WordOfTheDayEntry = {
  index: number
  word: string
  definition: string
  letter: string
  slug: string
  wordCard: string
  definitionCard: string
}

export type CategoryTile = {
  page: number
  category: string
  slug: string
  src: string
}

export type GussyTarotCard = {
  number: number
  title: string
  src: string
}

export type GrymmOracleCard = {
  number: number
  title: string
  front: string
  back: string | null
  meaningText: string | null
  meaningImages: string[]
}

export type PlantPlate = {
  page: number
  name: string
  slug: string
  text: string
  src: string
}

export type WortCard = {
  page: number
  wort: string
  slug: string
  keywords: string
  src: string
}

export type StonePlate = {
  page: number
  stone: string
  slug: string
  text: string
  src: string
}

export const CANVA_GUILDS = guildsData.guilds as CanvaGuildArt[]
export const CANVA_DOORS = guildsData.doors as CanvaDoorArt[]
const GUILD_ART_BY_ID = new Map<string, CanvaGuildArt>(CANVA_GUILDS.map(g => [g.id, g]))

/** Verified Canva guild art. Note: square #1 ("Writers Guild") is intentionally held for Lore Guild. */
export function canvaGuildArt(guildId: string): CanvaGuildArt | undefined {
  return GUILD_ART_BY_ID.get(guildId)
}

export const CANVA_SKY_SETS = skyWheelData.sets as CanvaMediaSet[]
export function canvaSkySet(titlePart: string): CanvaMediaSet | undefined {
  const q = titlePart.toLowerCase()
  return CANVA_SKY_SETS.find(s => s.title.toLowerCase().includes(q))
}

export const CANVA_DAILY_SETS = dailyData.sets as CanvaMediaSet[]
export const WORD_OF_THE_DAY = (wotdData.words as WordOfTheDayEntry[]).map(w => ({ ...w, word: festivalName(w.word), definition: festivalName(w.definition) }))

/** Deterministic daily Word of the Day anchored to America/Detroit calendar date. */

function seasonalWordAllowed(word: string, month: number): boolean {
  const w = word.toLowerCase()
  const inMonths = (months: number[]) => months.includes(month)
  if (w.includes('mabon')) return inMonths([9, 10])
  if (w.includes('samhain')) return inMonths([10, 11])
  if (w.includes('yule')) return inMonths([12, 1])
  if (w.includes('imbolc')) return inMonths([1, 2])
  if (w.includes('ostara')) return inMonths([3, 4])
  if (w.includes('beltane')) return inMonths([4, 5])
  if (w.includes('litha')) return inMonths([6, 7])
  if (w.includes('lammas') || w.includes('lughnasadh')) return inMonths([7, 8])
  if (w.includes('solstice')) return inMonths([6, 12, 1])
  if (w.includes('equinox')) return inMonths([3, 9])
  return true
}

export function wordOfTheDayFor(date: Date = new Date()): { entry: WordOfTheDayEntry; dateLabel: string } {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Detroit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const iso = fmt.format(date) // YYYY-MM-DD
  const [y, m, d] = iso.split('-').map(Number)
  const dayNum = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
  let idx = ((dayNum % WORD_OF_THE_DAY.length) + WORD_OF_THE_DAY.length) % WORD_OF_THE_DAY.length
  // Keep Wheel of the Year words inside their season.
  for (let step = 0; step < WORD_OF_THE_DAY.length; step++) {
    const candidate = WORD_OF_THE_DAY[(idx + step) % WORD_OF_THE_DAY.length]
    if (seasonalWordAllowed(candidate.word, m)) {
      idx = (idx + step) % WORD_OF_THE_DAY.length
      break
    }
  }
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Detroit',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
  return { entry: WORD_OF_THE_DAY[idx], dateLabel: label }
}

export const CANVA_CATEGORY_TILES = categoriesData.categories as CategoryTile[]

const COLLECTION_TILE_SLUGS: Record<string, string[]> = {
  plants: ['herbals', 'garden'],
  baneful: ['baneful'],
  trees: ['garden', 'herbals'],
  intentions: ['ritual', 'potions'],
  colors: ['candles', 'altar'],
  minerals: ['lapidary'],
  tools: ['altar', 'cauldrons'],
  terms: ['grimoires', 'library'],
  emotions: ['pause-for-peace', 'soulcare-sunday'],
  mantras: ['pause-for-peace', 'grimoires'],
  deities: ['lore', 'statuary'],
  wheel: ['events', 'ritual'],
  'full-moons': ['ritual', 'gazing'],
  'new-moons': ['scrying', 'ritual'],
  zodiac: ['astrology'],
  guide: ['grimoires', 'courses'],
  peace: ['pause-for-peace'],
}

/** Match a Compendium collection id to one of the 77 Canva category tiles (graceful fallback). */
export function categoryTileForCollection(collectionId: string): CategoryTile | undefined {
  const candidates = COLLECTION_TILE_SLUGS[collectionId] ?? [collectionId]
  for (const slug of candidates) {
    const found = CANVA_CATEGORY_TILES.find(t => t.slug === slug)
    if (found) return found
  }
  return CANVA_CATEGORY_TILES.find(t => t.slug.includes(collectionId))
}

export const GUSSY_TAROT = oraclesData.gussyTarot as {
  name: string
  creator: string
  cover: string
  back: string
  cards: GussyTarotCard[]
}

export const GRYMM_ORACLE = oraclesData.grymmOracle as {
  name: string
  creator: string
  cover: string
  welcome: string
  cards: GrymmOracleCard[]
}

export const CANVA_PLANT_PLATES = platesData.plants as PlantPlate[]
export const CANVA_WORT_CARDS = platesData.worts as WortCard[]
export const CANVA_STONE_PLATES = platesData.stones as StonePlate[]

function normalizeKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

const PLANT_BY_KEY = new Map<string, PlantPlate>(CANVA_PLANT_PLATES.map(p => [normalizeKey(p.name), p]))
const STONE_BY_KEY = new Map<string, StonePlate>(CANVA_STONE_PLATES.map(s => [normalizeKey(s.stone), s]))

export function matchPlantPlate(title: string): PlantPlate | undefined {
  const key = normalizeKey(title)
  return PLANT_BY_KEY.get(key)
    ?? CANVA_PLANT_PLATES.find(p => key.startsWith(normalizeKey(p.name) + ' ') || normalizeKey(p.name).startsWith(key))
}

export function matchStonePlate(title: string): StonePlate | undefined {
  const key = normalizeKey(title)
  return STONE_BY_KEY.get(key)
    ?? CANVA_STONE_PLATES.find(s => key.startsWith(normalizeKey(s.stone) + ' ') || normalizeKey(s.stone).startsWith(key))
}

export type CanvaEzineIssue = {
  id: string
  slug: string
  title: string
  pages: number
  cover: string
  pdfBytes: number
  pdfSizeMb: number
  hostedPdfBytes?: number
  hostedPdfSizeMb?: number
  pdfHosted: boolean
  storageBucket?: string
  storagePath?: string
  sourcePdfRel: string
  flipbookSlug?: string | null
}

export const WRITERS_GUILD_CREST = ezinesData.writersGuildCrest as string
export const CANVA_EZINES = ezinesData.issues as CanvaEzineIssue[]
export const CANVA_EZINES_TOTAL_PDF_MB = ezinesData.totalPdfMb as number
export const CANVA_EZINES_HOSTED_TOTAL_PDF_MB = (ezinesData as { hostedTotalPdfMb?: number }).hostedTotalPdfMb ?? ezinesData.totalPdfMb
