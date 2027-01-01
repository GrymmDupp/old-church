import { page, H1, H2, muted, link } from '@/components/community/ui'
import { ISSUES, SERIES, issueLabel } from '@/lib/community/library'
import { FLIPBOOK_ISSUES, readyFiles, issueName } from '@/lib/community/flipbooks'
import { WRITERS_GUILD_CREST, CANVA_EZINES } from '@/lib/community/canva-assets'

export const dynamic = 'force-dynamic'

type ShelfIssue = {
  key: string
  title: string
  detail?: string
  cover?: string
  readHref?: string
  readExternal?: boolean
  note?: string
}

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

function flipbookForCatalog(series: string, year: number | null, month: number) {
  const shelf = FLIPBOOK_ISSUES.filter(i => i.appReady)
  if (series === 'bimonthly') {
    if (year === 2025 && month === 10) return shelf.find(i => i.slug === 'samhain-2025')
    if (year === 2026 && month === 1) return shelf.find(i => i.slug === 'jan-feb-2026')
    if (year === 2026 && month === 5) return shelf.find(i => i.slug === 'may-june-2026')
  }
  if (series === '2023' && year === 2023) {
    const name = MONTHS[month - 1]
    return shelf.find(i => i.slug === name + '-2023')
  }
  return undefined
}

function readForFlipbook(slug: string, status: string) {
  if (status === 'ready') return { href: '/community/library/' + slug, external: false }
  return undefined
}

