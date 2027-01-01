import { notFound, redirect } from 'next/navigation'
import { page, H1, Card, muted, link } from '@/components/community/ui'
import { pdCodexFlags } from '@/lib/community/purple-door'
import { ToxicBadge } from '@/components/community/CareNotices'
import { collection, inCollection, DESCRIPTIONS, GUIDE, WHEEL_ALIASES, photoFor, colorSwatch } from '@/lib/community/codex'
import { rcategory, inCategory } from '@/lib/community/resources'
import { compendiumHrefForResource, isResourceOnlyShelf } from '@/lib/community/compendium-routes'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

export default async function Shelf({ params }: { params: { collection: string } }) {
  if (params.collection === 'moons') redirect('/community/codex/terms/terms-lunar-magic')
  if (isResourceOnlyShelf(params.collection)) {
    const shelf = rcategory(params.collection)
    if (!shelf) notFound()
    const teen = shelf.id === 'traditions-paths' && !!(await getMinorProfileStatus())?.isMinor
    const all = inCategory(shelf.id)
    const visible = teen ? all.filter(r => r.explore_your_path === true && r.teen_safe === true && !r.toxic) : all
    const sorted = visible.slice().sort((a, b) => a.title.localeCompare(b.title))
    return (
      <main style={page}>
        <p style={muted}><a href="/community/codex" style={link}>The Purple Door Compendium</a> / {shelf.name}</p>
        <H1>{shelf.name}</H1>
        {shelf.id === 'traditions-paths' ? <p>Explore your path here. Every tradition on this shelf is a starting point for learning, and you can read at your own pace.</p> : null}
        {shelf.id === 'worts' ? <p>Discover the magical uses, mantras, and stories of each herb.</p> : null}
        <p style={muted}>This shelf has {sorted.length} {sorted.length === 1 ? 'entry' : 'entries'} for you to explore.</p>
        <div>
          {sorted.map(r => (
            <Card key={r.id} style={{ marginBottom: 10, padding: 14, display: 'flex', gap: 14, alignItems: 'center' }}>
              {r.photo || r.plate ? (
                <div style={{ width: 72, flex: '0 0 72px' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.plate ?? r.photo} alt="" width={72} height={72} loading="lazy" referrerPolicy="no-referrer" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 'var(--radius)', background: '#1e0c23' }} />
                </div>
              ) : null}
              <div>
                <a href={compendiumHrefForResource(r)} style={{ ...link, fontWeight: 600 }}>{r.title}</a>
                {r.toxic ? <ToxicBadge /> : null}
                {r.summary ? <div style={{ fontSize: 15, marginTop: 2 }}>{r.summary.length > 200 ? r.summary.slice(0, 200) + '…' : r.summary}</div> : null}
              </div>
            </Card>
          ))}
        </div>
      </main>
    )
  }
  const c = collection(params.collection)
  if (!c || c.id === 'guilds') notFound()
  const listed = inCollection(c.id)
  const listedIds = new Set(listed.map(e => e.id))
  const extras = inCategory(c.id).filter(r => !listedIds.has(r.id) && !(r.codexId && listedIds.has(r.codexId)))
  const entries = [
    ...listed,
    ...extras.map(r => ({ id: r.id, collection: c.id, title: r.title, summary: r.summary, fields: r.fields })),
  ]
  const sorted = ['peace', 'full-moons', 'new-moons', 'trees', 'wheel', 'zodiac'].includes(c.id) ? entries : entries.slice().sort((a, b) => a.title.localeCompare(b.title))
  const hasVisuals = c.id === 'colors' || sorted.some(e => !!photoFor(e))
  return (
    <main style={page}>
      <p style={muted}><a href="/community/codex" style={link}>Compendium</a> / {c.name}</p>
      <H1>{c.name}</H1>
      <p>{DESCRIPTIONS[c.id] ?? c.blurb}</p>
      {c.id === 'guide' ? <Card><p style={{ margin: 0 }}>{GUIDE.intro}</p></Card> : null}
      <p style={muted}>{sorted.length} entries.</p>
      {hasVisuals ? (
        <div>
          {sorted.map(e => {
            const img = photoFor(e)
            const swatch = c.id === 'colors' ? colorSwatch(e.title) : undefined
            return (
              <Card key={e.id} style={{ marginBottom: 10, padding: 14, display: 'flex', gap: 14, alignItems: 'center' }}>
                {img ? (
                  <div style={{ width: 72, flex: '0 0 72px' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img} alt="" width={72} height={72} loading="lazy" referrerPolicy="no-referrer" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 'var(--radius)', background: 'var(--surface)' }} />
                  </div>
                ) : swatch ? (
                  <div aria-hidden="true" style={{ width: 72, height: 72, flex: '0 0 72px', borderRadius: 'var(--radius)', background: swatch, border: '1px solid var(--line)' }} />
                ) : null}
                <div>
                  <a href={'/community/codex/' + c.id + '/' + e.id} style={{ ...link, fontWeight: 600 }}>{e.title}</a>{pdCodexFlags(e.id).toxic ? <ToxicBadge /> : null}
                  {WHEEL_ALIASES[e.id] ? <span style={muted}> (also {WHEEL_ALIASES[e.id]})</span> : null}
                  {e.summary ? <div style={{ fontSize: 15, marginTop: 2 }}>{e.summary.length > 200 ? e.summary.slice(0, 200) + '…' : e.summary}</div> : null}
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <ul style={{ columns: sorted.length > 40 ? '2 260px' : 1, paddingLeft: 20 }}>
          {sorted.map(e => (
            <li key={e.id} style={{ marginBottom: 4 }}>
              <a href={'/community/codex/' + c.id + '/' + e.id} style={link}>{e.title.length > 90 ? e.title.slice(0, 90) + '…' : e.title}</a>{pdCodexFlags(e.id).toxic ? <ToxicBadge /> : null}
              {WHEEL_ALIASES[e.id] ? <span style={muted}> (also {WHEEL_ALIASES[e.id]})</span> : null}
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
