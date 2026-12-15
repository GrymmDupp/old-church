import { page, H1, Card, input, btn, muted, link } from '@/components/community/ui'
import { search, collection } from '@/lib/community/codex'

export const dynamic = 'force-dynamic'

export default function Search({ searchParams }: { searchParams: { q?: string; c?: string } }) {
  const q = (searchParams.q ?? '').slice(0, 100)
  const results = q ? search(q, searchParams.c) : []
  return (
    <main style={page}>
      <H1>Search the Codex</H1>
      <form action="/community/search" method="get" style={{ display: 'flex', gap: 8, margin: '12px 0 20px' }}>
        <input name="q" defaultValue={q} placeholder="Search anything spiritual: a plant, a stone, a festival, a word" style={input} />
        <button type="submit" style={btn}>Search</button>
      </form>
      {q ? <p style={muted}>{results.length} result{results.length === 1 ? '' : 's'} for “{q}”.</p> : null}
      {results.map(e => (
        <Card key={e.id} style={{ marginBottom: 10, padding: 14 }}>
          <a href={'/community/codex/' + e.collection + '/' + e.id} style={{ ...link, fontWeight: 600 }}>{e.title}</a>
          <span style={muted}> · {collection(e.collection)?.name}</span>
          <div style={{ fontSize: 15 }}>{e.summary.length > 180 ? e.summary.slice(0, 180) + '…' : e.summary}</div>
        </Card>
      ))}
    </main>
  )
}