export default function Library() {
  const shelf = FLIPBOOK_ISSUES.filter(i => i.appReady)
  const usedFlipbooks = new Set<string>()
  const groups: { id: string; label: string; note: string; issues: ShelfIssue[] }[] = []

  const current: ShelfIssue[] = []
  const marchApril = CANVA_EZINES.find(ez => ez.slug === 'mar-apr-2026-bud-and-balance')
  if (marchApril) {
    current.push({
      key: 'canva-' + marchApril.slug,
      title: marchApril.title,
      detail: marchApril.pages + ' pages',
      cover: marchApril.cover,
      readHref: marchApril.pdfHosted ? '/api/community/ezines/' + marchApril.slug : undefined,
      readExternal: true,
      note: marchApril.pdfHosted ? undefined : 'We’re still preparing this issue for reading.',
    })
  }

  for (const issue of ISSUES.filter(i => i.series === 'bimonthly')) {
    const fb = flipbookForCatalog(issue.series, issue.year, issue.month)
    if (fb) usedFlipbooks.add(fb.slug)
    const files = fb ? readyFiles(fb) : []
    const cover = files[0]?.cover
    const read = fb ? readForFlipbook(fb.slug, fb.status) : undefined
    current.push({
      key: issue.driveName,
      title: issue.theme,
      detail: issueLabel(issue) + (issue.topics ? ' · ' + issue.topics.join(' · ') : ''),
      cover,
      readHref: read?.href,
      readExternal: read?.external,
      note: read ? undefined : 'We’re still preparing this issue for reading.',
    })
  }
  current.sort((a, b) => a.title.localeCompare(b.title))
  // Keep newest current issues first by known order.
  const currentOrder = ['May/June 2026', 'March/April 2026', 'Jan/Feb 2026', 'Samhain']
  current.sort((a, b) => {
    const rank = (item: ShelfIssue) => {
      const hay = item.title + ' ' + (item.detail ?? '')
      const idx = currentOrder.findIndex(label => hay.includes(label) || item.title.includes(label))
      return idx === -1 ? 99 : idx
    }
    return rank(a) - rank(b)
  })

  const magazines2024: ShelfIssue[] = shelf
    .filter(i => (i.issueMonth || '').startsWith('2024'))
    .sort((a, b) => (b.issueMonth || '').localeCompare(a.issueMonth || ''))
    .map(i => {
      usedFlipbooks.add(i.slug)
      const files = readyFiles(i)
      const read = readForFlipbook(i.slug, i.status)
      return {
        key: i.id,
        title: issueName(i),
        detail: i.title,
        cover: files[0]?.cover,
        readHref: read?.href,
        note: read ? undefined : 'We’re still preparing this issue for reading.',
      }
    })

  const second: ShelfIssue[] = ISSUES.filter(i => i.series === 'second').map(issue => ({
    key: issue.driveName,
    title: issue.theme,
    detail: issueLabel(issue) + (issue.topics ? ' · ' + issue.topics.join(' · ') : ''),
    note: 'This issue is listed here so you can find its theme. It is not ready to read on the shelf yet.',
  }))

  const first: ShelfIssue[] = ISSUES.filter(i => i.series === '2023').map(issue => {
    const fb = flipbookForCatalog(issue.series, issue.year, issue.month)
    if (fb) usedFlipbooks.add(fb.slug)
    const files = fb ? readyFiles(fb) : []
    const read = fb ? readForFlipbook(fb.slug, fb.status) : undefined
    return {
      key: issue.driveName,
      title: issue.theme,
      detail: issueLabel(issue) + (issue.topics ? ' · ' + issue.topics.join(' · ') : ''),
      cover: files[0]?.cover,
      readHref: read?.href,
      note: read ? undefined : 'We’re still preparing this issue for reading.',
    }
  })

  const earlier: ShelfIssue[] = shelf
    .filter(i => !usedFlipbooks.has(i.slug))
    .map(i => {
      const files = readyFiles(i)
      const read = readForFlipbook(i.slug, i.status)
      return {
        key: i.id,
        title: issueName(i),
        detail: i.title,
        cover: files[0]?.cover,
        readHref: read?.href,
        note: read ? undefined : 'We’re still preparing this issue for reading.',
      }
    })

  groups.push({ id: 'bimonthly', label: SERIES[0].label, note: 'The current eZine, with the newest issues first.', issues: current })
  if (magazines2024.length) groups.push({ id: '2024', label: 'Purple Door Magazine (2024)', note: 'Monthly magazine issues from 2024.', issues: magazines2024 })
  groups.push({ id: 'second', label: SERIES[1].label, note: SERIES[1].note, issues: second })
  groups.push({ id: '2023', label: SERIES[2].label, note: SERIES[2].note, issues: first })
  if (earlier.length) groups.push({ id: 'earlier', label: 'Earlier issues', note: 'Older magazine issues we still keep on the shelf.', issues: earlier })

  const total = groups.reduce((n, g) => n + g.issues.length, 0)
  const readable = groups.reduce((n, g) => n + g.issues.filter(i => i.readHref).length, 0)

  return (
    <main style={page}>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={WRITERS_GUILD_CREST}
          alt="The Purple Door eZine Team crest"
          width={92}
          height={92}
          style={{ width: 92, height: 92, borderRadius: 12, objectFit: 'cover', border: '1px solid #d4a49680', flex: '0 0 auto' }}
        />
        <div style={{ flex: '1 1 260px' }}>
          <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.2, color: '#d4a496', fontWeight: 600 }}>
            Purple Door eZine Team
          </div>
          <H1>eZine library</H1>
        </div>
      </div>
      <p>Welcome to The Purple Door eZine, written “by Wytches for Wytches.” Choose an issue from our shelf and read it right here.</p>
      <p style={muted}>We publish guild writing here once our editors have approved it. This shelf holds {total} issues, and you can read {readable} of them now.</p>
      <p><a href="/community/library/submit" className="ez-read">✍️ Send us a piece for the eZine or check on your submissions</a></p>

      {groups.map(group => (
        <section key={group.id} style={{ marginBottom: 28 }}>
          <H2>{group.label}</H2>
          <p style={muted}>{group.note}</p>
          <div className="ez-rack">
            {group.issues.map(issue => (
              <article key={issue.key} className="ez-issue">
                {issue.cover ? (
                  issue.readHref ? (
                    <a href={issue.readHref} className="ez-cover" aria-label={'Read ' + issue.title} target={issue.readExternal ? '_blank' : undefined} rel={issue.readExternal ? 'noopener noreferrer' : undefined}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={issue.cover} alt={issue.title + ' cover'} loading="lazy" decoding="async" />
                    </a>
                  ) : (
                    <span className="ez-cover">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={issue.cover} alt={issue.title + ' cover'} loading="lazy" decoding="async" />
                    </span>
                  )
                ) : (
                  <span className="ez-cover ez-cover-locked" aria-hidden="true">
                    <span style={{ fontSize: 40 }}>{issue.readHref ? '📖' : '🔒'}</span>
                  </span>
                )}
                <h3 className="ez-title">{issue.title}</h3>
                {issue.detail ? <div style={muted}>{issue.detail}</div> : null}
                {issue.readHref ? (
                  <div className="ez-actions">
                    <a href={issue.readHref} className="ez-read" target={issue.readExternal ? '_blank' : undefined} rel={issue.readExternal ? 'noopener noreferrer' : undefined}>Read</a>
                  </div>
                ) : (
                  <div style={muted}>{issue.note}</div>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
      <p style={muted}>Looking for something to read now? Try the <a href="/community/learning" style={link}>learning shelf</a> or search the <a href="/community/codex" style={link}>Compendium</a>.</p>
    </main>
  )
}
