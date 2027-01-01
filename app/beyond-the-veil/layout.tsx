import type { Metadata } from 'next'
import { getBtvViewerContext } from '@/lib/data/beyond-the-veil'
import { BTV_STORE_INFO } from '@/lib/beyond-the-veil/types'
import './btv.css'

export const metadata: Metadata = {
  title: 'Beyond the Veil · Horton, Michigan',
  description:
    'Browse handcrafted botanical soaps, fine art prints, altar supplies, and local Michigan makers at Beyond the Veil, 101 Main St, Horton, Michigan. Cash, barter, and trade welcome.',
}

export default async function BeyondTheVeilLayout({ children }: { children: React.ReactNode }) {
  const viewer = await getBtvViewerContext()

  return (
    <div className="btv-shell">
      <header className="btv-header">
        <div className="btv-header-inner">
          <a href="/beyond-the-veil" className="btv-brand">
            <span className="btv-wordmark">Beyond the Veil</span>
            <span className="btv-brand-sub">{BTV_STORE_INFO.tagline} · Horton, Michigan</span>
          </a>
          <nav className="btv-nav" aria-label="Beyond the Veil navigation">
            <a href="/beyond-the-veil">Shop</a>
            <a href="/beyond-the-veil#makers">Makers</a>
            {viewer.maker ? (
              <a href="/beyond-the-veil/dashboard" className="btv-nav-cta">Maker Studio</a>
            ) : (
              <a href="/beyond-the-veil/apply" className="btv-nav-cta">Become a maker</a>
            )}
            {viewer.isShopAdmin && <a href="/admin/shop">Shop Admin</a>}
            {viewer.signedIn ? (
              <a href="/community">Community Home</a>
            ) : (
              <a href="/login">Sign in</a>
            )}
          </nav>
        </div>
      </header>

      <div className="btv-info-strip">
        <div className="btv-info-strip-inner">
          <span><strong>Visit us:</strong> {BTV_STORE_INFO.address}</span>
          <span><strong>Hours:</strong> {BTV_STORE_INFO.hours}</span>
          <span><strong>Phone:</strong> <a href={BTV_STORE_INFO.phoneHref}>{BTV_STORE_INFO.phone}</a></span>
          <span><strong>{BTV_STORE_INFO.commerceNote}</strong></span>
        </div>
      </div>

      <div className="btv-main">{children}</div>

      <footer className="btv-footer">
        <div className="btv-footer-inner">
          <span className="btv-wordmark" style={{ fontSize: '1.5rem' }}>Beyond the Veil</span>
          <p style={{ margin: 0 }}>
            {BTV_STORE_INFO.address} · {BTV_STORE_INFO.hours} ·{' '}
            <a href={BTV_STORE_INFO.phoneHref}>{BTV_STORE_INFO.phone}</a>
          </p>
          <p style={{ margin: 0 }}>
            {BTV_STORE_INFO.commerceNote} This shop prototype supports reservations, questions, and trade offers only — no online payments are charged yet.
          </p>
        </div>
      </footer>
    </div>
  )
}
