// Pure, deterministic Google Calendar event classifier for The Old Church with the Purple Door.
// STRICT WEDDING SEPARATION:
// - Private Celebrations Wedding Chapel holds, tours, rehearsals, and bookings sit on the SAME
//   primary Google Calendar as community gatherings.
// - Private items are classified FIRST and stripped of ALL titles, descriptions, emails, locations,
//   and attendees — leaving ONLY anonymous date/time slots labeled 'Venue busy — private booking'.
// - No 'server-only' import so Node unit tests can import this module directly.

export type GatheringSeries =
  | 'soul-care'
  | 'bond-fyre'
  | 'wytch-craft'
  | 'wheel-of-the-year'
  | 'drum-sound'
  | 'classes'
  | 'community'

export type RawGoogleCalendarEvent = {
  id?: string
  event_id?: string
  summary?: string | null
  title?: string | null
  description?: string | null
  location?: string | null
  status?: string | null
  start?: string | { dateTime?: string | null; date?: string | null } | null
  end?: string | { dateTime?: string | null; date?: string | null } | null
  start_time?: string | null
  end_time?: string | null
  attendees?: unknown
  creator?: unknown
  organizer?: unknown
}

export type ClassifiedCommunityEvent = {
  kind: 'community'
  id: string
  googleEventId: string
  title: string
  series: GatheringSeries
  startAt: string
  endAt: string | null
  allDay: boolean
  dateStr: string
  timeLabel: string | null
  location: string
  blurb: string
  body: string
  imageUrl: string
  status: 'published' | 'canceled'
}

export type ClassifiedVenueBusy = {
  kind: 'venue_busy'
  googleEventId: string
  startAt: string
  endAt: string | null
  busyDate: string
  busyEndDate: string | null
  allDay: boolean
  label: 'Venue busy — private booking'
  source: 'google_calendar'
}

export type ClassifiedIgnored = {
  kind: 'ignore'
}

export type ClassificationResult = ClassifiedCommunityEvent | ClassifiedVenueBusy | ClassifiedIgnored

export const VENUE_BUSY_LABEL = 'Venue busy — private booking' as const
export const DEFAULT_LOCATION = 'The Old Church with the Purple Door, 101 Main St, Horton, MI'
const TZ = 'America/Detroit'

// Private/wedding detection runs FIRST. Never match bare "ceremony" (used by "Ceremony Fyre").
const PRIVATE_TITLE_RE =
  /\b(celebrations\s+wedding|wedding|bridal|bride|groom|elopement|soft\s*hold|venue\s*hold|chapel\s*hold|private\s+(booking|event|ceremony|hold|rental|gathering|tour)|rehearsal|venue\s*tour|bridal\s*tour|couple|engaged|marriage|deposit\s*due|final\s*payment|consult(ation)?|walkthrough|site\s*visit|booked|reserved\s*for)\b/i

const PRIVATE_DESC_RE =
  /\b(celebrations\s+wedding\s+chapel|wedding\s+ceremony|wedding\s+booking|wedding\s+client|bridal\s+(suite|party|shower)|elopement|soft\s*hold|private\s+(booking|event|chapel\s+hold|rental)|rehearsal\s+dinner|wedding\s+rehearsal|engaged\s+couple|wedding\s+couple|couple\s+tour|deposit\s+due|final\s+payment)\b/i

// Internal marketing / office / school / personal noise to ignore
const IGNORE_TITLE_RE =
  /\b(toc\s*[-:]|btv\s*[-:]|cwc\s*[-:]|google\s*business|marketing|seo\b|posting|email\s*blast|newsletter\s*draft|payroll|tax(es)?|bookkeeping|dentist|doctor|vet\b|grooming|school\s*board|no\s*school|early\s*release|spring\s*break|winter\s*break|thanksgiving\s*break|hanover-horton|grocery|errands)\b/i

