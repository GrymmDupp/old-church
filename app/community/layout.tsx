import { redirect } from 'next/navigation'
import { getViewer, canUseCodex } from '@/lib/data/community'
import SignOut from '@/components/SignOut'
import { PURPLE, LINE } from '@/components/community/ui'

export const dynamic = 'force-dynamic'

const nav: { href: string; label: string }[] = [
  { href: '/community', label: 'Home' },
  { href: '/community/events', label: 'Events' },
  { href: '/community/guilds', label: 'Guilds' },
  { href: '/community/resources', label: 'Resources' },
  { href: '/community/library', label: 'Library' },
  { href: '/community/learning', label: 'Learning' },
  { href: '/community/codex', label: 'Codex' },
  { href: '/community/search', label: 'Search' },
  { href: '/community/chat', label: 'Chat' },
  { href: '/community/journal', label: 'Journal' },
]

// Community area. Members land here after sign-in. Couples never reach it (middleware + the checks below).
export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer()
  if (v.kind === 'signed_out') redirect('/login')
  const full = canUseCodex(v)
  return (
    <div>
      <div style={{ background: '#fff', borderBottom: '1px solid ' + LINE }}>
        <div style={{ maxWidth: 1000, margin: '0 auto', padding: '10px 20px', display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center', fontSize: 15 }}>
          <strong style={{ color: PURPLE }}>Purple Door Community</strong>
          {full ? nav.map(n => <a key={n.href} href={n.href} style={{ color: PURPLE }}>{n.label}</a>) : <span>My vendor gigs</span>}
          <span style={{ marginLeft: 'auto' }}>
            {v.kind === 'demo' ? <em style={{ color: '#8a6d00' }}>Demo mode (no sign-in)</em> : <SignOut />}
          </span>
        </div>
      </div>
      {children}
    </div>
  )
}
