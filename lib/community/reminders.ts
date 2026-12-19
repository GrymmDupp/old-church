// Opt-in Moon & Sabbat Reminders helpers (client + server safe, zero external API keys).

export type Hemisphere = 'north' | 'south'

export interface MemberReminderPrefs {
  enabled: boolean
  fullMoon: boolean
  fullMoonEve: boolean
  newMoon: boolean
  sabbats: boolean
  sabbatsLeadDays: 0 | 1 | 3
  wheelOfWeek: boolean
  hemisphere: Hemisphere
  deliveryHour: number // 8..20
  timezone: string
  quietWeekdays: number[] // 0=Sun..6=Sat
}

export const DEFAULT_REMINDER_PREFS: MemberReminderPrefs = {
  enabled: false,
  fullMoon: false,
  fullMoonEve: false,
  newMoon: false,
  sabbats: false,
  sabbatsLeadDays: 0,
  wheelOfWeek: false,
  hemisphere: 'north',
  deliveryHour: 9,
  timezone: 'America/Detroit',
  quietWeekdays: [],
}

export interface PushSubscriptionSummary {
  id: string
  deviceLabel: string | null
  endpointHost: string
  createdAt: string
  lastSuccessAt: string | null
}

export interface UpcomingReminderItem {
  dateIso: string
  kind: 'full_moon' | 'full_moon_eve' | 'new_moon' | 'sabbat' | 'wheel'
  label: string
  standardTitle: string
  standardBody: string
  discreetTitle: string
  discreetBody: string
  quietDaySkipped: boolean
}

const NORTH_SABBATS: { key: string; name: string; month: number; day: number }[] = [
  { key: 'imbolc', name: 'Imbolc', month: 2, day: 1 },
  { key: 'ostara', name: 'Ostara (Spring Equinox)', month: 3, day: 20 },
  { key: 'beltane', name: 'Beltane', month: 5, day: 1 },
  { key: 'litha', name: 'Litha (Summer Solstice)', month: 6, day: 21 },
  { key: 'lammas', name: 'Lammas / Lughnasadh', month: 8, day: 1 },
  { key: 'mabon', name: 'Mabon (Autumn Equinox)', month: 9, day: 22 },
  { key: 'samhain', name: 'Samhain', month: 10, day: 31 },
  { key: 'yule', name: 'Yule (Winter Solstice)', month: 12, day: 21 },
]

// Southern Hemisphere swaps the 8 Sabbats by ~6 months (Yule near June 21, Litha near Dec 21).
const SOUTH_SABBATS: { key: string; name: string; month: number; day: number }[] = [
  { key: 'lammas', name: 'Lammas / Lughnasadh', month: 2, day: 1 },
  { key: 'mabon', name: 'Mabon (Autumn Equinox)', month: 3, day: 20 },
  { key: 'samhain', name: 'Samhain', month: 5, day: 1 },
  { key: 'yule', name: 'Yule (Winter Solstice)', month: 6, day: 21 },
  { key: 'imbolc', name: 'Imbolc', month: 8, day: 1 },
  { key: 'ostara', name: 'Ostara (Spring Equinox)', month: 9, day: 22 },
  { key: 'beltane', name: 'Beltane', month: 10, day: 31 },
  { key: 'litha', name: 'Litha (Summer Solstice)', month: 12, day: 21 },
]

// Known astronomical New Moon reference (UTC): 2026-01-18T19:52:00Z; synodic month = 29.530588853 days.
const REF_NEW_MOON_MS = Date.UTC(2026, 0, 18, 19, 52, 0)
const SYNODIC_MS = 29.530588853 * 86400 * 1000

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86400 * 1000)
}

export function sabbatsForHemisphere(hemisphere: Hemisphere) {
  return hemisphere === 'south' ? SOUTH_SABBATS : NORTH_SABBATS
}

