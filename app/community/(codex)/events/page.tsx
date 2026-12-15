import { page, H1, H2, muted, link } from '@/components/community/ui'
import EventList from '@/components/community/EventList'
import CalendarEmbed from '@/components/community/CalendarEmbed'
import { upcomingEvents, isBondFyre, SNAPSHOT } from '@/lib/community/codex'
import { SITE, CODEX_URL } from '@/lib/community/site'

export const dynamic = 'force-dynamic'

export default function Events() {
  const up = upcomingEvents(new Date(), 200)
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
      <EventList events={up} />
      {up.some(isBondFyre) ? <p style={muted}>Bond Fyre communal fires appear in the Codex but are not described on the public site pages.</p> : null}
      <H2>Live calendar</H2>
      <CalendarEmbed which="soul-care-sunday" title="Soul Care Sunday calendar" />
      <p style={muted}>
        Other calendars: <a href="/community/wytchcraft-night" style={link}>WytchCraft Night</a>, <a href="/community/wheel-of-the-year" style={link}>Wheel of the Year</a>.
        Public pages: <a href={SITE + '/community'} style={link} target="_blank" rel="noreferrer">community</a> · <a href={CODEX_URL} style={link} target="_blank" rel="noreferrer">live Codex</a>.
      </p>
    </main>
  )
}
