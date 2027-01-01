import { notFound, redirect } from 'next/navigation'
import { page, H1, Card, muted, link, input, btn } from '@/components/community/ui'
import { rcategory, inCategory, searchResources, resource } from '@/lib/community/resources'
import { colorSwatch } from '@/lib/community/codex'
import { ToxicBadge } from '@/components/community/CareNotices'
import { getMinorProfileStatus } from '@/lib/data/teen-seekers'

export const dynamic = 'force-dynamic'
const PER = 60

export default async function Category({ params, searchParams }: { params: { category: string }; searchParams: { q?: string; p?: string; pick?: string } }) {
  const c = rcategory(params.category)
  if (!c) notFound()
  if (c.id === 'intentions' && searchParams.pick && resource(searchParams.pick)?.category === 'intentions') redirect('/community/resources/intentions/' + searchParams.pick)
  const q = (searchParams.q ?? '').slice(0, 100)
  const found = q ? searchResources(q, c.id, 500) : inCategory(c.id)
  const teen = c.id === 'traditions-paths' && !!(await getMinorProfileStatus())?.isMinor
  const all = teen ? found.filter(r => r.explore_your_path === true && r.teen_safe === true && !r.toxic) : found
  const keepOrder = ['peace', 'full-moons', 'new-moons', 'trees', 'wheel', 'zodiac'].includes(c.id)
  const sorted = q || keepOrder ? all : all.slice().sort((a, b) => a.title.localeCompare(b.title))
  const p = Math.max(1, Number(searchParams.p) || 1)
  const slice = sorted.slice((p - 1) * PER, p * PER)
  const pages = Math.ceil(sorted.length / PER)
  const qs = (n: number) => '?' + new URLSearchParams({ ...(q ? { q } : {}), p: String(n) }).toString()
  return (
    <main style={page}>
      <p style={muted}>{c.id === 'traditions-paths' ? <a href="/community/codex" style={link}>The Purple Door Compendium</a> : <a href="/community/resources" style={link}>Resources</a>} / {c.name}</p>
      <H1>{c.name}</H1>
      {c.id === 'traditions-paths' ? <p>Explore your path here. Every tradition on this shelf is a starting point for learning, and you can read at your own pace.</p> : null}
      <p style={muted}>This shelf has {c.count} {c.count === 1 ? 'entry' : 'entries'} for you to explore.{c.id === 'baneful' ? ' These notes are for learning about toxic plants and recognizing them, not for using them.' : ''}</p>
      <form method="get" style={{ display: 'flex', gap: 8, margin: '0 0 16px' }}>
        <input name="q" defaultValue={q} placeholder={'Filter ' + c.name} style={input} />
        <button type="submit" style={btn}>Filter</button>
      </form>
      {slice.length === 0 ? <p style={muted}>No matches.</p> : slice.map(r => (
        <Card key={r.id} style={{ marginBottom: 10, padding: 14, display: 'flex', gap: 14 }}>
          {r.photo || r.plate ? <div style={{ width: 84, flex: '0 0 84px' }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={r.plate ?? r.photo} alt="" width={84} loading="lazy" referrerPolicy="no-referrer" style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 'var(--radius)', ...(c.id === 'traditions-paths' ? { background: '#1e0c23', padding: ['path-wicca','path-folk-magic'].includes(r.id) ? 6 : 0, boxSizing: 'border-box' as const } : {}) }} /></div> : c.id === 'colors' && colorSwatch(r.title) ? <div aria-hidden="true" style={{ width: 84, height: 84, flex: '0 0 84px', borderRadius: 'var(--radius)', background: colorSwatch(r.title), border: '1px solid var(--line)' }} /> : null}
          <div>
            <a href={'/community/resources/' + c.id + '/' + r.id} style={{ ...link, fontWeight: 600 }}>{r.title}</a>{r.toxic ? <ToxicBadge /> : null}
            <div style={{ fontSize: 15 }}>{r.summary.length > 200 ? r.summary.slice(0, 200) + '…' : r.summary}</div>
          </div>
        </Card>
      ))}
      {pages > 1 ? (
        <p>{p > 1 ? <a href={qs(p - 1)} style={link}>← Previous</a> : null} {' '} Page {p} of {pages} {' '} {p < pages ? <a href={qs(p + 1)} style={link}>Next →</a> : null}</p>
      ) : null}
    </main>
  )
}
