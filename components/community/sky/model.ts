// Page model for /community/sky. Uses the existing sky math and the canonical 2027 planner data.
import {
  computeMoon,
  getSkySnapshot,
  julianDay,
  MOON_IMAGE,
  SABBATS,
  WEEKDAY_PLANET,
  WHEEL_OF_THE_WEEK,
  ZODIAC_SIGNS,
  type MoonPhaseName,
  type WheelDay,
} from '@/lib/community/sky'
import { PLANNER_2027_DATA, formatPlannerDate, getMonthMeta } from '@/lib/planner-2027/data'
import { sabbatsForHemisphere, type Hemisphere } from '@/lib/community/reminders'

export type SkyHemisphere = Hemisphere

export interface MoonEvent {
  kind: 'full' | 'new'
  date: string
  daysUntil: number
  name: string
}

export interface MonthDay {
  date: string
  day: number
  phase: MoonPhaseName
  image: string
  mark: 'full' | 'new' | 'quarter' | null
  isToday: boolean
}

export interface YearSabbat {
  key: string
  name: string
  date: string
  href: string
  daysUntil: number
  dateLabel: string
  state: 'past' | 'today' | 'next' | 'later'
}

export interface SkyPageModel {
  localDate: string
  timeZone: string
  hemisphere: SkyHemisphere
  dateLabel: string
  moon: {
    phase: MoonPhaseName
    illuminationPct: number
    image: string
    sign: string
    meaning: string
    href: string
  }
  nextFull: MoonEvent | null
  nextNew: MoonEvent | null
  weekday: string
  planet: string
  planetImage: string
  wheel: WheelDay
  week: WheelDay[]
  year: YearSabbat[]
  nextSabbat: YearSabbat | null
  monthLabel: string
  monthDays: MonthDay[]
  leadingBlanks: number
  season: 'winter' | 'spring' | 'summer' | 'autumn'
}

const SYNODIC = 29.530588853

const MEANING: Record<MoonPhaseName, string> = {
  'New Moon': 'The sky is dark and quiet, a gentle night to rest and begin again.',
  'Waxing Crescent': 'A slim light is returning, a gentle time for new intentions.',
  'First Quarter': 'The moon is half lit and growing, a good time for the next small step.',
  'Waxing Gibbous': 'The moon is filling with light, a good time to tend what you have started.',
  'Full Moon': 'The moon is full and bright, a time to celebrate and give thanks.',
  'Waning Gibbous': 'The light is softening, a time to share what you have learned.',
  'Last Quarter': 'The moon is half lit and waning, a time to release what you no longer need.',
  'Waning Crescent': 'Only a slim light remains, a time for rest, release, banishing, and quiet reflection.',
}

const FULL_MOON_NAMES: Record<number, string> = {
  1: 'Wolf Moon',
  2: 'Snow Moon',
  3: 'Worm Moon',
  4: 'Pink Moon',
  5: 'Flower Moon',
  6: 'Strawberry Moon',
  7: 'Buck Moon',
  8: 'Sturgeon Moon',
  9: 'Harvest Moon',
  10: 'Hunter’s Moon',
  11: 'Beaver Moon',
  12: 'Cold Moon',
}

const SABBAT_HREF: Record<string, string> = {
  imbolc: '/community/codex/wheel/wheel-imbolc',
  ostara: '/community/codex/wheel/wheel-ostara',
  beltane: '/community/codex/wheel/wheel-beltane',
  litha: '/community/codex/wheel/wheel-litha-midsummer',
  lammas: '/community/codex/wheel/wheel-lammas',
  mabon: '/community/codex/wheel/wheel-mabon',
  samhain: '/community/codex/wheel/wheel-samhain',
  yule: '/community/codex/wheel/wheel-yule',
}

function pad(n: number) {
  return String(n).padStart(2, '0')
}

function isoOf(year: number, month: number, day: number) {
  return year + '-' + pad(month) + '-' + pad(day)
}

function daysBetween(fromIso: string, toIso: string) {
  const [y1, m1, d1] = fromIso.split('-').map(Number)
  const [y2, m2, d2] = toIso.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

function addDays(iso: string, delta: number) {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + delta))
  return isoOf(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate())
}

function zonedDate(date: Date, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]))
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  }
}

function localTimeToUtc(year: number, month: number, day: number, hour: number, timeZone: string) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, 0, 0))
  const p = zonedDate(guess, timeZone)
  const guessLocalMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0)
  const targetLocalMs = Date.UTC(year, month - 1, day, hour, 0, 0)
  return new Date(guess.getTime() + (targetLocalMs - guessLocalMs))
}

function isoInZone(date: Date, timeZone: string) {
  const p = zonedDate(date, timeZone)
  return isoOf(p.year, p.month, p.day)
}

export function safeTimeZone(timeZone: string | null | undefined) {
  const tz = (timeZone || '').trim() || 'America/Detroit'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date())
    return tz
  } catch {
    return 'America/Detroit'
  }
}

