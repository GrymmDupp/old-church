import { redirect } from 'next/navigation'
import { headers, cookies } from 'next/headers'
import { getViewer, canUseCodex } from '@/lib/data/community'
import { getPrivacySettings, DEFAULT_PRIVACY_SETTINGS } from '@/lib/data/pagan-features'
import { getPrivacyLockSettings, DEFAULT_PRIVACY_LOCK } from '@/lib/data/bos'
import { getSanctuarySettings } from '@/lib/data/sanctuary'
import { DEFAULT_SANCTUARY_SETTINGS } from '@/lib/community/sanctuary/archetypes'
import BosLockGate from '@/components/community/BosLockGate'
import { AtmosphereProvider } from '@/components/community/atmosphere/AtmosphereProvider'
import AtmosphereToggle from '@/components/community/atmosphere/AtmosphereToggle'
import { resolveHomeScreenStyle } from '@/lib/community/pwa'
import SignOut from '@/components/SignOut'
import FeedbackButton from '@/components/community/FeedbackButton'
import PrivacyAndPwaBar from '@/components/community/PrivacyAndPwaBar'
import LiveMoonFavicon from '@/components/community/LiveMoonFavicon'
import MajickalBackdrop from '@/components/community/MajickalBackdrop'
import { WEDDINGS_ENABLED } from '@/lib/features'
import BetaTelemetryTracker from '@/components/community/BetaTelemetryTracker'

export const dynamic = 'force-dynamic'

const nav: { href: string; label: string }[] = [
  { href: '/community', label: 'Home' },
  { href: '/community/sanctuary', label: 'Sanctuary' },
  { href: '/community/start-here', label: 'Start Here' },
  { href: '/community/sky', label: 'Sky' },
  { href: '/community/intentions', label: 'Intentions' },
  { href: '/community/divination', label: 'Divination' },
  { href: '/community/foraging', label: 'Foraging' },
  { href: '/community/codex', label: 'Compendium' },
  { href: '/community/guilds', label: 'Guilds' },
  { href: '/community/ancestors', label: 'Ancestors' },
  { href: '/community/altar', label: 'Altar' },
  { href: '/community/events', label: 'Events' },
  { href: '/community/audio', label: 'Audio' },
  { href: '/community/showcase', label: 'Showcase' },
  { href: '/community/library', label: 'Library' },
  { href: '/community/resources', label: 'Resources' },
  { href: '/community/chat', label: 'Chat' },
  { href: '/community/planner-2027', label: '2027 Planner' },
  { href: '/community/book-of-shadows', label: 'Book of Shadows' },
]

// Community area, styled for The Purple Door Compendium. Couples never reach it (middleware + the checks below).
export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  const pathname = headers().get('x-pathname') ?? ''
  const isPublicPrivacy = pathname === '/community/privacy'
  const v = await getViewer()
  if (v.kind === 'signed_out' && !isPublicPrivacy) redirect('/login')

  const full = canUseCodex(v)
  // Owner stepped out of the office: offer the way back. Never shown to community members.
  const isAdmin = v.kind === 'member' && v.role === 'admin'
  const [privacy, lockSettings, sanctuarySettings] = full
    ? await Promise.all([getPrivacySettings(), getPrivacyLockSettings(), getSanctuarySettings()])
    : [DEFAULT_PRIVACY_SETTINGS, DEFAULT_PRIVACY_LOCK, DEFAULT_SANCTUARY_SETTINGS]
  const hs = resolveHomeScreenStyle(cookies().get('pd_hs')?.value ?? privacy.homeScreenStyle)

  const content = (
    <div className="theme-codex">
      <BetaTelemetryTracker />
      <MajickalBackdrop />
      <header className="codex-header">
        <div className="codex-bar">
          <a href="/community" className="codex-logo" aria-label={privacy.neutralInApp ? hs.name : 'The Old Church with the Purple Door, community home'}>
            {privacy.neutralInApp ? (
              <span style={{ fontWeight: 600, fontSize: 17, color: 'var(--ink)' }}>{hs.shortName}</span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src="/brand/codex-logo.png" alt="" />
            )}
          </a>
          {full ? (
            <form action="/community/search" method="get" className="codex-search" role="search">
              <label className="sr-only" htmlFor="codex-q">Search the compendium</label>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" /></svg>
              <input id="codex-q" name="q" placeholder={privacy.neutralInApp ? 'Search reference' : 'Search anything spiritual'} />
            </form>
          ) : <span style={{ flex: 1, color: 'var(--muted)' }}>{isPublicPrivacy ? 'Privacy Promise' : (WEDDINGS_ENABLED ? 'My vendor gigs' : '')}</span>}
          <span className="codex-aux" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {full && (
              <LiveMoonFavicon neutralInApp={privacy.neutralInApp} homeScreenStyle={privacy.homeScreenStyle} />
            )}
            {full && <AtmosphereToggle neutralInApp={privacy.neutralInApp} />}
            {full && (
              <PrivacyAndPwaBar
                initialQuickHide={privacy.quickHideEnabled}
                initialAutoHide={privacy.autoHideOnBackground}
                neutralInApp={privacy.neutralInApp}
              />
            )}
            {isAdmin && (
              <a href="/admin" className="office-switch office-switch-compact codex-office-aux" title="Return to the owner area">
                <span aria-hidden="true">←</span> Back to Office
              </a>
            )}
            {v.kind === 'demo' ? <em>Demo mode</em> : v.kind === 'member' ? <SignOut /> : <a href="/login">Sign in</a>}
          </span>
        </div>
        {full && (
          <nav className="codex-nav" aria-label="Community">
            {isAdmin && (
              <a href="/admin" className="office-switch office-switch-compact codex-office-nav" title="Return to the owner area">
                <span aria-hidden="true">←</span> Back to Office
              </a>
            )}
            {nav.map(n => <a key={n.href} href={n.href}>{n.label}</a>)}
          </nav>
        )}
      </header>
      <div className="codex-main" style={{ margin: '0 auto' }}>{full ? <BosLockGate serverLock={lockSettings} area="community_app" showLockButton={false}>{children}</BosLockGate> : children}</div>
      <footer className="codex-foot" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px 18px' }}>
        <FeedbackButton />
        <a href="/community/privacy" style={{ color: 'var(--muted)', fontSize: 13 }}>Privacy Promise</a>
        {full && <a href="/community/sanctuary" style={{ color: 'var(--muted)', fontSize: 13 }}>Sanctuary</a>}
        {full && <a href="/community/settings/practice" style={{ color: 'var(--muted)', fontSize: 13 }}>Practice &amp; BoS Settings</a>}
        {full && <a href="/community/settings/reminders" style={{ color: 'var(--muted)', fontSize: 13 }}>Reminders</a>}
        {full && <a href="/community/settings/privacy" style={{ color: 'var(--muted)', fontSize: 13 }}>Broom-Closet Privacy</a>}
      </footer>
    </div>
  )

  return full ? (
    <AtmosphereProvider initialSettings={sanctuarySettings}>{content}</AtmosphereProvider>
  ) : (
    content
  )
}
