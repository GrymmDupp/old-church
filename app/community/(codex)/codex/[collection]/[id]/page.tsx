import { notFound, redirect } from 'next/navigation'
import { page, H1, Card, Facts, muted, link } from '@/components/community/ui'
import { pdCodexFlags } from '@/lib/community/purple-door'
import { ToxicBanner, CultureNotice } from '@/components/community/CareNotices'
import { entry, collection, search, WHEEL_ALIASES, photoFor, photoCreditFor, colorSwatch } from '@/lib/community/codex'
import { isBookmarked } from '@/lib/data/pagan-features'
import BookmarkButton from '@/components/community/BookmarkButton'
import CompendiumShopLine from '@/components/shop/CompendiumShopLine'
import ResourceEntryView from '@/components/community/ResourceEntryView'
import { resource } from '@/lib/community/resources'
import { compendiumHrefForResource, resourceForCodexEntry } from '@/lib/community/compendium-routes'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'

export default async function EntryPage({ params }: { params: { collection: string; id: string } }) {
  const e = entry(params.id)
  if (!e || e.collection !== params.collection || e.collection === 'guilds') {
    const r = resource(params.id)
    if (!r || r.category !== params.collection) notFound()
    const canonical = compendiumHrefForResource(r)
    const here = '/community/codex/' + params.collection + '/' + params.id
    if (canonical !== here) redirect(canonical)
    if (r.category === 'traditions-paths') {
      const teen = !!(await getMinorProfileStatus())?.isMinor
      if (teen && (r.teen_safe !== true || r.toxic)) notFound()
    }
    return <ResourceEntryView r={r} />
  }
  const c = collection(e.collection)
  const img = photoFor(e)
  const credit = photoCreditFor(e)
  const swatch = e.collection === 'colors' ? colorSwatch(e.title) : undefined
  const related = e.collection === 'peace' ? [] : search(e.title, undefined, 8).filter(r => r.id !== e.id && r.collection !== 'peace').slice(0, 6)
  const saved = await isBookmarked('codex', e.id)
  return (
    <main style={page}>
      <p style={muted}><a href="/community/codex" style={link}>Compendium</a> / <a href={'/community/codex/' + e.collection} style={link}>{c?.name}</a></p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <H1>{e.title}</H1>
        <BookmarkButton targetKind="codex" targetId={e.id} saved={saved} returnTo={'/community/codex/' + e.collection + '/' + e.id} />
      </div>
      {pdCodexFlags(e.id).toxic ? <ToxicBanner warning={pdCodexFlags(e.id).warning} /> : null}
      {pdCodexFlags(e.id).cultureNotice ? <CultureNotice text={pdCodexFlags(e.id).cultureNotice!} /> : null}
      {WHEEL_ALIASES[e.id] ? <p style={muted}>On our Wheel of the Year website page, this festival is called {WHEEL_ALIASES[e.id]}.</p> : null}
      {img ? (
        <figure style={{ margin: '0 0 16px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt={e.title} width={360} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', height: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }} />
          <figcaption style={{ ...muted, fontSize: 13, marginTop: 4 }}>
            {credit?.imageCredit ?? (img.startsWith('/community/') ? 'Original plate.' : 'Public photograph from Wikipedia / Wikimedia Commons.')}
            {credit?.imageCreditUrl ? <> · <a href={credit.imageCreditUrl} style={link} target="_blank" rel="noreferrer">Source</a></> : null}
            {credit?.licenseUrl ? <> · <a href={credit.licenseUrl} style={link} target="_blank" rel="license noreferrer">Licence</a></> : null}
          </figcaption>
        </figure>
      ) : swatch ? (
        <div aria-label={e.title + ' color swatch'} style={{ width: '100%', maxWidth: 360, height: 96, borderRadius: 'var(--radius)', background: swatch, border: '1px solid var(--line)', margin: '0 0 16px' }} />
      ) : null}
      <Card><Facts items={e.fields} /></Card>
      {['plants', 'baneful', 'worts', 'trees', 'minerals', 'deities', 'wheel', 'full-moons', 'new-moons', 'tools'].includes(e.collection) ? (
        <CompendiumShopLine id={e.id} name={e.title} />
      ) : null}
      {pdCodexFlags(e.id).body && !e.fields.some(x => x.value === pdCodexFlags(e.id).body) ? <Card><Facts items={[{ label: pdCodexFlags(e.id).bodyLabel ?? 'About', value: pdCodexFlags(e.id).body! }]} /></Card> : null}
      {(() => {
        const twin = resourceForCodexEntry(e.id)
        if (!twin) return null
        return <ResourceTwinExtras r={twin} />
      })()}
      {related.length ? (
        <>
          <h3 style={{ color: 'var(--accent)' }}>Also in the Compendium</h3>
          <ul>{related.map(r => <li key={r.id}><a href={r.collection === 'guilds' ? '/community/guilds/' + r.id : '/community/codex/' + r.collection + '/' + r.id} style={link}>{r.title}</a> <span style={muted}>· {collection(r.collection)?.name}</span></li>)}</ul>
        </>
      ) : null}
    </main>
  )
}