// Community gathering allowlist (strictly public Old Church gatherings)
const COMMUNITY_TITLE_RE =
  /\b(soul\s*care|bond\s*fyre|bond-fyre|wytch\s*craft|witch\s*craft|wheel\s*of\s*the\s*year|drum\s*(&|and)\s*sound|drum\s*circle|sound\s*bath|sound\s*meditation|imbolc|ostara|beltane|litha|lughnasadh|lammas|mabon|samhain|yule|solstice|equinox|longest\s*night|sabbat|kilted\s*santa|full\s+[a-z]+\s+moon|new\s+moon|candlemaking|candle\s*making|herb\s*walk|tarot\s*night|divination\s*night|craft\s*night|friends\s*giving|workshop|class\b|open\s*house|community\s*gathering|potluck)\b/i

function extractStartEnd(raw: RawGoogleCalendarEvent['start']): { iso: string | null; allDay: boolean } {
  if (!raw) return { iso: null, allDay: false }
  if (typeof raw === 'string') {
    const allDay = /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())
    return { iso: raw.trim(), allDay }
  }
  if (raw.dateTime) return { iso: raw.dateTime.trim(), allDay: false }
  if (raw.date) return { iso: raw.date.trim(), allDay: true }
  return { iso: null, allDay: false }
}

function toDetroitDateStr(isoOrDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate
  return new Date(isoOrDate).toLocaleDateString('en-CA', { timeZone: TZ })
}

function addDays(dateStr: string, delta: number): string {
  const d = new Date(dateStr + 'T12:00:00Z')
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0, 10)
}

function toStartAtTimestamptz(isoOrDate: string, allDay: boolean): string {
  if (allDay && /^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) {
    return isoOrDate + 'T12:00:00Z'
  }
  const d = new Date(isoOrDate)
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString()
}

function fmtEtTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-US', {
    timeZone: TZ,
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function seriesOfTitle(title: string): GatheringSeries {
  const t = title.toLowerCase()
  if (/drum|sound/.test(t)) return 'drum-sound'
  if (/bond\s*fyre|bond-fyre/.test(t)) return 'bond-fyre'
  if (/wytch\s*craft|witch\s*craft|craft\s*night/.test(t)) return 'wytch-craft'
  if (/wheel\s*of\s*the\s*year|imbolc|ostara|beltane|litha|lughnasadh|lammas|mabon|samhain|yule|solstice|equinox|longest\s*night|sabbat/.test(t)) {
    return 'wheel-of-the-year'
  }
  if (/soul\s*care|friends\s*giving/.test(t)) return 'soul-care'
  if (/workshop|class|candlemaking|candle\s*making/.test(t)) return 'classes'
  return 'community'
}

export function defaultArtForSeries(series: GatheringSeries, title: string): string {
  if (series === 'wheel-of-the-year') {
    if (/imbolc/i.test(title)) return '/events/type-imbolc.jpg'
    if (/ostara/i.test(title)) return '/events/type-ostara.jpg'
    if (/litha/i.test(title)) return '/events/type-litha.jpg'
    if (/samhain/i.test(title)) return '/events/type-samhain.jpg'
    if (/yule|solstice|longest night/i.test(title)) return '/events/type-yule.jpg'
    return '/events/type-wheel-of-the-year.jpg'
  }
  const map: Record<GatheringSeries, string> = {
    'soul-care': '/events/type-soul-care.jpg',
    'bond-fyre': '/events/type-bond-fyre.jpg',
    'wytch-craft': '/events/type-wytch-craft.jpg',
    'wheel-of-the-year': '/events/type-wheel-of-the-year.jpg',
    'drum-sound': '/events/type-drum-circle.jpg',
    'classes': '/events/type-classes.jpg',
    'community': '/events/chapel-purple-doors.jpg',
  }
  return map[series]
}

export function slugifyEventTitle(title: string, series: GatheringSeries): string {
  if (series === 'bond-fyre') return 'bond-fyre'
  if (series === 'wytch-craft') return 'wytch-craft'
  if (series === 'drum-sound') return 'drum-sound'
  if (series === 'wheel-of-the-year') {
    const sabbat = title.toLowerCase().match(/\b(imbolc|ostara|beltane|litha|lughnasadh|lammas|mabon|samhain|yule)\b/)
    if (sabbat) return sabbat[1]
  }
  const s = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return s || series
}

function cleanPlainText(input: string | null | undefined, maxLen: number): string {
  if (!input) return ''
  return input
    .replace(/<[^>]+>/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen)
}

