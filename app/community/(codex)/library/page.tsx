import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { ISSUES, SERIES, issueLabel } from '@/lib/community/library'
import { ZINE_ISSUES } from '@/lib/community/purple-door'
import { FLIPBOOK_ISSUES, readyFiles, issueName } from '@/lib/community/flipbooks'

export const dynamic = 'force-dynamic'

export default function Library() {
  const shelf = FLIPBOOK_ISSUES.filter(i => i.appReady)
  const readable = shelf.filter(i => i.status === 'ready').length
  return (
    <main style={page}>
      <H1>eZine library</H1>
      <p>The Purple Door eZine, “by Wytches for Wytches”: every published issue and its Alchemy theme. Pick an issue from the shelf and read it here as a page-turning flipbook.</p>
      <p style={muted}>Guild writing waiting for approval is not shown.</p>
      <p><a href="/community/library/submit" className="ez-read">✍️ eZine contributor desk: submit a piece &amp; track My Submissions</a></p>

      <H2>The eZine shelf</H2>
      <p style={muted}>{shelf.length} dated issues, newest first. {readable} can be read as a flipbook now; the others are coming soon, waiting on public file sharing.</p>
      <div className="ez-rack">
        {shelf.map(i => {
          const files = readyFiles(i)
          const cover = files[0]
          const zine = ZINE_ISSUES.find(z => z.id === i.id)
          const pages = cover ? (cover.pageCount ?? cover.pages!.length) : 0
          return (
            <article key={i.id} className="ez-issue">
              {cover ? (
                <a href={'/community/library/' + i.slug} className="ez-cover" aria-label={'Read ' + issueName(i) + ' as a flipbook'}>
                  <img src={cover.cover} alt={issueName(i) + ' cover'} loading="lazy" decoding="async" />
                </a>
              ) : (
                <a href={'/community/library/' + i.slug} className="ez-cover ez-cover-locked" aria-label={issueName(i) + ', coming soon'}>
                  <span style={{ fontSize: 40 }}>🔒</span>
                  <span className="ez-badge ez-badge-locked">Archive</span>
                </a>
              )}
              <h3 className="ez-title">{issueName(i)}</h3>
              <div style={muted}>{i.title}</div>
              {cover ? (
                <>
                  <div><span className="ez-badge">Flipbook</span> <span style={muted}>{pages} pages{files.length > 1 ? ' · ' + files.length + ' versions' : ''}</span></div>
                  <div className="ez-actions">
                    <a href={'/community/library/' + i.slug} className="ez-read">Read Flipbook</a>
                    {files.map(f => <a key={f.key} href={f.href} style={link} target="_blank" rel="noreferrer">Open {files.length > 1 ? f.label : f.kind === 'doc' ? 'Doc' : 'PDF'}</a>)}
                  </div>
                </>
              ) : (
                <>
                  <div><span className="ez-badge ez-badge-locked">🔒 Coming soon</span></div>
                  <div style={muted}>Coming soon — waiting on public file sharing.</div>
                  {zine && zine.files.length === 0 ? <div style={muted}>No Drive copy listed.</div> : null}
                </>
              )}
            </article>
          )
        })}
      </div>

      {SERIES.map(s => (
        <section key={s.id}>
          <H2>{s.label}</H2>
          <p style={muted}>{s.note}</p>
          {ISSUES.filter(i => i.series === s.id).map(i => (
            <Card key={i.driveName} style={{ marginBottom: 8, padding: 12 }}>
              <strong style={{ color: 'var(--accent)' }}>{i.theme}</strong> <span style={muted}>· {issueLabel(i)}</span>
              {i.topics ? <div style={muted}>In this issue: {i.topics.join(' · ')}</div> : null}
            </Card>
          ))}
        </section>
      ))}
      <p style={muted}>Looking for something to read now? Try the <a href="/community/learning" style={link}>learning shelf</a> or search the <a href="/community/resources" style={link}>resources</a>.</p>
    </main>
  )
}