function moonLongitude(tUtc: Date) {
  const d = julianDay(tUtc) - 2451545.0
  const rad = Math.PI / 180
  const L = 218.316 + 13.176396 * d
  const M = 134.963 + 13.064993 * d
  const Ms = 357.529 + 0.985600 * d
  const D = 297.850 + 12.190749 * d
  const F = 93.272 + 13.229350 * d
  const lon =
    L +
    6.289 * Math.sin(M * rad) +
    1.274 * Math.sin((2 * D - M) * rad) +
    0.658 * Math.sin(2 * D * rad) +
    0.214 * Math.sin(2 * M * rad) -
    0.186 * Math.sin(Ms * rad) -
    0.114 * Math.sin(2 * F * rad)
  return ((lon % 360) + 360) % 360
}

function moonSign(tUtc: Date) {
  return ZODIAC_SIGNS[Math.floor(moonLongitude(tUtc) / 30) % 12]
}

function fullMoonName(iso: string) {
  const month = Number(iso.slice(5, 7))
  if (iso.startsWith('2027-')) return getMonthMeta(month).fullMoonName || FULL_MOON_NAMES[month]
  return FULL_MOON_NAMES[month] || 'Full Moon'
}

function plannerEventDate(kind: 'full' | 'new', fromIso: string) {
  if (!fromIso.startsWith('2027-')) return null
  const events = PLANNER_2027_DATA.moons
    .filter(e => {
      const isNew = e.phase === 'new' || e.phase === 'eclipse_solar'
      const isFull = e.phase === 'full' || e.phase === 'eclipse_lunar'
      return kind === 'new' ? isNew : isFull
    })
    .map(e => e.date)
    .filter(d => d >= fromIso)
    .sort()
  return events[0] ?? null
}

function nextCrossing(kind: 'full' | 'new', fromIso: string, timeZone: string) {
  const planned = plannerEventDate(kind, fromIso)
  if (planned) return planned

  const [y, m, d] = fromIso.split('-').map(Number)
  const start = localTimeToUtc(y, m, d, 0, timeZone)
  let prev = computeMoon(start).ageDays
  for (let h = 1; h <= 45 * 24; h++) {
    const t = new Date(start.getTime() + h * 3600000)
    const age = computeMoon(t).ageDays
    const hitNew = prev > 20 && age < 5
    const hitFull = prev < SYNODIC / 2 && age >= SYNODIC / 2
    if ((kind === 'new' && hitNew) || (kind === 'full' && hitFull)) return isoInZone(t, timeZone)
    prev = age
  }
  return null
}

function quarterDates(fromIso: string, timeZone: string) {
  const [y, m] = fromIso.split('-').map(Number)
  const start = localTimeToUtc(y, m, 1, 0, timeZone)
  const end = localTimeToUtc(y, m + 1, 1, 0, timeZone)
  const found = new Set<string>()
  let prev = computeMoon(start).ageDays
  for (let t = start.getTime() + 3600000; t <= end.getTime(); t += 3600000) {
    const age = computeMoon(new Date(t)).ageDays
    const first = prev < SYNODIC / 4 && age >= SYNODIC / 4 && age < SYNODIC / 2
    const last = prev < (3 * SYNODIC) / 4 && age >= (3 * SYNODIC) / 4
    if (first || last) found.add(isoInZone(new Date(t), timeZone))
    prev = age
  }
  return found
}

