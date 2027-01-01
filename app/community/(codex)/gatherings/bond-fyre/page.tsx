import { page, H1, H2, Card, Facts, muted, link } from '@/components/community/ui'
import EventCards from '@/components/community/EventCards'
import { ART, LOCATION, kindOf, upcomingGatherings } from '@/lib/community/gatherings'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'Bond Fyre · The Old Church with the Purple Door' }

// Bond Fyre: featured communal fire gathering, alongside Soul Care Sunday and WytchCraft Night.
export default function BondFyrePage() {
  const upcoming = upcomingGatherings(new Date()).filter(e => kindOf(e.title) === 'bond-fyre')
  return (
    <main style={page}>
      <p style={muted}><a href="/community/events" style={link}>Gatherings</a></p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ART.bondFyre} alt="Bond Fyre artwork" style={{ width: '100%', maxHeight: 360, objectFit: 'cover', borderRadius: 'var(--radius)', border: '1px solid #d4a49666' }} />
      <H1>Bond Fyre</H1>
      <p>Bond Fyre is our communal fire gathering at The Old Church with the Purple Door in Horton, Michigan. Around each new and full moon, we gather at sunset and circle the flames together.</p>
      <p>The fire is a place to slow down, share warmth, and remember what holds a community together. We bring intentions, stories, songs, and quiet company, and we leave with the simple bond of having sat together through the turning seasons.</p>
      <Card>
        <Facts items={[
          { label: 'When', value: 'We meet at sunset around each new and full moon. You can find upcoming dates on this page and on the events calendar.' },
          { label: 'Where', value: LOCATION + '. Street parking is available on both sides of the road.' },
          { label: 'Weather', value: 'We gather outdoors when the weather allows and move indoors if it doesn’t.' },
          { label: 'What to bring', value: 'Dress warmly and bring a chair or blanket if you like. Come as you are.' },
        ]} />
      </Card>
      <H2>Upcoming Bond Fyres</H2>
      {upcoming.length ? <EventCards events={upcoming} /> : <p style={muted}>We haven’t announced the next Bond Fyre yet. Please check back soon.</p>}
      <p style={{ marginTop: 24 }}>
        Other featured gatherings: <a href="/community/soul-care-sunday" style={link}>Soul Care Sunday</a> · <a href="/community/wytchcraft-night" style={link}>WytchCraft Night</a> · <a href="/community/events" style={link}>All gatherings</a>
      </p>
    </main>
  )
}
