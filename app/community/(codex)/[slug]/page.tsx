import { notFound } from 'next/navigation'
import { page, H1, H2, Card, Facts, Source, muted, link, grid } from '@/components/community/ui'
import { sectionBySlug, SECTIONS, SITE } from '@/lib/community/site'
import { WHEEL_ALIASES, inCollection, upcomingEvents, isSoulCareEvent, isWheelEvent, fmtDay, fmtTime, entry } from '@/lib/community/codex'
import CalendarEmbed from '@/components/community/CalendarEmbed'
import EventList from '@/components/community/EventList'
import { sabbat2027For, sabbatDayLabel, astroLabel, SABBATS_2027 } from '@/lib/community/purple-door'

export const dynamic = 'force-dynamic'
const SLUGS = ['soul-care-sunday', 'wytchcraft-night', 'wheel-of-the-year', 'drumming-and-sound']

export default function SectionPage({ params }: { params: { slug: string } }) {
  if (!SLUGS.includes(params.slug)) notFound()
  const s = sectionBySlug(params.slug)
  if (!s) notFound()
  const now = new Date()
  const artisan = entry('guilds-artisan-guild')

  return (
    <main style={page}>
      {s.image ? <img src={s.image} alt={s.title} style={{ width: '100%', maxHeight: 360, objectFit: 'cover', borderRadius: 'var(--radius)' }} /> : null}
      <H1>{s.title}</H1>
      {s.comingSoon ? <p style={{ ...muted, fontWeight: 600 }}>We are preparing this gathering and will share the dates on our events calendar.</p> : null}
      {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      {s.facts ? <Card><Facts items={s.facts} /></Card> : null}

      {s.slug === 'soul-care-sunday' ? (
        <>
          <H2>Upcoming Soul Care Sundays</H2>
          <p style={muted}>Here are some of our upcoming Soul Care Sunday gatherings. Come share a meal and a quiet moment with your neighbors.</p>
          <EventList events={upcomingEvents(now, 200).filter(isSoulCareEvent).slice(0, 6)} />
          <H2>Calendar</H2>
          <CalendarEmbed which="soul-care-sunday" title="Soul Care Sunday calendar" />
        </>
      ) : null}

      {s.slug === 'wytchcraft-night' ? (
        <>
          <p>Led by the <a href={'/community/guilds/' + (artisan?.id ?? '')} style={link}>Artisan Guild</a>, who would love to welcome you.</p>
          <H2>Calendar</H2>
          <CalendarEmbed which="wytchcraft-night" title="WytchCraft Night calendar" />
        </>
      ) : null}

      {s.slug === 'wheel-of-the-year' ? (
        <>
          <H2>Upcoming Ceremony Days</H2>
          <EventList events={upcomingEvents(now, 200).filter(isWheelEvent)} empty="We haven’t announced the next Ceremony Day yet. Please check the events calendar again soon." />
          <H2>The eight festivals</H2>
          <p style={muted}>
            Each card tells you about one of the eight seasonal festivals and when it comes around again. Our Ceremony Days run from noon to 8:00 PM, with a shared potluck feast and an evening of fire, drumming, and sound. You can find our festival gatherings on the events calendar.
          </p>
          <div style={grid}>
            {inCollection('wheel').map(w => {
              const get = (l: string) => w.fields.find(f => f.label === l)?.value
              const alias = WHEEL_ALIASES[w.id]
              return (
                <Card key={w.id} style={{ marginBottom: 0 }}>
                  <strong style={{ color: 'var(--accent)' }}>{w.title}</strong>
                  {alias ? <div style={muted}>You may also see this festival called {alias}.</div> : null}
                  <div style={muted}>{get('Season')}{get('Festival date') ? ' · ' + get('Festival date') : ''}</div>
                  {(() => { const s = sabbat2027For(w.title); return s && astroLabel(s.astroTime) ? <div style={{ marginTop: 4 }}><strong>2027: {sabbatDayLabel(s.date)}</strong>{astroLabel(s.astroTime) ? <span style={muted}> · {/solstice/i.test(s.dateBasis ?? '') ? 'solstice' : 'equinox'} at {astroLabel(s.astroTime)} (Detroit time)</span> : null}</div> : null })()}
                  <p style={{ margin: '8px 0 4px' }}>{get('Meaning')}</p>
                  <a href={'/community/codex/wheel/' + w.id} style={link}>More</a>
                </Card>
              )
            })}
          </div>
          <H2>Calendar</H2>
          <CalendarEmbed which="wheel-of-the-year" title="Wheel of the Year calendar" />
        </>
      ) : null}

      <p style={{ ...muted, marginTop: 28 }}>
        You can also visit <a href={SITE + '/' + (s.slug === 'wytchcraft-night' ? 'wytchcraftnight' : s.slug === 'wheel-of-the-year' ? 'wheeloftheyear' : s.slug === 'soul-care-sunday' ? 'soul-care-sunday' : 'community')} style={link} target="_blank" rel="noreferrer">
          this page on our main website
        </a>, where you’ll find the latest public information about this gathering.
      </p>
      <p><a href="/community" style={link}>Back to the community home</a></p>
    </main>
  )
}
