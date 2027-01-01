import { redirect } from 'next/navigation'
import { page, H1, H2, Card, Facts, muted, link } from '@/components/community/ui'
import { collection } from '@/lib/community/codex'
import { loadPublishedCompendiumEntries } from '@/lib/data/compendium-generated'
import { buildGlossary, glossaryBySlug, generatedFields, generatedSummary, safePlate } from '@/lib/community/glossarium'
import { glossCategoryArt } from '@/lib/community/glossarium-art'
import { normalizeGloss } from '@/lib/community/glossarium-shared'
import { isBookmarked } from '@/lib/data/pagan-features'
import BookmarkButton from '@/components/community/BookmarkButton'
import CompendiumShopLine from '@/components/shop/CompendiumShopLine'
import GlossariumRequest from '@/components/community/GlossariumRequest'

export const dynamic = 'force-dynamic'

const font = { fontFamily: '"Newsreader", Georgia, serif' }

function sourceItem(s: unknown): { label: string; url?: string } | null {
  if (typeof s === 'string') {
    return /^https?:\/\//i.test(s) ? { label: s, url: s } : { label: s }
  }
  if (s && typeof s === 'object') {
    const o = s as Record<string, unknown>
    const url = [o.url, o.href, o.link].find(v => typeof v === 'string' && /^https?:\/\//i.test(v)) as string | undefined
    const label = [o.title, o.name, o.label, o.citation].find(v => typeof v === 'string' && v.trim()) as string | undefined
    if (label || url) return { label: label ?? url!, url }
    const text = Object.values(o).filter(v => typeof v === 'string').join(' · ')
    return text ? { label: text } : null
  }
  return null
}

export default async function TermPage({ params }: { params: { slug: string } }) {
  let slug = params.slug
  try { slug = decodeURIComponent(slug) } catch { /* Use the supplied value. */ }
  const loaded = await loadPublishedCompendiumEntries()
  const g = glossaryBySlug(slug)
  const gen = loaded.entries.find(e => e.slug === slug)
    ?? (g ? loaded.entries.find(e => normalizeGloss(e.name) === normalizeGloss(g.term)) : undefined)
  const glossary = buildGlossary(loaded.entries)
  const row = glossary.find(e => g ? e.term === g.term : e.slug === slug)

  if (!gen && row?.linked && !row.href.startsWith('/community/codex/term/')) redirect(row.href)

  if (gen) {
    const art = glossCategoryArt(gen.category)
    const plate = safePlate(gen.plate_image_url)
    const img = plate ?? art.src
    const fields = generatedFields(gen)
    if (!fields.length) fields.push({ label: 'Definition', value: generatedSummary(gen) })
    const merged = new Map<string, string>()
    for (const f of fields) merged.set(f.label, merged.has(f.label) ? merged.get(f.label) + '\n' + f.value : f.value)
    const c = collection(gen.category)
    const path = '/community/codex/term/' + gen.slug
    let saved = false
    try { saved = await isBookmarked('codex', 'generated-' + gen.slug) } catch { /* The entry can still be read. */ }
    const sources = Array.isArray(gen.sources) ? gen.sources.map(sourceItem).filter((s): s is { label: string; url?: string } => !!s) : []
    return (
      <main style={{ ...page, ...font }}>
        <p style={muted}>
          <a href="/community/codex" style={link}>Compendium</a>
          {c ? <> / <a href={'/community/codex/' + c.id} style={link}>{c.name}</a></> : null}
        </p>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <H1>{gen.name}</H1>
          <BookmarkButton targetKind="codex" targetId={'generated-' + gen.slug} saved={saved} returnTo={path} />
        </div>
        <figure style={{ margin: '0 0 16px' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img} alt={plate ? gen.name : gen.name + ' — category artwork for ' + art.label} width={360} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', height: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }} />
          <figcaption style={{ ...muted, fontSize: 13, marginTop: 4 }}>
            {plate ? (plate.startsWith('/community/') ? 'Original plate.' : 'Illustration.') : 'Category artwork for ' + art.label + '.'}
          </figcaption>
        </figure>
        <Card><Facts items={Array.from(merged, ([label, value]) => ({ label, value }))} /></Card>
        {['plants', 'baneful', 'worts', 'trees', 'minerals', 'deities', 'wheel', 'full-moons', 'new-moons', 'tools'].includes(gen.category) ? (
          <CompendiumShopLine id={'generated-' + gen.slug} name={gen.name} />
        ) : null}
        {sources.length ? (
          <section style={{ marginTop: 20 }}>
            <H2>Sources</H2>
            <ul>
              {sources.map((s, i) => (
                <li key={i}>{s.url ? <a href={s.url} style={link} target="_blank" rel="noreferrer">{s.label}</a> : s.label}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
    )
  }

  const fallbackTitle = slug.replace(/-/g, ' ').trim().slice(0, 120)
  const title = g?.term ?? (fallbackTitle ? fallbackTitle.charAt(0).toUpperCase() + fallbackTitle.slice(1) : 'A new word')
  const art = glossCategoryArt(row?.category ?? 'terms')
  const image = row?.image ?? art.src
  const alt = row?.alt ?? title + ' — category artwork for ' + art.label
  return (
    <main style={{ ...page, ...font }}>
      {row?.needsPage && loaded.ok ? <GlossariumRequest slug={slug} /> : null}
      <p style={muted}><a href="/community/codex" style={link}>Compendium</a> / Glossarium</p>
      <H1>{title}</H1>
      <figure style={{ margin: '16px 0' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={alt} width={360} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', height: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: 'var(--surface)' }} />
      </figure>
      <Card>
        <p style={{ marginTop: 0 }}>{g?.definition ?? 'There are always more words to learn about plants, stones, and the turning of the seasons.'}</p>
        <p style={{ marginBottom: 0 }}>We're writing a full page for this one. Check back soon.</p>
      </Card>
      <p><a href="/community/codex" style={link}>Explore The Purple Door Compendium</a></p>
    </main>
  )
}
