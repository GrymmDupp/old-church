import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import SignOut from '@/components/SignOut'
import FeedbackButton from '@/components/community/FeedbackButton'
import { WEDDINGS_ENABLED } from '@/lib/features'

export const dynamic = 'force-dynamic'

const nav: { href: string; label: string }[] = [
  { href: '/community', label: 'Home' },
  { href: '/community/events', label: 'Events' },
  { href: '/community/guilds', label: 'Guilds' },
  { href: '/community/codex', label: 'Codex' },
  { href: '/community/resources', label: 'Resources' },
  { href: '/community/library', label: 'Library' },
  { href: '/community/learning', label: 'Learning' },
  { href: '/community/chat', label: 'Chat' },
  { href: '/community/journal', label: 'Journal' },
]

// Community area, styled as the Codex (theoldchurch.grok.me). Couples never reach it (middleware + the checks below).
export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  const full = canUseCodex(v)
  return (
    <div className="theme-codex">
      <header className="codex-header">
        <div className="codex-bar">
          <a href="/community" className="codex-logo" aria-label="The Old Church with the Purple Door, community home">
            <img src="/brand/codex-logo.png" alt="" />
          </a>
          {full ? (
            <form action="/community/search" method="get" className="codex-search" role="search">
              <label className="sr-only" htmlFor="codex-q">Search the codex</label>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" /></svg>
              <input id="codex-q" name="q" placeholder="Search anything spiritual" />
            </form>
          ) : <span style={{ flex: 1, color: 'var(--muted)' }}>{WEDDINGS_ENABLED ? 'My vendor gigs' : ''}</span>}
          <span className="codex-aux">
            {v.kind === 'demo' ? <em>Demo mode</em> : <SignOut />}
          </span>
        </div>
        {full && (
          <nav className="codex-nav" aria-label="Community">
            {nav.map(n => <a key={n.href} href={n.href}>{n.label}</a>)}
          </nav>
        )}
      </header>
      <div className="codex-main" style={{ margin: '0 auto' }}>{children}</div>
      <footer className="codex-foot">
        <FeedbackButton />
      </footer>
    </div>
  )
}
