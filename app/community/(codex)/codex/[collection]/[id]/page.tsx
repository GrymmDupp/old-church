import { notFound } from 'next/navigation'
import { page, H1, Card, Facts, muted, link } from '@/components/community/ui'
import { entry, collection, search, WHEEL_ALIASES } from '@/lib/community/codex'

export const dynamic = 'force-dynamic'

export default function EntryPage({ params }: { params: { collection: string; id: string } }) {
  const e = entry(params.id)
  if (!e || e.collection !== params.collection || e.collection === 'guilds') notFound()
  const c = collection(e.collection)
  const related = e.collection === 'peace' ? [] : search(e.title, undefined, 8).filter(r => r.id !== e.id && r.collection !== 'peace').slice(0, 6)
  return (
    <main style={page}>
      <p style={muted}><a href="/community/codex" style={link}>Codex</a> / <a href={'/community/codex/' + e.collection} style={link}>{c?.name}</a></p>
      <H1>{e.title}</H1>
      {WHEEL_ALIASES[e.id] ? <p style={muted}>Our public Wheel of the Year page calls this festival {WHEEL_ALIASES[e.id]}.</p> : null}
      <Card><Facts items={e.fields} /></Card>
      {related.length ? (
        <>
          <h3 style={{ color: 'var(--accent)' }}>Also in the Codex</h3>
          <ul>{related.map(r => <li key={r.id}><a href={'/community/codex/' + r.collection + '/' + r.id} style={link}>{r.title}</a> <span style={muted}>· {collection(r.collection)?.name}</span></li>)}</ul>
        </>
      ) : null}
    </main>
  )
}