export function computeUpcomingReminders(
  prefs: MemberReminderPrefs,
  now: Date = new Date(),
  horizonDays = 95
): UpcomingReminderItem[] {
  const items: UpcomingReminderItem[] = []
  const startMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const endMs = startMs + horizonDays * 86400 * 1000
  const quietSet = new Set(prefs.quietWeekdays)

  // 1. Lunations (New Moon, Full Moon, Full Moon Eve)
  const kStart = Math.floor((startMs - REF_NEW_MOON_MS) / SYNODIC_MS) - 1
  for (let k = kStart; k <= kStart + 5; k++) {
    const newMoonDate = new Date(REF_NEW_MOON_MS + k * SYNODIC_MS)
    const fullMoonDate = new Date(REF_NEW_MOON_MS + (k + 0.5) * SYNODIC_MS)

    if (prefs.newMoon && newMoonDate.getTime() >= startMs && newMoonDate.getTime() <= endMs) {
      items.push({
        dateIso: toIsoDate(newMoonDate),
        kind: 'new_moon',
        label: 'New Moon',
        standardTitle: 'New Moon today',
        standardBody: 'A quiet dark moon for setting intentions. Open Today’s Sky & Wheel.',
        discreetTitle: 'Monthly calendar note',
        discreetBody: 'A scheduled check-in is ready in your notes.',
        quietDaySkipped: quietSet.has(newMoonDate.getUTCDay()),
      })
    }
    if (prefs.fullMoonEve) {
      const eveDate = addDays(fullMoonDate, -1)
      if (eveDate.getTime() >= startMs && eveDate.getTime() <= endMs) {
        items.push({
          dateIso: toIsoDate(eveDate),
          kind: 'full_moon_eve',
          label: 'Full Moon Eve',
          standardTitle: 'Full Moon tomorrow',
          standardBody: 'Full Moon arrives tomorrow — prepare water, tools, or a quiet reflection.',
          discreetTitle: 'Calendar reminder',
          discreetBody: 'Upcoming scheduled date tomorrow in your notes.',
          quietDaySkipped: quietSet.has(eveDate.getUTCDay()),
        })
      }
    }
    if (prefs.fullMoon && fullMoonDate.getTime() >= startMs && fullMoonDate.getTime() <= endMs) {
      items.push({
        dateIso: toIsoDate(fullMoonDate),
        kind: 'full_moon',
        label: 'Full Moon',
        standardTitle: 'Full Moon tonight',
        standardBody: 'Check Today’s Sky & Wheel for tonight’s moon notes and correspondences.',
        discreetTitle: 'Monthly calendar note',
        discreetBody: 'Your scheduled monthly note is ready to open.',
        quietDaySkipped: quietSet.has(fullMoonDate.getUTCDay()),
      })
    }
  }

  // 2. Sabbats (with hemisphere swap & lead days)
  if (prefs.sabbats) {
    const sabbats = sabbatsForHemisphere(prefs.hemisphere)
    const years = [now.getUTCFullYear(), now.getUTCFullYear() + 1]
    for (const yr of years) {
      for (const s of sabbats) {
        const sabbatDate = new Date(Date.UTC(yr, s.month - 1, s.day, 12, 0, 0))
        const notifyDate = prefs.sabbatsLeadDays > 0 ? addDays(sabbatDate, -prefs.sabbatsLeadDays) : sabbatDate
        if (notifyDate.getTime() >= startMs && notifyDate.getTime() <= endMs) {
          const leadText =
            prefs.sabbatsLeadDays === 0
              ? 'today'
              : prefs.sabbatsLeadDays === 1
                ? 'tomorrow'
                : `in ${prefs.sabbatsLeadDays} days`
          items.push({
            dateIso: toIsoDate(notifyDate),
            kind: 'sabbat',
            label: prefs.sabbatsLeadDays > 0 ? `${s.name} (${leadText})` : s.name,
            standardTitle: `${s.name} is ${leadText}`,
            standardBody: `Open Today’s Sky & Wheel for seasonal Purple Door Compendium notes (${prefs.hemisphere === 'south' ? 'Southern' : 'Northern'} Hemisphere).`,
            discreetTitle: 'Seasonal check-in',
            discreetBody: 'A seasonal bookmark on your calendar is coming up.',
            quietDaySkipped: quietSet.has(notifyDate.getUTCDay()),
          })
        }
      }
    }
  }

  // 3. Wheel of the Week (next 7 days preview if enabled)
  if (prefs.wheelOfWeek) {
    const wheelNames = [
      'Soul Care Sunday',
      'Majickal Monday',
      'Tarot Tuesday',
      'Wortcunning Wednesday',
      'Theosophy Thursday',
      'Folklore Friday',
      'Supernatural Saturday',
    ]
    for (let d = 0; d < 7; d++) {
      const dt = addDays(new Date(startMs + 12 * 3600 * 1000), d)
      const wd = dt.getUTCDay()
      const name = wheelNames[wd]
      items.push({
        dateIso: toIsoDate(dt),
        kind: 'wheel',
        label: name,
        standardTitle: name,
        standardBody: 'Open Today’s Sky & Wheel for today’s guild focus.',
        discreetTitle: 'Daily notes check-in',
        discreetBody: 'Your daily field note prompt is ready.',
        quietDaySkipped: quietSet.has(wd),
      })
    }
  }

  return items.sort((a, b) => a.dateIso.localeCompare(b.dateIso))
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
