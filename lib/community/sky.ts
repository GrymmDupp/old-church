// Deterministic, zero-API-key sky math for Today's Sky & Wheel of the Week.
// Safe to import in both server and client components (also used by /offline).

export const DEFAULT_TZ = 'America/Detroit'

const SYNODIC = 29.530588853
// Reference new moon: 2000-01-06 18:14 UTC (JD 2451550.1)
const REF_NEW_JD = 2451550.1

export type MoonPhaseName =
  | 'New Moon'
  | 'Waxing Crescent'
  | 'First Quarter'
  | 'Waxing Gibbous'
  | 'Full Moon'
  | 'Waning Gibbous'
  | 'Last Quarter'
  | 'Waning Crescent'

const MOON_PHASES: MoonPhaseName[] = [
  'New Moon',
  'Waxing Crescent',
  'First Quarter',
  'Waxing Gibbous',
  'Full Moon',
  'Waning Gibbous',
  'Last Quarter',
  'Waning Crescent',
]

export const MOON_GLYPH: Record<MoonPhaseName, string> = {
  'New Moon': '🌑',
  'Waxing Crescent': '🌒',
  'First Quarter': '🌓',
  'Waxing Gibbous': '🌔',
  'Full Moon': '🌕',
  'Waning Gibbous': '🌖',
  'Last Quarter': '🌗',
  'Waning Crescent': '🌘',
}

export const MOON_IMAGE: Record<MoonPhaseName, string> = {
  'New Moon': '/planner-2027/moon-new.png',
  'Waxing Crescent': '/planner-2027/moon-waxing-crescent.png',
  'First Quarter': '/planner-2027/moon-first-quarter.png',
  'Waxing Gibbous': '/planner-2027/moon-waxing-gibbous.png',
  'Full Moon': '/planner-2027/moon-full.png',
  'Waning Gibbous': '/planner-2027/moon-waning-gibbous.png',
  'Last Quarter': '/planner-2027/moon-last-quarter.png',
  'Waning Crescent': '/planner-2027/moon-waning-crescent.png',
}

// Planetary rulers & Rose Copper artwork for the Wheel of the Week (dayIndex: 0=Monday .. 6=Sunday)
export const WEEKDAY_PLANET: Record<number, { planet: string; imagePath: string }> = {
  0: { planet: 'Moon', imagePath: '/planner-2027/planet-moon.png' },
  1: { planet: 'Mars', imagePath: '/planner-2027/planet-mars.png' },
  2: { planet: 'Mercury', imagePath: '/planner-2027/planet-mercury.png' },
  3: { planet: 'Jupiter', imagePath: '/planner-2027/planet-jupiter.png' },
  4: { planet: 'Venus', imagePath: '/planner-2027/planet-venus.png' },
  5: { planet: 'Saturn', imagePath: '/planner-2027/planet-saturn.png' },
  6: { planet: 'Sun', imagePath: '/planner-2027/planet-sun.png' },
}

export const ZODIAC_SIGNS = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
] as const
export type ZodiacSign = (typeof ZODIAC_SIGNS)[number]

export interface WheelDay {
  dayIndex: number // 0 = Monday .. 6 = Sunday
  weekday: string
  theme: string
  summary: string
  guilds: { id: string; name: string }[]
  extraHref?: string
  extraLabel?: string
}

export const WHEEL_OF_THE_WEEK: WheelDay[] = [
  {
    dayIndex: 0,
    weekday: 'Monday',
    theme: 'Majickal Monday',
    summary: 'Planetary timing, sky watching, and opening the week with intention.',
    guilds: [{ id: 'guilds-astrology-guild', name: 'Astrology Guild' }],
  },
  {
    dayIndex: 1,
    weekday: 'Tuesday',
    theme: 'Tarot Tuesday',
    summary: 'Divination, card study, runes, and quiet reflection.',
    guilds: [{ id: 'guilds-divination-guild', name: 'Divination Guild' }],
  },
  {
    dayIndex: 2,
    weekday: 'Wednesday',
    theme: 'Wortcunning Wednesday',
    summary: 'Plants, herbs, foraging ethics, and seasonal green craft.',
    guilds: [
      { id: 'guilds-herbalist-guild', name: 'Herbalist Guild' },
      { id: 'guilds-forager-guild', name: 'Forager Guild' },
    ],
  },
  {
    dayIndex: 3,
    weekday: 'Thursday',
    theme: 'Theosophy Thursday',
    summary: 'Land stewardship, community ethics, courage, and asking the elders.',
    guilds: [
      { id: 'guilds-eco-guild', name: 'Eco Guild' },
      { id: 'guilds-elder-guild', name: 'Elder Guild' },
      { id: 'guilds-warrior-guild', name: 'Warrior Guild' },
    ],
  },
  {
    dayIndex: 4,
    weekday: 'Friday',
    theme: 'Folklore Friday',
    summary: 'Stories, animal lore, music, and family-friendly craft.',
    guilds: [
      { id: 'guilds-lore-guild', name: 'Lore Guild' },
      { id: 'guilds-animal-guild', name: 'Animal Guild' },
      { id: 'guilds-musician-guild', name: 'Musicians Guild' },
      { id: 'guilds-witchling-guild', name: 'Witchling Guild' },
    ],
  },
  {
    dayIndex: 5,
    weekday: 'Saturday',
    theme: 'Supernatural Saturday',
    summary: 'Honoring ancestors, spirit lore, and listening to the unseen.',
    guilds: [
      { id: 'guilds-ancestor-guild', name: 'Ancestor Guild' },
      { id: 'guilds-oracle-guild', name: 'Oracle Guild' },
    ],
  },
  {
    dayIndex: 6,
    weekday: 'Sunday',
    theme: 'Soul Care Sunday',
    summary: 'Crystals, minerals, salts, rest, and our weekly potluck gathering.',
    guilds: [
      { id: 'guilds-alchemist-guild', name: 'Alchemist Guild' },
      { id: 'guilds-healer-guild', name: 'Healer Guild' },
    ],
    extraHref: '/community/codex/minerals',
    extraLabel: 'Crystals & Minerals',
  },
]

