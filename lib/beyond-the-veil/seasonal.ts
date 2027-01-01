import 'server-only'
import { moonForDate, weeklyWheelForDate, nextSabbatForDate, detroitToday } from '@/lib/planner-2027/daily'
import { PLANNER_2027_DATA } from '@/lib/planner-2027/data'
import type { BtvProduct } from '@/lib/beyond-the-veil/types'
import { hasRealPhoto } from '@/lib/beyond-the-veil/photo-src'

const FULL_MOON_BY_MONTH: Record<number, string> = Object.fromEntries(
  PLANNER_2027_DATA.months.map(m => [m.month, m.fullMoonName.replace(/\s*\(.*\)\s*$/, '').trim()]),
)

const SABBAT_HINTS: Record<string, string[]> = {
  imbolc: ['imbolc', 'candle', 'brid', 'snowdrop'],
  ostara: ['ostara', 'spring', 'egg'],
  beltane: ['beltane', 'flower', 'may'],
  litha: ['litha', 'solstice', 'midsummer', 'sun'],
  lammas: ['lughnasadh', 'lammas', 'harvest', 'grain'],
  mabon: ['mabon', 'autumn', 'harvest'],
  samhain: ['samhain', 'ancestor', 'ghost', 'haunt'],
  yule: ['yule', 'winter', 'solstice'],
}

const WHEEL_HINTS: Record<string, string[]> = {
  'Majickal Monday': ['moon', 'candle', 'crystal'],
  'Tarot Tuesday': ['tarot', 'reading', 'tea leaf', 'divination'],
  'Wortcunning Wednesday': ['herb', 'tea', 'soap', 'botanical', 'lavender'],
  'Theosophy Thursday': ['book', 'journal', 'grimoire'],
  'Folklore Friday': ['doll', 'story', 'curios', 'ghost'],
  'Supernatural Saturday': ['haunt', 'ghost', 'doll', 'spirit'],
  'Soul Care Sunday': ['crystal', 'soap', 'calm', 'mineral'],
}

export interface SeasonalShelf {
  title: string
  line: string
  moonPhase: string
  wheelTheme: string
  nextSabbat: string | null
  products: BtvProduct[]
}

function haystack(p: BtvProduct): string {
  return [
    p.title,
    p.subtitle ?? '',
    p.story ?? '',
    p.category,
    ...(p.moonTags ?? []),
    ...(p.botanicalTags ?? []),
    ...(p.relatedCompendiumIds ?? []),
  ].join(' ').toLowerCase()
}

function score(p: BtvProduct, terms: string[]): number {
  const hay = haystack(p)
  let n = 0
  for (const t of terms) {
    if (t && hay.includes(t.toLowerCase())) n += 1
  }
  return n
}

function sabbatKey(name: string): string {
  const n = name.toLowerCase()
  if (n.includes('imbolc')) return 'imbolc'
  if (n.includes('ostara')) return 'ostara'
  if (n.includes('beltane')) return 'beltane'
  if (n.includes('litha') || n.includes('midsummer')) return 'litha'
  if (n.includes('lugh') || n.includes('lammas')) return 'lammas'
  if (n.includes('mabon')) return 'mabon'
  if (n.includes('samhain')) return 'samhain'
  if (n.includes('yule')) return 'yule'
  return ''
}

export function buildSeasonalShelf(allProducts: BtvProduct[], now = new Date()): SeasonalShelf {
  const products = allProducts.filter(hasRealPhoto)
  const today = detroitToday(now)
  const moon = moonForDate(today)
  const wheel = weeklyWheelForDate(today)
  const sabbat = nextSabbatForDate(today)
  const month = Number(today.slice(5, 7))
  const moonName = FULL_MOON_BY_MONTH[month] || 'Full Moon'
  const sabbatSoon = Boolean(sabbat && sabbat.daysUntil <= 21)
  const sabbatLabel = sabbat ? sabbat.name.replace(/\s*\(.*\)\s*$/, '').trim() : ''

  const title = sabbatSoon && sabbatLabel ? sabbatLabel + ' Altar' : 'For the ' + moonName

  const terms = [
    moonName,
    moon.phase,
    'moon',
    wheel.theme,
    ...(WHEEL_HINTS[wheel.theme] ?? []),
    ...(sabbat ? [sabbatLabel, ...(SABBAT_HINTS[sabbatKey(sabbat.name)] ?? [])] : []),
  ]

  const ranked = products
    .map(p => ({ p, s: score(p, terms) }))
    .sort((a, b) => b.s - a.s || b.p.createdAt.localeCompare(a.p.createdAt))

  const matched = ranked.filter(x => x.s > 0).map(x => x.p)
  const newest = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const picked: BtvProduct[] = []
  for (const p of [...matched, ...newest]) {
    if (picked.some(x => x.id === p.id)) continue
    picked.push(p)
    if (picked.length >= 8) break
  }

  const moonBit = moon.phase === 'Full Moon' ? 'The ' + moonName + ' is full' : 'The moon is a ' + moon.phase.toLowerCase()
  const sabbatBit = sabbat
    ? sabbat.daysUntil === 0
      ? sabbatLabel + ' is today'
      : sabbatLabel + ' is ' + sabbat.daysUntil + (sabbat.daysUntil === 1 ? ' day' : ' days') + ' away'
    : ''
  const line = [
    'Today is ' + wheel.theme + '.',
    moonBit + '.',
    sabbatBit ? sabbatBit + '.' : '',
    'Here are a few pieces from the shelves that belong with this season.',
  ].filter(Boolean).join(' ')

  return {
    title,
    line,
    moonPhase: moon.phase,
    wheelTheme: wheel.theme,
    nextSabbat: sabbatLabel || null,
    products: picked.slice(0, 10),
  }
}
