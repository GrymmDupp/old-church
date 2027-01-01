import { BTV_BARTER_ENABLED } from '@/lib/beyond-the-veil/types'
import { headers } from 'next/headers'
import type { Metadata } from 'next'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { BTV_STORE_INFO } from '@/lib/beyond-the-veil/types'
import BeyondTheVeilLogo from '@/components/beyond-the-veil/Logo'
import { btvSocialMetadata } from '@/lib/beyond-the-veil/metadata'
import { getBtvDisplaySettings } from '@/lib/beyond-the-veil/shop-settings'
import { getBackToApp } from '@/lib/data/btv-return'
import { BackToAppProvider } from '@/components/beyond-the-veil/SceneBackLink'
import { CommunityMobileTabs } from '@/components/community/CommunityNav'
import './btv.css'
import './return-to-app.css'

export const metadata: Metadata = {
  title: 'Beyond the Veil · Horton, Michigan',
  description:
    'An Old World Shoppe For The Old World Wytch. Browse handcrafted botanical soaps, fine art prints, altar supplies, and local Michigan makers at Beyond the Veil, 101 Main St, Horton, Michigan.',
  ...btvSocialMetadata(
    'Beyond the Veil · Horton, Michigan',
    'An Old World Shoppe For The Old World Wytch. Browse handcrafted goods and local Michigan makers at Beyond the Veil in Horton, Michigan.',
    '/beyond-the-veil',
  ),
}

export default async function BeyondTheVeilLayout({ children }: { children: React.ReactNode }) {
  const [viewer, display] = await Promise.all([getBtvViewerContext(), getBtvDisplaySettings()])
  const pathname = headers().get('x-pathname') || ''
  const inShopAdmin = pathname === '/beyond-the-veil/admin' || pathname.startsWith('/beyond-the-veil/admin/')

  const back = await getBackToApp(viewer.signedIn ? viewer.userId : null)

  return (
    <BackToAppProvider value={back}>
    <div className={'btv-shell' + (viewer.signedIn ? ' btv-has-member-tabs' : '')}>
      <div className="btv-return-strip">
        <div className="btv-return-inner">
          <a className="btv-return-link" href={back.href}>
            {back.icon && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={back.icon} alt="" width={32} height={32} />
            )}
            <span>{back.label}</span>
          </a>
        </div>
      </div>
      <header className="btv-header">
        <div className="btv-header-inner">
          <a href="/beyond-the-veil" className="btv-brand">
            <BeyondTheVeilLogo />
            <span className="btv-brand-sub">{BTV_STORE_INFO.tagline}</span>
            <span className="btv-brand-hours">{display.hoursText}</span>
          </a>
          <nav className="btv-nav" aria-label="Beyond the Veil navigation">
            <a href="/beyond-the-veil">{inShopAdmin ? 'Back to the shop' : 'Shop'}</a>
            {!inShopAdmin && <a href="/beyond-the-veil#makers">Makers</a>}
            {!inShopAdmin && (viewer.maker ? (
              <a href="/beyond-the-veil/dashboard" className="btv-nav-cta">Maker Studio</a>
            ) : !viewer.isShopAdmin ? (
              <a href="/beyond-the-veil/apply" className="btv-nav-cta">Open your shop</a>
            ) : null)}
            {viewer.isShopAdmin && (
              <a href="/beyond-the-veil/admin">Shop Admin</a>
            )}
            {!inShopAdmin && !viewer.isShopAdmin && (viewer.signedIn ? (
              <a href="/community">Community Home</a>
            ) : !viewer.signedIn ? (
              <a href="/login">Sign in</a>
            ) : null)}
            {inShopAdmin && !viewer.signedIn && <a href="/login?next=%2Fbeyond-the-veil%2Fadmin">Sign in</a>}
          </nav>
        </div>
      </header>

      <div className="btv-main">{children}</div>

      <footer className="btv-footer">
        <div className="btv-footer-inner">
          <BeyondTheVeilLogo variant="copper" />
          <span className="btv-brand-sub">{BTV_STORE_INFO.tagline}</span>
          <p style={{ margin: 0 }}>
            {BTV_STORE_INFO.address} · {display.hoursText} ·{' '}
            <a href={BTV_STORE_INFO.phoneHref}>{BTV_STORE_INFO.phone}</a>
          </p>
          <p style={{ margin: 0 }}>
            Reserve online and pick up at the shop. No payment is taken online.
          </p>
        </div>
      </footer>
    </div>
    {viewer.signedIn && (
      <div className="theme-codex btv-return-tabs">
        <CommunityMobileTabs inShop />
      </div>
    )}
    </BackToAppProvider>
  )
}