export interface SabbatDate {
  name: string
  slug: string
  date: string // YYYY-MM-DD
  codexHref: string
}

export const SABBATS: SabbatDate[] = [
  // 2026 (USNO solstice/equinox moments in America/Detroit + standard cross-quarters)
  { name: 'Ostara', slug: 'ostara', date: '2026-03-20', codexHref: '/community/codex/wheel/wheel-ostara' },
  { name: 'Beltane', slug: 'beltane', date: '2026-05-01', codexHref: '/community/codex/wheel/wheel-beltane' },
  { name: 'Litha (Midsummer)', slug: 'litha', date: '2026-06-21', codexHref: '/community/codex/wheel/wheel-litha-midsummer' },
  { name: 'Lughnasadh (Lammas)', slug: 'lammas', date: '2026-08-01', codexHref: '/community/codex/wheel/wheel-lammas' },
  { name: 'Mabon', slug: 'mabon', date: '2026-09-23', codexHref: '/community/codex/wheel/wheel-mabon' },
  { name: 'Samhain', slug: 'samhain', date: '2026-10-31', codexHref: '/community/codex/wheel/wheel-samhain' },
  { name: 'Yule', slug: 'yule', date: '2026-12-21', codexHref: '/community/codex/wheel/wheel-yule' },
  // 2027 (from Keeper Events.json / SABBATS_2027)
  { name: 'Imbolc', slug: 'imbolc', date: '2027-02-01', codexHref: '/community/codex/wheel/wheel-imbolc' },
  { name: 'Ostara', slug: 'ostara', date: '2027-03-20', codexHref: '/community/codex/wheel/wheel-ostara' },
  { name: 'Beltane', slug: 'beltane', date: '2027-05-01', codexHref: '/community/codex/wheel/wheel-beltane' },
  { name: 'Litha (Midsummer)', slug: 'litha', date: '2027-06-21', codexHref: '/community/codex/wheel/wheel-litha-midsummer' },
  { name: 'Lughnasadh (Lammas)', slug: 'lammas', date: '2027-08-01', codexHref: '/community/codex/wheel/wheel-lammas' },
  { name: 'Mabon', slug: 'mabon', date: '2027-09-23', codexHref: '/community/codex/wheel/wheel-mabon' },
  { name: 'Samhain', slug: 'samhain', date: '2027-10-31', codexHref: '/community/codex/wheel/wheel-samhain' },
  { name: 'Yule', slug: 'yule', date: '2027-12-21', codexHref: '/community/codex/wheel/wheel-yule' },
  // 2028
  { name: 'Imbolc', slug: 'imbolc', date: '2028-02-01', codexHref: '/community/codex/wheel/wheel-imbolc' },
  { name: 'Ostara', slug: 'ostara', date: '2028-03-19', codexHref: '/community/codex/wheel/wheel-ostara' },
  { name: 'Beltane', slug: 'beltane', date: '2028-05-01', codexHref: '/community/codex/wheel/wheel-beltane' },
  { name: 'Litha (Midsummer)', slug: 'litha', date: '2028-06-20', codexHref: '/community/codex/wheel/wheel-litha-midsummer' },
  { name: 'Lughnasadh (Lammas)', slug: 'lammas', date: '2028-08-01', codexHref: '/community/codex/wheel/wheel-lammas' },
  { name: 'Mabon', slug: 'mabon', date: '2028-09-22', codexHref: '/community/codex/wheel/wheel-mabon' },
  { name: 'Samhain', slug: 'samhain', date: '2028-10-31', codexHref: '/community/codex/wheel/wheel-samhain' },
  { name: 'Yule', slug: 'yule', date: '2028-12-21', codexHref: '/community/codex/wheel/wheel-yule' },
]

