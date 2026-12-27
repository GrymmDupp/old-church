import { page, H1, H2, Card, muted, link } from '@/components/community/ui'
import { ISSUES, SERIES, issueLabel } from '@/lib/community/library'
import { ZINE_ISSUES } from '@/lib/community/purple-door'
import { FLIPBOOK_ISSUES, readyFiles, issueName } from '@/lib/community/flipbooks'
import { WRITERS_GUILD_CREST, CANVA_EZINES, CANVA_EZINES_HOSTED_TOTAL_PDF_MB } from '@/lib/community/canva-assets'

export const dynamic = 'force-dynamic'

export default function Library() {
  const shelf = FLIPBOOK_ISSUES.filter(i => i.appReady)
  const readable = shelf.filter(i => i.status === 'ready').length
  return (
    <main style={page}>
      <div style={{ display: 'flex', gap: 18, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={WRITERS_GUILD_CREST}
          alt="Writers Guild — The Purple Door eZine Team crest"
          width={92}
          height={92}
          style={{ width: 92, height: 92, borderRadius: 12, objectFit: 'cover', border: '1px solid #d4a49680', flex: '0 0 auto' }}
        />
        <div style={{ flex: '1 1 260px' }}>
          <div style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 1.2, color: '#d4a496', fontWeight: 600 }}>
            Writers Guild · eZine Team
          </div>
          <H1>eZine library</H1>
        </div>
      </div>
      <p>The Purple Door eZine, “by Wytches for Wytches”: every published issue and its Alchemy theme. Pick an issue from the shelf and read it here as a page-turning flipbook.</p>
      <p style={muted}>Guild writing waiting for approval is not shown.</p>
      <p><a href="/community/library/submit" className="ez-read">✍️ eZine contributor desk: submit a piece &amp; track My Submissions</a></p>

      <section style={{ marginBottom: 28 }}>
        <H2>Back-Issue PDF Library ({CANVA_EZINES.length})</H2>
        <p style={muted}>
          Complete published back issues preserved intact with every page as released ({CANVA_EZINES_HOSTED_TOTAL_PDF_MB} MB combined web-optimized PDFs). Signed links are issued privately for community members and stay active for 10 minutes.
        </p>
        <div className="ez-rack">
          {CANVA_EZINES.map(ez => {
            const pdfHref = '/api/community/ezines/' + ez.slug
            const displayMb = ez.hostedPdfSizeMb ?? ez.pdfSizeMb
            return (
              <article key={ez.id} className="ez-issue" style={{ borderColor: '#d4a49655' }}>
                <a
                  href={pdfHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ez-cover"
                  aria-label={'Read ' + ez.title + ' (PDF)'}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ez.cover} alt={ez.title + ' cover'} loading="lazy" decoding="async" />
                </a>
                <h3 className="ez-title">{ez.title}</h3>
                <div style={muted}>{ez.pages} pages · {displayMb} MB PDF</div>
                <div className="ez-actions">
                  {ez.pdfHosted ? (
                    <>
                      <a
                        href={pdfHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ez-read"
                        style={{
                          background: '#8f5b52',
                          color: '#fbf5f0',
                          border: '1px solid #d4a49680',
                          fontSize: 13,
                          padding: '7px 12px',
                        }}
                      >
                        Read Issue (PDF)
                      </a>
                      <a
                        href={pdfHref + '?download=1'}
                        className="ez-read"
                        style={{
                          background: 'transparent',
                          color: '#d4a496',
                          border: '1px solid #d4a49688',
                          fontSize: 13,
                          padding: '7px 12px',
                        }}
                      >
                        Download PDF
                      </a>
                    </>
                  ) : (
                    <span className="ez-badge ez-badge-locked">PDF pending cloud hosting</span>
                  )}
                  {ez.flipbookSlug ? (
                    <a
                      href={'/community/library/' + ez.flipbookSlug}
                      style={{ color: '#cbbdd0', fontSize: 12, textDecoration: 'underline' }}
                    >
                      Open Flipbook
                    </a>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      </section>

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
