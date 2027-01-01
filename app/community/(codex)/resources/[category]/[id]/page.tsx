import { notFound } from 'next/navigation'
import { page, H1, H2, Card, Facts, muted, link } from '@/components/community/ui'
import { resource, rcategory, intentionsFor, resource as byId, RESOURCES, type Resource } from '@/lib/community/resources'
import { entry as codexEntry } from '@/lib/community/codex'
import Photo from '@/components/community/Photo'
import { ToxicBanner, CultureNotice } from '@/components/community/CareNotices'
import { isBookmarked } from '@/lib/data/pagan-features'
import BookmarkButton from '@/components/community/BookmarkButton'
import CompendiumShopLine from '@/components/shop/CompendiumShopLine'
import TraditionEntry from '@/components/community/TraditionEntry'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

function Worts({ r }: { r: Resource }) {
  if (!r.worts?.length) return null
  return (
    <>
      <H2>Majickal attributes, mantras and lore</H2>
      {r.worts.map((w, i) => (
        <Card key={i} style={{ marginBottom: 10, padding: 14 }}>
          <strong>{w.attribute}</strong>{w.mantra ? <em> · “{w.mantra}”</em> : null}
          {w.recipe ? <div style={muted}>{w.recipe}</div> : null}
          <p style={{ margin: '6px 0 0' }}>{w.lore}</p>
        </Card>
      ))}
      <p style={muted}>You’ll find more about this and other herbs in our herb collection.</p>
    </>
  )
}

export default async function ResourcePage({ params }: { params: { category: string; id: string } }) {
  const r = resource(params.id)
  if (!r || r.category !== params.category) notFound()
  if (r.category === 'traditions-paths') {
    const teen = !!(await getMinorProfileStatus())?.isMinor
    if (teen && (r.teen_safe !== true || r.toxic)) notFound()
    return <TraditionEntry r={r} teen={teen} />
  }
  const c = rcategory(r.category)!
  const codex = r.codexId ? codexEntry(r.codexId) : undefined
  const named = intentionsFor(r.id)
  const wortsEntry = r.wortsId ? byId(r.wortsId) : undefined
  const plant = r.plantId ? byId(r.plantId) : undefined
  return (
    <main style={page}>
      <p style={muted}><a href="/community/resources" style={link}>Resources</a> / <a href={'/community/resources/' + c.id} style={link}>{c.name}</a></p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <H1>{r.title}</H1>
        <BookmarkButton targetKind="codex" targetId={r.codexId ?? r.id} saved={await isBookmarked('codex', r.codexId ?? r.id)} returnTo={'/community/resources/' + c.id + '/' + r.id} />
      </div>
      {r.toxic || r.warning ? <ToxicBanner warning={r.warning} /> : null}
      {r.cultureNotice ? <CultureNotice text={r.cultureNotice} /> : null}
      <Photo r={r} />
      {['plants', 'baneful', 'worts', 'trees', 'minerals', 'deities', 'wheel', 'full-moons', 'new-moons', 'tools'].includes(r.category) ? (
        <CompendiumShopLine id={r.id} name={r.title} />
      ) : null}
      {r.category === 'mantras' ? (
        <div>{(r.quotes ?? []).map((q, i) => <blockquote key={i} style={{ borderLeft: '3px solid var(--accent)', margin: '12px 0', paddingLeft: 14 }}>{q}</blockquote>)}</div>
      ) : r.fields.length ? <Card><Facts items={r.fields} /></Card> : null}
      {r.body ? (
        <>
          <H2>About</H2>
          {r.body.split(/\n\s*\n/).map((para, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{para}</p>)}
        </>
      ) : null}
      {r.details ? (
        <Card style={{ padding: 14 }}>
          <Facts items={r.details.split(/\s*\|\s*/).map(x => { const i = x.indexOf(':'); return i > 0 ? { label: x.slice(0, i).trim(), value: x.slice(i + 1).trim() } : { label: 'Note', value: x.trim() } }).filter(f => f.value)} />
        </Card>
      ) : null}
      {r.crossLinks?.length ? (() => {
        const linked = r.crossLinks!.map(id => ({ id, r: byId(id) ?? RESOURCES.find(x => x.pdId === id) })).filter(x => x.r && x.r.id !== r.id)
        return linked.length ? (
          <>
            <H2>Linked entries</H2>
            <p>{linked.map((x, i) => <span key={x.id}>{i ? ' · ' : ''}<a href={'/community/resources/' + x.r!.category + '/' + x.r!.id} style={link}>{x.r!.title}</a></span>)}</p>
          </>
        ) : null
      })() : null}
      {r.category === 'intentions' ? (
        <>
          <H2>Things associated with “{r.title}”</H2>
          {(r.links ?? []).length === 0 ? <p style={muted}>We haven’t added anything for this intention yet, but you’re welcome to explore our other shelves.</p> : (
            Object.entries((r.links ?? []).reduce<Record<string, NonNullable<Resource['links']>>>((a, l) => { (a[l.category] ??= []).push(l); return a }, {})).map(([cat, ls]) => (
              <section key={cat}>
                <h3 style={{ color: 'var(--accent)', marginBottom: 4 }}>{cat} <span style={muted}>({ls.length})</span></h3>
                <ul style={{ marginTop: 0 }}>
                  {ls.map((l, i) => (
                    <li key={i}>
                      {l.resourceId ? <a href={'/community/resources/' + (byId(l.resourceId)?.category ?? '') + '/' + l.resourceId} style={link}>{l.name}</a> : l.name}
                      {l.why ? <span style={muted}> · {l.why}</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      ) : null}
      {r.category === 'worts' ? <Worts r={r} /> : null}
      {wortsEntry ? <p><a href={'/community/resources/worts/' + wortsEntry.id} style={link}>Majickal attributes, mantras and lore for {r.title} (Worts A-Z)</a></p> : null}
      {plant ? <p><a href={'/community/resources/plants/' + plant.id} style={link}>{plant.title} in Plant Majick</a></p> : null}
      {named.length ? (
        <>
          <H2>Named under these intentions</H2>
          <p>{named.map((n, i) => <span key={n.id}>{i ? ', ' : ''}<a href={'/community/resources/intentions/' + n.id} style={link}>{n.title}</a></span>)}</p>
        </>
      ) : null}
      {codex ? <p style={muted}>Also in the Compendium: <a href={'/community/codex/' + codex.collection + '/' + codex.id} style={link}>{codex.title}</a>.</p> : null}
      <p style={muted}>{r.pdId && r.id === r.pdId && !r.codexId ? 'From the Purple Door Compendium, ' : 'From the Purple Door Data Base tab '}“{c.tab}”.</p>
    </main>
  )
}