export function julianDay(tUtc: Date): number {
  let y = tUtc.getUTCFullYear()
  let m = tUtc.getUTCMonth() + 1
  const d =
    tUtc.getUTCDate() +
    (tUtc.getUTCHours() + tUtc.getUTCMinutes() / 60 + tUtc.getUTCSeconds() / 3600) / 24
  if (m <= 2) {
    y -= 1
    m += 12
  }
  const A = Math.floor(y / 100)
  const B = 2 - A + Math.floor(A / 4)
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5
}

export interface MoonInfo {
  ageDays: number
  illuminationPct: number
  phase: MoonPhaseName
  glyph: string
  waxing: boolean
  codexHref: string
}


// Canonical 2027 new and full moon moments from the planner (America/Detroit).
// Principal phase names apply only within about one day of the exact event.
const PLANNER_2027_PRINCIPAL: { kind: 'new' | 'full'; at: number }[] = [
  { kind: 'new', at: Date.parse('2027-01-07T20:24:00Z') },
  { kind: 'full', at: Date.parse('2027-01-22T12:17:00Z') },
  { kind: 'new', at: Date.parse('2027-02-06T15:56:00Z') },
  { kind: 'full', at: Date.parse('2027-02-20T23:23:00Z') },
  { kind: 'new', at: Date.parse('2027-03-08T09:29:00Z') },
  { kind: 'full', at: Date.parse('2027-03-22T10:43:00Z') },
  { kind: 'new', at: Date.parse('2027-04-06T23:51:00Z') },
  { kind: 'full', at: Date.parse('2027-04-20T22:27:00Z') },
  { kind: 'new', at: Date.parse('2027-05-06T10:58:00Z') },
  { kind: 'full', at: Date.parse('2027-05-20T10:59:00Z') },
  { kind: 'new', at: Date.parse('2027-06-04T19:40:00Z') },
  { kind: 'full', at: Date.parse('2027-06-19T00:44:00Z') },
  { kind: 'new', at: Date.parse('2027-07-04T03:02:00Z') },
  { kind: 'full', at: Date.parse('2027-07-18T15:44:00Z') },
  { kind: 'new', at: Date.parse('2027-08-02T10:05:00Z') },
  { kind: 'full', at: Date.parse('2027-08-17T07:28:00Z') },
  { kind: 'new', at: Date.parse('2027-08-31T17:41:00Z') },
  { kind: 'full', at: Date.parse('2027-09-15T23:03:00Z') },
  { kind: 'new', at: Date.parse('2027-09-30T02:36:00Z') },
  { kind: 'full', at: Date.parse('2027-10-15T13:47:00Z') },
  { kind: 'new', at: Date.parse('2027-10-29T13:36:00Z') },
  { kind: 'full', at: Date.parse('2027-11-14T03:25:00Z') },
  { kind: 'new', at: Date.parse('2027-11-28T03:24:00Z') },
  { kind: 'full', at: Date.parse('2027-12-13T16:08:00Z') },
  { kind: 'new', at: Date.parse('2027-12-27T20:12:00Z') },
]

const PRINCIPAL_WINDOW_DAYS = 1

function daysFromAge(age: number, target: number) {
  let d = Math.abs(age - target)
  return Math.min(d, SYNODIC - d)
}

function phaseNameForAge(age: number, tUtc: Date): MoonPhaseName {
  const t = tUtc.getTime()
  const year = tUtc.getUTCFullYear()
  if (year === 2027 || year === 2026 || year === 2028) {
    for (const ev of PLANNER_2027_PRINCIPAL) {
      if (Math.abs(t - ev.at) <= PRINCIPAL_WINDOW_DAYS * 86400000) {
        return ev.kind === 'new' ? 'New Moon' : 'Full Moon'
      }
    }
  }

  const nearNew = daysFromAge(age, 0) <= PRINCIPAL_WINDOW_DAYS
  const nearFull = daysFromAge(age, SYNODIC / 2) <= PRINCIPAL_WINDOW_DAYS
  const nearFirst = daysFromAge(age, SYNODIC / 4) <= PRINCIPAL_WINDOW_DAYS
  const nearLast = daysFromAge(age, (3 * SYNODIC) / 4) <= PRINCIPAL_WINDOW_DAYS

  // In 2027, trust the planner dates for new and full moons.
  const plannerYear = tUtc.toLocaleDateString('en-CA', { timeZone: 'America/Detroit' }).startsWith('2027-')
  if (!plannerYear && nearNew) return 'New Moon'
  if (!plannerYear && nearFull) return 'Full Moon'
  if (nearFirst) return 'First Quarter'
  if (nearLast) return 'Last Quarter'

  if (age < SYNODIC / 4) return 'Waxing Crescent'
  if (age < SYNODIC / 2) return 'Waxing Gibbous'
  if (age < (3 * SYNODIC) / 4) return 'Waning Gibbous'
  return 'Waning Crescent'
}

