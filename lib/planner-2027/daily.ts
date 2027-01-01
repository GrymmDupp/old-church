// Always-live Daily Planner content. Moon phase and planetary day are computed,
// so the page keeps working in 2028 and later. Canonical 2027 planner data
// (wort cycle, weekday correspondences, graphics) comes from lib/planner-2027/data.ts.

import { computeMoon, sunLongitude, SABBATS, WHEEL_OF_THE_WEEK, MOON_IMAGE, WEEKDAY_PLANET } from '@/lib/community/sky'
import { wordOfTheDayFor } from '@/lib/community/canva-assets'
import { PLANNER_2027_DATA, formatPlannerDate, weekdayForDate } from '@/lib/planner-2027/data'

export function detroitToday(now = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'America/Detroit' })
}

export function isIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  const [y, m, d] = iso.split('-').map(Number)
  if (y < 2000 || y > 2200) return false
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function shiftIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
}

function noonDetroitUtc(iso: string): Date {
  // Noon in America/Detroit is 16:00 or 17:00 UTC. 17:00 UTC is always still that local date.
  return new Date(iso + 'T17:00:00Z')
}

const PHASE_KEY: Record<string, keyof typeof PLANNER_2027_DATA.assets.moonPhases> = {
  'New Moon': 'new',
  'Waxing Crescent': 'waxing_crescent',
  'First Quarter': 'first_quarter',
  'Waxing Gibbous': 'waxing_gibbous',
  'Full Moon': 'full',
  'Waning Gibbous': 'waning_gibbous',
  'Last Quarter': 'last_quarter',
  'Waning Crescent': 'waning_crescent',
}

export function moonForDate(iso: string) {
  const moon = computeMoon(noonDetroitUtc(iso))
  const key = PHASE_KEY[moon.phase] ?? 'full'
  return {
    phase: moon.phase,
    illuminationPct: moon.illuminationPct,
    imagePath: MOON_IMAGE[moon.phase] ?? PLANNER_2027_DATA.assets.moonPhases[key],
  }
}

export function planetaryDayForDate(iso: string) {
  const dow = weekdayForDate(iso) // 0 Sunday
  const mondayIndex = (dow + 6) % 7
  const info = WEEKDAY_PLANET[mondayIndex]
  const corr = PLANNER_2027_DATA.dailyMajick[dow]
  return {
    dayName: corr?.dayName ?? '',
    planet: info?.planet ?? corr?.planet ?? '',
    imagePath: info?.imagePath ?? '',
    themeTitle: corr?.themeTitle ?? '',
  }
}

export function weeklyWheelForDate(iso: string) {
  const dow = weekdayForDate(iso)
  const mondayIndex = (dow + 6) % 7
  const day = WHEEL_OF_THE_WEEK.find(w => w.dayIndex === mondayIndex) ?? WHEEL_OF_THE_WEEK[0]
  return { weekday: day.weekday, theme: day.theme, summary: day.summary }
}

export function wortForDate(iso: string) {
  const seeds = PLANNER_2027_DATA.wortsOfWeek
  // Weeks run Sunday to Saturday. Anchor on the Sunday that starts the 2027 cycle's first full week.
  const dow = weekdayForDate(iso)
  const sunday = shiftIso(iso, -dow)
  const anchor = '2027-01-03'
  const [ay, am, ad] = anchor.split('-').map(Number)
  const [sy, sm, sd] = sunday.split('-').map(Number)
  const weeks = Math.round((Date.UTC(sy, sm - 1, sd) - Date.UTC(ay, am - 1, ad)) / (7 * 86_400_000))
  const idx = ((weeks % seeds.length) + seeds.length) % seeds.length
  // 2027 week 1 was the partial Fri-Sat before Jan 3; seeds[0] is that first wort, seeds[1] starts Jan 3.
  const seed = seeds[(idx + 1) % seeds.length] ?? seeds[0]
  return { wort: seed.wort, latinName: seed.latinName, correspondence: seed.correspondence, prompt: seed.prompt }
}

function solarEventDate(year: number, targetLon: number, aroundMonth: number, aroundDay: number): string {
  let best = ''
  let bestDiff = 999
  for (let delta = -6; delta <= 6; delta++) {
    const iso = new Date(Date.UTC(year, aroundMonth - 1, aroundDay + delta)).toISOString().slice(0, 10)
    const lon = sunLongitude(noonDetroitUtc(iso))
    let diff = Math.abs(lon - targetLon)
    if (diff > 180) diff = 360 - diff
    if (diff < bestDiff) {
      bestDiff = diff
      best = iso
    }
  }
  return best
}

export function sabbatsForYear(year: number): { date: string; name: string }[] {
  const known = SABBATS.filter(s => s.date.startsWith(String(year) + '-')).map(s => ({ date: s.date, name: s.name }))
  if (known.length >= 8) return known
  return [
    { date: year + '-02-01', name: 'Imbolc' },
    { date: solarEventDate(year, 0, 3, 20), name: 'Ostara' },
    { date: year + '-05-01', name: 'Beltane' },
    { date: solarEventDate(year, 90, 6, 21), name: 'Litha (Midsummer)' },
    { date: year + '-08-01', name: 'Lughnasadh (Lammas)' },
    { date: solarEventDate(year, 180, 9, 22), name: 'Mabon' },
    { date: year + '-10-31', name: 'Samhain' },
    { date: solarEventDate(year, 270, 12, 21), name: 'Yule' },
  ].sort((a, b) => a.date.localeCompare(b.date))
}

export function nextSabbatForDate(iso: string) {
  const year = Number(iso.slice(0, 4))
  const all = [...sabbatsForYear(year), ...sabbatsForYear(year + 1)]
  const next = all.find(s => s.date >= iso) ?? null
  if (!next) return null
  const [y1, m1, d1] = iso.split('-').map(Number)
  const [y2, m2, d2] = next.date.split('-').map(Number)
  const daysUntil = Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000)
  return { ...next, daysUntil, dateLabel: formatPlannerDate(next.date) }
}

export function wordForDate(iso: string) {
  const { entry } = wordOfTheDayFor(noonDetroitUtc(iso))
  return { word: entry.word, definition: entry.definition, slug: entry.slug }
}

export function longDate(iso: string): string {
  return formatPlannerDate(iso)
}
