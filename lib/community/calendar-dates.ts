// Wheel of the Year and moon shelves: drop stale 2025 reference dates.
// Decision (Grymm, 2026-12-26): show only current/upcoming sabbat dates (2026/2027) plus the church's actual Ceremony Days.
import { SABBATS } from './sky'

export type DateField = { label: string; value: string }

const dayLabel = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

const todayDetroit = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Detroit' })

const sabbatKey = (s: string) => {
  const k = s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z]+/g, ' ').trim().split(' ')[0]
  return k === 'lughnasadh' ? 'lammas' : k
}

/** Next festival date (today or later, Detroit time) for a Wheel shelf entry, e.g. "wheel-imbolc" / "Imbolc". */
export function upcomingSabbatDate(idOrTitle: string, today = todayDetroit()): string | null {
  const key = sabbatKey(idOrTitle.replace(/^wheel-/, ''))
  const hit = SABBATS.find(s => s.date >= today && sabbatKey(s.slug) === key)
  return hit ? hit.date : null
}

const isStaleDateField = (f: DateField) => /^date\b/i.test(f.label) && /2025/.test(f.label + ' ' + f.value)

/**
 * Wheel entries: the 2025 reference date becomes the next festival date.
 * Moon entries: the 2025 date is removed (Sky & Wheel and the 2027 Planner carry the current moon dates).
 */
export function refreshCalendarFields<T extends DateField>(category: string, id: string, title: string, fields: T[]): T[] {
  if (category === 'wheel') {
    const next = upcomingSabbatDate(id.startsWith('wheel-') ? id : title)
    return fields.flatMap(f => {
      if (!/^date\b/i.test(f.label)) return [f]
      return next ? [{ ...f, label: 'Festival date', value: dayLabel(next) }] : []
    })
  }
  if (category === 'full-moons' || category === 'new-moons') return fields.filter(f => !isStaleDateField(f))
  if (category === 'peace') {
    // Pause for Peace is a line for each day of the year; show the day without the stale 2025 year.
    return fields.map(f => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f.value)
      if (!/^date\b/i.test(f.label) || !m || m[1] !== '2025') return f
      const d = new Date(f.value + 'T12:00:00')
      return { ...f, label: 'Day', value: d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) }
    })
  }
  return fields
}

/** Shelf names and blurbs without the stale year. */
export function currentCalendarName(name: string): string {
  return name.replace(/^2025 (Full|New) Moon$/, '$1 Moons').replace(/^(Full Moons|New Moons)\s+2025$/, '$1')
}
export function currentCalendarBlurb(blurb: string): string {
  return blurb.replace(/\s*of 2025/i, '')
}
