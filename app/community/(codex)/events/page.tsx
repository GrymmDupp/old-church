import { page, H1, H2, muted, link } from '@/components/community/ui'
import EventCards from '@/components/community/EventCards'
import CalendarEmbed from '@/components/community/CalendarEmbed'
import { SNAPSHOT } from '@/lib/community/codex'
import { upcomingCEvents, earlierCEvents, CEVENTS } from '@/lib/community/events'
import { SITE, CODEX_URL } from '@/lib/community/site'
import { Card, Facts } from '@/components/community/ui'
import { SABBATS_2027, sabbatDayLabel, astroLabel } from '@/lib/community/purple-door'

export const dynamic = 'force-dynamic'

export default function Events() {
  const up = upcomingCEvents(new Date(), 200)
  const earlier = earlierCEvents()
  return (
    <main style={page}>
      <H1>Events</H1>
      <p style={muted}>Times are Eastern. Church events listed below come from the Purple Door Codex (snapshot {new Date(SNAPSHOT.fetchedAt).toLocaleDateString('en-US', { timeZone: 'America/Detroit' })}); standing gatherings are on their own pages.</p>
      <H2>Standing gatherings</H2>
      <ul>
        <li><a href="/community/soul-care-sunday" style={link}>Soul Care Sunday</a>: every Sunday, noon or 5:00 PM (rotates).</li>
        <li><a href="/community/wytchcraft-night" style={link}>WytchCraft Night</a>: second Thursday, 6:00 to 9:00 PM.</li>
        <li><a href="/community/wheel-of-the-year" style={link}>Wheel of the Year</a>: Ceremony Days near the eight festivals.</li>
        <li><a href="/community/drumming-and-sound" style={link}>Drumming and Sound</a>: coming soon.</li>
      </ul>
      <H2>Listed events</H2>
      <EventCards events={up} />
      {up.some(e => /^Bond Fyre/i.test(e.title)) ? <p style={muted}>Bond Fyre communal fires appear in the Codex and the event packs but are not described on the public site pages.</p> : null}
      {earlier.length ? <><H2>Earlier this month</H2><EventCards events={earlier} /></> : null}
      <p style={muted}>{CEVENTS.filter(e => e.pack).length} events have a Drive event pack (matched to the Codex by date only). Where the two disagree the card says so.</p>
      {SABBATS_2027.length ? (
        <>
          <H2>Wheel of the Year 2027 dates</H2>
          <p style={muted}>The eight festivals on their 2027 dates. These are the festival dates, not church gatherings; Ceremony Days are listed above when they are scheduled. Solstice and equinox times are the astronomical moments (USNO, Detroit time).</p>
          <Card><Facts items={SABBATS_2027.map(s => ({ label: s.title, value: sabbatDayLabel(s.date) + (s.time ? ' · ' + s.time : '') + (astroLabel(s.astroTime) ? ' · ' + (/solstice/i.test(s.dateBasis ?? '') ? 'solstice' : 'equinox') + ' at ' + astroLabel(s.astroTime) : '') }))} /></Card>
          <p style={muted}>More on each festival: <a href="/community/wheel-of-the-year" style={link}>Wheel of the Year</a>.</p>
        </>
      ) : null}
      <H2>Live calendar</H2>
      <CalendarEmbed which="soul-care-sunday" title="Soul Care Sunday calendar" />
      <p style={muted}>
        Other calendars: <a href="/community/wytchcraft-night" style={link}>WytchCraft Night</a>, <a href="/community/wheel-of-the-year" style={link}>Wheel of the Year</a>.
        Public pages: <a href={SITE + '/community'} style={link} target="_blank" rel="noreferrer">community</a> · <a href={CODEX_URL} style={link} target="_blank" rel="noreferrer">live Codex</a>.
      </p>
    </main>
  )
}
