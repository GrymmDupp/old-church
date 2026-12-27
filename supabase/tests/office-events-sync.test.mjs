// Unit tests for Office Event Dashboard migration, wedding separation & Google Calendar auto-sync classifier.
// Usage: node supabase/tests/office-events-sync.test.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  classifyCalendarBatch, classifyCalendarEvent, VENUE_BUSY_LABEL,
} from '../../lib/admin/calendar-classifier.ts'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
let fail = 0
const check = (name, ok, detail = '') => {
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  -> ' + detail))
  if (!ok) fail++
}

// 1. Strict wedding / private booking isolation (synthetic test names ONLY)
const syntheticPrivateCases = [
  { id: 'priv-1', summary: 'SOFT HOLD - ExampleAlpha / ExampleBeta', start: { date: '2027-01-09' }, end: { date: '2027-01-11' }, description: 'Celebrations Wedding Chapel soft hold; couple@example.test' },
  { id: 'priv-2', summary: 'Celebrations Wedding Chapel Ceremony', start: { dateTime: '2027-05-15T14:00:00-04:00' }, end: { dateTime: '2027-05-15T20:00:00-04:00' }, attendees: [{ email: 'secret@example.test' }] },
  { id: 'priv-3', summary: 'Bridal Suite Walkthrough & Venue Tour', start: { dateTime: '2027-04-02T11:00:00-04:00' }, end: { dateTime: '2027-04-02T12:00:00-04:00' } },
  { id: 'priv-4', summary: 'Full Moon Evening — Private Booking', start: { dateTime: '2027-06-19T18:00:00-04:00' }, end: { dateTime: '2027-06-19T22:00:00-04:00' }, description: 'Reserved for ExampleGamma family' },
  { id: 'priv-5', summary: 'Rehearsal Dinner', start: { dateTime: '2027-07-16T17:00:00-04:00' }, end: { dateTime: '2027-07-16T21:00:00-04:00' } },
  { id: 'priv-6', summary: 'Elopement Consultation — ExampleDelta', start: { dateTime: '2027-02-14T13:00:00-05:00' }, end: { dateTime: '2027-02-14T14:00:00-05:00' } },
  { id: 'priv-7', summary: 'Soul Care Weekend Block', description: 'Actually a wedding ceremony booking for ExampleEpsilon', start: { date: '2027-08-07' }, end: { date: '2027-08-09' } },
]

for (const ev of syntheticPrivateCases) {
  const res = classifyCalendarEvent(ev)
  check('private classified as venue_busy: ' + ev.id, res.kind === 'venue_busy', JSON.stringify(res))
  const serialized = JSON.stringify(res)
  check('zero names/titles/emails/descriptions leaked: ' + ev.id,
    !/Example|secret@|couple@|Walkthrough|Rehearsal|Elopement|Celebrations|SOFT HOLD|Bridal/i.test(serialized),
    serialized
  )
  check('exact fixed label: ' + ev.id, res.kind === 'venue_busy' && res.label === VENUE_BUSY_LABEL, String(res.label))
}

// Verify all-day exclusive end date adjustment (Jan 9-11 -> Jan 9 to Jan 10 inclusive)
const hold = classifyCalendarEvent(syntheticPrivateCases[0])
check('all-day hold adjusts Google exclusive end date', hold.kind === 'venue_busy' && hold.busyDate === '2027-01-09' && hold.busyEndDate === '2027-01-10', JSON.stringify(hold))

// 2. Community gatherings pass cleanly (including "Ceremony Fyre"!)
const communityCases = [
  { id: 'g1', summary: 'Bond Fyre: Pisces New Moon Communal Fire', start: { dateTime: '2027-03-04T17:30:00-05:00' }, end: { dateTime: '2027-03-04T19:30:00-05:00' }, description: 'Bring a couple of extra chairs if you like.' },
  { id: 'g2', summary: 'Wytch Craft Night', start: { dateTime: '2027-03-11T18:00:00-05:00' }, end: { dateTime: '2027-03-11T21:00:00-05:00' } },
  { id: 'g3', summary: 'Wheel of the Year: Ostara Spring Equinox Gathering & Ceremony Fyre', start: { dateTime: '2027-03-21T12:00:00-04:00' }, end: { dateTime: '2027-03-21T20:00:00-04:00' } },
  { id: 'g4', summary: 'Drum & Sound Meditation: Ostara Equinox Attunement', start: { dateTime: '2027-03-21T19:30:00-04:00' }, end: { dateTime: '2027-03-21T21:30:00-04:00' } },
  { id: 'g5', summary: 'Soul Care Sunday Brunch: Spring Renewal', start: { dateTime: '2027-04-04T17:00:00-04:00' }, end: { dateTime: '2027-04-04T19:00:00-04:00' } },
]
for (const ev of communityCases) {
  const res = classifyCalendarEvent(ev)
  check('community allowed: ' + ev.id, res.kind === 'community', JSON.stringify(res))
}
const ostara = classifyCalendarEvent(communityCases[2])
check('Ceremony Fyre maps to wheel-of-the-year & ostara art', ostara.kind === 'community' && ostara.series === 'wheel-of-the-year' && ostara.imageUrl === '/events/type-ostara.jpg', JSON.stringify(ostara))