/**
 * Classifies one raw Google Calendar event into:
 * - 'venue_busy': anonymous date/time slot only (ALL names/titles/descriptions/attendees stripped)
 * - 'community': public gathering eligible for public.community_events
 * - 'ignore': personal/admin/marketing noise
 */
export function classifyCalendarEvent(ev: RawGoogleCalendarEvent): ClassificationResult {
  const googleEventId = String(ev.id ?? ev.event_id ?? '').trim()
  if (!googleEventId) return { kind: 'ignore' }

  const title = String(ev.summary ?? ev.title ?? '').trim()
  const desc = String(ev.description ?? '').trim()
  const startInfo = extractStartEnd(ev.start ?? ev.start_time)
  const endInfo = extractStartEnd(ev.end ?? ev.end_time)
  if (!startInfo.iso) return { kind: 'ignore' }

  // 1. STRICT PRIVATE / WEDDING CHECK FIRST (wins over everything else, even if title mentions "moon" or "ceremony").
  const isPrivate = PRIVATE_TITLE_RE.test(title) || PRIVATE_DESC_RE.test(desc)
  if (isPrivate) {
    const allDay = startInfo.allDay
    const busyDate = toDetroitDateStr(startInfo.iso)
    let busyEndDate: string | null = busyDate
    if (endInfo.iso) {
      const rawEnd = toDetroitDateStr(endInfo.iso)
      // Google Calendar all-day end dates are EXCLUSIVE (e.g. Jan 9–11 means Jan 9 and Jan 10 inclusive).
      if (allDay && rawEnd > busyDate) busyEndDate = addDays(rawEnd, -1)
      else busyEndDate = rawEnd >= busyDate ? rawEnd : busyDate
    }
    return {
      kind: 'venue_busy',
      googleEventId,
      startAt: toStartAtTimestamptz(startInfo.iso, allDay),
      endAt: endInfo.iso ? toStartAtTimestamptz(endInfo.iso, allDay) : null,
      busyDate,
      busyEndDate,
      allDay,
      label: VENUE_BUSY_LABEL,
      source: 'google_calendar',
    }
  }

  // 2. Ignore internal marketing / admin / school / personal blocks
  if (!title || IGNORE_TITLE_RE.test(title)) return { kind: 'ignore' }

  // 3. Require explicit community gathering match
  if (!COMMUNITY_TITLE_RE.test(title)) return { kind: 'ignore' }

  const allDay = startInfo.allDay
  const dateStr = toDetroitDateStr(startInfo.iso)
  const startAt = toStartAtTimestamptz(startInfo.iso, allDay)
  const endAt = endInfo.iso ? toStartAtTimestamptz(endInfo.iso, allDay) : null
  const timeLabel = allDay
    ? 'All day'
    : endAt
      ? fmtEtTime(startAt) + ' – ' + fmtEtTime(endAt)
      : fmtEtTime(startAt)

  const series = seriesOfTitle(title)
  const slug = slugifyEventTitle(title, series)
  const body = cleanPlainText(desc, 20000)
  const blurb = cleanPlainText(body.split(/\n\n/)[0] || title, 400)
  const location = cleanPlainText(ev.location, 240) || DEFAULT_LOCATION

  return {
    kind: 'community',
    id: `oce-${dateStr}-${slug}`,
    googleEventId,
    title: title.slice(0, 240),
    series,
    startAt,
    endAt,
    allDay,
    dateStr,
    timeLabel,
    location,
    blurb,
    body,
    imageUrl: defaultArtForSeries(series, title),
    status: ev.status === 'cancelled' || ev.status === 'canceled' ? 'canceled' : 'published',
  }
}

export function classifyCalendarBatch(events: RawGoogleCalendarEvent[]): {
  communityEvents: ClassifiedCommunityEvent[]
  venueBusyDates: ClassifiedVenueBusy[]
  ignoredCount: number
} {
  const communityEvents: ClassifiedCommunityEvent[] = []
  const venueBusyDates: ClassifiedVenueBusy[] = []
  let ignoredCount = 0

  for (const ev of events) {
    const res = classifyCalendarEvent(ev)
    if (res.kind === 'community') communityEvents.push(res)
    else if (res.kind === 'venue_busy') venueBusyDates.push(res)
    else ignoredCount++
  }

  return { communityEvents, venueBusyDates, ignoredCount }
}
