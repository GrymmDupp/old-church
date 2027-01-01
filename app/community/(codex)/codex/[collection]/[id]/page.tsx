import { notFound } from 'next/navigation'
import { page, H1, Card, Facts, muted, link } from '@/components/community/ui'
import { pdCodexFlags } from '@/lib/community/purple-door'
import { ToxicBanner, CultureNotice } from '@/components/community/CareNotices'
import { entry, collection, search, WHEEL_ALIASES, photoFor, photoCreditFor, colorSwatch } from '@/lib/community/codex'
import { isBookmarked } from '@/lib/data/pagan-features'
import BookmarkButton from '@/components/community/BookmarkButton'
import CompendiumShopLine from '@/components/shop/CompendiumShopLine'

export const dynamic = 'force-dynamic'

export default async function EntryPage({ params }: { params: { collection: string; id: string } }) {
  const e = entry(params.id)
  if (!e || e.collection !== params.collection || e.collection === 'guilds') notFound()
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
      {related.length ? (
        <>
          <h3 style={{ color: 'var(--accent)' }}>Also in the Compendium</h3>
          <ul>{related.map(r => <li key={r.id}><a href={r.collection === 'guilds' ? '/community/guilds/' + r.id : '/community/codex/' + r.collection + '/' + r.id} style={link}>{r.title}</a> <span style={muted}>· {collection(r.collection)?.name}</span></li>)}</ul>
        </>
      ) : null}
    </main>
  )
}