// 3. Noise/marketing/school blocks are ignored
const ignoreCases = [
  { id: 'ig1', summary: 'TOC - Google Business Post Draft', start: { dateTime: '2027-01-05T10:00:00-05:00' } },
  { id: 'ig2', summary: 'CWC - Email blast scheduling', start: { dateTime: '2027-01-06T10:00:00-05:00' } },
  { id: 'ig3', summary: 'Dentist Appointment', start: { dateTime: '2027-01-12T09:00:00-05:00' } },
  { id: 'ig4', summary: 'Hanover-Horton Spring Break', start: { date: '2027-03-29' }, end: { date: '2027-04-03' } },
  { id: 'ig5', summary: 'BTV - Edit footage', start: { dateTime: '2027-01-13T14:00:00-05:00' } },
]
for (const ev of ignoreCases) {
  const res = classifyCalendarEvent(ev)
  check('noise ignored: ' + ev.id, res.kind === 'ignore', JSON.stringify(res))
}

// 4. Batch classification guarantees ZERO private strings anywhere in output
const batch = classifyCalendarBatch([...syntheticPrivateCases, ...communityCases, ...ignoreCases])
check('batch counts exact (5 comm / 7 busy / 5 ignored)',
  batch.communityEvents.length === 5 && batch.venueBusyDates.length === 7 && batch.ignoredCount === 5,
  JSON.stringify({ c: batch.communityEvents.length, b: batch.venueBusyDates.length, i: batch.ignoredCount })
)
check('serialized batch contains ZERO private terms',
  !/Example|secret@|couple@|Walkthrough|Rehearsal|Elopement|Celebrations|SOFT HOLD|Bridal/i.test(JSON.stringify(batch))
)

// 5. Migration integrity checks
const mig = read('supabase/migrations/20261227140000_office_event_dashboard.sql')
check('migration creates community_events, office_event_notes, office_venue_busy_dates, office_calendar_sync_log',
  /create table if not exists public\.community_events/.test(mig) &&
  /create table if not exists public\.office_event_notes/.test(mig) &&
  /create table if not exists public\.office_venue_busy_dates/.test(mig) &&
  /create table if not exists public\.office_calendar_sync_log/.test(mig)
)
check('office_venue_busy_dates CHECK enforces exact anonymous label', /check \(label = 'Venue busy — private booking'\)/.test(mig))
check('community_events has NO office_notes column (kept in admin-only table)', !/^\s*office_notes\s+/m.test(mig.split('create table if not exists public.office_event_notes')[0]))
check('migration enables RLS on all 4 new tables', (mig.match(/enable row level security/g) ?? []).length >= 4)
check('migration wraps is_admin() and is_community_participant() in (select ...)',
  /\(select public\.is_admin\(\)\)/.test(mig) && /\(select public\.is_community_participant\(\)\)/.test(mig) &&
  !/[^(]public\.is_admin\(\)/.test(mig.replace(/\(select public\.is_admin\(\)\)/g, ''))
)
check('migration never references bookings, couples, payments, or calendar_milestones in SQL code',
  !/(references|from|join|into|table)s+(public.)?(bookings|couples|payments|calendar_milestones)/i.test(mig)
)
check('migration seeds all 5 March 2027 gatherings',
  ['oce-2027-03-04-bond-fyre', 'oce-2027-03-11-wytch-craft', 'oce-2027-03-21-ostara', 'oce-2027-03-21-drum-sound', 'oce-2027-03-22-bond-fyre'].every(id => mig.includes("'" + id + "'"))
)
check('migration preserves existing live RSVP IDs',
  ['pack-2026-12-19', 'lko2t1fbtfn91kg3u5gs1sgf40', 'ovumd6b73nj2vfsoejler5ke4c', 'vqalvhhfr1kbbl4u5p0l24m724', 'nbl42trtpd0o6jroor5qe36uoo'].every(id => mig.includes("'" + id + "'"))
)
check('migration widens RSVP status and keeps legacy interested', /'going', 'interested', 'maybe', 'waitlist', 'not_going'/.test(mig))
check('migration RPC counts interested + maybe together', /r\.status in \('interested', 'maybe'\)/.test(mig))

// 6. Seed count = 29 unique rows
const seedIds = [...mig.matchAll(/^  \(\n    '([^']+)',/gm)].map(m => m[1])
check('migration seeds exactly 29 unique gatherings (24 existing + 5 March 2027)', seedIds.length === 29 && new Set(seedIds).size === 29, String(seedIds.length))

// 7. No user-facing "Codex" copy in Office Event Dashboard UI
const uiFiles = [
  'components/admin/OfficeEventsClient.tsx',
  'components/admin/OfficeEventForm.tsx',
  'components/admin/OfficeEventDetailClient.tsx',
  'app/admin/events/page.tsx',
  'app/admin/events/new/page.tsx',
  'app/admin/events/[id]/page.tsx',
].map(read).join('\n')
check('zero user-facing "Codex" wording in Office Event Dashboard UI', !/\bcodex\b/i.test(uiFiles))

console.log(fail ? '\n' + fail + ' failed' : '\nall office events & calendar sync checks passed')
process.exit(fail ? 1 : 0)
