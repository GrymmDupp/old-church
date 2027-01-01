import { notFound } from 'next/navigation'
import { page, muted, link } from '@/components/community/ui'
import Flipbook from '@/components/community/Flipbook'
import { FLIPBOOK_ISSUES, flipbookBySlug, readyFiles, issueName } from '@/lib/community/flipbooks'
import { isBookmarked } from '@/lib/data/pagan-features'
import BookmarkButton from '@/components/community/BookmarkButton'

export const dynamic = 'force-dynamic'

export default async function FlipbookPage({ params }: { params: { slug: string } }) {
  const issue = flipbookBySlug(params.slug)
  if (!issue || !issue.appReady) notFound()
  const files = readyFiles(issue)
  const saved = await isBookmarked('zine', issue.slug)
  return (
    <main style={{ ...page, maxWidth: 1280 }}>
      <p style={muted}><a href="/community/library" style={link}>eZine library</a></p>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <h1 style={{ margin: '0 0 4px' }}>{issueName(issue)}</h1>
        <BookmarkButton targetKind="zine" targetId={issue.slug} saved={saved} returnTo={'/community/library/' + issue.slug} />
      </div>
      <p style={{ ...muted, marginTop: 0 }}>{issue.title}</p>
      {files.length ? (
        <Flipbook title={issueName(issue)} files={files.map(f => ({ key: f.key, label: f.label, href: f.href, kind: f.kind, pageCount: f.pageCount ?? f.pages!.length, pages: f.pages! }))} />
      ) : (
        <div className="ez-issue" style={{ maxWidth: 520 }}>
          <div className="ez-cover ez-cover-locked" aria-hidden="true"><span style={{ fontSize: 44 }}>🔒</span><span className="ez-badge ez-badge-locked">Archive</span></div>
          <p style={{ margin: 0 }}><strong style={{ color: 'var(--accent)' }}>This issue isn’t ready to read yet.</strong></p>
          <p style={muted}>We’re preparing these pages for you. In the meantime, you’re welcome to explore the other issues in our library.</p>
          <a href="/community/library" style={link}>Back to the eZine shelf</a>
        </div>
      )}
      <p style={{ ...muted, marginTop: 18 }}>
        Other issues: {FLIPBOOK_ISSUES.filter(i => i.appReady && i.slug !== issue.slug && i.status === 'ready').map((i, k) => (
          <span key={i.slug}>{k ? ' · ' : ''}<a href={'/community/library/' + i.slug} style={link}>{issueName(i)}</a></span>
        ))}
      </p>
    </main>
  )
}
