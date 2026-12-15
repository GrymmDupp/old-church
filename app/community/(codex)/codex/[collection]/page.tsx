import { notFound } from 'next/navigation'
import { page, H1, Card, muted, link } from '@/components/community/ui'
import { collection, inCollection, DESCRIPTIONS, GUIDE, WHEEL_ALIASES } from '@/lib/community/codex'

export const dynamic = 'force-dynamic'

export default function Shelf({ params }: { params: { collection: string } }) {
  const c = collection(params.collection)
  if (!c || c.id === 'guilds') notFound()
  const entries = inCollection(c.id)
  const sorted = ['peace', 'full-moons', 'new-moons', 'trees', 'wheel', 'zodiac'].includes(c.id) ? entries : entries.slice().sort((a, b) => a.title.localeCompare(b.title))
  return (
    <main style={page}>
      <p style={muted}><a href="/community/codex" style={link}>Codex</a> / {c.name}</p>
      <H1>{c.name}</H1>
      <p>{DESCRIPTIONS[c.id] ?? c.blurb}</p>
      {c.id === 'guide' ? <Card><p style={{ margin: 0 }}>{GUIDE.intro}</p></Card> : null}
      <p style={muted}>{sorted.length} entries.</p>
      <ul style={{ columns: sorted.length > 40 ? '2 260px' : 1, paddingLeft: 20 }}>
        {sorted.map(e => (
          <li key={e.id} style={{ marginBottom: 4 }}>
            <a href={'/community/codex/' + c.id + '/' + e.id} style={link}>{e.title.length > 90 ? e.title.slice(0, 90) + '…' : e.title}</a>
            {WHEEL_ALIASES[e.id] ? <span style={muted}> (also {WHEEL_ALIASES[e.id]})</span> : null}
          </li>
        ))}
      </ul>
    </main>
  )
}