import { intentionsFor, resource as byId, RESOURCES, type Resource } from '@/lib/community/resources'
import { H2 } from '@/components/community/ui'

function ResourceTwinExtras({ r }: { r: Resource }) {
  const named = intentionsFor(r.id)
  const wortsEntry = r.wortsId ? byId(r.wortsId) : undefined
  const plant = r.plantId ? byId(r.plantId) : undefined
  const showIntentions = r.category === 'intentions'
  const showWorts = r.category === 'worts' && !!r.worts?.length
  if (!showIntentions && !showWorts && !wortsEntry && !plant && !named.length && !r.body && !r.details && !r.crossLinks?.length) return null
  return (
    <>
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
            <p>{linked.map((x, i) => <span key={x.id}>{i ? ' · ' : ''}<a href={compendiumHrefForResource(x.r!)} style={link}>{x.r!.title}</a></span>)}</p>
          </>
        ) : null
      })() : null}
      {showIntentions ? (
        <>
          <H2>Things associated with “{r.title}”</H2>
          {(r.links ?? []).length === 0 ? <p style={muted}>We haven’t added anything for this intention yet, but you’re welcome to explore our other shelves.</p> : (
            Object.entries((r.links ?? []).reduce<Record<string, NonNullable<Resource['links']>>>((a, l) => { (a[l.category] ??= []).push(l); return a }, {})).map(([cat, ls]) => (
              <section key={cat}>
                <h3 style={{ color: 'var(--accent)', marginBottom: 4 }}>{cat} <span style={muted}>({ls.length})</span></h3>
                <ul style={{ marginTop: 0 }}>
                  {ls.map((l, i) => {
                    const target = l.resourceId ? byId(l.resourceId) : undefined
                    return (
                      <li key={i}>
                        {target ? <a href={compendiumHrefForResource(target)} style={link}>{l.name}</a> : l.name}
                        {l.why ? <span style={muted}> · {l.why}</span> : null}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))
          )}
        </>
      ) : null}
      {showWorts ? (
        <>
          <H2>Majickal attributes, mantras and lore</H2>
          {r.worts!.map((w, i) => (
            <Card key={i} style={{ marginBottom: 10, padding: 14 }}>
              <strong>{w.attribute}</strong>{w.mantra ? <em> · “{w.mantra}”</em> : null}
              {w.recipe ? <div style={muted}>{w.recipe}</div> : null}
              <p style={{ margin: '6px 0 0' }}>{w.lore}</p>
            </Card>
          ))}
        </>
      ) : null}
      {wortsEntry ? <p><a href={'/community/codex/worts/' + wortsEntry.id} style={link}>Majickal attributes, mantras and lore for {r.title} (Worts A-Z)</a></p> : null}
      {plant ? <p><a href={compendiumHrefForResource(plant)} style={link}>{plant.title} in Plant Majick</a></p> : null}
      {named.length ? (
        <>
          <H2>Named under these intentions</H2>
          <p>{named.map((n, i) => <span key={n.id}>{i ? ', ' : ''}<a href={'/community/codex/intentions/' + n.id} style={link}>{n.title}</a></span>)}</p>
        </>
      ) : null}
    </>
  )
}
