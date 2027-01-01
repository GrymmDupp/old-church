import { page, H1, Card, input, btn, muted, link } from '@/components/community/ui'
import { searchAll, KINDS, type Kind } from '@/lib/community/search-all'
import EmptySearchBeacon from '@/components/community/EmptySearchBeacon'
import { publishedCompendiumEntries } from '@/lib/data/compendium-generated'
import { generatedFields, generatedSummary, safePlate } from '@/lib/community/glossarium'
import { normalizeGloss } from '@/lib/community/glossarium-shared'
import { glossCategoryArt } from '@/lib/community/glossarium-art'

export const dynamic = 'force-dynamic'

export default async function Search({ searchParams }: { searchParams: { q?: string; k?: string } }) {
  const q = (searchParams.q ?? '').slice(0, 100)
  const requested = searchParams.k === 'resource' ? 'codex' : searchParams.k
  const kind = KINDS.find(k => k.id === requested)?.id as Kind | undefined
  const generated = q ? await publishedCompendiumEntries() : []
  const words = normalizeGloss(q).split(/ +/).filter(Boolean)
  const generatedHits = generated.filter(e => {
    const text = normalizeGloss([e.name, e.category, generatedSummary(e), ...generatedFields(e).map(f => f.label + ' ' + f.value)].join(' '))
    return words.length > 0 && words.every(w => text.includes(w))
  }).map(e => ({
    kind: 'codex' as const,
    tag: 'Compendium',
    title: e.name,
    summary: generatedSummary(e),
    href: '/community/codex/term/' + e.slug,
    image: safePlate(e.plate_image_url) ?? glossCategoryArt(e.category).src,
  }))
  const find = (k?: Kind) => [...(!k || k === 'codex' ? generatedHits : []), ...searchAll(q, k)]
  const results = q ? find(kind) : []
  const counts = q ? Object.fromEntries(KINDS.map(k => [k.id, find(k.id).length])) : {}
  const href = (k?: string) => '/community/search?' + new URLSearchParams({ q, ...(k ? { k } : {}) }).toString()
  return (
    <main style={page}>
      <H1>Search</H1>
      <form action="/community/search" method="get" style={{ display: 'flex', gap: 8, margin: '12px 0 12px' }}>
        {kind ? <input type="hidden" name="k" value={kind} /> : null}
        <input name="q" defaultValue={q} placeholder="A plant, a stone, a festival, a word, a guild, a class" style={input} />
        <button type="submit" style={btn}>Search</button>
      </form>
      {q ? (
        <p style={{ marginTop: 0 }}>
          <a href={href()} style={{ ...link, fontWeight: kind ? 400 : 700 }}>All</a>
          {KINDS.map(k => (counts as Record<string, number>)[k.id] ? <span key={k.id}> · <a href={href(k.id)} style={{ ...link, fontWeight: kind === k.id ? 700 : 400 }}>{k.label} ({(counts as Record<string, number>)[k.id]})</a></span> : null)}
        </p>
      ) : null}
      {q && results.length === 0 ? <EmptySearchBeacon query={q} /> : null}
      {q ? <p style={muted}>{results.length} result{results.length === 1 ? '' : 's'} for “{q}”.</p> : null}
      {results.slice(0, 120).map((h, i) => (
        <Card key={h.href + i} style={{ marginBottom: 10, padding: 14, display: 'flex', gap: 14 }}>
          {h.image ? <div style={{ flex: '0 0 64px' }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={h.image} alt="" width={64} height={64} loading="lazy" referrerPolicy="no-referrer" style={{ objectFit: 'cover', borderRadius: 'var(--radius)' }} /></div> : null}
          <div>
            <a href={h.href} style={{ ...link, fontWeight: 600 }}>{h.title}</a>
            <span style={muted}> · {h.tag}</span>
            <div style={{ fontSize: 15 }}>{h.summary.length > 180 ? h.summary.slice(0, 180) + '…' : h.summary}</div>
          </div>
        </Card>
      ))}
    </main>
  )
}
