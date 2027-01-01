import { page, H1, H2, Card, muted, link } from '@/components/community/ui'

export const dynamic = 'force-dynamic'

export const metadata = { title: 'The Community Garden Network · The Old Church with the Purple Door' }

const STEPS: { title: string; text: string }[] = [
  { title: 'Plant', text: 'Participating families plant together, choosing what each garden can grow well and what the community pantry can use.' },
  { title: 'Tend', text: 'Gardens are tended together. Families host work parties around each garden’s needs, from preparing beds to weeding and watering.' },
  { title: 'Harvest', text: 'When the gardens ripen, families harvest together and share the work and the abundance.' },
  { title: 'Process & preserve', text: 'Harvests are processed and preserved together, so food from the growing season carries the community through the year.' },
  { title: 'Share through The Old Church', text: 'Preservation and pantry distribution are coordinated through The Old Church, so what the network grows reaches the families who need it.' },
]

// The Community Garden Network: Grymm's cooperative model across a network of family gardens.
export default function GardenNetworkPage() {
  return (
    <main style={page}>
      <p style={muted}><a href="/community" style={link}>Community</a> / <a href="/community/resources" style={link}>Resources</a></p>
      <H1>The Community Garden Network</H1>
      <p>The Community Garden Network is a cooperative of participating families who plant, tend, harvest, process, and preserve together across a network of gardens.</p>
      <p>Rather than one garden in one place, the network links many gardens. Each garden hosts work parties around its own needs, and the families share the labor, the harvest, and the skills. Preservation and pantry distribution are coordinated through The Old Church with the Purple Door.</p>
      <H2>How the cooperative works</H2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14 }}>
        {STEPS.map((s, i) => (
          <Card key={s.title} style={{ marginBottom: 0, borderColor: '#d4a496' }}>
            <strong style={{ color: '#8f5b52' }}>{i + 1}. {s.title}</strong>
            <p style={{ margin: '6px 0 0' }}>{s.text}</p>
          </Card>
        ))}
      </div>
      <H2>Guilds tending the network</H2>
      <p>
        The network is tied to the <a href="/community/guilds/guilds-eco-guild" style={link}>Eco Guild</a>, the <a href="/community/guilds/guilds-herbalist-guild" style={link}>Herbalist Guild</a>, and the <a href="/community/guilds/guilds-forager-guild" style={link}>Forager Guild</a>.
      </p>
      <p style={muted}>Work party dates and ways to join a garden will be shared here as they are scheduled.</p>
    </main>
  )
}
