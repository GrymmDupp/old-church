import 'server-only'
import { getMemberLocale } from '@/lib/data/bos'
import { getViewer } from '@/lib/data/community'
import { computeMoon, getSkySnapshot, DEFAULT_TZ } from '@/lib/community/sky'

export type SkyMood = 'clear' | 'partly' | 'cloudy' | 'rain' | 'snow'
export type SkyPeriod = 'night' | 'dawn' | 'day' | 'dusk'

export interface LivingSkyData {
  phase: string
  phaseFraction: number
  illumination: number
  waxing: boolean
  altitude: number | null
  mood: SkyMood
  period: SkyPeriod
  cloudCover: number
  town: string | null
  line: string
  mocked: boolean
  weatherKnown: boolean
}

type Weather = {
  cloudCover: number
  precipitation: number
  weatherCode: number
  isDay: boolean
  temperature: number | null
  sunrise: string | null
  sunset: string | null
  localTime: string | null
}

type Place = { lat: number; lon: number; town: string | null }

const weatherCache = new Map<string, { at: number; value: Weather | null }>()
const placeCache = new Map<string, { at: number; value: Place | null }>()
const WEATHER_TTL = 30 * 60 * 1000
const PLACE_TTL = 24 * 60 * 60 * 1000

function round1(n: number) {
  return Math.round(n * 10) / 10
}

async function lookupZip(zip: string): Promise<Place | null> {
  const hit = placeCache.get(zip)
  if (hit && Date.now() - hit.at < PLACE_TTL) return hit.value
  try {
    const res = await fetch('https://api.zippopotam.us/us/' + zip, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) {
      placeCache.set(zip, { at: Date.now(), value: null })
      return null
    }
    const data = await res.json() as { places?: { latitude?: string; longitude?: string; 'place name'?: string }[] }
    const place = data.places?.[0]
    const lat = Number(place?.latitude)
    const lon = Number(place?.longitude)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      placeCache.set(zip, { at: Date.now(), value: null })
      return null
    }
    const value = { lat: round1(lat), lon: round1(lon), town: place?.['place name']?.trim() || null }
    placeCache.set(zip, { at: Date.now(), value })
    return value
  } catch {
    return null
  }
}

async function fetchWeather(lat: number, lon: number): Promise<Weather | null> {
  const key = lat.toFixed(1) + ',' + lon.toFixed(1)
  const hit = weatherCache.get(key)
  if (hit && Date.now() - hit.at < WEATHER_TTL) return hit.value
  try {
    const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat.toFixed(1)
      + '&longitude=' + lon.toFixed(1)
      + '&current=cloud_cover,precipitation,weather_code,is_day,temperature_2m'
      + '&daily=sunrise,sunset&timezone=auto&forecast_days=1'
    const res = await fetch(url, { next: { revalidate: 1800 }, signal: AbortSignal.timeout(7000) })
    if (!res.ok) {
      weatherCache.set(key, { at: Date.now(), value: null })
      return null
    }
    const data = await res.json() as {
      current?: { time?: string; cloud_cover?: number; precipitation?: number; weather_code?: number; is_day?: number; temperature_2m?: number }
      daily?: { sunrise?: string[]; sunset?: string[] }
    }
    const c = data.current
    if (!c) return null
    const value: Weather = {
      cloudCover: Number(c.cloud_cover ?? 0),
      precipitation: Number(c.precipitation ?? 0),
      weatherCode: Number(c.weather_code ?? 0),
      isDay: c.is_day === 1,
      temperature: typeof c.temperature_2m === 'number' ? c.temperature_2m : null,
      sunrise: data.daily?.sunrise?.[0] ?? null,
      sunset: data.daily?.sunset?.[0] ?? null,
      localTime: c.time ?? null,
    }
    weatherCache.set(key, { at: Date.now(), value })
    return value
  } catch {
    return null
  }
}

function snowCode(code: number) {
  return (code >= 71 && code <= 77) || code === 85 || code === 86
}
function rainCode(code: number) {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99)
}

function moodFor(w: Weather | null): SkyMood {
  if (!w) return 'clear'
  const precip = w.precipitation > 0 || snowCode(w.weatherCode) || rainCode(w.weatherCode)
  if (precip) {
    if (snowCode(w.weatherCode) || (w.temperature != null && w.temperature <= 0 && !rainCode(w.weatherCode))) return 'snow'
    if (w.temperature != null && w.temperature <= 0) return 'snow'
    return 'rain'
  }
  if (w.cloudCover >= 80 || w.weatherCode === 3 || w.weatherCode === 45 || w.weatherCode === 48) return 'cloudy'
  if (w.cloudCover >= 25 || w.weatherCode === 1 || w.weatherCode === 2) return 'partly'
  return 'clear'
}

function minutesOf(iso: string | null): number | null {
  if (!iso) return null
  const m = iso.match(/T(\d\d):(\d\d)/)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

function periodFor(w: Weather | null, timeZone: string): SkyPeriod {
  const nowMin = w?.localTime ? minutesOf(w.localTime) : null
  const rise = minutesOf(w?.sunrise ?? null)
  const set = minutesOf(w?.sunset ?? null)
  if (nowMin != null && rise != null && set != null) {
    if (Math.abs(nowMin - rise) <= 45) return 'dawn'
    if (Math.abs(nowMin - set) <= 45) return 'dusk'
    return nowMin > rise && nowMin < set ? 'day' : 'night'
  }
  if (w) return w.isDay ? 'day' : 'night'
  const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone }).format(new Date()))
  if (hour >= 7 && hour < 9) return 'dawn'
  if (hour >= 9 && hour < 17) return 'day'
  if (hour >= 17 && hour < 18) return 'dusk'
  return 'night'
}

