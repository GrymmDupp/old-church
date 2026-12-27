// Church events: the Codex calendar merged with the Event Media Packs from Drive, matched by date and nothing else.
import packsJson from '@/data/community/events/packs.json'
import { EVENTS, fmtTime, TZ, type ChurchEvent } from './codex'
import { pdEventByDate, type PdEvent } from './purple-door'
import { festivalName } from './festival-names'

export type Pack = {
  date: string; title: string; source: string; driveFolderName: string; folders: { name: string; id: string }[]
  time: { day: string; start: string; end: string } | null; place: string | null; blurb: string; body: string
  schedule: { time: string; what: string; where: string }[]; images: { name: string; driveFileId: string }[]
  rsvpLink: string | null; rsvpNote: string
}
export type CEvent = {
  id: string; date: string; title: string; place: string; startLabel: string | null; endLabel: string | null
  codex?: ChurchEvent; pack?: Pack; conflicts: string[]; summary: string
  /** Media matched by the Purple Door Database Keeper batch (Events.json), by date. */
  media?: PdEvent
}
function minutesOf(label: string | null): number {
  const m = label?.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i)
  if (!m) return 0
  let h = Number(m[1]) % 12
  if (/pm/i.test(m[3])) h += 12
  return h * 60 + Number(m[2])
}
export const PACKS = packsJson as unknown as Pack[]

const PLACE = 'The Old Church with the Purple Door, 101 Main St, Horton, MI'
const CALENDAR_ADDITIONS: Omit<CEvent, 'conflicts'>[] = [
  { id: 'oc-2027-01-14-wytch-craft', date: '2027-01-14', title: 'Wytch Craft Night', place: PLACE, startLabel: '6:00 PM', endLabel: '9:00 PM', summary: 'Monthly Wytch Craft Night at The Old Church. Drop-in rate $20 per session.' },
  { id: 'oc-2027-01-31-drum-sound', date: '2027-01-31', title: 'Drum & Sound Meditation: Imbolc Attunement', place: PLACE, startLabel: '7:30 PM', endLabel: '9:30 PM', summary: 'Monthly drumming and sound bath meditation aligned with the Imbolc season.' },
  { id: 'oc-2027-02-05-bond-fyre', date: '2027-02-05', title: 'Bond Fyre: Aquarius New Moon Communal Fire', place: PLACE, startLabel: '5:30 PM', endLabel: '7:30 PM', summary: 'Communal Bond Fyre gathering at sunset to honor the Aquarius New Moon.' },
  { id: 'oc-2027-02-11-wytch-craft', date: '2027-02-11', title: 'Wytch Craft Night', place: PLACE, startLabel: '6:00 PM', endLabel: '9:00 PM', summary: 'Monthly Wytch Craft Night at The Old Church. Drop-in rate $20 per session.' },
  { id: 'oc-2027-02-20-bond-fyre', date: '2027-02-20', title: 'Bond Fyre: Full Snow Moon Communal Fire', place: PLACE, startLabel: '6:00 PM', endLabel: '8:00 PM', summary: 'Communal Bond Fyre gathering at sunset to honor the Full Snow Moon.' },
]

const dayKey = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ })
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

export const CEVENTS: CEvent[] = (() => {
  const out = new Map<string, CEvent>()
  for (const e of EVENTS) {
    const date = dayKey(e.start)
    out.set(e.id, { id: e.id, date, title: e.title, place: e.place, startLabel: fmtTime(e.start), endLabel: fmtTime(e.end), codex: e, conflicts: [], summary: e.blurb })
  }
  for (const p of PACKS) {
    const same = Array.from(out.values()).find(c => c.date === p.date && c.codex)
    if (same) {
      same.pack = p
      if (!same.summary || same.summary.length < 20) same.summary = p.blurb
      if (norm(same.title) !== norm(p.title)) same.conflicts.push('Title: the Compendium calls it "' + same.title + '"; the event pack calls it "' + p.title + '".')
      if (p.time && (norm(p.time.start) !== norm(same.startLabel ?? '') || norm(p.time.end) !== norm(same.endLabel ?? '')))
        same.conflicts.push('Time: the Compendium lists ' + same.startLabel + ' to ' + same.endLabel + '; the event pack lists ' + p.time.start + ' to ' + p.time.end + '. Both are shown; confirm which is right.')
    } else {
      out.set('pack-' + p.date, {
        id: 'pack-' + p.date, date: p.date, title: p.title, place: p.place ?? 'The Old Church with the Purple Door, Horton',
        startLabel: p.time?.start ?? null, endLabel: p.time?.end ?? null, pack: p, summary: p.blurb || p.body.split('\n')[0] || '',
        conflicts: ['Only in the Drive event pack; the Compendium calendar has no event on this date.'],
      })
    }
  }
  // Public Old Church gatherings from the church calendar that the Dec 15 Compendium snapshot does not list.
  // Stable ids so RSVPs (community_event_rsvps.event_id) keep pointing at the same gathering.
  for (const x of CALENDAR_ADDITIONS) {
    const dup = Array.from(out.values()).some(c => c.date === x.date && norm(c.title) === norm(x.title))
    if (!dup) out.set(x.id, { ...x, conflicts: [] })
  }
  for (const c of Array.from(out.values())) { const m = pdEventByDate(c.date); if (m) c.media = m }
  for (const c of Array.from(out.values())) c.title = festivalName(c.title)
  return Array.from(out.values()).sort((a, b) => a.date.localeCompare(b.date) || minutesOf(a.startLabel) - minutesOf(b.startLabel))
})()

export const todayDate = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: TZ })
export const cevent = (id: string) => CEVENTS.find(e => e.id === id)
export const upcomingCEvents = (from = new Date(), limit = 100) => CEVENTS.filter(e => e.date >= todayDate(from)).slice(0, limit)
export const earlierCEvents = (from = new Date()) => CEVENTS.filter(e => e.date < todayDate(from) && e.pack).slice(-6)
export const dayLabel = (date: string) => new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
