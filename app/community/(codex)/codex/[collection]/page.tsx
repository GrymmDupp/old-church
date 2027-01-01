import { notFound, redirect } from 'next/navigation'
import { page, H1, Card, muted, link } from '@/components/community/ui'
import { pdCodexFlags } from '@/lib/community/purple-door'
import { ToxicBadge } from '@/components/community/CareNotices'
import { collection, inCollection, DESCRIPTIONS, GUIDE, WHEEL_ALIASES, photoFor, colorSwatch } from '@/lib/community/codex'

export const dynamic = 'force-dynamic'

export default function Shelf({ params }: { params: { collection: string } }) {
  if (params.collection === 'moons') redirect('/community/resources/terms/terms-lunar-magic')
  const c = collection(params.collection)
  if (!c || c.id === 'guilds') notFound()
  const entries = inCollection(c.id)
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