function whenWord(period: SkyPeriod) {
  if (period === 'day') return 'today'
  if (period === 'dawn') return 'this morning'
  if (period === 'dusk') return 'this evening'
  return 'tonight'
}

function article(phase: string) {
  return /^[aeiou]/i.test(phase) ? 'an' : 'a'
}

function lineFor(mood: SkyMood, period: SkyPeriod, town: string | null, phase: string, neutral: boolean) {
  const place = town ? ' over ' + town : ''
  const when = whenWord(period)
  const name = phase.toLowerCase()
  const she = neutral ? 'it' : 'she'
  const phaseBit = article(name) + ' ' + name
  if (mood === 'cloudy' || mood === 'snow' || mood === 'rain') {
    const cover = mood === 'snow' ? 'Snow clouds are covering' : mood === 'rain' ? 'Rain clouds are covering' : 'Clouds are covering'
    return cover + ' the moon' + place + ' ' + when + ', but ' + she + '’s still there, ' + phaseBit + '.'
  }
  if (mood === 'partly') {
    return 'A few clouds are drifting past the moon' + place + ' ' + when + ', ' + phaseBit + '.'
  }
  return 'The sky' + place + ' is clear ' + when + ', and the moon is ' + phaseBit + '.'
}

function mockWeather(kind: string): Weather | null {
  const base = { precipitation: 0, temperature: -3, sunrise: '2027-01-01T08:05', sunset: '2027-01-01T17:15', localTime: '2027-01-01T21:00', isDay: false }
  if (kind === 'clear') return { ...base, cloudCover: 4, weatherCode: 0 }
  if (kind === 'cloudy') return { ...base, cloudCover: 96, weatherCode: 3 }
  if (kind === 'snow') return { ...base, cloudCover: 100, precipitation: 1.2, weatherCode: 73 }
  if (kind === 'rain') return { ...base, cloudCover: 92, precipitation: 1.4, weatherCode: 61, temperature: 4 }
  return null
}

const RAD = Math.PI / 180

function moonAltitude(date: Date, lat: number, lon: number): number {
  const jd = date.getTime() / 86400000 + 2440587.5
  const d = jd - 2451545.0
  const L = (218.316 + 13.176396 * d) * RAD
  const M = (134.963 + 13.064993 * d) * RAD
  const F = (93.272 + 13.229350 * d) * RAD
  const lonEcl = L + 6.289 * RAD * Math.sin(M)
  const latEcl = 5.128 * RAD * Math.sin(F)
  const eps = 23.4397 * RAD
  const ra = Math.atan2(Math.sin(lonEcl) * Math.cos(eps) - Math.tan(latEcl) * Math.sin(eps), Math.cos(lonEcl))
  const dec = Math.asin(Math.sin(latEcl) * Math.cos(eps) + Math.cos(latEcl) * Math.sin(eps) * Math.sin(lonEcl))
  const gmst = (280.46061837 + 360.98564736629 * d) * RAD
  const ha = gmst + lon * RAD - ra
  const alt = Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(ha))
  return alt / RAD
}

export async function loadLivingSky(options: {
  timeZone?: string
  mock?: string | null
}): Promise<LivingSkyData> {
  const timeZone = options.timeZone || DEFAULT_TZ
  const snap = getSkySnapshot(new Date(), timeZone)
  const moon = computeMoon(new Date())
  const phaseFraction = moon.ageDays / 29.530588853

  const viewer = await getViewer()
  const admin = viewer.kind === 'member' && viewer.role === 'admin'
  const allowMock = process.env.NODE_ENV !== 'production' || admin
  const mock = allowMock && options.mock ? mockWeather(options.mock) : null

  let town: string | null = null
  let place: Place | null = null
  let weather: Weather | null = mock

  if (!mock) {
    try {
      const locale = await getMemberLocale()
      const zip = locale.postalCode && /^[0-9]{5}$/.test(locale.postalCode) ? locale.postalCode : null
      if (zip) {
        place = await lookupZip(zip)
        if (place) {
          town = place.town
          weather = await fetchWeather(place.lat, place.lon)
        }
      }
    } catch {
      weather = null
    }
  } else if (options.mock) {
    try {
      const locale = await getMemberLocale()
      const zip = locale.postalCode && /^[0-9]{5}$/.test(locale.postalCode) ? locale.postalCode : null
      if (zip) {
        place = await lookupZip(zip)
        town = place?.town ?? null
      }
    } catch { /* preview still works without a town */ }
    if (!town && options.mock) town = null
  }

  const mood = moodFor(weather)
  const period = periodFor(weather, timeZone)
  let altitude: number | null = null
  if (place) {
    try { altitude = moonAltitude(new Date(), place.lat, place.lon) } catch { altitude = null }
  }

  let neutral = false
  try {
    const { getPrivacySettings } = await import('@/lib/data/pagan-features')
    neutral = !!(await getPrivacySettings()).neutralInApp
  } catch { neutral = false }

  return {
    phase: snap.moon.phase,
    phaseFraction,
    illumination: moon.illuminationPct,
    waxing: moon.waxing,
    altitude,
    mood,
    period,
    cloudCover: weather?.cloudCover ?? 0,
    town,
    line: lineFor(mood, period, town, snap.moon.phase, neutral),
    mocked: !!mock,
    weatherKnown: !!weather,
  }
}
