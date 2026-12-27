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
      {s.comingSoon ? <p style={{ ...muted, fontWeight: 600 }}>Coming soon (as marked on the public site).</p> : null}
      {s.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      {s.facts ? <Card><Facts items={s.facts} /></Card> : null}

      {s.slug === 'soul-care-sunday' ? (
        <>
          <H2>Themed gatherings from the Compendium</H2>
          <p style={muted}>The Compendium lists themed Soul Care Sundays (it does not list every Sunday). The calendar below is the church’s own.</p>
          <EventList events={upcomingEvents(now, 200).filter(isSoulCareEvent).slice(0, 6)} />
          <H2>Calendar</H2>
          <CalendarEmbed which="soul-care-sunday" title="Soul Care Sunday calendar" />
        </>
      ) : null}

      {s.slug === 'wytchcraft-night' ? (
        <>
          <p>Led by the <a href={'/community/guilds/' + (artisan?.id ?? '')} style={link}>Artisan Guild</a>.</p>
          <H2>Calendar</H2>
          <CalendarEmbed which="wytchcraft-night" title="WytchCraft Night calendar" />
        </>
      ) : null}

      {s.slug === 'wheel-of-the-year' ? (
        <>
          <H2>Ceremony Days (from the Compendium events)</H2>
          <EventList events={upcomingEvents(now, 200).filter(isWheelEvent)} empty="No Ceremony Days are listed in the Compendium snapshot." />
          <H2>The eight festivals</H2>
          <p style={muted}>
            Festival details are from the Compendium. Each card shows the festival’s next date. Ceremony Days run from Noon to 8:00 PM, with a full potluck feast and an evening Ceremony Fyre / Drum &amp; Sound; our Ceremony Days are listed above and on the calendar below.
          </p>
          <div style={grid}>
            {inCollection('wheel').map(w => {
              const get = (l: string) => w.fields.find(f => f.label === l)?.value
              const alias = WHEEL_ALIASES[w.id]
              return (
                <Card key={w.id} style={{ marginBottom: 0 }}>
                  <strong style={{ color: 'var(--accent)' }}>{w.title}</strong>
                  {alias ? <div style={muted}>Our public page calls this festival {alias}.</div> : null}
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
        Wording from the public site: <a href={SITE + '/' + (s.slug === 'wytchcraft-night' ? 'wytchcraftnight' : s.slug === 'wheel-of-the-year' ? 'wheeloftheyear' : s.slug === 'soul-care-sunday' ? 'soul-care-sunday' : 'community')} style={link} target="_blank" rel="noreferrer">
          {SITE + '/' + (s.slug === 'wytchcraft-night' ? 'wytchcraftnight' : s.slug === 'wheel-of-the-year' ? 'wheeloftheyear' : s.slug === 'soul-care-sunday' ? 'soul-care-sunday' : 'community')}
        </a>. If anything here differs from that page, the public page is the reference.
      </p>
      <p><a href="/community" style={link}>Back to the community home</a></p>
    </main>
  )
}
