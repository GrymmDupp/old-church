import { page, H1, H2, Card, muted, link } from './ui'
import type { Resource } from '@/lib/community/resources'
import { GUILDS } from '@/lib/community/codex'
import { buildGlossary } from '@/lib/community/glossarium'
import { normalizeGloss } from '@/lib/community/glossarium-shared'
import { publishedCompendiumEntries } from '@/lib/data/compendium-generated'
import { glossCategoryArt } from '@/lib/community/glossarium-art'
import { isBookmarked } from '@/lib/data/pagan-features'
import BookmarkButton from './BookmarkButton'
import { ToxicBanner, CultureNotice } from './CareNotices'

export function safeReadingUrl(raw: string): string | null {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:') return null
    const host = url.hostname.toLowerCase()
    if (host.split('.').some(part => part.startsWith('amazon') || part.startsWith('amzn') || part.startsWith('ebay') || part.startsWith('etsy'))) return null
    if (host === 'a.co' || host.endsWith('.a.co')) return null
    return url.toString()
  } catch {
    return null
  }
}

const guildKey = (s: string) => normalizeGloss(s).replace(/\s+guild$/, '').trim()
const GUILD_VARIANTS: Record<string, string> = { healers: 'healer' }

export default async function TraditionEntry({ r, teen = false }: { r: Resource; teen?: boolean }) {
  const path = '/community/resources/' + r.category + '/' + r.id
  const published = !teen && r.glossarium_terms?.length ? await publishedCompendiumEntries().catch(() => []) : []
  const glossary = teen ? [] : buildGlossary(published)
  const art = glossCategoryArt(r.category)
  const image = r.plate ?? r.photo ?? art.src
  const reading = (r.further_reading ?? []).flatMap(b => {
    const url = safeReadingUrl(b.url)
    return url ? [{ ...b, url }] : []
  })
  const relatedLabels = new Set(['Related guilds', 'Related words in the Glossarium'])

  const guildHref = (name: string) => {
    const raw = guildKey(name)
    const key = GUILD_VARIANTS[raw] ?? raw
    const matches = GUILDS.filter(g => guildKey(g.title) === key)
    return matches.length === 1 ? '/community/guilds/' + matches[0].id : null
  }
  const glossHref = (term: string) => {
    const matches = glossary.filter(g => normalizeGloss(g.term) === normalizeGloss(term))
    return matches.length === 1 && matches[0].href ? matches[0].href : null
  }

  return (
    <main style={page}>
      <p style={muted}>
        {teen
          ? <><a href="/community/guilds/teen-seekers" style={link}>Teen Seekers</a> / Traditions &amp; Paths</>
          : <><a href="/community/codex" style={link}>The Purple Door Compendium</a> / <a href="/community/resources/traditions-paths" style={link}>Traditions &amp; Paths</a></>}
      </p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
        <H1>{r.title}</H1>
        <BookmarkButton targetKind="codex" targetId={r.id} saved={await isBookmarked('codex', r.id)} returnTo={path} />
      </div>
      {r.toxic || r.warning ? <ToxicBanner warning={r.warning} /> : null}
      {r.cultureNotice ? <CultureNotice text={r.cultureNotice} /> : null}
      <figure style={{ margin: '0 0 16px' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt={r.plate === art.src ? 'Traditions & Paths' : r.plate || r.photo ? r.title : 'Illustration for ' + art.label} width={180} loading="lazy" referrerPolicy="no-referrer" style={{ maxWidth: '100%', height: 'auto', borderRadius: 'var(--radius)', border: '1px solid var(--line)', background: '#1e0c23', ...(r.plate === '/community/guild-badges/pentacle-rose-copper.webp' || r.plate === '/community/guild-badges/broom.webp' ? { padding: 12 } : {}) }} />
      </figure>
      <p style={{ fontSize: 18 }}>{r.summary}</p>
      <Card>
        {r.fields.filter(f => !relatedLabels.has(f.label)).map((f, i) => (
          <section key={f.label} style={i === 0 ? undefined : { borderTop: '1px solid var(--line)', marginTop: 18, paddingTop: 18 }}>
            <h2 style={{ color: 'var(--accent)', fontSize: 22, margin: '0 0 8px' }}>{f.label}</h2>
            <p style={{ margin: 0, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{f.value}</p>
          </section>
        ))}
      </Card>
      {!teen && r.related_guilds?.length ? (
        <>
          <H2>Related guilds</H2>
          <p>{r.related_guilds.map((name, i) => {
            const href = guildHref(name)
            return <span key={name}>{i ? ' · ' : ''}{href ? <a href={href} style={link}>{name}</a> : name}</span>
          })}</p>
        </>
      ) : null}
      {r.glossarium_terms?.length ? (
        <>
          <H2>Words to know</H2>
          <p>{r.glossarium_terms.map((term, i) => {
            const href = teen ? null : glossHref(term)
            return <span key={term}>{i ? ' · ' : ''}{href ? <a href={href} style={link}>{term}</a> : term}</span>
          })}</p>
        </>
      ) : null}
      {reading.length ? (
        <>
          <H2>Further reading</H2>
          <ul style={{ paddingLeft: 20 }}>
            {reading.map(b => (
              <li key={b.url + b.title} style={{ marginBottom: 12 }}>
                <a href={b.url} target="_blank" rel="noopener noreferrer" style={{ ...link, fontWeight: 600 }}>{b.title}</a>
                {' '}by {b.author}
                <div style={muted}>{b.note}</div>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <p style={muted}>From The Purple Door Compendium, Traditions &amp; Paths.</p>
    </main>
  )
}