export function computeMoon(tUtc: Date): MoonInfo {
  const rawAge = (julianDay(tUtc) - REF_NEW_JD) % SYNODIC
  const age = rawAge < 0 ? rawAge + SYNODIC : rawAge
  const frac = age / SYNODIC
  const illum = (1 - Math.cos(2 * Math.PI * frac)) / 2
  const phase = phaseNameForAge(age, tUtc)
  const codexHref =
    phase === 'Full Moon'
      ? '/community/codex/full-moons'
      : phase === 'New Moon'
        ? '/community/codex/new-moons'
        : phase.startsWith('Waning') || phase === 'Last Quarter'
          ? '/community/resources/terms/terms-waning'
          : '/community/resources/terms/terms-waxing'
  return {
    ageDays: Math.round(age * 100) / 100,
    illuminationPct: Math.round(illum * 100),
    phase,
    glyph: MOON_GLYPH[phase],
    waxing: frac < 0.5,
    codexHref,
  }
}

export function sunLongitude(tUtc: Date): number {
  const n = julianDay(tUtc) - 2451545.0
  const L = (((280.460 + 0.9856474 * n) % 360) + 360) % 360
  const gDeg = (((357.528 + 0.9856003 * n) % 360) + 360) % 360
  const g = (gDeg * Math.PI) / 180
  const lon = (L + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) % 360
  return lon < 0 ? lon + 360 : lon
}

export function computeSunSign(tUtc: Date): { sign: ZodiacSign; longitude: number; codexHref: string } {
  const lon = sunLongitude(tUtc)
  const sign = ZODIAC_SIGNS[Math.floor(lon / 30) % 12]
  return {
    sign,
    longitude: Math.round(lon * 100) / 100,
    codexHref: '/community/codex/zodiac/zodiac-' + sign.toLowerCase(),
  }
}

function zonedParts(date: Date, timeZone: string): { year: number; month: number; day: number; hour: number; minute: number; weekday: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  })
  const parts = Object.fromEntries(fmt.formatToParts(date).map(p => [p.type, p.value]))
  const wdMap: Record<string, number> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday: wdMap[parts.weekday] ?? 0,
  }
}

/** Resolve local 21:00 ("tonight") in the given IANA timezone to a UTC Date. */
function localTimeToUtc(year: number, month: number, day: number, hour: number, timeZone: string): Date {
  // Start with UTC guess and adjust by the zone's offset at that instant.
  const guess = new Date(Date.UTC(year, month - 1, day, hour, 0, 0))
  const p = zonedParts(guess, timeZone)
  const guessLocalMs = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0)
  const targetLocalMs = Date.UTC(year, month - 1, day, hour, 0, 0)
  return new Date(guess.getTime() + (targetLocalMs - guessLocalMs))
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number)
  const [y2, m2, d2] = toIso.split('-').map(Number)
  const t1 = Date.UTC(y1, m1 - 1, d1)
  const t2 = Date.UTC(y2, m2 - 1, d2)
  return Math.round((t2 - t1) / 86400000)
}

export function nextSabbat(localDateIso: string): (SabbatDate & { daysUntil: number }) | null {
  for (const s of SABBATS) {
    if (s.date >= localDateIso) {
      return { ...s, daysUntil: daysBetweenIso(localDateIso, s.date) }
    }
  }
  return null
}

export interface SkySnapshot {
  localDate: string // YYYY-MM-DD
  timeZone: string
  moon: MoonInfo
  sun: { sign: ZodiacSign; longitude: number; codexHref: string }
  nextSabbat: (SabbatDate & { daysUntil: number }) | null
  wheel: WheelDay
}

export function getSkySnapshot(now: Date = new Date(), timeZone: string = DEFAULT_TZ): SkySnapshot {
  const p = zonedParts(now, timeZone)
  const localDate = `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
  const tonightUtc = localTimeToUtc(p.year, p.month, p.day, 21, timeZone)
  return {
    localDate,
    timeZone,
    moon: computeMoon(tonightUtc),
    sun: computeSunSign(now),
    nextSabbat: nextSabbat(localDate),
    wheel: WHEEL_OF_THE_WEEK[p.weekday] ?? WHEEL_OF_THE_WEEK[0],
  }
}