function friendlyDate(iso: string, withYear = false) {
  return formatPlannerDate(iso, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

function seasonFor(month: number, hemisphere: SkyHemisphere): SkyPageModel['season'] {
  const north: SkyPageModel['season'] =
    month === 12 || month <= 2 ? 'winter' : month <= 5 ? 'spring' : month <= 8 ? 'summer' : 'autumn'
  if (hemisphere !== 'south') return north
  const opposite = { winter: 'summer', spring: 'autumn', summer: 'winter', autumn: 'spring' } as const
  return opposite[north]
}

function yearSabbats(localDate: string, hemisphere: SkyHemisphere): YearSabbat[] {
  const year = Number(localDate.slice(0, 4))
  const items: { key: string; name: string; date: string; href: string }[] = []

  if (hemisphere === 'south') {
    const defs = sabbatsForHemisphere('south')
    for (const y of [year - 1, year, year + 1]) {
      for (const s of defs) {
        items.push({
          key: s.key,
          name: s.key === 'lammas' ? 'Lughnasadh (Lammas)' : s.name.replace(' (Spring Equinox)', '').replace(' (Summer Solstice)', '').replace(' (Autumn Equinox)', '').replace(' (Winter Solstice)', ''),
          date: isoOf(y, s.month, s.day),
          href: SABBAT_HREF[s.key] || '/community/wheel-of-the-year',
        })
      }
    }
  } else {
    for (const s of SABBATS) {
      items.push({
        key: s.slug,
        name: s.slug === 'lammas' ? 'Lughnasadh (Lammas)' : s.name,
        date: s.date,
        href: s.codexHref,
      })
    }
  }

  items.sort((a, b) => a.date.localeCompare(b.date))
  const upcoming = items.find(s => s.date >= localDate)
  const previous = [...items].reverse().find(s => s.date < localDate)
  const start = previous?.date ?? items[0]?.date
  const cycle = items.filter(s => s.date >= (start ?? localDate)).slice(0, 8)
  // If the cycle began with the previous sabbat, it is included. Keep eight festivals.
  const eight = cycle.length >= 8 ? cycle.slice(0, 8) : items.filter(s => s.date >= localDate).slice(0, 8)

  return eight.map(s => {
    const daysUntil = daysBetween(localDate, s.date)
    let state: YearSabbat['state'] = 'later'
    if (s.date < localDate) state = 'past'
    else if (s.date === localDate) state = 'today'
    else if (upcoming && s.date === upcoming.date) state = 'next'
    return {
      ...s,
      daysUntil,
      dateLabel: friendlyDate(s.date, s.date.slice(0, 4) !== localDate.slice(0, 4)),
      state,
    }
  })
}

export function buildSkyPageModel(
  now: Date = new Date(),
  timeZone = 'America/Detroit',
  hemisphere: SkyHemisphere = 'north',
): SkyPageModel {
  const tz = safeTimeZone(timeZone)
  const sky = getSkySnapshot(now, tz)
  const localDate = sky.localDate
  const [year, month] = localDate.split('-').map(Number)
  const tonight = localTimeToUtc(year, month, Number(localDate.slice(8, 10)), 21, tz)

  const nextFullDate = nextCrossing('full', localDate, tz)
  const nextNewDate = nextCrossing('new', localDate, tz)

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const quarters = quarterDates(localDate, tz)
  const plannedFull = new Set(
    PLANNER_2027_DATA.moons.filter(e => e.phase === 'full' || e.phase === 'eclipse_lunar').map(e => e.date),
  )
  const plannedNew = new Set(
    PLANNER_2027_DATA.moons.filter(e => e.phase === 'new' || e.phase === 'eclipse_solar').map(e => e.date),
  )

  const monthDays: MonthDay[] = []
  for (let day = 1; day <= daysInMonth; day++) {
    const date = isoOf(year, month, day)
    const at = localTimeToUtc(year, month, day, 21, tz)
    const moon = computeMoon(at)
    let mark: MonthDay['mark'] = null
    if (date.startsWith('2027-')) {
      if (plannedFull.has(date)) mark = 'full'
      else if (plannedNew.has(date)) mark = 'new'
      else if (quarters.has(date)) mark = 'quarter'
    } else if (moon.phase === 'Full Moon') mark = 'full'
    else if (moon.phase === 'New Moon') mark = 'new'
    else if (moon.phase === 'First Quarter' || moon.phase === 'Last Quarter') mark = 'quarter'
    monthDays.push({
      date,
      day,
      phase: moon.phase,
      image: MOON_IMAGE[moon.phase],
      mark,
      isToday: date === localDate,
    })
  }

  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay() // 0 Sunday
  const yearList = yearSabbats(localDate, hemisphere)
  const nextSabbat = yearList.find(s => s.state === 'next' || s.state === 'today') ?? null

  return {
    localDate,
    timeZone: tz,
    hemisphere,
    dateLabel: friendlyDate(localDate, true),
    moon: {
      phase: sky.moon.phase,
      illuminationPct: sky.moon.illuminationPct,
      image: MOON_IMAGE[sky.moon.phase],
      sign: moonSign(tonight),
      meaning: MEANING[sky.moon.phase],
      href: sky.moon.codexHref,
    },
    nextFull: nextFullDate
      ? {
          kind: 'full',
          date: nextFullDate,
          daysUntil: daysBetween(localDate, nextFullDate),
          name: fullMoonName(nextFullDate),
        }
      : null,
    nextNew: nextNewDate
      ? {
          kind: 'new',
          date: nextNewDate,
          daysUntil: daysBetween(localDate, nextNewDate),
          name: 'New Moon',
        }
      : null,
    weekday: sky.wheel.weekday,
    planet: WEEKDAY_PLANET[sky.wheel.dayIndex]?.planet ?? '',
    planetImage: WEEKDAY_PLANET[sky.wheel.dayIndex]?.imagePath ?? '',
    wheel: sky.wheel,
    week: WHEEL_OF_THE_WEEK,
    year: yearList,
    nextSabbat,
    monthLabel: formatPlannerDate(localDate, { month: 'long', year: 'numeric' }),
    monthDays,
    leadingBlanks: firstWeekday,
    season: seasonFor(month, hemisphere),
  }
}

export function countdownLabel(kind: 'full' | 'new', days: number, name: string) {
  if (kind === 'full') {
    if (days === 0) return 'Full Moon today · ' + name
    if (days === 1) return 'Full Moon tomorrow · ' + name
    return 'Full Moon in ' + days + ' days · ' + name
  }
  if (days === 0) return 'New Moon is today'
  if (days === 1) return 'New Moon tomorrow'
  return 'New Moon in ' + days + ' days'
}

export function nextSabbatLine(s: YearSabbat) {
  const when = s.daysUntil === 0 ? 'today' : s.daysUntil === 1 ? 'tomorrow' : s.daysUntil + ' days'
  return 'Next: ' + s.name + ', ' + s.dateLabel + ' (' + when + ')'
}
