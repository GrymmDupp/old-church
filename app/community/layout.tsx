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
import { CommunityHubNav, CommunityMobileTabs } from '@/components/community/CommunityNav'
import BetaTelemetryTracker from '@/components/community/BetaTelemetryTracker'
import NotificationBell from '@/components/community/social/NotificationBell'
import ProfileSettingsMenu from '@/components/community/ProfileSettingsMenu'
import Glossarium from '@/components/community/Glossarium'
import CompendiumCard from '@/components/community/CompendiumCard'
import { getUnreadNotificationCount } from '@/lib/data/social'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'

export const dynamic = 'force-dynamic'


// Community area, styled for The Purple Door Compendium. Couples never reach it (middleware + the checks below).
export default async function CommunityLayout({ children }: { children: React.ReactNode }) {
  const pathname = headers().get('x-pathname') ?? ''
  const isPublicPrivacy = pathname === '/community/privacy'
  const v = await getViewer()
  if (v.kind === 'signed_out' && !isPublicPrivacy) redirect('/login')

  const full = canUseCodex(v)
  // "Open your shop" goes to Maker Studio once the member has a shop, otherwise to the short application.
  const btv = full ? await getBtvViewerContext() : null
  const shopHref = btv?.maker ? '/beyond-the-veil/dashboard' : '/beyond-the-veil/apply'
  // Owner stepped out of the office: offer the way back. Never shown to community members.
  const isAdmin = v.kind === 'member' && (v.role === 'admin' || v.role === 'steward')
  const [privacy, lockSettings, sanctuarySettings, unreadNotifs] = full
    ? await Promise.all([getPrivacySettings(), getPrivacyLockSettings(), getSanctuarySettings(), getUnreadNotificationCount()])
    : [DEFAULT_PRIVACY_SETTINGS, DEFAULT_PRIVACY_LOCK, DEFAULT_SANCTUARY_SETTINGS, 0]
  const hs = resolveHomeScreenStyle(cookies().get('pd_hs')?.value ?? privacy.homeScreenStyle)

  const content = (
    <div className={full ? "theme-codex has-mobile-tabs" : "theme-codex"}>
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
              <label className="sr-only" htmlFor="codex-q">Search The Purple Door Compendium</label>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" /></svg>
              <input id="codex-q" name="q" placeholder={privacy.neutralInApp ? 'Search reference' : 'Search anything spiritual'} />
            </form>
          ) : <span style={{ flex: 1, color: 'var(--muted)' }}>{isPublicPrivacy ? 'Privacy Promise' : (WEDDINGS_ENABLED ? 'My vendor gigs' : '')}</span>}
          <span className="codex-aux" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {full && (
              <LiveMoonFavicon neutralInApp={privacy.neutralInApp} homeScreenStyle={privacy.homeScreenStyle} />
            )}
            {full && <NotificationBell initialUnread={unreadNotifs} />}
            {full && (
              <a
                className="codex-header-messages"
                href="/community/messages"
                aria-label="Direct messages"
                title="Direct messages"
                style={{ width: 34, height: 34, borderRadius: 999, background: '#2a1531', border: '1px solid rgba(212, 164, 150, 0.35)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: '#fcf4f3', textDecoration: 'none' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg>
              </a>
            )}
            {full && <ProfileSettingsMenu shopHref={shopHref} neutralInApp={privacy.neutralInApp} />}
            {full && <span className="codex-header-atmosphere"><AtmosphereToggle neutralInApp={privacy.neutralInApp} /></span>}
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
            {v.kind === 'demo' ? <em>Demo mode</em> : v.kind === 'member' ? <span className="codex-header-signout"><SignOut /></span> : <a href="/login">Sign in</a>}
          </span>
        </div>
        {full && <CommunityHubNav isAdmin={isAdmin} />}
      </header>
      <div className="codex-main" style={{ margin: '0 auto' }}>{full ? <BosLockGate serverLock={lockSettings} area="community_app" showLockButton={false}>{children}</BosLockGate> : children}</div>
      <footer className="codex-foot" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '8px 18px' }}>
        <FeedbackButton />
        <a href="/community/privacy" style={{ color: 'var(--muted)', fontSize: 13 }}>Privacy Promise</a>
        {full && <a href="/community/sanctuary" style={{ color: 'var(--muted)', fontSize: 13 }}>Sanctuary</a>}
        {full && <a href="/community/settings/practice" style={{ color: 'var(--muted)', fontSize: 13 }}>Practice &amp; Book of Shadows Settings</a>}
        {full && <a href="/community/settings/reminders" style={{ color: 'var(--muted)', fontSize: 13 }}>Reminders</a>}
        {full && <a href="/community/settings/privacy" style={{ color: 'var(--muted)', fontSize: 13 }}>Broom-Closet Privacy</a>}
      </footer>
      {full && <CommunityMobileTabs isAdmin={isAdmin} />}
      {full && <Glossarium />}
      {full && <CompendiumCard />}
    </div>
  )

  return full ? (
    <AtmosphereProvider initialSettings={sanctuarySettings}>{content}</AtmosphereProvider>
  ) : (
    content
  )
}
